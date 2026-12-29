/* ==========================================================================
   TAB 4: Summary (1-Page End Summaries)
   Subject selector displaying the END_SUMMARY tab content cleanly:
   - Must-Lock Concepts
   - Confusion Pairs & Traps
   - Buzzwords -> 5-Sec Pick Rule
   - Recent 2017+ Patterns
   Reads live END_SUMMARY tab rows first; falls back cleanly to cached
   examinerSummaries so preview/offline works immediately.
   ========================================================================== */

import { SUBJECT_CODES } from './config.js';
import { escapeHtml, mdBoldToHtml } from './sync.js';

let selectedSubject = 'ORTHO';
let selectedTopicKey = 'ALL';

function normalizeSummariesForSubject(data, subject) {
  const out = [];

  // 1. Prefer live END_SUMMARY tab rows if pulled from Google Sheets
  const liveRows = (data.endSummaries || []).filter(
    (r) => String(r.subject || '').trim().toUpperCase() === subject.toUpperCase()
  );
  if (liveRows.length > 0) {
    const byTopic = new Map();
    for (const r of liveRows) {
      const t = r.topic || 'General';
      if (!byTopic.has(t)) {
        byTopic.set(t, { topic: t, source: 'END_SUMMARY', mustLock: [], traps: [], buzzwords: [], recent2017Plus: [] });
      }
      const bucket = byTopic.get(t);
      const sec = String(r.section || '').toLowerCase();
      if (r.mustLock) bucket.mustLock.push(r.mustLock);
      if (r.traps) bucket.traps.push(r.traps);
      if (r.buzzwords) bucket.buzzwords.push(r.buzzwords);
      if (r.recent2017Plus) bucket.recent2017Plus.push(r.recent2017Plus);
      if (r.content) {
        if (sec.includes('trap') || sec.includes('confusion')) bucket.traps.push(r.content);
        else if (sec.includes('buzz') || sec.includes('pick')) bucket.buzzwords.push(r.content);
        else if (sec.includes('2017') || sec.includes('recent') || sec.includes('pattern')) bucket.recent2017Plus.push(r.content);
        else bucket.mustLock.push(r.content);
      }
    }
    return [...byTopic.values()];
  }

  // 2. Fallback to structured examinerSummaries (offline/preview cache)
  const map = data.examinerSummaries || {};
  for (const [key, val] of Object.entries(map)) {
    const [sub, topic] = key.split('::');
    if (String(sub || '').trim().toUpperCase() !== subject.toUpperCase()) continue;
    out.push({
      topic: topic || 'Summary',
      source: 'Cached Summary',
      mustLock: val.mustLock || [],
      traps: val.traps || [],
      buzzwords: (val.buzzwords || []).map((b) =>
        typeof b === 'string'
          ? b
          : `${b.buzzword} -> Pick **${b.pick}** | Wrong opt **${b.wrongOpt}** would need "${b.flipWord}"`
      ),
      recent2017Plus: val.recent2017Plus || []
    });
  }
  return out;
}

export function renderTabSummary(container, ctx) {
  const { state } = ctx;
  const summaries = normalizeSummariesForSubject(state.data, selectedSubject);

  if (selectedTopicKey !== 'ALL' && !summaries.some((s) => s.topic === selectedTopicKey)) {
    selectedTopicKey = 'ALL';
  }
  const visible = selectedTopicKey === 'ALL'
    ? summaries
    : summaries.filter((s) => s.topic === selectedTopicKey);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">End Summary</h1>
        <p class="page-subtitle">1-page high-yield revision (2017+ first)</p>
      </div>
      <span class="count-chip accent">${summaries.length}</span>
    </div>

    <div class="field" style="margin-bottom:10px;">
      <select id="sum-subject-select" aria-label="Select Subject Summary">
        ${SUBJECT_CODES.map((s) => {
          const n = normalizeSummariesForSubject(state.data, s).length;
          return `<option value="${s}" ${s === selectedSubject ? 'selected' : ''}>${s}${n > 0 ? ` (${n})` : ''}</option>`;
        }).join('')}
      </select>
    </div>

    ${summaries.length > 1 ? `
      <div class="chip-scroll">
        <button type="button" class="filter-chip ${selectedTopicKey === 'ALL' ? 'active' : ''}" data-sum-topic="ALL">All (${summaries.length})</button>
        ${summaries.map((s) => `
          <button type="button" class="filter-chip ${selectedTopicKey === s.topic ? 'active' : ''}" data-sum-topic="${escapeHtml(s.topic)}">${escapeHtml(s.topic.replace(/_/g, ' '))}</button>
        `).join('')}
      </div>
    ` : ''}

    ${visible.length === 0 ? `
      <div class="card empty-state">
        <p style="margin:0 0 8px;">No <strong>END_SUMMARY</strong> entry for <strong>${escapeHtml(selectedSubject)}</strong> yet.</p>
        <p class="small muted" style="margin:0;">Add rows to <code>END_SUMMARY</code> in <strong>NEET_MDS_Skeleton_Master</strong> (<code>Subject | Topic | PYT_Traps_Confusions | PYT_Buzzwords_Pick_Rule | PYT_Recent_2017Plus | Untested_Core_Lock | Last_Updated</code>), then tap <strong>Pull Live</strong>.</p>
      </div>
    ` : visible.map((s) => `
      <section class="summary-box" style="margin-top:0;margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
          <h2 class="summary-title" style="margin:0;">⚡ ${escapeHtml(s.topic.replace(/_/g, ' '))}</h2>
          <span class="tag-pill late">${escapeHtml(s.source)}</span>
        </div>

        ${s.mustLock.length > 0 ? `
          <h3 class="summary-sub">Must-Lock Concepts</h3>
          <ul class="summary-list">${s.mustLock.map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
        ` : ''}

        ${s.traps.length > 0 ? `
          <h3 class="summary-sub">Confusion Pairs &amp; Traps</h3>
          <ul class="summary-list">${s.traps.map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
        ` : ''}

        ${s.buzzwords.length > 0 ? `
          <h3 class="summary-sub">Buzzwords → 5-Sec Pick Rule</h3>
          ${s.buzzwords.map((x) => `<div class="flip-rule">${mdBoldToHtml(x)}</div>`).join('')}
        ` : ''}

        ${s.recent2017Plus.length > 0 ? `
          <h3 class="summary-sub">Recent 2017+ Patterns</h3>
          <ul class="summary-list">${s.recent2017Plus.map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
        ` : ''}
      </section>
    `).join('')}
  `;

  container.querySelector('#sum-subject-select').addEventListener('change', (e) => {
    selectedSubject = e.target.value;
    selectedTopicKey = 'ALL';
    renderTabSummary(container, ctx);
  });

  container.querySelectorAll('[data-sum-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedTopicKey = btn.dataset.sumTopic;
      renderTabSummary(container, ctx);
    });
  });
}
