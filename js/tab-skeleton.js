/* ==========================================================================
   TAB 2: Skeleton, Smart PYQ Intelligence & Add Notes Sub-Tab
   Sub-tab 1 ("Study"):
     - Subject -> Topic + compact PYQ_SUMMARY & 2017+ concept-era intelligence
     - Mistake/Trap filters (Concept / Recall / Trap) + All / 🟡🔴 / MB / 🔥 HY
     - Strict alternating 5Q -> 5A batches with inline MB(...) & Examiner Summary
     - Fixed LINKED PYQ & MB HITS (hides empty blank A/B/C/D placeholders!)
   Sub-tab 2 ("Add Notes"):
     - Auto-shows "Covered up to page X" from NOTE_COVERAGE + next page range
     - 5-8 page upload, Copy Exact Prompt, Generate via Apps Script
     - Manual JSON paste hidden behind "Advanced / Manual Paste" toggle
     - Exact same 5Q -> 5A hide/view card preview BEFORE pushing
     - Exact 24-hour auto-saved draft persistence with expiry banner
     - Two-step push: "Preview Sync (No writes)" vs. "Push to Sheet & Drive"
   ========================================================================== */

import {
  SUBJECT_CODES, BADGE_LEGEND, MISS_TYPES, WORKSPACE_CONFIG,
  DRAFT_TTL_MS, buildDriveDocPath, buildSkeletonPrompt, suggestNextPageRange
} from './config.js';
import { escapeHtml, mdBoldToHtml } from './sync.js';

const DRAFT_STORAGE_KEY = 'mds27:notes_draft_v1';

let activeSubTab = 'study'; // 'study' | 'add'
let selectedSubject = 'ORTHO';
let selectedTopic = 'Growth_and_Development';
let activeFilter = 'all'; // 'all' | 'reserve' | 'mb' | 'hy' | 'Concept' | 'Recall' | 'Trap'
let revealedBatches = new Set();
let revealedSingle = new Set();
let revealedPyqs = new Set();
let pickedPyqOpt = {};
let showAllSubjectsPyqTable = false;

// Add Notes local UI state (draft persisted separately with 24h TTL)
let uploadFiles = []; // in-memory File refs (not persisted in localStorage)
let showAdvancedJson = false;
let draftRevealedBatches = new Set();
let draftRevealedSingle = new Set();
let draftState = loadDraft();

function rowKey(r) {
  return `${r.subject || ''}|${r.topic || ''}|${r.page}|${r.qNo}`;
}

export function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.updatedAt) return null;
    if (Date.now() - parsed.updatedAt > DRAFT_TTL_MS) {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDraft(patch) {
  const base = draftState || {
    subject: 'ORTHO',
    topic: '',
    pageRange: 'P1-P6',
    rawJson: '',
    rows: [],
    examinerSummary: null,
    summaryRecs: [],
    validation: null
  };
  draftState = {
    ...base,
    ...patch,
    updatedAt: Date.now()
  };
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftState));
  } catch {}
}

export function clearDraft() {
  draftState = null;
  draftRevealedBatches.clear();
  draftRevealedSingle.clear();
  uploadFiles.forEach((f) => { if (f.previewUrl) URL.revokeObjectURL(f.previewUrl); });
  uploadFiles = [];
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {}
}

export function getActiveDraftMeta() {
  const d = loadDraft();
  if (!d) return null;
  const remainingMs = Math.max(0, DRAFT_TTL_MS - (Date.now() - d.updatedAt));
  const hrsLeft = Math.max(1, Math.ceil(remainingMs / 3600000));
  return { ...d, hrsLeft, remainingMs };
}

export function applyGeneratedDraft(payload, rawText = '') {
  const validation = validateSkeletonPayload(rawText || JSON.stringify(payload, null, 2));
  saveDraft({
    subject: payload.subject || (draftState && draftState.subject) || selectedSubject,
    topic: payload.topic || (draftState && draftState.topic) || '',
    pageRange: payload.pageRange || (draftState && draftState.pageRange) || 'P1-P6',
    rawJson: rawText || JSON.stringify(payload, null, 2),
    rows: Array.isArray(payload.rows) ? payload.rows : [],
    examinerSummary: payload.examinerSummary || null,
    summaryRecs: Array.isArray(payload.summaryRecs) ? payload.summaryRecs : [],
    validation
  });
  activeSubTab = 'add';
}

export function openAddNotesSubTab() {
  activeSubTab = 'add';
}

export function getTopicsForSubject(data, subject) {
  const fromCoverage = (data.noteCoverage || []).filter((c) => c.subject === subject).map((c) => c.topic);
  const fromRows = (data.skeletonRows || []).filter((r) => r.subject === subject).map((r) => r.topic);
  return [...new Set([...fromCoverage, ...fromRows])];
}

export function validateSkeletonPayload(rawText) {
  const checks = [];
  let parsed = null;

  if (!rawText || !rawText.trim()) {
    return { checks: [{ level: 'warn', msg: 'Generate via Apps Script or paste JSON to preview & validate.' }], parsed: null };
  }

  try {
    const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    parsed = JSON.parse(cleaned);
    checks.push({ level: 'ok', msg: 'Valid JSON parsed.' });
  } catch (err) {
    return { checks: [{ level: 'err', msg: `Invalid JSON: ${err.message}` }], parsed: null };
  }

  const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
  if (rows.length === 0) {
    checks.push({ level: 'err', msg: 'Missing non-empty rows[] array.' });
  } else {
    checks.push({ level: 'ok', msg: `${rows.length} row(s) (${Math.ceil(rows.length / 5)} × 5Q-5A batches).` });
  }

  let overBlankCount = 0;
  let uncertainCount = 0;
  let badMbCount = 0;
  let badPyqOptLines = 0;
  const mbRegex = /^MB\(\d+\.\d+\)\s+\d+$/;

  for (const r of rows) {
    const q = String(r.question || '');
    const a = String(r.answer || '');
    const twist = String(r.pyqTwist || '');
    if ((q.match(/_{3,}/g) || []).length > 2) overBlankCount++;
    uncertainCount += ((q + ' ' + a).match(/\[\?\]/g) || []).length;
    if ((r.isMB || String(r.qNo || '').startsWith('MB(')) && !mbRegex.test(String(r.qNo || '').trim())) {
      badMbCount++;
    }
    if (twist.includes('PYQ Breakdown')) {
      const hasLines = /-\s*A\)/i.test(twist) && /-\s*B\)/i.test(twist) && /-\s*C\)/i.test(twist) && /-\s*D\)/i.test(twist);
      if (!hasLines) badPyqOptLines++;
    }
  }

  if (overBlankCount > 0) checks.push({ level: 'warn', msg: `${overBlankCount} row(s) exceed 2 ____ blanks.` });
  if (uncertainCount > 0) checks.push({ level: 'warn', msg: `${uncertainCount} [?] uncertain flag(s) to verify.` });
  if (badMbCount > 0) checks.push({ level: 'warn', msg: `${badMbCount} MB row(s) outside MB(pdf.q) n format.` });
  if (badPyqOptLines > 0) checks.push({ level: 'warn', msg: `${badPyqOptLines} PYQ Breakdown missing A–D lines.` });
  checks.push(parsed.examinerSummary ? { level: 'ok', msg: '⚡ Examiner Summary included.' } : { level: 'warn', msg: 'No examinerSummary included.' });

  return { checks, parsed };
}

