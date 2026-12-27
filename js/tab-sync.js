/* ==========================================================================
   TAB 3: Upload, Google Doc Generator & Batch Sync (Strong-Network Action)
   - Upload 5-8 pages of handwritten notes (JPG/PDF)
   - Copy exact Skeleton Prompt OR generate via Apps Script Gemini Vision
   - Live Skeleton rule validator + JSON import queue
   - End Summary Add/Update/Replace review queue
   - Prominent Sync Now + Dry-Run Diff Preview + Download All Offline Pack
   ========================================================================== */

import { SUBJECT_CODES, buildDriveDocPath, buildSkeletonPrompt } from './config.js';
import { escapeHtml } from './sync.js';

let uploadState = {
  subject: 'ORTHO',
  topic: 'Growth_and_Development',
  pageRange: '12-17',
  files: [], // { name, size, type, previewUrl }
  rawJson: '',
  validation: null,
  parsedPayload: null
};

export function validateSkeletonPayload(rawText) {
  const checks = [];
  let parsed = null;

  if (!rawText || !rawText.trim()) {
    return { checks: [{ level: 'warn', msg: 'Paste Skeleton JSON or generate via Apps Script to validate rules.' }], parsed: null };
  }

  try {
    // Strip optional markdown code fences
    const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    parsed = JSON.parse(cleaned);
    checks.push({ level: 'ok', msg: 'Valid JSON structure parsed cleanly.' });
  } catch (err) {
    return {
      checks: [{ level: 'err', msg: `Invalid JSON: ${err.message}` }],
      parsed: null
    };
  }

  const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
  if (rows.length === 0) {
    checks.push({ level: 'err', msg: 'Missing non-empty rows[] array.' });
  } else {
    checks.push({ level: 'ok', msg: `${rows.length} Skeleton row(s) (${Math.ceil(rows.length / 5)} × 5Q-5A batches).` });
  }

  // Max 1-2 blanks check
  let overBlankCount = 0;
  let uncertainCount = 0;
  let badMbCount = 0;
  let badPyqOptLines = 0;
  let missingBadgeRows = 0;
  const mbRegex = /^MB\(\d+\.\d+\)\s+\d+$/;

  for (const r of rows) {
    const q = String(r.question || '');
    const a = String(r.answer || '');
    const twist = String(r.pyqTwist || '');
    const blanks = (q.match(/_{3,}/g) || []).length;
    if (blanks > 2) overBlankCount++;
    uncertainCount += ((q + ' ' + a).match(/\[\?\]/g) || []).length;
    if (!r.badges || !String(r.badges).trim()) missingBadgeRows++;
    if ((r.isMB || String(r.qNo || '').startsWith('MB(')) && !mbRegex.test(String(r.qNo || '').trim())) {
      badMbCount++;
    }
    if (twist.includes('PYQ Breakdown')) {
      const hasLines = /-\s*A\)/i.test(twist) && /-\s*B\)/i.test(twist) && /-\s*C\)/i.test(twist) && /-\s*D\)/i.test(twist);
      if (!hasLines) badPyqOptLines++;
    }
  }

  checks.push(overBlankCount === 0
    ? { level: 'ok', msg: 'Blanks rule OK (≤2 ____ blanks per question).' }
    : { level: 'warn', msg: `${overBlankCount} row(s) exceed 2 ____ blanks.` });

  if (uncertainCount > 0) {
    checks.push({ level: 'warn', msg: `${uncertainCount} [?] uncertainty flag(s) detected — verify before exam.` });
  } else {
    checks.push({ level: 'ok', msg: '0 uncertain [?] flags.' });
  }

  checks.push(badMbCount === 0
    ? { level: 'ok', msg: 'MB(<pdf#>.<q#>) <skeleton#> numbering verified.' }
    : { level: 'warn', msg: `${badMbCount} MB row(s) do not match MB(pdf.q) n format.` });

  checks.push(badPyqOptLines === 0
    ? { level: 'ok', msg: 'PYQ Breakdown options formatted on separate A–D lines.' }
    : { level: 'warn', msg: `${badPyqOptLines} PYQ Breakdown missing A–D sub-bullets.` });

  checks.push(missingBadgeRows === 0
    ? { level: 'ok', msg: 'All rows include emoji badges (preserved on Q & A).' }
    : { level: 'warn', msg: `${missingBadgeRows} row(s) have empty badges.` });

  if (parsed.examinerSummary && Array.isArray(parsed.examinerSummary.mustLock)) {
    checks.push({ level: 'ok', msg: '⚡ 1-Page Examiner Summary included (2017+ first).' });
  } else {
    checks.push({ level: 'warn', msg: 'No examinerSummary object found — recommended for every Topic Doc.' });
  }

  return { checks, parsed };
}

