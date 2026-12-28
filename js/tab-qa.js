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
import {
  pyqHitKey, formatPyqRefLabel, formatPyqPipeRefLabel, isIndirectPyq,
  matchesSubjectTopic, isPlaceholderPyqRow, buildTopicBadgesDisplay,
  mergePyqHitsWithIndex, comparePageThenQNo, parseOptionsABCD, extractCorrectLetter, getTodayISO
} from './pyq-utils.js';

let selectedSubject = 'ORTHO';
let selectedTopic = 'Growth_and_Development';
let revealedBatches = new Set();
let revealedSingle = new Set();
let masteredExpanded = false;
let directPyqExpanded = false;
let indirectPyqExpanded = false;
let pyqSelectedOption = new Map(); // pyqKey -> 'A'|'B'|'C'|'D'
let pyqRevealed = new Set();       // pyqKey
let focusedPyqKey = '';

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

export function setQASelection(subject, topic, opts = {}) {
  if (subject) selectedSubject = subject;
  if (topic) selectedTopic = topic;
  revealedBatches.clear();
  revealedSingle.clear();
  if (opts.openDirectPyq) {
    directPyqExpanded = true;
    focusedPyqKey = opts.focusPyqKey || '';
  } else {
    focusedPyqKey = '';
  }
}

function getTopics(data, subject) {
  const fromCov = (data.noteCoverage || []).filter((c) => c.subject === subject).map((c) => c.topic);
  const fromRows = (data.skeletonRows || []).filter((r) => r.subject === subject).map((r) => r.topic);
  const baseTopics = [...new Set([...fromCov, ...fromRows])];
  const fromPyq = (data.pyqHits || [])
    .filter((h) => String(h.matchedSubject || h.subject || '').trim().toUpperCase() === subject)
    .map((h) => String(h.matchedTopic || h.topic || '').trim())
    .filter((t) => t && !baseTopics.some((bt) => matchesSubjectTopic({ subject, matchedTopic: t, topic: t }, subject, bt)));
  return [...new Set([...baseTopics, ...fromPyq])];
}

