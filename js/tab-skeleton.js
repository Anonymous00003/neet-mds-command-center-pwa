/* ==========================================================================
   TAB 2: Skeleton, MB & Google Docs Reader (Offline-Ready Active Recall)
   Strict alternating 5Q -> 5A rhythm, exact emoji badges on Q & A,
   one-tap Yellow/Red reserve tags + Miss_Type, MB(...) inline right after
   the topic's last row, 1-Page Examiner Summary, and READY vs PENDING PYQs.
   ========================================================================== */

import { SUBJECT_CODES, BADGE_LEGEND, MISS_TYPES, WORKSPACE_CONFIG, buildDriveDocPath } from './config.js';
import { escapeHtml, mdBoldToHtml } from './sync.js';

let selectedSubject = 'ORTHO';
let selectedTopic = 'Growth_and_Development';
let activeFilter = 'all'; // 'all' | 'reserve' | 'mb' | 'hy'
let revealedBatches = new Set();
let revealedSingle = new Set();
let revealedPyqs = new Set();
let pickedPyqOpt = {};

function rowKey(r) {
  return `${r.subject}|${r.topic}|${r.page}|${r.qNo}`;
}

export function getTopicsForSubject(data, subject) {
  const fromCoverage = (data.noteCoverage || []).filter((c) => c.subject === subject).map((c) => c.topic);
  const fromRows = (data.skeletonRows || []).filter((r) => r.subject === subject).map((r) => r.topic);
  return [...new Set([...fromCoverage, ...fromRows])];
}

