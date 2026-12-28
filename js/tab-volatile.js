/* ==========================================================================
   TAB 3: Volatile (Numbers & Facts — Rapid Flip-Cards)
   Subject filter displaying ONLY 🔢 / Is_Volatile=YES items as rapid flip-cards.
   Includes compact List View toggle for ultra-fast pre-exam skimming.
   ========================================================================== */

import { SUBJECT_CODES } from './config.js';
import { escapeHtml, mdBoldToHtml } from './sync.js';

let selectedSubject = 'ALL';
let cardIndex = 0;
let isFlipped = false;
let viewMode = 'flip'; // 'flip' | 'list'

export function isVolatileRow(r) {
  return Boolean(r.isVolatile || String(r.badges || '').includes('🔢'));
}

export function renderTabVolatile(container, ctx) {
  const { state, onRateRow } = ctx;
  const allVol = (state.data.skeletonRows || []).filter(isVolatileRow);

  const countBySubj = {};
  for (const r of allVol) {
    countBySubj[r.subject] = (countBySubj[r.subject] || 0) + 1;
  }

  const items = selectedSubject === 'ALL'
    ? allVol
    : allVol.filter((r) => r.subject === selectedSubject);

  if (cardIndex >= items.length) cardIndex = Math.max(0, items.length - 1);
  const current = items[cardIndex] || null;
  const isRed = current && (current.reserveTag === 'red' || String(current.revisionStatus || '').includes('🔴'));
  const isYellow = current && !isRed && (current.reserveTag === 'yellow' || String(current.revisionStatus || '').includes('🟡'));
  const isMastered = current && !isRed && !isYellow && (current.isMastered || /mastered/i.test(String(current.revisionStatus || '')));

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Volatile 🔢</h1>
        <p class="page-subtitle">Angles, ages, doses, classes &amp; numbers</p>
      </div>
      <span class="count-chip accent">${items.length} cards</span>
    </div>

    <div class="filter-bar" style="grid-template-columns:1fr auto;">
      <select id="vol-subject-select" aria-label="Filter Volatile by Subject">
        <option value="ALL" ${selectedSubject === 'ALL' ? 'selected' : ''}>All Subjects (${allVol.length})</option>
        ${SUBJECT_CODES.map((s) => {
          const c = countBySubj[s] || 0;
          return `<option value="${s}" ${s === selectedSubject ? 'selected' : ''}>${s}${c > 0 ? ` (${c})` : ''}</option>`;
        }).join('')}
      </select>
      <button type="button" class="btn btn-sm" id="btn-vol-mode">${viewMode === 'flip' ? 'List' : 'Flip'}</button>
    </div>

    ${items.length === 0 ? `
      <div class="card empty-state">
        No 🔢 / <code>Is_Volatile=YES</code> items found${selectedSubject !== 'ALL' ? ` in <strong>${escapeHtml(selectedSubject)}</strong>` : ''}.
      </div>
    ` : viewMode === 'flip' ? `
      <div class="progress-wrap" style="margin-bottom:12px;">
        <div class="progress-meta">
          <span class="mono">Card <strong>${cardIndex + 1}</strong> / ${items.length}</span>
          <span class="small muted">${escapeHtml(current.subject)} · ${escapeHtml(current.page)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${Math.round(((cardIndex + 1) / items.length) * 100)}%"></div>
        </div>
      </div>

      <div class="flip-stage ${isFlipped ? 'is-back' : ''}" id="vol-flip-stage" role="button" tabindex="0" aria-label="Tap to flip card">
        <div class="flip-stage-meta">
          <span>${isFlipped ? 'ANSWER' : 'QUESTION'} · ${escapeHtml(current.qNo)}</span>
          <span>${escapeHtml(current.badges || '🔢')}</span>
        </div>
        <div class="flip-stage-body">
          ${isFlipped ? mdBoldToHtml(current.answer) : mdBoldToHtml(current.question)}
          ${isFlipped && current.pyqTwist && current.pyqTwist !== '—' ? `<div class="qa-twist">${mdBoldToHtml(current.pyqTwist)}</div>` : ''}
        </div>
        <div class="flip-stage-hint">${isFlipped ? 'Tap to show question' : 'Tap anywhere to reveal answer'}</div>
      </div>

      <div class="anki-btn-row" style="margin-top:12px;padding-top:0;border-top:none;">
        <button type="button" class="anki-btn mastered ${isMastered ? 'active' : ''}" data-vol-rate="mastered">Mastered</button>
        <button type="button" class="anki-btn yellow ${isYellow ? 'active' : ''}" data-vol-rate="yellow">🟡 Forgot 1×</button>
        <button type="button" class="anki-btn red ${isRed ? 'active' : ''}" data-vol-rate="red">🔴 Again</button>
      </div>

      <div class="flip-nav-row">
        <button type="button" class="btn btn-sm" id="btn-vol-prev" ${cardIndex <= 0 ? 'disabled' : ''}>← Prev</button>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-vol-flip">${isFlipped ? 'Question' : 'Flip'}</button>
        <button type="button" class="btn btn-sm btn-primary" id="btn-vol-next" ${cardIndex >= items.length - 1 ? 'disabled' : ''}>Next →</button>
      </div>
    ` : `
      <div class="lane-list">
        ${items.map((r) => `
          <div class="qa-card ${r.reserveTag === 'red' ? 'flag-red' : r.reserveTag === 'yellow' ? 'flag-yellow' : ''}">
            <div class="qa-head">
              <span class="qa-id"><span class="tag-pill">${escapeHtml(r.subject)}</span> <strong>${escapeHtml(r.qNo)}</strong> <span class="muted">${escapeHtml(r.page)}</span></span>
              <span class="qa-badges">${escapeHtml(r.badges || '🔢')}</span>
            </div>
            <div class="small fw-600" style="margin-bottom:4px;">${mdBoldToHtml(r.question)}</div>
            <div class="small text-success">${mdBoldToHtml(r.answer)}</div>
          </div>
        `).join('')}
      </div>
    `}
  `;

  container.querySelector('#vol-subject-select').addEventListener('change', (e) => {
    selectedSubject = e.target.value;
    cardIndex = 0;
    isFlipped = false;
    renderTabVolatile(container, ctx);
  });

  container.querySelector('#btn-vol-mode').addEventListener('click', () => {
    viewMode = viewMode === 'flip' ? 'list' : 'flip';
    renderTabVolatile(container, ctx);
  });

  const stage = container.querySelector('#vol-flip-stage');
  if (stage) {
    const flip = () => { isFlipped = !isFlipped; renderTabVolatile(container, ctx); };
    stage.addEventListener('click', flip);
    stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  }

  const flipBtn = container.querySelector('#btn-vol-flip');
  if (flipBtn) flipBtn.addEventListener('click', () => { isFlipped = !isFlipped; renderTabVolatile(container, ctx); });

  const prevBtn = container.querySelector('#btn-vol-prev');
  if (prevBtn) prevBtn.addEventListener('click', () => { cardIndex = Math.max(0, cardIndex - 1); isFlipped = false; renderTabVolatile(container, ctx); });

  const nextBtn = container.querySelector('#btn-vol-next');
  if (nextBtn) nextBtn.addEventListener('click', () => { cardIndex = Math.min(items.length - 1, cardIndex + 1); isFlipped = false; renderTabVolatile(container, ctx); });

  container.querySelectorAll('[data-vol-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!current) return;
      onRateRow(current, btn.dataset.volRate, { stayQuiet: true });
      if (cardIndex < items.length - 1) {
        cardIndex++;
        isFlipped = false;
      }
      renderTabVolatile(container, ctx);
    });
  });
}