function renderPyqCard(hit, isIndirect, opts = {}) {
  const pk = pyqHitKey(hit);
  const stem = String(hit.questionStem || hit.stem || '').trim();
  const isStemPending = !stem;
  const isFocused = Boolean(focusedPyqKey && focusedPyqKey === pk);
  const status = String(hit.attemptStatus || '').trim();
  const statusPillCls = status === 'Correct' ? 'done' : status === 'Wrong' ? 'overdue' : status === 'Guessed' ? 'late' : '';

  // Older PYQ_HITS rows without Question_Stem: compact reference card instead of hiding or blank shell
  if (isStemPending) {
    const pipeRef = formatPyqPipeRefLabel(hit);
    const noteHint = String(hit.whatNotesSay || hit.explanationHook || '').trim();
    const rawTopic = String(hit.matchedTopic || hit.topic || '').trim();
    return `
      <article class="pyq-quiz-card pyq-stem-pending ${isIndirect ? 'is-indirect' : ''} ${isFocused ? 'is-focused' : ''}" data-pyq-card="${escapeHtml(pk)}">
        <div class="pyq-quiz-head" style="margin-bottom:4px;">
          <span class="pyq-ref-label mono">${escapeHtml(pipeRef || formatPyqRefLabel(hit))}</span>
          <span class="tag-pill pending">Reference in Sheet — stem pending</span>
        </div>
        ${noteHint ? `<div class="xsmall secondary" style="margin-top:3px;">${mdBoldToHtml(noteHint)}</div>` : ''}
        ${rawTopic ? `<div class="xsmall muted" style="margin-top:3px;">${escapeHtml(rawTopic.replace(/_/g, ' '))}${status ? ` · ${escapeHtml(status)}` : ''}</div>` : ''}
      </article>
    `;
  }

  const refLabel = formatPyqRefLabel(hit);
  const parsed = parseOptionsABCD(hit);
  const chosen = pyqSelectedOption.get(pk) || '';
  const correctLetter = extractCorrectLetter(hit);
  const isRevealed = pyqRevealed.has(pk) || Boolean(chosen);
  const todayIso = getTodayISO();
  const isDue = (hit.attemptStatus === 'Wrong' || hit.attemptStatus === 'Guessed') && hit.nextDueDate && hit.nextDueDate <= todayIso;
  const hook = hit.explanationHook || hit.buzzTrap || '';
  const ansText = hit.correctAnswer || hit.correct || '';

  return `
    <article class="pyq-quiz-card ${isIndirect ? 'is-indirect' : ''} ${isDue ? 'is-due' : ''} ${isFocused ? 'is-focused' : ''}" data-pyq-card="${escapeHtml(pk)}">
      <div class="pyq-quiz-head">
        <span class="pyq-ref-label mono">${escapeHtml(refLabel)}</span>
        <div class="pyq-pill-row">
          ${hit.fromPyqIndex ? `<span class="tag-pill">PYQ_INDEX</span>` : ''}
          ${isIndirect ? `<span class="tag-pill pending">Not taught yet — watching across subjects</span>` : ''}
          ${status ? `<span class="tag-pill ${statusPillCls}">${escapeHtml(status)}${hit.intervalDays ? ` · ${hit.intervalDays}d` : ''}</span>` : ''}
          ${isDue ? `<span class="tag-pill overdue">Due</span>` : ''}
        </div>
      </div>

      <div class="qa-text pyq-stem">${mdBoldToHtml(stem)}</div>

      ${parsed.entries.length > 0 ? `
        <div class="pyq-opt-list">
          ${parsed.entries.map((opt) => {
            let cls = 'pyq-opt-btn';
            if (isRevealed) {
              if (correctLetter && opt.key === correctLetter) cls += ' is-correct';
              else if (chosen && opt.key === chosen && opt.key !== correctLetter) cls += ' is-wrong';
            } else if (chosen === opt.key) {
              cls += ' is-picked';
            }
            return `
              <button type="button" class="${cls}" data-pyq-pick="${escapeHtml(pk)}::${opt.key}">
                <span class="pyq-opt-key">${opt.key}</span>
                <span class="pyq-opt-text">${escapeHtml(opt.text)}</span>
              </button>
            `;
          }).join('')}
        </div>
      ` : parsed.raw ? `
        <div class="small secondary pyq-raw-opts">${mdBoldToHtml(parsed.raw)}</div>
      ` : ''}

      ${!isRevealed ? `
        <button type="button" class="btn btn-sm btn-primary btn-block" style="margin-top:8px;" data-pyq-reveal="${escapeHtml(pk)}">
          Reveal Answer
        </button>
      ` : `
        <div class="qa-answer-box" style="margin-top:8px;">
          <div class="qa-answer-label">
            <span>Answer${ansText ? `: ${escapeHtml(ansText)}` : ''}</span>
            <button type="button" class="btn btn-sm btn-ghost" style="min-height:24px;padding:1px 7px;font-size:11px;" data-pyq-hide="${escapeHtml(pk)}">Hide</button>
          </div>
          ${hook ? `<div class="qa-twist" style="margin-top:4px;border-top:none;padding-top:0;">${mdBoldToHtml(hook)}</div>` : ''}
          ${(hit.wrongCount || hit.guessCount || hit.nextDueDate) ? `
            <div class="pyq-stats-line xsmall muted mono">
              <span>W:${Number(hit.wrongCount) || 0}</span>
              <span>G:${Number(hit.guessCount) || 0}</span>
              <span>Int:${Number(hit.intervalDays) || 0}d</span>
              ${hit.nextDueDate ? `<span>Due:${escapeHtml(hit.nextDueDate)}</span>` : ''}
            </div>
          ` : ''}
        </div>
        <div class="anki-btn-row">
          <button type="button" class="anki-btn mastered ${status === 'Correct' ? 'active' : ''}" data-pyq-rate="${escapeHtml(pk)}::Correct">✓ Correct</button>
          <button type="button" class="anki-btn yellow ${status === 'Guessed' ? 'active' : ''}" data-pyq-rate="${escapeHtml(pk)}::Guessed">~ Guessed</button>
          <button type="button" class="anki-btn red ${status === 'Wrong' ? 'active' : ''}" data-pyq-rate="${escapeHtml(pk)}::Wrong">✕ Wrong</button>
        </div>
      `}
      ${opts.showIndirectMeta ? `<div class="xsmall muted" style="margin-top:6px;">Logged only when expanded · ${escapeHtml(hit.matchedSubject || hit.subject)} · ${escapeHtml((hit.matchedTopic || hit.topic || '').replace(/_/g, ' '))}</div>` : ''}
    </article>
  `;
}

