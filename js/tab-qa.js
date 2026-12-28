/* ==========================================================================
   TAB 2: Q&A (Active Recall — Anki Mode)
   - Subject + Topic selectors showing Topic Name, Page Range, Recent 2017+ PYQ %
   - Section A ("Need Recall"): Unseen + 🟡/🔴 items with hidden answers
     (tap to peek individually OR Reveal 5A at batch end)
     One-tap buttons: Mastered / 🟡 Forgot once / 🔴 Forgot again
   - Section B ("Remembering / Glance"): collapsed section containing Mastered items
   ========================================================================== */

import { SUBJECT_CODES } from './config.js';
import { escapeHtml, mdBoldToHtml } from './sync.js';

let selectedSubject = 'ORTHO';
let selectedTopic = 'Growth_and_Development';
let revealedBatches = new Set();
let revealedSingle = new Set();
let masteredExpanded = false;

function rowKey(r) {
  return `${r.subject}|${r.topic}|${r.page}|${r.qNo}`;
}

export function isForgotRow(r) {
  const s = String(r.revisionStatus || '');
  return r.reserveTag === 'yellow' || r.reserveTag === 'red' || s.includes('🟡') || s.includes('🔴') || /forgot/i.test(s);
}

export function isMasteredRow(r) {
  if (isForgotRow(r)) return false;
  return Boolean(r.isMastered || /mastered/i.test(String(r.revisionStatus || '')));
}

export function setQASelection(subject, topic) {
  if (subject) selectedSubject = subject;
  if (topic) selectedTopic = topic;
  revealedBatches.clear();
  revealedSingle.clear();
}

function getTopics(data, subject) {
  const fromCov = (data.noteCoverage || []).filter((c) => c.subject === subject).map((c) => c.topic);
  const fromRows = (data.skeletonRows || []).filter((r) => r.subject === subject).map((r) => r.topic);
  return [...new Set([...fromCov, ...fromRows])];
}