export function renderTabSkeleton(container, ctx) {
  const draftMeta = getActiveDraftMeta();
  const hasDraft = Boolean(draftMeta && ((draftMeta.rows && draftMeta.rows.length > 0) || (draftMeta.rawJson && draftMeta.rawJson.trim())));

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Skeleton &amp; Docs</h1>
        <p class="page-subtitle">5Q→5A recall · PYQ intelligence · Add Notes</p>
      </div>
      ${hasDraft ? `<span class="count-chip accent">Draft ${draftMeta.hrsLeft}h</span>` : ''}
    </div>

    <!-- Clean 2-way sub-tab switcher -->
    <div class="segmented" role="tablist" aria-label="Skeleton workspace views">
      <button type="button" class="seg-btn ${activeSubTab === 'study' ? 'active' : ''}" data-subtab="study">Study (5Q→5A)</button>
      <button type="button" class="seg-btn ${activeSubTab === 'add' ? 'active' : ''}" data-subtab="add">Add Notes${hasDraft ? ' •' : ''}</button>
    </div>

    <div id="skel-subtab-body"></div>
  `;

  container.querySelectorAll('[data-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSubTab = btn.dataset.subtab;
      renderTabSkeleton(container, ctx);
    });
  });

  const bodyEl = container.querySelector('#skel-subtab-body');
  if (activeSubTab === 'add') {
    renderAddNotesSubTab(bodyEl, ctx, draftMeta);
  } else {
    renderStudySubTab(bodyEl, ctx);
  }
}

/* =========================== SUB-TAB 1: STUDY =========================== */
function renderStudySubTab(container, ctx) {
  const { state, onUpdateSkeletonRow, onMarkPyqStatus, onExportTopicDoc, onOpenSettings } = ctx;
  const data = state.data;

  const topics = getTopicsForSubject(data, selectedSubject);
  if (topics.length > 0 && !topics.includes(selectedTopic)) {
    selectedTopic = topics[0];
  }

  const coverage = (data.noteCoverage || []).find(
    (c) => c.subject === selectedSubject && c.topic === selectedTopic
  );

  // Smart PYQ & Coverage summary from PYQ_SUMMARY (read-only)
  const pyqSum = (data.pyqSummary || {})[selectedSubject] || null;
  const topicRows = (data.skeletonRows || []).filter(
    (r) => r.subject === selectedSubject && r.topic === selectedTopic
  );
  const coreRows = topicRows.filter((r) => !r.isMB && !String(r.qNo).startsWith('MB('));
  const mbRows = topicRows.filter((r) => r.isMB || String(r.qNo).startsWith('MB('));
  const allTopicRows = [...coreRows, ...mbRows];

  // Filter chips (including Mistake/Trap filters: Concept / Recall / Trap)
  let orderedRows = allTopicRows;
  if (activeFilter === 'reserve') {
    orderedRows = allTopicRows.filter((r) => r.reserveTag === 'yellow' || r.reserveTag === 'red');
  } else if (activeFilter === 'mb') {
    orderedRows = allTopicRows.filter((r) => r.isMB || String(r.qNo).startsWith('MB('));
  } else if (activeFilter === 'hy') {
    orderedRows = allTopicRows.filter((r) => (r.badges || '').includes('🔥'));
  } else if (['Concept', 'Recall', 'Trap'].includes(activeFilter)) {
    orderedRows = allTopicRows.filter((r) => String(r.missType || '').toLowerCase() === activeFilter.toLowerCase());
  }

  const batches = [];
  for (let i = 0; i < orderedRows.length; i += 5) batches.push(orderedRows.slice(i, i + 5));

  const summary = (data.examinerSummaries || {})[`${selectedSubject}::${selectedTopic}`];

  // Linked PYQ filtering: ONLY render cards that have actual stem text (hide empty placeholder shells!)
  const subjectPyqs = (data.pyqHits || []).filter((p) => p.subject === selectedSubject);
  const renderablePyqs = subjectPyqs.filter((p) => {
    const hasStem = Boolean(String(p.stem || '').trim());
    const hasQ = Boolean(p.qNo && p.qNo !== 'NONE');
    return hasStem && hasQ && p.readyState === 'READY';
  });
  const emptyPendingInArray = subjectPyqs.length - renderablePyqs.length;
  const placeholderFromServer = pyqSum?.pendingPlaceholders || 0;
  const totalPendingCompact = emptyPendingInArray + placeholderFromServer;

  const yellowCount = allTopicRows.filter((r) => r.reserveTag === 'yellow').length;
  const redCount = allTopicRows.filter((r) => r.reserveTag === 'red').length;
  const conceptCount = allTopicRows.filter((r) => r.missType === 'Concept').length;
  const recallCount = allTopicRows.filter((r) => r.missType === 'Recall').length;
  const trapCount = allTopicRows.filter((r) => r.missType === 'Trap').length;

  const docUrl = coverage?.docUrl || WORKSPACE_CONFIG.driveFolderUrl;
  const hasDedicatedDoc = Boolean(coverage?.docId || coverage?.docUrl);

  container.innerHTML = `
    <!-- Subject -> Topic selector -->
    <div class="filter-bar">
      <select id="skel-subject-select" aria-label="Select Subject">
        ${SUBJECT_CODES.map((s) => `<option value="${s}" ${s === selectedSubject ? 'selected' : ''}>${s}</option>`).join('')}
      </select>
      <select id="skel-topic-select" aria-label="Select Topic" ${topics.length === 0 ? 'disabled' : ''}>
        ${topics.length === 0
          ? `<option value="">No topics synced yet</option>`
          : topics.map((t) => `<option value="${escapeHtml(t)}" ${t === selectedTopic ? 'selected' : ''}>${escapeHtml(t.replace(/_/g, ' '))}</option>`).join('')}
      </select>
    </div>

    <!-- Compact PYQ Coverage % Card (with toggleable All Subjects % table) -->
    ${(() => {
      const subjectStats = data.tracker?.subjectStats || {};
      const subjCovRows = (data.noteCoverage || []).filter((c) => c.subject === selectedSubject);
      const hasAnyData = Boolean(pyqSum || subjCovRows.length > 0);
      const eraTotal = pyqSum?.era2017Total || 0;
      const eraCov = pyqSum?.era2017Covered || 0;
      const eraPct = eraTotal > 0 ? `${Math.round((eraCov / eraTotal) * 100)}%` : (pyqSum?.vvvPct || '—');
      const vvvFallback = eraTotal === 0 && pyqSum?.vvvTotal > 0
        ? `${pyqSum.vvvCovered}/${pyqSum.vvvTotal} VVV`
        : `${eraCov}/${eraTotal}`;
      const covPctVal = pyqSum ? (pyqSum.coveragePct || '0.0%') : (subjCovRows.length > 0 ? 'Partial' : null);

      return `
        <div class="card card-tight pyq-cov-card">
          <div class="pyq-cov-head">
            <span class="section-title" style="margin:0;font-size:11.5px;">PYQ Coverage % · ${escapeHtml(selectedSubject)}</span>
            <button type="button" class="btn btn-sm btn-ghost pyq-cov-toggle" id="btn-toggle-all-subj-pyq">
              All Subjects % ${showAllSubjectsPyqTable ? '▴' : '▾'}
            </button>
          </div>
          ${hasAnyData ? `
            <div class="intel-strip" style="margin-bottom:0;margin-top:8px;">
              <div class="intel-cell">
                <span class="intel-lbl">Covered</span>
                <strong class="mono text-success">${escapeHtml(covPctVal || '0.0%')}</strong>
                <span class="intel-sub mono">${pyqSum ? `${pyqSum.covered}/${pyqSum.total}` : `${subjCovRows.length} topic`}</span>
              </div>
              <div class="intel-cell">
                <span class="intel-lbl">2017+ Era</span>
                <strong class="mono text-accent">${escapeHtml(eraTotal > 0 ? eraPct : '0%')}</strong>
                <span class="intel-sub mono">${escapeHtml(vvvFallback)}</span>
              </div>
              <div class="intel-cell">
                <span class="intel-lbl">Uncovered</span>
                <strong class="mono text-danger">${pyqSum ? pyqSum.notYet : '—'}</strong>
                <span class="intel-sub">rev. audit</span>
              </div>
            </div>
          ` : `
            <div class="small muted" style="margin-top:7px;">Pending Sheet sync</div>
          `}

          ${showAllSubjectsPyqTable ? `
            <div class="subj-matrix-wrap">
              <table class="subj-matrix-table">
                <thead>
                  <tr>
                    <th>Subj</th>
                    <th class="num">Cov h</th>
                    <th class="num">Left h</th>
                    <th class="num">PYQ %</th>
                  </tr>
                </thead>
                <tbody>
                  ${SUBJECT_CODES.map((code) => {
                    const st = subjectStats[code] || Object.values(subjectStats).find((x) => String(x.subject || '').toUpperCase() === code.toUpperCase()) || null;
                    const ps = (data.pyqSummary || {})[code] || null;
                    const covH = st ? Number(st.watchedHrs).toFixed(1) : '—';
                    const leftH = st ? Number(st.leftHrs).toFixed(1) : '—';
                    const pPct = ps ? (ps.coveragePct || '0.0%') : '—';
                    const isActive = code === selectedSubject;
                    return `
                      <tr class="${isActive ? 'active-row' : ''}">
                        <td><strong>${escapeHtml(code)}</strong></td>
                        <td class="num mono">${covH}</td>
                        <td class="num mono">${leftH}</td>
                        <td class="num mono ${ps && ps.covered > 0 ? 'text-success' : 'muted'}">${escapeHtml(pPct)}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : ''}
        </div>
      `;
    })()}

    ${topics.length > 0 ? `
      <!-- Topic Action Bar -->
      <div class="topic-action-bar">
        <div class="topic-meta-line">
          <span>
            <strong class="mono">${escapeHtml(selectedSubject)}_${escapeHtml(selectedTopic)}</strong>
            ${coverage ? `· ${escapeHtml(coverage.notesPages)} · ${coverage.totalQs}Q` : ''}
          </span>
          <span class="tag-pill ${coverage?.syncStatus === 'Synced' ? 'done' : 'late'}">${escapeHtml(coverage?.deltaScanStatus || coverage?.syncStatus || 'Local')}</span>
        </div>
        <a href="${escapeHtml(docUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-info">
          ${hasDedicatedDoc ? 'Open Google Doc' : 'Open Drive'}
        </a>
        <button type="button" class="btn btn-sm" id="btn-dl-pdf">PDF</button>
        <button type="button" class="btn btn-sm" id="btn-dl-docx">DOCX</button>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-dl-html">Offline Copy</button>
      </div>

      <!-- Filter chips incl. Mistake/Trap filters -->
      <div class="chip-scroll" role="tablist" aria-label="Filter Skeleton cards">
        <button type="button" class="filter-chip ${activeFilter === 'all' ? 'active' : ''}" data-filter="all">All (${allTopicRows.length})</button>
        <button type="button" class="filter-chip ${activeFilter === 'reserve' ? 'active' : ''}" data-filter="reserve">🟡/🔴 (${yellowCount + redCount})</button>
        <button type="button" class="filter-chip ${activeFilter === 'mb' ? 'active' : ''}" data-filter="mb">MB (${mbRows.length})</button>
        <button type="button" class="filter-chip ${activeFilter === 'hy' ? 'active' : ''}" data-filter="hy">🔥 HY</button>
        <button type="button" class="filter-chip ${activeFilter === 'Concept' ? 'active' : ''}" data-filter="Concept">Concept (${conceptCount})</button>
        <button type="button" class="filter-chip ${activeFilter === 'Recall' ? 'active' : ''}" data-filter="Recall">Recall (${recallCount})</button>
        <button type="button" class="filter-chip ${activeFilter === 'Trap' ? 'active' : ''}" data-filter="Trap">Trap (${trapCount})</button>
      </div>

      <details class="card card-tight" style="margin-bottom:12px;">
        <summary class="small fw-600 secondary" style="cursor:pointer;">Badge Legend &amp; Reserve Rules</summary>
        <div style="display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:8px;font-size:12px;">
          ${BADGE_LEGEND.map((b) => `<span>${b.emoji} ${escapeHtml(b.label)}</span>`).join('')}
        </div>
        <div class="small muted" style="margin-top:7px;">
          🟡 = 3d recall · 🔴 = 1d recall · Path: <span class="mono">${escapeHtml(buildDriveDocPath(selectedSubject, selectedTopic))}</span>
        </div>
      </details>

      <!-- Strict 5Q-5A Batches -->
      ${batches.length === 0 ? `
        <div class="card empty-state">No cards match "${escapeHtml(activeFilter)}" in this topic.</div>
      ` : batches.map((batch, bIdx) => {
        const bKey = `${selectedSubject}::${selectedTopic}::${activeFilter}::${bIdx}`;
        const isBatchOpen = revealedBatches.has(bKey);
        return `
          <div class="batch-block">
            <div class="batch-header">
              <span class="batch-label">Batch ${bIdx + 1} · ${batch.length}Q → ${batch.length}A</span>
              <button type="button" class="btn btn-sm ${isBatchOpen ? 'btn-ghost' : 'btn-primary'}" data-toggle-batch="${escapeHtml(bKey)}">
                ${isBatchOpen ? `Hide ${batch.length}A` : `Reveal ${batch.length}A`}
              </button>
            </div>
            ${batch.map((r, qIdx) => renderInteractiveQaCard(r, bIdx * 5 + qIdx + 1, isBatchOpen, revealedSingle.has(rowKey(r)), false)).join('')}
            ${isBatchOpen ? `
              <div class="batch-divider">Batch ${bIdx + 1} Answers (${batch.length}A)</div>
              ${batch.map((r) => `
                <div class="qa-card ${r.isMB ? 'is-mb' : ''}" style="background:var(--surface-sunken);">
                  <div class="qa-head">
                    <span class="qa-id"><strong>${escapeHtml(r.qNo)}</strong> <span class="muted">${escapeHtml(r.page)}</span></span>
                    <span class="qa-badges">${escapeHtml(r.badges && r.badges !== '—' ? r.badges : '')}</span>
                  </div>
                  <div class="qa-text">${mdBoldToHtml(r.answer)}</div>
                  ${r.pyqTwist && r.pyqTwist !== '—' ? `<div class="qa-twist">${mdBoldToHtml(r.pyqTwist)}</div>` : ''}
                </div>
              `).join('')}
            ` : ''}
          </div>
        `;
      }).join('')}

      <!-- ⚡ 1-Page Examiner Summary -->
      ${summary ? `
        <section class="summary-box" aria-label="1-Page Examiner Summary">
          <h2 class="summary-title">⚡ 1-Page Examiner Summary <span class="tag-pill late">2017+ First</span></h2>
          <h3 class="summary-sub">Must-Lock Concepts</h3>
          <ul class="summary-list">${(summary.mustLock || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
          <h3 class="summary-sub">Confusion Pairs &amp; Traps</h3>
          <ul class="summary-list">${(summary.traps || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
          <h3 class="summary-sub">Buzzwords → 5-Sec Pick Rule + Flip-Word</h3>
          ${(summary.buzzwords || []).map((b) => `
            <div class="flip-rule">
              <span class="bw">${escapeHtml(b.buzzword)}</span> → Pick <span class="pick">${escapeHtml(b.pick)}</span>
              | Wrong opt <strong>${escapeHtml(b.wrongOpt)}</strong> would need <span class="flip">"${escapeHtml(b.flipWord)}"</span>
            </div>
          `).join('')}
          <h3 class="summary-sub">Recent Patterns (2017+ First)</h3>
          <ul class="summary-list">${(summary.recent2017Plus || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
        </section>
      ` : ''}

      <!-- FIXED LINKED PYQ & MB HITS (no blank A/B/C/D placeholder shells!) -->
      <section class="section" style="margin-top:20px;">
        <div class="section-header">
          <h2 class="section-title">Linked PYQ &amp; MB Hits</h2>
          <span class="count-chip success">${renderablePyqs.length} READY</span>
        </div>

        ${renderablePyqs.length > 0 ? `
          <div class="lane-list">
            ${renderablePyqs.map((p) => renderPyqCard(p)).join('')}
          </div>
        ` : `
          <div class="card card-tight small muted">No enriched PYQ hit cards for ${escapeHtml(selectedSubject)} yet — run Pull Live after indexing PYQ_HITS + PYQ_INDEX matches.</div>
        `}

        ${totalPendingCompact > 0 ? `
          <div class="compact-pending-bar">
            <span><strong>${totalPendingCompact} pending</strong> — topic not covered yet</span>
            ${pyqSum ? `<span class="xsmall muted">Reverse audit: ${pyqSum.notYet} uncovered in PYQ_INDEX</span>` : ''}
          </div>
        ` : ''}
      </section>
    ` : `
      <div class="card empty-state">
        <p style="margin:0 0 10px;">No Skeleton topics cached for <strong>${escapeHtml(selectedSubject)}</strong> yet.</p>
        <div class="btn-row" style="justify-content:center;">
          <button type="button" class="btn btn-sm btn-primary" id="btn-jump-add-notes">Add Notes</button>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-empty-settings">Settings</button>
        </div>
      </div>
    `}
  `;

  // Bindings
  container.querySelector('#skel-subject-select').addEventListener('change', (e) => {
    selectedSubject = e.target.value;
    const nextTopics = getTopicsForSubject(data, selectedSubject);
    selectedTopic = nextTopics[0] || '';
    revealedBatches.clear();
    revealedSingle.clear();
    renderTabSkeleton(container.parentElement, ctx);
  });

  const topicSel = container.querySelector('#skel-topic-select');
  if (topicSel) {
    topicSel.addEventListener('change', (e) => {
      selectedTopic = e.target.value;
      revealedBatches.clear();
      revealedSingle.clear();
      renderTabSkeleton(container.parentElement, ctx);
    });
  }

  const allSubjBtn = container.querySelector('#btn-toggle-all-subj-pyq');
  if (allSubjBtn) {
    allSubjBtn.addEventListener('click', () => {
      showAllSubjectsPyqTable = !showAllSubjectsPyqTable;
      renderTabSkeleton(container.parentElement, ctx);
    });
  }

  container.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      renderTabSkeleton(container.parentElement, ctx);
    });
  });

  container.querySelectorAll('[data-toggle-batch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.toggleBatch;
      if (revealedBatches.has(k)) revealedBatches.delete(k);
      else revealedBatches.add(k);
      renderTabSkeleton(container.parentElement, ctx);
    });
  });

  container.querySelectorAll('[data-reveal-single]').forEach((el) => {
    const toggle = () => {
      const k = el.dataset.revealSingle;
      if (revealedSingle.has(k)) revealedSingle.delete(k);
      else revealedSingle.add(k);
      renderTabSkeleton(container.parentElement, ctx);
    };
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });

  container.querySelectorAll('[data-reserve-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [rk, tag] = btn.dataset.reserveTag.split('::');
      const row = orderedRows.find((r) => rowKey(r) === rk);
      if (!row) return;
      onUpdateSkeletonRow(row, { reserveTag: row.reserveTag === tag ? '' : tag });
    });
  });

  container.querySelectorAll('[data-mark-reviewed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rk = btn.dataset.markReviewed;
      const row = orderedRows.find((r) => rowKey(r) === rk);
      if (!row) return;
      onUpdateSkeletonRow(row, { revisionStatus: row.revisionStatus === 'Reviewed' ? 'Not Started' : 'Reviewed' });
    });
  });

  container.querySelectorAll('[data-miss-type]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const rk = sel.dataset.missType;
      const row = orderedRows.find((r) => rowKey(r) === rk);
      if (!row) return;
      onUpdateSkeletonRow(row, { missType: sel.value });
    });
  });

  container.querySelectorAll('[data-pyq-opt]').forEach((el) => {
    el.addEventListener('click', () => {
      const [ck, opt] = el.dataset.pyqOpt.split('::');
      pickedPyqOpt[ck] = opt;
      revealedPyqs.add(ck);
      renderTabSkeleton(container.parentElement, ctx);
    });
  });

  container.querySelectorAll('[data-pyq-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [ck, status] = btn.dataset.pyqStatus.split('::');
      onMarkPyqStatus(ck, status);
    });
  });

  const dlPdf = container.querySelector('#btn-dl-pdf');
  const dlDocx = container.querySelector('#btn-dl-docx');
  const dlHtml = container.querySelector('#btn-dl-html');
  if (dlPdf) dlPdf.addEventListener('click', () => onExportTopicDoc(selectedSubject, selectedTopic, 'pdf'));
  if (dlDocx) dlDocx.addEventListener('click', () => onExportTopicDoc(selectedSubject, selectedTopic, 'docx'));
  if (dlHtml) dlHtml.addEventListener('click', () => onExportTopicDoc(selectedSubject, selectedTopic, 'html'));

  const jumpAdd = container.querySelector('#btn-jump-add-notes');
  if (jumpAdd) jumpAdd.addEventListener('click', () => {
    activeSubTab = 'add';
    renderTabSkeleton(container.parentElement, ctx);
  });

  const emptySettingsBtn = container.querySelector('#btn-empty-settings');
  if (emptySettingsBtn) emptySettingsBtn.addEventListener('click', onOpenSettings);
}

/* =========================== SUB-TAB 2: ADD NOTES =========================== */
function renderAddNotesSubTab(container, ctx, draftMeta) {
  const {
    state, onGenerateViaServer, onQueueSkeletonUpload,
    onPreviewDiff, onCopyPrompt, onToast
  } = ctx;

  // Initialize draft subject & suggested page range if no draft yet
  if (!draftState) {
    const sug = suggestNextPageRange(state.data.noteCoverage, selectedSubject);
    draftState = {
      subject: selectedSubject,
      topic: '',
      pageRange: sug.suggested,
      rawJson: '',
      rows: [],
      examinerSummary: null,
      summaryRecs: [],
      validation: null,
      updatedAt: null
    };
  }

  const covInfo = suggestNextPageRange(state.data.noteCoverage, draftState.subject);
  const drivePath = buildDriveDocPath(draftState.subject, draftState.topic || 'New_Topic');
  const hasPreviewRows = Array.isArray(draftState.rows) && draftState.rows.length > 0;
  const previewBatches = [];
  if (hasPreviewRows) {
    for (let i = 0; i < draftState.rows.length; i += 5) {
      previewBatches.push(draftState.rows.slice(i, i + 5));
    }
  }
  const isDry = state.settings.dryRun;

  container.innerHTML = `
    ${draftMeta && (hasPreviewRows || draftState.rawJson) ? `
      <div class="banner dry" style="align-items:center;">
        <span class="banner-icon">💾</span>
        <div class="banner-body"><strong>Draft saved</strong> — expires in <strong>${draftMeta.hrsLeft}h</strong> (auto-clears after 24h idle).</div>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-discard-draft" style="min-height:28px;padding:3px 8px;">Discard</button>
      </div>
    ` : ''}

    <div class="card section">
      <div class="form-grid" style="margin-bottom:8px;">
        <div class="field">
          <label for="up-subject">Subject Code</label>
          <select id="up-subject">
            ${SUBJECT_CODES.map((s) => `<option value="${s}" ${s === draftState.subject ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="up-pages">Page Range</label>
          <input id="up-pages" type="text" value="${escapeHtml(draftState.pageRange)}" placeholder="${escapeHtml(covInfo.suggested)}">
        </div>
        <div class="form-full covered-hint" id="up-covered-hint">
          ${covInfo.maxPage > 0
            ? `Covered up to page <strong>${covInfo.maxPage}</strong> · Suggested next: <strong class="mono">${escapeHtml(covInfo.suggested)}</strong>`
            : `No pages logged in NOTE_COVERAGE yet · Suggested start: <strong class="mono">${escapeHtml(covInfo.suggested)}</strong>`}
        </div>
        <div class="field form-full">
          <label for="up-topic">Topic Name (1 Google Doc per Topic)</label>
          <input id="up-topic" type="text" value="${escapeHtml(draftState.topic)}" placeholder="e.g. Growth_and_Development">
        </div>
      </div>

      <div class="drive-path" id="up-drive-path">${escapeHtml(drivePath)}</div>

      <input type="file" id="note-file-input" accept="image/jpeg,image/png,image/webp,application/pdf" multiple hidden>
      <div class="dropzone" id="note-dropzone" role="button" tabindex="0">
        <div class="fw-600">Tap to add 5–8 note pages (JPG / PNG / PDF)</div>
        <div class="xsmall muted" style="margin-top:3px;">Upserts in place by Topic + Page + Q_No · No Markor auto-import</div>
      </div>

      ${uploadFiles.length > 0 ? `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <span class="small ${uploadFiles.length > 8 ? 'text-danger fw-600' : 'secondary'}">
            ${uploadFiles.length} file${uploadFiles.length === 1 ? '' : 's'} attached ${uploadFiles.length > 8 ? '(split into 5–8 page batch!)' : ''}
          </span>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-clear-files">Clear</button>
        </div>
        <div class="thumb-grid">
          ${uploadFiles.map((f, idx) => `
            <div class="thumb-item">
              ${f.previewUrl ? `<img src="${f.previewUrl}" alt="${escapeHtml(f.name)}">` : `<span class="xsmall">${escapeHtml(f.name)}</span>`}
              <button type="button" class="thumb-remove" data-rm-file="${idx}" aria-label="Remove file">×</button>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="btn-row" style="margin-top:10px;">
        <button type="button" class="btn btn-sm" id="btn-copy-prompt" style="flex:1;">Copy Exact Prompt</button>
        <button type="button" class="btn btn-sm btn-primary" id="btn-ai-gen" style="flex:1;">Generate via Apps Script</button>
      </div>

      <div class="divider"></div>

      <!-- Manual JSON paste hidden behind Advanced toggle -->
      <button type="button" class="btn btn-sm btn-ghost btn-block" id="btn-toggle-adv-json">
        ${showAdvancedJson ? 'Hide Advanced / Manual Paste ▴' : 'Advanced / Manual Paste ▾'}
      </button>

      ${showAdvancedJson ? `
        <div style="margin-top:10px;">
          <div class="field">
            <label for="skel-json-input">Paste Skeleton JSON (auto-saved 24h)</label>
            <textarea id="skel-json-input" class="mono-area" placeholder='Paste JSON from Gemini app or Apps Script here…'>${escapeHtml(draftState.rawJson || '')}</textarea>
          </div>
          <div class="btn-row" style="margin-top:8px;">
            <button type="button" class="btn btn-sm" id="btn-load-sample-json">Load Sample</button>
            <button type="button" class="btn btn-sm btn-info" style="margin-left:auto;" id="btn-parse-preview">Parse &amp; Preview</button>
          </div>
        </div>
      ` : ''}

      ${draftState.validation ? `
        <div class="rule-check-list" style="margin-top:9px;">
          ${draftState.validation.checks.map((c) => `
            <div class="rule-check ${c.level}">
              <span>${c.level === 'ok' ? '✓' : c.level === 'err' ? '✕' : '⚠'}</span>
              <span>${escapeHtml(c.msg)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="xsmall muted" style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);">
        <strong>Termux note:</strong> Keep heavy batch PDF chunking in <code>run_mixed_bags.py</code> / <code>indexer.py</code>.
      </div>
    </div>

    <!-- Exact 5Q-5A Hide/View Card Preview BEFORE pushing -->
    ${hasPreviewRows ? `
      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Draft Preview (Before Push)</h2>
          <span class="count-chip accent">${draftState.rows.length}Q · ${previewBatches.length} batch</span>
        </div>

        ${previewBatches.map((batch, bIdx) => {
          const bKey = `DRAFT::${bIdx}`;
          const isBatchOpen = draftRevealedBatches.has(bKey);
          return `
            <div class="batch-block">
              <div class="batch-header">
                <span class="batch-label">Preview Batch ${bIdx + 1} · ${batch.length}Q → ${batch.length}A</span>
                <button type="button" class="btn btn-sm ${isBatchOpen ? 'btn-ghost' : 'btn-primary'}" data-draft-batch="${bKey}">
                  ${isBatchOpen ? `Hide ${batch.length}A` : `Reveal ${batch.length}A`}
                </button>
              </div>
              ${batch.map((r, qIdx) => renderInteractiveQaCard(r, bIdx * 5 + qIdx + 1, isBatchOpen, draftRevealedSingle.has(`D|${bIdx}|${qIdx}`), true, `D|${bIdx}|${qIdx}`)).join('')}
              ${isBatchOpen ? `
                <div class="batch-divider">Preview Batch ${bIdx + 1} Answers</div>
                ${batch.map((r) => `
                  <div class="qa-card ${r.isMB ? 'is-mb' : ''}" style="background:var(--surface-sunken);">
                    <div class="qa-head">
                      <span class="qa-id"><strong>${escapeHtml(r.qNo)}</strong> <span class="muted">${escapeHtml(r.page)}</span></span>
                      <span class="qa-badges">${escapeHtml(r.badges && r.badges !== '—' ? r.badges : '')}</span>
                    </div>
                    <div class="qa-text">${mdBoldToHtml(r.answer)}</div>
                    ${r.pyqTwist && r.pyqTwist !== '—' ? `<div class="qa-twist">${mdBoldToHtml(r.pyqTwist)}</div>` : ''}
                  </div>
                `).join('')}
              ` : ''}
            </div>
          `;
        }).join('')}

        <!-- Clear Two-Step Push Flow -->
        <div class="card card-tight" style="border-color:${isDry ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.4)'};">
          <div class="small muted" style="margin-bottom:8px;">
            ${isDry
              ? '<strong>Step 1 (Dry-Run ON):</strong> Preview the exact Sheet & Drive Doc diff safely with zero live writes.'
              : '<strong>Step 2 (LIVE Mode ON):</strong> Commit these reviewed rows to Skeleton Master + Topic Google Doc.'}
          </div>
          <button type="button" class="btn btn-block ${isDry ? 'btn-primary' : 'btn-success'}" id="btn-two-step-push">
            ${isDry ? 'Preview Sync (No writes)' : 'Push to Sheet & Drive'}
          </button>
        </div>
      </section>
    ` : ''}
  `;

  // Bindings
  const discardBtn = container.querySelector('#btn-discard-draft');
  if (discardBtn) discardBtn.addEventListener('click', () => {
    clearDraft();
    onToast('Draft cleared.', 'info');
    renderTabSkeleton(container.parentElement, ctx);
  });

  const upSub = container.querySelector('#up-subject');
  const upPages = container.querySelector('#up-pages');
  const upTopic = container.querySelector('#up-topic');
  const pathEl = container.querySelector('#up-drive-path');
  const hintEl = container.querySelector('#up-covered-hint');

  upSub.addEventListener('change', () => {
    const newSubj = upSub.value;
    const nextCov = suggestNextPageRange(state.data.noteCoverage, newSubj);
    saveDraft({ subject: newSubj, pageRange: nextCov.suggested });
    upPages.value = nextCov.suggested;
    pathEl.textContent = buildDriveDocPath(newSubj, draftState.topic || 'New_Topic');
    hintEl.innerHTML = nextCov.maxPage > 0
      ? `Covered up to page <strong>${nextCov.maxPage}</strong> · Suggested next: <strong class="mono">${escapeHtml(nextCov.suggested)}</strong>`
      : `No pages logged in NOTE_COVERAGE yet · Suggested start: <strong class="mono">${escapeHtml(nextCov.suggested)}</strong>`;
  });

  upPages.addEventListener('input', () => saveDraft({ pageRange: upPages.value }));
  upTopic.addEventListener('input', () => {
    saveDraft({ topic: upTopic.value });
    pathEl.textContent = buildDriveDocPath(draftState.subject, upTopic.value || 'New_Topic');
  });

  const fileInput = container.querySelector('#note-file-input');
  const dropzone = container.querySelector('#note-dropzone');
  const handleFiles = (fileList) => {
    for (const f of fileList) {
      const previewUrl = f.type.startsWith('image/') ? URL.createObjectURL(f) : '';
      uploadFiles.push({ name: f.name, size: f.size, type: f.type, fileObj: f, previewUrl });
    }
    if (uploadFiles.length > 8) onToast('More than 8 pages attached — split into 5–8 page batches.', 'warn');
    renderTabSkeleton(container.parentElement, ctx);
  };
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); handleFiles(e.dataTransfer.files); });

  const clearFilesBtn = container.querySelector('#btn-clear-files');
  if (clearFilesBtn) clearFilesBtn.addEventListener('click', () => {
    uploadFiles.forEach((f) => { if (f.previewUrl) URL.revokeObjectURL(f.previewUrl); });
    uploadFiles = [];
    renderTabSkeleton(container.parentElement, ctx);
  });

  container.querySelectorAll('[data-rm-file]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rem = uploadFiles.splice(Number(btn.dataset.rmFile), 1)[0];
      if (rem?.previewUrl) URL.revokeObjectURL(rem.previewUrl);
      renderTabSkeleton(container.parentElement, ctx);
    });
  });

  container.querySelector('#btn-copy-prompt').addEventListener('click', () => {
    onCopyPrompt(buildSkeletonPrompt(draftState.subject, draftState.topic || 'New_Topic', draftState.pageRange));
  });

  container.querySelector('#btn-ai-gen').addEventListener('click', () => {
    onGenerateViaServer({
      subject: draftState.subject,
      topic: draftState.topic || 'New_Topic',
      pageRange: draftState.pageRange,
      files: uploadFiles
    });
  });

  container.querySelector('#btn-toggle-adv-json').addEventListener('click', () => {
    showAdvancedJson = !showAdvancedJson;
    renderTabSkeleton(container.parentElement, ctx);
  });

  const jsonInput = container.querySelector('#skel-json-input');
  if (jsonInput) {
    jsonInput.addEventListener('input', () => saveDraft({ rawJson: jsonInput.value }));
  }

  const loadSampleBtn = container.querySelector('#btn-load-sample-json');
  if (loadSampleBtn) {
    loadSampleBtn.addEventListener('click', () => {
      const nextPg = covInfo.maxPage + 1;
      const sample = {
        subject: draftState.subject,
        topic: draftState.topic || 'Removable_Appliances',
        pageRange: draftState.pageRange,
        rows: [
          {
            page: `P${nextPg}`,
            qNo: `${nextPg}.1`,
            badges: '🔥📌[2024]',
            question: 'In **removable appliances**, the **Adams clasp** uses ____ mm hard SS wire for molars.',
            answer: '**0.7 mm** (22 gauge) round SS wire for molars; **0.6 mm** for premolars.',
            pyqTwist: '📌 PYQ Breakdown (2024):\n- A) 0.5 mm — too flexible\n- B) 0.6 mm — premolars\n- C) **0.7 mm** — molar Adams clasp\n- D) 0.9 mm — labial bow',
            pyqYears: '2024',
            isMB: false
          },
          {
            page: `P${nextPg}`,
            qNo: 'MB(2.04) 1',
            badges: '⚠️📌[MB2.04]',
            question: 'Angle of **Adams clasp arrowhead** to the long axis of the molar is ____°.',
            answer: '**45°** engaging mesiobuccal & distobuccal undercuts.',
            pyqTwist: 'Trap: Bridge stands **2 mm** away from buccal surface.',
            pyqYears: 'MB2.04',
            isMB: true
          }
        ],
        examinerSummary: {
          mustLock: ['Adams clasp = **0.7 mm SS wire** (molars), arrowhead at **45°**.'],
          traps: ['0.6 mm for premolars vs 0.7 mm for permanent molars.'],
          buzzwords: [{ buzzword: '45° arrowhead', pick: 'Adams clasp', wrongOpt: 'C-clasp', flipWord: 'single undercut' }],
          recent2017Plus: ['2024: Adams clasp wire gauge.']
        }
      };
      applyGeneratedDraft(sample, JSON.stringify(sample, null, 2));
      renderTabSkeleton(container.parentElement, ctx);
    });
  }

  const parseBtn = container.querySelector('#btn-parse-preview');
  if (parseBtn) {
    parseBtn.addEventListener('click', () => {
      const val = validateSkeletonPayload(draftState.rawJson);
      if (!val.parsed) {
        saveDraft({ validation: val });
        onToast('Fix JSON error before previewing.', 'error');
      } else {
        applyGeneratedDraft(val.parsed, draftState.rawJson);
        onToast(`Preview ready (${val.parsed.rows.length} rows) — saved for 24h.`, 'success');
      }
      renderTabSkeleton(container.parentElement, ctx);
    });
  }

  // Draft hide/view 5Q-5A bindings
  container.querySelectorAll('[data-draft-batch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.draftBatch;
      if (draftRevealedBatches.has(k)) draftRevealedBatches.delete(k);
      else draftRevealedBatches.add(k);
      renderTabSkeleton(container.parentElement, ctx);
    });
  });

  container.querySelectorAll('[data-draft-single]').forEach((el) => {
    const toggle = () => {
      const k = el.dataset.draftSingle;
      if (draftRevealedSingle.has(k)) draftRevealedSingle.delete(k);
      else draftRevealedSingle.add(k);
      renderTabSkeleton(container.parentElement, ctx);
    };
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });

  container.querySelectorAll('[data-draft-reserve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [idxStr, tag] = btn.dataset.draftReserve.split('::');
      const idx = Number(idxStr);
      const next = [...draftState.rows];
      next[idx] = { ...next[idx], reserveTag: next[idx].reserveTag === tag ? '' : tag };
      saveDraft({ rows: next });
      renderTabSkeleton(container.parentElement, ctx);
    });
  });

  container.querySelectorAll('[data-draft-miss]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const idx = Number(sel.dataset.draftMiss);
      const next = [...draftState.rows];
      next[idx] = { ...next[idx], missType: sel.value };
      saveDraft({ rows: next });
    });
  });

  container.querySelectorAll('[data-draft-rev]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.draftRev);
      const next = [...draftState.rows];
      next[idx] = { ...next[idx], revisionStatus: next[idx].revisionStatus === 'Reviewed' ? 'Not Started' : 'Reviewed' };
      saveDraft({ rows: next });
      renderTabSkeleton(container.parentElement, ctx);
    });
  });

  // Two-step Push button
  const pushBtn = container.querySelector('#btn-two-step-push');
  if (pushBtn) {
    pushBtn.addEventListener('click', async () => {
      const payload = {
        subject: draftState.subject,
        topic: draftState.topic || 'New_Topic',
        pageRange: draftState.pageRange,
        rows: draftState.rows,
        examinerSummary: draftState.examinerSummary || null,
        summaryRecs: draftState.summaryRecs || []
      };
      if (isDry) {
        await onQueueSkeletonUpload(payload, { dryPreviewOnly: true });
        onPreviewDiff();
      } else {
        const ok = window.confirm(`Push ${draftState.rows.length} rows to Skeleton Master (${draftState.subject}) & Google Doc "${draftState.subject}_${draftState.topic || 'New_Topic'}"?`);
        if (!ok) return;
        await onQueueSkeletonUpload(payload, { dryPreviewOnly: false });
        clearDraft();
        activeSubTab = 'study';
        selectedSubject = payload.subject;
        renderTabSkeleton(container.parentElement, ctx);
      }
    });
  }
}