export function renderTabQA(container, ctx) {
  const { state, onRateRow, onRatePyq } = ctx;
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
  // Strict natural Page_No -> Q_No ordering; MB(...) placed cleanly right after last core row
  const core = allTopicRows
    .filter((r) => !r.isMB && !String(r.qNo).startsWith('MB('))
    .sort(comparePageThenQNo);
  const mbs = allTopicRows
    .filter((r) => r.isMB || String(r.qNo).startsWith('MB('))
    .sort(comparePageThenQNo);
  const ordered = [...core, ...mbs];

  // Split into Section A (Need Recall: Unseen + 🟡/🔴) and Section B (Remembering / Glance: Mastered)
  const needRecall = ordered.filter((r) => !isMasteredRow(r));
  const mastered = ordered.filter(isMasteredRow);

  const batches = [];
  for (let i = 0; i < needRecall.length; i += 5) batches.push(needRecall.slice(i, i + 5));

  const forgotCount = needRecall.filter(isForgotRow).length;

  // Filter NONE placeholders from PYQ_HITS and merge read-only PYQ_INDEX rows (deduped)
  const rawSubjectPyqHits = (data.pyqHits || []).filter(
    (h) => String(h.matchedSubject || h.subject || '').trim().toUpperCase() === selectedSubject
  );
  const nonePlaceholderCount = rawSubjectPyqHits.filter(isPlaceholderPyqRow).length;
  const mergedPyqs = mergePyqHitsWithIndex(data.pyqHits || [], data.pyqIndex || []);
  const topicPyqs = mergedPyqs.filter((h) => matchesSubjectTopic(h, selectedSubject, selectedTopic));
  const directPyqs = topicPyqs.filter((h) => !isIndirectPyq(h));
  const indirectPyqs = topicPyqs.filter(isIndirectPyq);
  const todayIso = getTodayISO();
  const directDueCount = directPyqs.filter((h) => (h.attemptStatus === 'Wrong' || h.attemptStatus === 'Guessed') && h.nextDueDate && h.nextDueDate <= todayIso).length;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Q&amp;A Recall</h1>
        <p class="page-subtitle">Anki mode · 5Q-5A + PYQ Quiz</p>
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
          ${directPyqs.length > 0 ? `<span><strong>${directPyqs.length}</strong> Direct PYQs</span>` : ''}
        </div>
      </div>

      <!-- SECTION A: NEED RECALL (Unseen + 🟡/🔴) -->
      <section class="section">
        <div class="section-header">
          <h2 class="section-title">Need Recall</h2>
          <span class="count-chip accent">${needRecall.length} cards</span>
        </div>

        ${ordered.length === 0 ? `
          <div class="card empty-state">No Skeleton Q&amp;As in this topic yet — test yourself with the PYQs below.</div>
        ` : needRecall.length === 0 ? `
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
                const badgeText = buildTopicBadgesDisplay(r);
                return `
                  <article class="qa-card ${isMB ? 'is-mb' : ''} ${isRed ? 'flag-red' : isYellow ? 'flag-yellow' : ''}">
                    <div class="qa-head">
                      <span class="qa-id">
                        <span>Q${bIdx * 5 + qIdx + 1} · ${escapeHtml(r.qNo)}</span>
                        <span class="muted">${escapeHtml(r.page)}</span>
                        ${isMB ? `<span class="tag-pill mb">MB</span>` : ''}
                      </span>
                      <span class="qa-badges">${escapeHtml(badgeText)}</span>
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
                      <span class="qa-badges">${escapeHtml(buildTopicBadgesDisplay(r))}</span>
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
                    <span class="qa-badges">${escapeHtml(buildTopicBadgesDisplay(r))}</span>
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

      <!-- SECTION C: TEST YOURSELF (PYQs) -->
      <section class="section" id="qa-pyq-section">
        <div class="section-header">
          <h2 class="section-title">Test Yourself (PYQs)</h2>
          <span class="count-chip ${directDueCount > 0 ? 'danger' : 'info'}">${directPyqs.length} ready${indirectPyqs.length ? ` · ${indirectPyqs.length} pending` : ''}</span>
        </div>

        ${nonePlaceholderCount > 0 ? `
          <div class="xsmall muted" style="margin:-4px 0 8px;">
            ${nonePlaceholderCount} blank <code>PYQ_HITS</code> placeholder row(s) skipped (<code>Q_No = NONE</code>).${directPyqs.some((h) => h.fromPyqIndex) ? ' Showing real MCQs from <code>PYQ_INDEX</code>.' : ' Re-deploy <code>Code.gs v1.6.0-v11</code> to load <code>PYQ_INDEX</code> MCQs.'}
          </div>
        ` : ''}

        <!-- Group 1: Direct PYQs (Ready) -->
        <details class="card card-tight pyq-group" id="qa-pyq-direct-details" ${directPyqExpanded ? 'open' : ''}>
          <summary class="collapse-summary">
            <span>Direct PYQs (Ready)</span>
            <span class="count-chip ${directDueCount > 0 ? 'danger' : 'success'}">${directPyqs.length}${directDueCount > 0 ? ` · ${directDueCount} due` : ''}</span>
          </summary>
          <div style="margin-top:10px;">
            ${directPyqs.length === 0 ? `
              <div class="small muted">No PYQ references matched to this subject/topic yet. Tap <strong>Pull Live</strong> after deploying <code>Code.gs v1.6.0-v11</code>.</div>
            ` : directPyqs.map((h) => renderPyqCard(h, false)).join('')}
          </div>
        </details>

        <!-- Group 2: Indirect / Pending Watch (collapsed, excluded from active scoring until expanded) -->
        <details class="card card-tight pyq-group" id="qa-pyq-indirect-details" style="margin-top:8px;" ${indirectPyqExpanded ? 'open' : ''}>
          <summary class="collapse-summary">
            <span>Indirect / Pending Watch</span>
            <span class="count-chip">${indirectPyqs.length}</span>
          </summary>
          <div style="margin-top:10px;">
            ${indirectPyqs.length === 0 ? `
              <div class="small muted">No indirect / pending cross-subject PYQs for this topic.</div>
            ` : `
              <div class="xsmall muted" style="margin-bottom:8px;">
                Not taught yet — watching across subjects. Excluded from active scoring unless you expand and rate.
              </div>
              <div class="pyq-indirect-list">
                ${indirectPyqs.map((h) => `
                  <details class="pyq-indirect-item">
                    <summary class="pyq-indirect-row">
                      <span class="mono xsmall fw-600">${escapeHtml(formatPyqRefLabel(h))}</span>
                      <span class="tag-pill pending">Not taught yet — watching across subjects</span>
                    </summary>
                    <div style="margin-top:8px;">
                      ${renderPyqCard(h, true, { showIndirectMeta: true })}
                    </div>
                  </details>
                `).join('')}
              </div>
            `}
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
    focusedPyqKey = '';
    renderTabQA(container, ctx);
  });

  const topicSel = container.querySelector('#qa-topic-select');
  if (topicSel) {
    topicSel.addEventListener('change', (e) => {
      selectedTopic = e.target.value;
      revealedBatches.clear();
      revealedSingle.clear();
      focusedPyqKey = '';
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

  // PYQ Quiz bindings
  container.querySelectorAll('[data-pyq-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [pk, optKey] = btn.dataset.pyqPick.split('::');
      pyqSelectedOption.set(pk, optKey);
      pyqRevealed.add(pk);
      renderTabQA(container, ctx);
    });
  });

  container.querySelectorAll('[data-pyq-reveal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pyqRevealed.add(btn.dataset.pyqReveal);
      renderTabQA(container, ctx);
    });
  });

  container.querySelectorAll('[data-pyq-hide]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pk = btn.dataset.pyqHide;
      pyqRevealed.delete(pk);
      pyqSelectedOption.delete(pk);
      renderTabQA(container, ctx);
    });
  });

  container.querySelectorAll('[data-pyq-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [pk, outcome] = btn.dataset.pyqRate.split('::');
      const hit = topicPyqs.find((h) => pyqHitKey(h) === pk);
      if (hit && onRatePyq) onRatePyq(hit, outcome);
    });
  });

  const mDet = container.querySelector('#qa-mastered-details');
  if (mDet) mDet.addEventListener('toggle', () => { masteredExpanded = mDet.open; });

  const dDet = container.querySelector('#qa-pyq-direct-details');
  if (dDet) dDet.addEventListener('toggle', () => { directPyqExpanded = dDet.open; });

  const iDet = container.querySelector('#qa-pyq-indirect-details');
  if (iDet) iDet.addEventListener('toggle', () => { indirectPyqExpanded = iDet.open; });

  if (focusedPyqKey) {
    const targetEl = [...container.querySelectorAll('[data-pyq-card]')].find((el) => el.dataset.pyqCard === focusedPyqKey);
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      requestAnimationFrame(() => targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    }
  }
}