export function renderTabQA(container, ctx) {
  const { state, onRateRow } = ctx;
  const data = state.data;

  const topics = getTopics(data, selectedSubject);
  if (topics.length > 0 && !topics.includes(selectedTopic)) {
    selectedTopic = topics[0];
  }

  const cov = (data.noteCoverage || []).find((c) => c.subject === selectedSubject && c.topic === selectedTopic);
  const pyqSum = (data.pyqSummary || {})[selectedSubject] || null;
  const recent2017Pct = cov && cov.recent2017Pct !== undefined && cov.recent2017Pct !== ''
    ? `${cov.recent2017Pct}%`
    : (pyqSum && pyqSum.era2017Total > 0
      ? `${Math.round((pyqSum.era2017Covered / pyqSum.era2017Total) * 100)}%`
      : (pyqSum ? pyqSum.coveragePct : '—'));

  const allTopicRows = (data.skeletonRows || []).filter(
    (r) => r.subject === selectedSubject && r.topic === selectedTopic
  );
  // Keep core order, MB(...) right after last core row
  const core = allTopicRows.filter((r) => !r.isMB && !String(r.qNo).startsWith('MB('));
  const mbs = allTopicRows.filter((r) => r.isMB || String(r.qNo).startsWith('MB('));
  const ordered = [...core, ...mbs];

  // Split into Section A (Need Recall: Unseen + 🟡/🔴) and Section B (Remembering / Glance: Mastered)
  const needRecall = ordered.filter((r) => !isMasteredRow(r));
  const mastered = ordered.filter(isMasteredRow);

  const batches = [];
  for (let i = 0; i < needRecall.length; i += 5) batches.push(needRecall.slice(i, i + 5));

  const forgotCount = needRecall.filter(isForgotRow).length;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Q&amp;A Recall</h1>
        <p class="page-subtitle">Anki mode · Tap to peek or Reveal 5A</p>
      </div>
      <span class="count-chip ${forgotCount > 0 ? 'danger' : 'success'}">${needRecall.length} left</span>
    </div>

    <div class="filter-bar">
      <select id="qa-subject-select" aria-label="Select Subject">
        ${SUBJECT_CODES.map((s) => `<option value="${s}" ${s === selectedSubject ? 'selected' : ''}>${s}</option>`).join('')}
      </select>
      <select id="qa-topic-select" aria-label="Select Topic" ${topics.length === 0 ? 'disabled' : ''}>
        ${topics.length === 0
          ? `<option value="">No topics synced</option>`
          : topics.map((t) => `<option value="${escapeHtml(t)}" ${t === selectedTopic ? 'selected' : ''}>${escapeHtml(t.replace(/_/g, ' '))}</option>`).join('')}
      </select>
    </div>

    ${topics.length === 0 ? `
      <div class="card empty-state">No Skeleton Q&amp;As synced for <strong>${escapeHtml(selectedSubject)}</strong> yet. Tap <strong>Pull Live</strong>.</div>
    ` : `
      <!-- Topic Info Strip: Topic Name, Page Range, Recent 2017+ PYQ % -->
      <div class="qa-topic-banner">
        <div class="qa-topic-banner-title">${escapeHtml(selectedTopic.replace(/_/g, ' '))}</div>
        <div class="qa-topic-banner-meta">
          <span class="mono">Pages <strong>${escapeHtml(cov?.notesPages || '—')}</strong></span>
          <span>2017+ PYQ <strong class="mono text-accent">${escapeHtml(recent2017Pct)}</strong></span>
          <span>${mastered.length}/${ordered.length} mastered</span>
        </div>
      </div>

      <!-- SECTION A: NEED RECALL (Unseen + 🟡/🔴) -->
      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Need Recall</h2>
          <span class="count-chip accent">${needRecall.length} cards</span>
        </div>

        ${needRecall.length === 0 ? `
          <div class="card empty-state text-success fw-600">All cards in this topic are Mastered! Skim Section B below anytime.</div>
        ` : batches.map((batch, bIdx) => {
          const bKey = `${selectedSubject}::${selectedTopic}::${bIdx}`;
          const isBatchOpen = revealedBatches.has(bKey);
          return `
            <div class="batch-block">
              <div class="batch-header">
                <span class="batch-label">Batch ${bIdx + 1} · ${batch.length}Q</span>
              </div>

              ${batch.map((r, qIdx) => {
                const rk = rowKey(r);
                const isSingleOpen = revealedSingle.has(rk);
                const isRed = r.reserveTag === 'red' || String(r.revisionStatus || '').includes('🔴');
                const isYellow = !isRed && (r.reserveTag === 'yellow' || String(r.revisionStatus || '').includes('🟡'));
                const isMB = r.isMB || String(r.qNo).startsWith('MB(');
                return `
                  <article class="qa-card ${isMB ? 'is-mb' : ''} ${isRed ? 'flag-red' : isYellow ? 'flag-yellow' : ''}">
                    <div class="qa-head">
                      <span class="qa-id">
                        <span>Q${bIdx * 5 + qIdx + 1} · ${escapeHtml(r.qNo)}</span>
                        <span class="muted">${escapeHtml(r.page)}</span>
                        ${isMB ? `<span class="tag-pill mb">MB</span>` : ''}
                      </span>
                      <span class="qa-badges">${escapeHtml(r.badges && r.badges !== '—' ? r.badges : '')}</span>
                    </div>
                    <div class="qa-text">${mdBoldToHtml(r.question)}</div>
                    ${!isBatchOpen && !isSingleOpen ? `
                      <div class="answer-mask" data-peek="${escapeHtml(rk)}" role="button" tabindex="0">Tap to peek answer</div>
                    ` : !isBatchOpen && isSingleOpen ? `
                      <div class="qa-answer-box">
                        <div class="qa-answer-label">
                          <span>Answer · ${escapeHtml(r.qNo)}</span>
                          <button type="button" class="btn btn-sm btn-ghost" style="min-height:24px;padding:1px 7px;font-size:11px;" data-peek="${escapeHtml(rk)}">Hide</button>
                        </div>
                        <div class="qa-text">${mdBoldToHtml(r.answer)}</div>
                        ${r.pyqTwist && r.pyqTwist !== '—' ? `<div class="qa-twist">${mdBoldToHtml(r.pyqTwist)}</div>` : ''}
                      </div>
                    ` : ''}
                    <div class="anki-btn-row">
                      <button type="button" class="anki-btn mastered" data-rate="${escapeHtml(rk)}::mastered">Mastered</button>
                      <button type="button" class="anki-btn yellow ${isYellow ? 'active' : ''}" data-rate="${escapeHtml(rk)}::yellow">🟡 Forgot 1×</button>
                      <button type="button" class="anki-btn red ${isRed ? 'active' : ''}" data-rate="${escapeHtml(rk)}::red">🔴 Again</button>
                    </div>
                  </article>
                `;
              }).join('')}

              <div class="btn-row" style="margin:6px 0 8px;">
                <button type="button" class="btn btn-sm ${isBatchOpen ? 'btn-ghost' : 'btn-primary'} btn-block" data-toggle-batch="${escapeHtml(bKey)}">
                  ${isBatchOpen ? `Hide ${batch.length}A` : `Reveal ${batch.length}A`}
                </button>
              </div>

              ${isBatchOpen ? `
                <div class="batch-divider">Batch ${bIdx + 1} Answers</div>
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
      </section>

      <!-- SECTION B: REMEMBERING / GLANCE (Collapsed Mastered items) -->
      <section class="section">
        <details class="card card-tight" id="qa-mastered-details" ${masteredExpanded ? 'open' : ''}>
          <summary class="collapse-summary">
            <span>Remembering / Glance</span>
            <span class="count-chip success">${mastered.length}</span>
          </summary>
          <div style="margin-top:10px;">
            ${mastered.length === 0 ? `
              <div class="small muted">No Mastered cards yet. Tap <strong>Mastered</strong> above to move items here.</div>
            ` : mastered.map((r) => {
              const rk = rowKey(r);
              return `
                <div class="qa-card" style="background:var(--surface-sunken);">
                  <div class="qa-head">
                    <span class="qa-id"><strong>${escapeHtml(r.qNo)}</strong> <span class="muted">${escapeHtml(r.page)}</span></span>
                    <span class="qa-badges">${escapeHtml(r.badges && r.badges !== '—' ? r.badges : '')}</span>
                  </div>
                  <div class="small fw-600" style="margin-bottom:4px;">${mdBoldToHtml(r.question)}</div>
                  <div class="small secondary">${mdBoldToHtml(r.answer)}</div>
                  <div class="anki-btn-row">
                    <button type="button" class="anki-btn" data-rate="${escapeHtml(rk)}::unseen">Recall</button>
                    <button type="button" class="anki-btn yellow" data-rate="${escapeHtml(rk)}::yellow">🟡 Forgot 1×</button>
                    <button type="button" class="anki-btn red" data-rate="${escapeHtml(rk)}::red">🔴 Again</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </details>
      </section>
    `}
  `;

  // Bindings
  container.querySelector('#qa-subject-select').addEventListener('change', (e) => {
    selectedSubject = e.target.value;
    const nextTopics = getTopics(data, selectedSubject);
    selectedTopic = nextTopics[0] || '';
    revealedBatches.clear();
    revealedSingle.clear();
    renderTabQA(container, ctx);
  });

  const topicSel = container.querySelector('#qa-topic-select');
  if (topicSel) {
    topicSel.addEventListener('change', (e) => {
      selectedTopic = e.target.value;
      revealedBatches.clear();
      revealedSingle.clear();
      renderTabQA(container, ctx);
    });
  }

  container.querySelectorAll('[data-peek]').forEach((el) => {
    const toggle = () => {
      const k = el.dataset.peek;
      if (revealedSingle.has(k)) revealedSingle.delete(k);
      else revealedSingle.add(k);
      renderTabQA(container, ctx);
    };
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });

  container.querySelectorAll('[data-toggle-batch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.toggleBatch;
      if (revealedBatches.has(k)) revealedBatches.delete(k);
      else revealedBatches.add(k);
      renderTabQA(container, ctx);
    });
  });

  container.querySelectorAll('[data-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [rk, rating] = btn.dataset.rate.split('::');
      const row = ordered.find((r) => rowKey(r) === rk);
      if (row) onRateRow(row, rating);
    });
  });

  const mDet = container.querySelector('#qa-mastered-details');
  if (mDet) {
    mDet.addEventListener('toggle', () => { masteredExpanded = mDet.open; });
  }
}