function renderInteractiveQaCard(r, num, isBatchOpen, isSingleOpen, isDraft, draftKey = '') {
  const isMB = r.isMB || String(r.qNo).startsWith('MB(');
  const rk = isDraft ? draftKey : rowKey(r);
  const revealAttr = isDraft ? `data-draft-single="${escapeHtml(draftKey)}"` : `data-reveal-single="${escapeHtml(rk)}"`;
  const rowIndex = num - 1;

  return `
    <article class="qa-card ${isMB ? 'is-mb' : ''} ${r.reserveTag === 'yellow' ? 'flag-yellow' : r.reserveTag === 'red' ? 'flag-red' : ''}">
      <div class="qa-head">
        <span class="qa-id">
          <span>Q${num} · ${escapeHtml(r.qNo)}</span>
          <span class="muted">${escapeHtml(r.page)}</span>
          ${isMB ? `<span class="tag-pill mb">MB</span>` : ''}
        </span>
        <span class="qa-badges">${escapeHtml(r.badges && r.badges !== '—' ? r.badges : '')}</span>
      </div>
      <div class="qa-text">${mdBoldToHtml(r.question)}</div>
      ${!isBatchOpen && !isSingleOpen ? `
        <div class="answer-mask" ${revealAttr} role="button" tabindex="0">Tap to peek answer</div>
      ` : !isBatchOpen && isSingleOpen ? `
        <div class="qa-answer-box">
          <div class="qa-answer-label">
            <span>Answer · ${escapeHtml(r.qNo)} ${escapeHtml(r.badges && r.badges !== '—' ? r.badges : '')}</span>
            <button type="button" class="btn btn-sm btn-ghost" style="min-height:24px;padding:1px 7px;font-size:11px;" ${revealAttr}>Hide</button>
          </div>
          <div class="qa-text">${mdBoldToHtml(r.answer)}</div>
          ${r.pyqTwist && r.pyqTwist !== '—' ? `<div class="qa-twist">${mdBoldToHtml(r.pyqTwist)}</div>` : ''}
        </div>
      ` : ''}
      <div class="qa-actions">
        <button type="button" class="reserve-btn ${r.reserveTag === 'yellow' ? 'active-yellow' : ''}" ${isDraft ? `data-draft-reserve="${rowIndex}::yellow"` : `data-reserve-tag="${escapeHtml(rk)}::yellow"`}>🟡 3d</button>
        <button type="button" class="reserve-btn ${r.reserveTag === 'red' ? 'active-red' : ''}" ${isDraft ? `data-draft-reserve="${rowIndex}::red"` : `data-reserve-tag="${escapeHtml(rk)}::red"`}>🔴 1d</button>
        <select class="miss-select" ${isDraft ? `data-draft-miss="${rowIndex}"` : `data-miss-type="${escapeHtml(rk)}"`} aria-label="Miss type">
          ${MISS_TYPES.map((mt) => `<option value="${mt}" ${r.missType === mt ? 'selected' : ''}>${mt || 'Miss…'}</option>`).join('')}
        </select>
        <button type="button" class="reserve-btn ${r.revisionStatus === 'Reviewed' ? 'active-ok' : ''}" style="margin-left:auto;" ${isDraft ? `data-draft-rev="${rowIndex}"` : `data-mark-reviewed="${escapeHtml(rk)}"`}>
          ${r.revisionStatus === 'Reviewed' ? '✓ Rev' : 'Mark Rev'}
        </button>
      </div>
    </article>
  `;
}