export function renderTabSync(container, ctx) {
  const {
    state,
    onToggleDryRun,
    onSyncNow,
    onPullSnapshot,
    onPreviewDiff,
    onDownloadAllOfflinePack,
    onQueueSkeletonUpload,
    onGenerateViaServer,
    onRecDecision,
    onDeleteQueueItem,
    onCopyPrompt,
    onToast
  } = ctx;

  const queue = state.queue || [];
  const pendingQueue = queue.filter((q) => q.status !== 'synced');
  const errorCount = pendingQueue.filter((q) => q.status === 'error').length;
  const recs = state.data.summaryRecs || [];
  const drivePath = buildDriveDocPath(uploadState.subject, uploadState.topic);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Upload &amp; Batch Sync</h1>
        <p class="page-subtitle">Strong-network actions · Google Docs + Sheets upsert</p>
      </div>
      <span class="count-chip ${errorCount > 0 ? 'danger' : pendingQueue.length > 0 ? 'accent' : 'success'}">
        ${pendingQueue.length} queued
      </span>
    </div>

    <!-- Dry-Run / Test Mode Safety Switch -->
    <div class="card card-tight section" style="border-color:${state.settings.dryRun ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.35)'};">
      <div class="toggle-row">
        <div>
          <div class="fw-700" style="font-size:13.5px;">
            ${state.settings.dryRun ? 'Dry-Run / Test Mode (ON)' : 'LIVE Sync Mode (ON)'}
          </div>
          <div class="small muted">
            ${state.settings.dryRun
              ? 'Preview exact upsert diffs safely. Zero writes touch your real Sheets or Drive Docs.'
              : 'Sync Now writes directly to Google Sheets (raw cols only) & Drive Topic Docs.'}
          </div>
        </div>
        <label class="switch" aria-label="Toggle Dry-Run Mode">
          <input type="checkbox" id="sync-dryrun-toggle" ${state.settings.dryRun ? 'checked' : ''}>
          <span class="slider"></span>
        </label>
      </div>
    </div>

    <!-- Primary Batch Sync Actions -->
    <section class="section">
      <div class="card">
        <div class="btn-row" style="margin-bottom:8px;">
          <button type="button" class="btn btn-primary" style="flex:1;" id="btn-sync-now">
            ${state.settings.dryRun ? 'Preview Batch Sync' : `Sync Now (${pendingQueue.length})`}
          </button>
          <button type="button" class="btn" id="btn-pull-snapshot">Pull Live</button>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-sm btn-ghost" style="flex:1;" id="btn-preview-diff">Inspect Diff JSON</button>
          <button type="button" class="btn btn-sm btn-info" style="flex:1;" id="btn-offline-pack">Download All Docs</button>
        </div>
        ${state.data.lastPulledAt ? `
          <div class="xsmall muted" style="margin-top:8px;">Last live pull: ${escapeHtml(new Date(state.data.lastPulledAt).toLocaleString('en-IN'))}</div>
        ` : `
          <div class="xsmall muted" style="margin-top:8px;">Using offline preview cache · Connect Apps Script URL in Settings to pull live Sheets.</div>
        `}
      </div>
    </section>

    <!-- Offline Queue List -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Pending Offline Queue</h2>
        <span class="count-chip">${pendingQueue.length} item${pendingQueue.length === 1 ? '' : 's'}</span>
      </div>
      <div class="card card-tight">
        ${pendingQueue.length === 0 ? `
          <div class="small muted" style="text-align:center;padding:8px 0;">Queue is clean. All logs, revisions &amp; reserve tags synced.</div>
        ` : `
          <div class="queue-list">
            ${pendingQueue.map((item) => `
              <div class="queue-item">
                <div style="min-width:0;flex:1;">
                  <div class="fw-600">${escapeHtml(item.summary)}</div>
                  <div class="xsmall muted mono">${escapeHtml(item.sheetTarget)} · ${escapeHtml(item.type)}</div>
                  ${item.lastError ? `<div class="xsmall text-danger" style="margin-top:3px;">Error: ${escapeHtml(item.lastError)}</div>` : ''}
                </div>
                <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                  <span class="tag-pill ${item.status === 'error' ? 'overdue' : 'late'}">${escapeHtml(item.status)}</span>
                  <button type="button" class="reserve-btn" style="min-height:26px;padding:2px 6px;" data-del-queue="${escapeHtml(item.id)}" aria-label="Remove queued item">✕</button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </section>

    <!-- Upload 5-8 Pages & Google Doc Generator -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Upload Notes &amp; Doc Generator</h2>
        <span class="count-chip info">5–8 pages/batch</span>
      </div>
      <div class="card">
        <div class="form-grid" style="margin-bottom:8px;">
          <div class="field">
            <label for="up-subject">Subject Code</label>
            <select id="up-subject">
              ${SUBJECT_CODES.map((s) => `<option value="${s}" ${s === uploadState.subject ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="up-pages">Page Range</label>
            <input id="up-pages" type="text" value="${escapeHtml(uploadState.pageRange)}" placeholder="e.g. 12-17">
          </div>
          <div class="field form-full">
            <label for="up-topic">Topic Name (1 Google Doc per Topic)</label>
            <input id="up-topic" type="text" value="${escapeHtml(uploadState.topic)}" placeholder="e.g. Growth_and_Development">
          </div>
        </div>

        <div class="drive-path" id="up-drive-path">${escapeHtml(drivePath)}</div>

        <input type="file" id="note-file-input" accept="image/jpeg,image/png,image/webp,application/pdf" multiple hidden>
        <div class="dropzone" id="note-dropzone" role="button" tabindex="0">
          <div class="fw-600">Tap to add 5–8 note pages (JPG / PNG / PDF)</div>
          <div class="xsmall muted" style="margin-top:3px;">Upserts in place by Topic + Page + Q_No · No Markor auto-import</div>
        </div>

        ${uploadState.files.length > 0 ? `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
            <span class="small ${uploadState.files.length > 8 ? 'text-danger fw-600' : 'secondary'}">
              ${uploadState.files.length} file${uploadState.files.length === 1 ? '' : 's'} attached ${uploadState.files.length > 8 ? '(split into 5–8 page batch!)' : ''}
            </span>
            <button type="button" class="btn btn-sm btn-ghost" id="btn-clear-files">Clear</button>
          </div>
          <div class="thumb-grid">
            ${uploadState.files.map((f, idx) => `
              <div class="thumb-item">
                ${f.previewUrl ? `<img src="${f.previewUrl}" alt="${escapeHtml(f.name)}">` : `<span class="xsmall">${escapeHtml(f.name)}</span>`}
                <button type="button" class="thumb-remove" data-rm-file="${idx}" aria-label="Remove file">×</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="btn-row" style="margin-top:10px;">
          <button type="button" class="btn btn-sm" id="btn-copy-prompt" style="flex:1;">Copy Exact Prompt</button>
          <button type="button" class="btn btn-sm btn-info" id="btn-ai-gen" style="flex:1;">Generate via Apps Script</button>
        </div>

        <div class="divider"></div>

        <div class="field">
          <label for="skel-json-input">Import / Review Skeleton JSON (enforces prompt rules)</label>
          <textarea id="skel-json-input" class="mono-area" placeholder='Paste JSON from Gemini app or Apps Script output here… (rows[], examinerSummary{}, summaryRecs[])'>${escapeHtml(uploadState.rawJson)}</textarea>
        </div>

        <div class="btn-row" style="margin-top:8px;">
          <button type="button" class="btn btn-sm" id="btn-load-sample-json">Load Sample JSON</button>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-validate-json">Validate Rules</button>
          <button type="button" class="btn btn-sm btn-primary" style="margin-left:auto;" id="btn-queue-upsert">Queue Doc &amp; Sheet Upsert</button>
        </div>

        ${uploadState.validation ? `
          <div class="rule-check-list">
            ${uploadState.validation.checks.map((c) => `
              <div class="rule-check ${c.level}">
                <span>${c.level === 'ok' ? '✓' : c.level === 'err' ? '✕' : '⚠'}</span>
                <span>${escapeHtml(c.msg)}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="xsmall muted" style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);">
          <strong>Termux note:</strong> Keep heavy batch PDF chunking inside Termux (<code>run_mixed_bags.py</code> / <code>indexer.py</code>). Re-upload any old Markor notes cleanly here — existing rows update in place without duplicates.
        </div>
      </div>
    </section>

    <!-- End Summary Add / Update / Replace Recommendations -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">End Summary Updates</h2>
        <span class="count-chip accent">${recs.filter((r) => r.status === 'pending').length} review</span>
      </div>
      <div class="card card-tight">
        ${recs.length === 0 ? `<div class="small muted">No Mixed Bag / 2017+ summary recommendations flagged.</div>` : `
          <div class="queue-list" style="max-height:none;">
            ${recs.map((rec) => `
              <div class="queue-item" style="flex-direction:column;">
                <div style="display:flex;width:100%;justify-content:space-between;align-items:center;gap:6px;">
                  <span class="fw-600">
                    <span class="tag-pill ${rec.action === 'Add' ? 'done' : 'late'}">${escapeHtml(rec.action)}</span>
                    ${escapeHtml(rec.subject)} · ${escapeHtml(rec.topic.replace(/_/g, ' '))}
                  </span>
                  <span class="tag-pill mb">${escapeHtml(rec.sourceRef)}</span>
                </div>
                <div class="small secondary">${escapeHtml(rec.section)}: ${escapeHtml(rec.text)}</div>
                <div style="display:flex;gap:6px;width:100%;margin-top:2px;">
                  <button type="button" class="reserve-btn ${rec.status === 'approved' ? 'active-ok' : ''}" data-rec-act="${escapeHtml(rec.id)}::approved">✓ Approve</button>
                  <button type="button" class="reserve-btn ${rec.status === 'dismissed' ? 'active-red' : ''}" data-rec-act="${escapeHtml(rec.id)}::dismissed">Dismiss</button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </section>
  `;

  // Event bindings
  container.querySelector('#sync-dryrun-toggle').addEventListener('change', (e) => {
    onToggleDryRun(e.target.checked);
  });

  container.querySelector('#btn-sync-now').addEventListener('click', onSyncNow);
  container.querySelector('#btn-pull-snapshot').addEventListener('click', onPullSnapshot);
  container.querySelector('#btn-preview-diff').addEventListener('click', onPreviewDiff);
  container.querySelector('#btn-offline-pack').addEventListener('click', onDownloadAllOfflinePack);

  container.querySelectorAll('[data-del-queue]').forEach((btn) => {
    btn.addEventListener('click', () => onDeleteQueueItem(btn.dataset.delQueue));
  });

  const upSub = container.querySelector('#up-subject');
  const upTopic = container.querySelector('#up-topic');
  const upPages = container.querySelector('#up-pages');
  const pathEl = container.querySelector('#up-drive-path');
  const syncPath = () => {
    uploadState.subject = upSub.value;
    uploadState.topic = upTopic.value;
    uploadState.pageRange = upPages.value;
    pathEl.textContent = buildDriveDocPath(uploadState.subject, uploadState.topic);
  };
  upSub.addEventListener('change', syncPath);
  upTopic.addEventListener('input', syncPath);
  upPages.addEventListener('input', syncPath);

  const fileInput = container.querySelector('#note-file-input');
  const dropzone = container.querySelector('#note-dropzone');
  const handleFiles = (fileList) => {
    for (const f of fileList) {
      const previewUrl = f.type.startsWith('image/') ? URL.createObjectURL(f) : '';
      uploadState.files.push({ name: f.name, size: f.size, type: f.type, fileObj: f, previewUrl });
    }
    if (uploadState.files.length > 8) {
      onToast('More than 8 pages attached — split into 5–8 page batches for accuracy.', 'warn');
    }
    renderTabSync(container, ctx);
  };
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
  });

  const clearBtn = container.querySelector('#btn-clear-files');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      uploadState.files.forEach((f) => { if (f.previewUrl) URL.revokeObjectURL(f.previewUrl); });
      uploadState.files = [];
      renderTabSync(container, ctx);
    });
  }

  container.querySelectorAll('[data-rm-file]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.rmFile);
      const removed = uploadState.files.splice(idx, 1)[0];
      if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
      renderTabSync(container, ctx);
    });
  });

  container.querySelector('#btn-copy-prompt').addEventListener('click', () => {
    onCopyPrompt(buildSkeletonPrompt(uploadState.subject, uploadState.topic, uploadState.pageRange));
  });

  container.querySelector('#btn-ai-gen').addEventListener('click', () => {
    onGenerateViaServer({
      subject: uploadState.subject,
      topic: uploadState.topic,
      pageRange: uploadState.pageRange,
      files: uploadState.files
    });
  });

  const jsonInput = container.querySelector('#skel-json-input');
  jsonInput.addEventListener('input', () => {
    uploadState.rawJson = jsonInput.value;
  });

  container.querySelector('#btn-load-sample-json').addEventListener('click', () => {
    const sample = {
      subject: uploadState.subject,
      topic: uploadState.topic,
      pageRange: uploadState.pageRange,
      rows: [
        {
          page: '12',
          qNo: '12.1',
          badges: '🔥📌[2024]',
          question: 'In **removable appliances**, the **Adams clasp** typically uses ____ mm hard stainless steel wire.',
          answer: '**0.7 mm** (22 gauge) round SS wire for molars; **0.6 mm** for premolars/primary molars.',
          pyqTwist: '📌 PYQ Breakdown (2024):\n- A) 0.5 mm — too flexible\n- B) 0.6 mm — premolars\n- C) **0.7 mm** — standard molar Adams clasp\n- D) 0.9 mm — labial bow / headgear',
          pyqYears: '2024',
          isMB: false
        },
        {
          page: '12',
          qNo: 'MB(2.04) 1',
          badges: '⚠️📌[MB2.04]',
          question: 'Angle of **Adams clasp arrowhead** to the long axis of the molar tooth is ____°.',
          answer: '**45°** engaging the mesiobuccal & distobuccal undercuts.',
          pyqTwist: 'Trap: Bridge stands **2 mm** away from buccal surface (parallel to buccal wall).',
          pyqYears: 'MB2.04',
          isMB: true,
          mbSource: 'Mixed Bag PDF 2, Q04'
        }
      ],
      examinerSummary: {
        mustLock: ['Adams clasp = **0.7 mm SS wire** (molars), arrowhead at **45°**.'],
        traps: ['0.6 mm for premolars/deciduous molars; 0.7 mm for permanent molars.'],
        buzzwords: [{ buzzword: 'Universal clasp / 45° arrowhead', pick: 'Adams clasp', wrongOpt: 'C-clasp', flipWord: 'single undercut arm' }],
        recent2017Plus: ['2024: Adams clasp wire gauge selection.']
      }
    };
    uploadState.rawJson = JSON.stringify(sample, null, 2);
    uploadState.validation = validateSkeletonPayload(uploadState.rawJson);
    uploadState.parsedPayload = uploadState.validation.parsed;
    renderTabSync(container, ctx);
  });

  container.querySelector('#btn-validate-json').addEventListener('click', () => {
    uploadState.validation = validateSkeletonPayload(uploadState.rawJson);
    uploadState.parsedPayload = uploadState.validation.parsed;
    renderTabSync(container, ctx);
  });

  container.querySelector('#btn-queue-upsert').addEventListener('click', () => {
    const res = validateSkeletonPayload(uploadState.rawJson);
    uploadState.validation = res;
    uploadState.parsedPayload = res.parsed;
    if (!res.parsed) {
      renderTabSync(container, ctx);
      onToast('Fix JSON validation errors before queueing upsert.', 'error');
      return;
    }
    onQueueSkeletonUpload({
      ...res.parsed,
      subject: res.parsed.subject || uploadState.subject,
      topic: res.parsed.topic || uploadState.topic,
      pageRange: res.parsed.pageRange || uploadState.pageRange
    });
  });

  container.querySelectorAll('[data-rec-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, status] = btn.dataset.recAct.split('::');
      onRecDecision(id, status);
    });
  });
}

export function setUploadGeneratedJson(text) {
  uploadState.rawJson = text;
  uploadState.validation = validateSkeletonPayload(text);
  uploadState.parsedPayload = uploadState.validation.parsed;
}