export function renderTabSkeleton(container, ctx) {
  const { state, onUpdateSkeletonRow, onMarkPyqStatus, onExportTopicDoc, onOpenSettings } = ctx;
  const data = state.data;

  // Ensure selectedTopic exists in selectedSubject
  const topics = getTopicsForSubject(data, selectedSubject);
  if (topics.length > 0 && !topics.includes(selectedTopic)) {
    selectedTopic = topics[0];
  }

  const coverage = (data.noteCoverage || []).find(
    (c) => c.subject === selectedSubject && c.topic === selectedTopic
  );

  // Maintain strict row order: core rows first (page/qNo order), MB(...) rows placed cleanly right after last row of topic
  let topicRows = (data.skeletonRows || []).filter(
    (r) => r.subject === selectedSubject && r.topic === selectedTopic
  );
  const coreRows = topicRows.filter((r) => !r.isMB && !String(r.qNo).startsWith('MB('));
  const mbRows = topicRows.filter((r) => r.isMB || String(r.qNo).startsWith('MB('));
  let orderedRows = [...coreRows, ...mbRows];

  // Apply filter chips
  if (activeFilter === 'reserve') {
    orderedRows = orderedRows.filter((r) => r.reserveTag === 'yellow' || r.reserveTag === 'red');
  } else if (activeFilter === 'mb') {
    orderedRows = orderedRows.filter((r) => r.isMB || String(r.qNo).startsWith('MB('));
  } else if (activeFilter === 'hy') {
    orderedRows = orderedRows.filter((r) => (r.badges || '').includes('🔥'));
  }

  // Chunk into strict 5Q-5A batches
  const batches = [];
  for (let i = 0; i < orderedRows.length; i += 5) {
    batches.push(orderedRows.slice(i, i + 5));
  }

  const summary = (data.examinerSummaries || {})[`${selectedSubject}::${selectedTopic}`];

  const allSubjectPyqs = (data.pyqHits || []).filter((p) => p.subject === selectedSubject);
  const readyPyqs = allSubjectPyqs.filter((p) => p.readyState === 'READY' && (!selectedTopic || p.topic === selectedTopic || topics.includes(p.topic)));
  const pendingPyqs = allSubjectPyqs.filter((p) => p.readyState === 'PENDING');

  const yellowCount = [...coreRows, ...mbRows].filter((r) => r.reserveTag === 'yellow').length;
  const redCount = [...coreRows, ...mbRows].filter((r) => r.reserveTag === 'red').length;

  const docUrl = coverage?.docUrl || WORKSPACE_CONFIG.driveFolderUrl;
  const hasDedicatedDoc = Boolean(coverage?.docId || coverage?.docUrl);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Skeleton &amp; Docs</h1>
        <p class="page-subtitle">Strict 5Q→5A recall · MB(...) appended after topic</p>
      </div>
      <span class="count-chip ${redCount > 0 ? 'danger' : 'info'}">🟡${yellowCount} 🔴${redCount}</span>
    </div>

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

    ${topics.length > 0 ? `
      <!-- Topic Action Bar: Open Google Doc | Download PDF/DOCX | Sync Status -->
      <div class="topic-action-bar">
        <div class="topic-meta-line">
          <span>
            <strong class="mono">${escapeHtml(selectedSubject)}_${escapeHtml(selectedTopic)}</strong>
            ${coverage ? `· p.${escapeHtml(coverage.notesPages)} · ${coverage.totalQs}Q` : ''}
          </span>
          <span class="tag-pill ${coverage?.syncStatus === 'Synced' ? 'done' : 'late'}">${escapeHtml(coverage?.syncStatus || 'Local Cache')}</span>
        </div>
        <a href="${escapeHtml(docUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-info">
          ${hasDedicatedDoc ? 'Open Google Doc' : 'Open Drive Folder'}
        </a>
        <button type="button" class="btn btn-sm" id="btn-dl-pdf">Download PDF</button>
        <button type="button" class="btn btn-sm" id="btn-dl-docx">DOCX</button>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-dl-html" title="Offline Printable HTML">Offline Copy</button>
      </div>

      <!-- Compact filter pills + badge legend -->
      <div class="chip-scroll" role="tablist" aria-label="Filter Skeleton cards">
        <button type="button" class="filter-chip ${activeFilter === 'all' ? 'active' : ''}" data-filter="all">All (${coreRows.length + mbRows.length})</button>
        <button type="button" class="filter-chip ${activeFilter === 'reserve' ? 'active' : ''}" data-filter="reserve">🟡/🔴 (${yellowCount + redCount})</button>
        <button type="button" class="filter-chip ${activeFilter === 'mb' ? 'active' : ''}" data-filter="mb">MB(...) (${mbRows.length})</button>
        <button type="button" class="filter-chip ${activeFilter === 'hy' ? 'active' : ''}" data-filter="hy">🔥 High-Yield</button>
      </div>

      <details class="card card-tight" style="margin-bottom:12px;">
        <summary class="small fw-600 secondary" style="cursor:pointer;">Badge Legend &amp; Reserve Recall Rules</summary>
        <div style="display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:8px;font-size:12px;">
          ${BADGE_LEGEND.map((b) => `<span>${b.emoji} ${escapeHtml(b.label)}</span>`).join('')}
        </div>
        <div class="small muted" style="margin-top:8px;">
          🟡 Forgot once = <strong>3-day recall</strong> · 🔴 Forgot again = <strong>next-day recall</strong> ·
          Drive path: <span class="mono">${escapeHtml(buildDriveDocPath(selectedSubject, selectedTopic))}</span>
        </div>
      </details>

      <!-- Strict 5Q-5A Batches -->
      ${batches.length === 0 ? `
        <div class="card empty-state">No cards match this filter in <strong>${escapeHtml(selectedTopic.replace(/_/g, ' '))}</strong>.</div>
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

            <!-- 5 QUESTIONS -->
            ${batch.map((r, qIdx) => {
              const rk = rowKey(r);
              const isSingleOpen = revealedSingle.has(rk);
              const isMB = r.isMB || String(r.qNo).startsWith('MB(');
              return `
                <article class="qa-card ${isMB ? 'is-mb' : ''} ${r.reserveTag === 'yellow' ? 'flag-yellow' : r.reserveTag === 'red' ? 'flag-red' : ''}">
                  <div class="qa-head">
                    <span class="qa-id">
                      <span>Q${bIdx * 5 + qIdx + 1} · ${escapeHtml(r.qNo)}</span>
                      <span class="muted">p.${escapeHtml(r.page)}</span>
                      ${isMB ? `<span class="tag-pill mb">MB</span>` : ''}
                    </span>
                    <span class="qa-badges">${escapeHtml(r.badges || '')}</span>
                  </div>
                  <div class="qa-text">${mdBoldToHtml(r.question)}</div>
                  ${!isBatchOpen && !isSingleOpen ? `
                    <div class="answer-mask" data-reveal-single="${escapeHtml(rk)}" role="button" tabindex="0">Tap to peek answer</div>
                  ` : !isBatchOpen && isSingleOpen ? `
                    <div class="qa-answer-box">
                      <div class="qa-answer-label">
                        <span>Answer · ${escapeHtml(r.qNo)} ${escapeHtml(r.badges || '')}</span>
                        <button type="button" class="btn btn-sm btn-ghost" style="min-height:24px;padding:1px 7px;font-size:11px;" data-reveal-single="${escapeHtml(rk)}">Hide</button>
                      </div>
                      <div class="qa-text">${mdBoldToHtml(r.answer)}</div>
                      ${r.pyqTwist ? `<div class="qa-twist">${mdBoldToHtml(r.pyqTwist)}</div>` : ''}
                    </div>
                  ` : ''}
                  ${renderQaActionRow(r, rk)}
                </article>
              `;
            }).join('')}

            <!-- 5 ANSWERS (Strict alternating 5Q -> 5A block) -->
            ${isBatchOpen ? `
              <div class="batch-divider">Batch ${bIdx + 1} Answers (${batch.length}A)</div>
              ${batch.map((r) => `
                <div class="qa-card ${r.isMB ? 'is-mb' : ''}" style="background:var(--surface-sunken);">
                  <div class="qa-head">
                    <span class="qa-id"><strong>${escapeHtml(r.qNo)}</strong> <span class="muted">p.${escapeHtml(r.page)}</span></span>
                    <span class="qa-badges">${escapeHtml(r.badges || '')}</span>
                  </div>
                  <div class="qa-text">${mdBoldToHtml(r.answer)}</div>
                  ${r.pyqTwist ? `<div class="qa-twist">${mdBoldToHtml(r.pyqTwist)}</div>` : ''}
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
          <ul class="summary-list">
            ${(summary.mustLock || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}
          </ul>

          <h3 class="summary-sub">Confusion Pairs &amp; Traps</h3>
          <ul class="summary-list">
            ${(summary.traps || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}
          </ul>

          <h3 class="summary-sub">Buzzwords → 5-Sec Pick Rule + Flip-Word</h3>
          ${(summary.buzzwords || []).map((b) => `
            <div class="flip-rule">
              <span class="bw">${escapeHtml(b.buzzword)}</span> → Pick <span class="pick">${escapeHtml(b.pick)}</span>
              | Wrong opt <strong>${escapeHtml(b.wrongOpt)}</strong> would need <span class="flip">"${escapeHtml(b.flipWord)}"</span>
            </div>
          `).join('')}

          <h3 class="summary-sub">Recent Patterns (2017+ First)</h3>
          <ul class="summary-list">
            ${(summary.recent2017Plus || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}
          </ul>
        </section>
      ` : ''}

      <!-- Linked READY vs PENDING PYQs & Mixed Bags -->
      <section class="section" style="margin-top:20px;">
        <div class="section-header">
          <h2 class="section-title">Linked PYQ &amp; MB Hits</h2>
          <span class="count-chip success">${readyPyqs.length} READY · ${pendingPyqs.length} PENDING</span>
        </div>

        ${readyPyqs.length === 0 && pendingPyqs.length === 0 ? `
          <div class="card empty-state">No linked PYQs cached for ${escapeHtml(selectedSubject)}.</div>
        ` : `
          <div class="lane-list">
            ${readyPyqs.map((p) => renderPyqCard(p)).join('')}
            ${pendingPyqs.length > 0 ? `
              <div class="batch-divider">PENDING — Topic Not Covered Yet</div>
              ${pendingPyqs.map((p) => renderPyqCard(p)).join('')}
            ` : ''}
          </div>
        `}
      </section>
    ` : `
      <div class="card empty-state">
        <p style="margin:0 0 10px;">No Skeleton topics cached for <strong>${escapeHtml(selectedSubject)}</strong> yet.</p>
        <p class="small muted" style="margin:0 0 12px;">Upload 5–8 note pages in <strong>Tab 3 (Sync)</strong> to create <span class="mono">${escapeHtml(buildDriveDocPath(selectedSubject, 'New_Topic'))}</span>, or connect Apps Script to pull existing rows.</p>
        <button type="button" class="btn btn-sm" id="btn-empty-settings">Open Sync Settings</button>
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
    renderTabSkeleton(container, ctx);
  });

  const topicSel = container.querySelector('#skel-topic-select');
  if (topicSel) {
    topicSel.addEventListener('change', (e) => {
      selectedTopic = e.target.value;
      revealedBatches.clear();
      revealedSingle.clear();
      renderTabSkeleton(container, ctx);
    });
  }

  container.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      renderTabSkeleton(container, ctx);
    });
  });

  container.querySelectorAll('[data-toggle-batch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.toggleBatch;
      if (revealedBatches.has(k)) revealedBatches.delete(k);
      else revealedBatches.add(k);
      renderTabSkeleton(container, ctx);
    });
  });

  container.querySelectorAll('[data-reveal-single]').forEach((el) => {
    const toggle = () => {
      const k = el.dataset.revealSingle;
      if (revealedSingle.has(k)) revealedSingle.delete(k);
      else revealedSingle.add(k);
      renderTabSkeleton(container, ctx);
    };
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
  });

  // One-tap reserve tags (Yellow / Red / Reviewed) & Miss_Type
  container.querySelectorAll('[data-reserve-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [rk, tag] = btn.dataset.reserveTag.split('::');
      const row = orderedRows.find((r) => rowKey(r) === rk);
      if (!row) return;
      const nextTag = row.reserveTag === tag ? '' : tag;
      onUpdateSkeletonRow(row, { reserveTag: nextTag });
    });
  });

  container.querySelectorAll('[data-mark-reviewed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rk = btn.dataset.markReviewed;
      const row = orderedRows.find((r) => rowKey(r) === rk);
      if (!row) return;
      const nextStatus = row.revisionStatus === 'Reviewed' ? 'Not Started' : 'Reviewed';
      onUpdateSkeletonRow(row, { revisionStatus: nextStatus });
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

  // PYQ option tap + status buttons
  container.querySelectorAll('[data-pyq-opt]').forEach((el) => {
    el.addEventListener('click', () => {
      const [ck, opt] = el.dataset.pyqOpt.split('::');
      pickedPyqOpt[ck] = opt;
      revealedPyqs.add(ck);
      renderTabSkeleton(container, ctx);
    });
  });

  container.querySelectorAll('[data-pyq-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [ck, status] = btn.dataset.pyqStatus.split('::');
      onMarkPyqStatus(ck, status);
    });
  });

  // Export buttons
  const dlPdf = container.querySelector('#btn-dl-pdf');
  const dlDocx = container.querySelector('#btn-dl-docx');
  const dlHtml = container.querySelector('#btn-dl-html');
  if (dlPdf) dlPdf.addEventListener('click', () => onExportTopicDoc(selectedSubject, selectedTopic, 'pdf'));
  if (dlDocx) dlDocx.addEventListener('click', () => onExportTopicDoc(selectedSubject, selectedTopic, 'docx'));
  if (dlHtml) dlHtml.addEventListener('click', () => onExportTopicDoc(selectedSubject, selectedTopic, 'html'));

  const emptySettingsBtn = container.querySelector('#btn-empty-settings');
  if (emptySettingsBtn) emptySettingsBtn.addEventListener('click', onOpenSettings);
}

function renderQaActionRow(r, rk) {
  return `
    <div class="qa-actions">
      <button type="button" class="reserve-btn ${r.reserveTag === 'yellow' ? 'active-yellow' : ''}" data-reserve-tag="${escapeHtml(rk)}::yellow" title="Forgot once = 3-day recall">
        🟡 3d
      </button>
      <button type="button" class="reserve-btn ${r.reserveTag === 'red' ? 'active-red' : ''}" data-reserve-tag="${escapeHtml(rk)}::red" title="Forgot again = next-day recall">
        🔴 1d
      </button>
      <select class="miss-select" data-miss-type="${escapeHtml(rk)}" aria-label="Miss type">
        ${MISS_TYPES.map((mt) => `<option value="${mt}" ${r.missType === mt ? 'selected' : ''}>${mt || 'Miss…'}</option>`).join('')}
      </select>
      <button type="button" class="reserve-btn ${r.revisionStatus === 'Reviewed' ? 'active-ok' : ''}" style="margin-left:auto;" data-mark-reviewed="${escapeHtml(rk)}">
        ${r.revisionStatus === 'Reviewed' ? '✓ Rev' : 'Mark Rev'}
      </button>
    </div>
  `;
}

function renderPyqCard(p) {
  const isRevealed = revealedPyqs.has(p.compositeKey);
  const chosen = pickedPyqOpt[p.compositeKey];
  const isReady = p.readyState === 'READY';
  return `
    <article class="qa-card ${p.year.startsWith('MB') ? 'is-mb' : ''}">
      <div class="qa-head">
        <span class="qa-id">
          <span class="tag-pill ${isReady ? 'ready' : 'pending'}">${escapeHtml(p.readyState)}</span>
          <span class="tag-pill ${p.priority === 'HIGH' ? 'overdue' : ''}">${escapeHtml(p.priority)}</span>
          <strong>${escapeHtml(p.year)} ${escapeHtml(p.qNo)}</strong>
        </span>
        <span class="tag-pill ${p.suggestedStatus === 'Attempted-Correct' ? 'done' : p.suggestedStatus === 'Attempted-Wrong' ? 'overdue' : ''}">${escapeHtml(p.suggestedStatus)}</span>
      </div>
      <div class="qa-text">${escapeHtml(p.stem)}</div>
      <ul class="pyq-options">
        ${['A', 'B', 'C', 'D'].map((opt) => {
          let cls = '';
          if (isRevealed) {
            if (opt === p.correct) cls = 'correct';
            else if (chosen === opt && opt !== p.correct) cls = 'wrong';
          }
          return `<li class="pyq-opt ${cls}" data-pyq-opt="${escapeHtml(p.compositeKey)}::${opt}"><strong>${opt})</strong> <span>${escapeHtml(p.options?.[opt] || '')}</span></li>`;
        }).join('')}
      </ul>
      ${isRevealed ? `
        <div class="qa-twist" style="border-top:none;padding-top:2px;">
          <strong>Ans: ${escapeHtml(p.correct)}</strong> (${escapeHtml(p.answerSource)})<br>
          Clue: ${escapeHtml(p.buzzTrap)}
        </div>
      ` : ''}
      <div class="qa-actions">
        <button type="button" class="reserve-btn ${p.suggestedStatus === 'Attempted-Correct' ? 'active-ok' : ''}" data-pyq-status="${escapeHtml(p.compositeKey)}::Attempted-Correct">✓ Attempted-Correct</button>
        <button type="button" class="reserve-btn ${p.suggestedStatus === 'Attempted-Wrong' ? 'active-red' : ''}" data-pyq-status="${escapeHtml(p.compositeKey)}::Attempted-Wrong">✕ Attempted-Wrong</button>
        <span class="xsmall muted mono" style="margin-left:auto;">${escapeHtml(p.compositeKey)}</span>
      </div>
    </article>
  `;
}