function renderPyqCard(p) {
  const isRevealed = revealedPyqs.has(p.compositeKey);
  const chosen = pickedPyqOpt[p.compositeKey];
  const hasOpts = p.options && ['A', 'B', 'C', 'D'].some((k) => String(p.options[k] || '').trim());
  const isRecent = (Number(p.eraScore) >= 4) || /202\d|201[7-9]/.test(String(p.year || ''));

  return `
    <article class="qa-card ${String(p.year).startsWith('MB') ? 'is-mb' : ''}">
      <div class="qa-head">
        <span class="qa-id">
          ${isRecent ? `<span class="tag-pill overdue">2017+</span>` : `<span class="tag-pill">${escapeHtml(p.priority || 'PYQ')}</span>`}
          <strong>${escapeHtml(p.year)} ${escapeHtml(p.qNo)}</strong>
        </span>
        <span class="tag-pill ${p.suggestedStatus === 'Attempted-Correct' ? 'done' : p.suggestedStatus === 'Attempted-Wrong' ? 'overdue' : ''}">${escapeHtml(p.suggestedStatus)}</span>
      </div>
      <div class="qa-text">${escapeHtml(p.stem)}</div>
      ${hasOpts ? `
        <ul class="pyq-options">
          ${['A', 'B', 'C', 'D'].map((opt) => {
            const val = String(p.options[opt] || '').trim();
            if (!val) return '';
            let cls = '';
            if (isRevealed) {
              if (opt === p.correct) cls = 'correct';
              else if (chosen === opt && opt !== p.correct) cls = 'wrong';
            }
            return `<li class="pyq-opt ${cls}" data-pyq-opt="${escapeHtml(p.compositeKey)}::${opt}"><strong>${opt})</strong> <span>${escapeHtml(val)}</span></li>`;
          }).join('')}
        </ul>
      ` : ''}
      ${(isRevealed || !hasOpts) && (p.correct || p.buzzTrap) ? `
        <div class="qa-twist" style="border-top:none;padding-top:2px;">
          ${p.correct ? `<strong>Ans: ${escapeHtml(p.correct)}</strong> (${escapeHtml(p.answerSource)})<br>` : ''}
          ${p.buzzTrap ? `Clue: ${escapeHtml(p.buzzTrap)}` : ''}
        </div>
      ` : ''}
      <div class="qa-actions">
        <button type="button" class="reserve-btn ${p.suggestedStatus === 'Attempted-Correct' ? 'active-ok' : ''}" data-pyq-status="${escapeHtml(p.compositeKey)}::Attempted-Correct">✓ Attempted-Correct</button>
        <button type="button" class="reserve-btn ${p.suggestedStatus === 'Attempted-Wrong' ? 'active-red' : ''}" data-pyq-status="${escapeHtml(p.compositeKey)}::Attempted-Wrong">✕ Attempted-Wrong</button>
      </div>
    </article>
  `;
}
