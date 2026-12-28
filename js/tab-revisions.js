/* ==========================================================================
   TAB 1: Revisions (Schedule & Forgetting %)
   Shows ALL topics sorted strictly Overdue -> Today -> Upcoming.
   Displays exact Topic Name, Page Range, Next Revision Date, and
   "% Still Forgetting" (count of 🟡/🔴 items / total items in topic).
   ========================================================================== */

import { PLANNER_DEFAULTS, addDaysISO } from './config.js';
import { escapeHtml } from './sync.js';
import { getDuePyqRetries, pyqHitKey, formatPyqRefLabel, getTodayISO } from './pyq-utils.js';

function daysBetween(aIso, bIso) {
  if (!aIso || !bIso) return 9999;
  const a = new Date(`${aIso}T00:00:00`);
  const b = new Date(`${bIso}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 9999;
  return Math.round((b - a) / 86400000);
}

function formatShortDate(iso) {
  if (!iso) return 'Unscheduled';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
}

function isForgotItem(row) {
  const s = String(row.revisionStatus || '');
  return row.reserveTag === 'yellow' || row.reserveTag === 'red' || s.includes('🟡') || s.includes('🔴') || /forgot/i.test(s);
}

function isMasteredItem(row) {
  if (isForgotItem(row)) return false;
  return Boolean(row.isMastered || /mastered/i.test(String(row.revisionStatus || '')));
}

export function computeTopicSchedule(data, todayIso) {
  const covs = data.noteCoverage || [];
  const skelRows = data.skeletonRows || [];
  const sheetRevs = (data.tracker && Array.isArray(data.tracker.revisions)) ? data.tracker.revisions : [];

  // Build unique topic list from NOTE_COVERAGE + any skeletonRows not listed in NOTE_COVERAGE
  const map = new Map();
  for (const c of covs) {
    const key = `${c.subject}||${c.topic}`;
    map.set(key, {
      subject: c.subject,
      topic: c.topic,
      pageRange: c.notesPages || '—',
      dateAdded: c.dateAdded || '',
      explicitDue: c.nextRevisionDate || '',
      explicitStage: c.revisionStage || '',
      declaredTotal: Number(c.totalQs) || 0
    });
  }
  for (const r of skelRows) {
    const key = `${r.subject}||${r.topic}`;
    if (!map.has(key)) {
      map.set(key, {
        subject: r.subject,
        topic: r.topic,
        pageRange: r.page || '—',
        dateAdded: '',
        explicitDue: '',
        explicitStage: '',
        declaredTotal: 0
      });
    }
  }

  const topics = [];
  for (const info of map.values()) {
    const rows = skelRows.filter((r) => r.subject === info.subject && r.topic === info.topic);
    const total = rows.length || info.declaredTotal || 0;
    const forgotCount = rows.filter(isForgotItem).length;
    const masteredCount = rows.filter(isMasteredItem).length;
    const forgettingPct = total > 0 ? Math.round((forgotCount / total) * 100) : 0;

    // Determine Next Revision Date: explicit -> matching REVISIONS row -> Date Added + ladder step
    let dueDate = info.explicitDue;
    let stage = info.explicitStage || 'R1';
    if (!dueDate) {
      const matchedRev = sheetRevs
        .filter((rv) => rv.status !== 'done' && String(rv.subject || '').toUpperCase() === String(info.subject || '').toUpperCase() && rv.dueDate)
        .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))[0];
      if (matchedRev) {
        dueDate = matchedRev.dueDate;
        stage = matchedRev.stage || stage;
      } else if (info.dateAdded) {
        const isLate = info.dateAdded >= PLANNER_DEFAULTS.lateTopicCutoff;
        const firstGap = isLate ? PLANNER_DEFAULTS.lateLadder[0] : PLANNER_DEFAULTS.standardLadder[0];
        dueDate = addDaysISO(info.dateAdded, firstGap);
        stage = 'R1';
      }
    }

    const delta = dueDate ? daysBetween(todayIso, dueDate) : 9999;
    let bucket = 'upcoming';
    if (delta < 0) bucket = 'overdue';
    else if (delta === 0) bucket = 'today';

    topics.push({
      ...info,
      total,
      forgotCount,
      masteredCount,
      forgettingPct,
      dueDate,
      stage,
      delta,
      bucket
    });
  }

  // Strictly Overdue -> Today -> Upcoming (then earliest dueDate, then highest forgetting %)
  const rank = { overdue: 0, today: 1, upcoming: 2 };
  topics.sort((a, b) => {
    if (rank[a.bucket] !== rank[b.bucket]) return rank[a.bucket] - rank[b.bucket];
    if (a.delta !== b.delta) return a.delta - b.delta;
    return b.forgettingPct - a.forgettingPct;
  });

  return topics;
}

export function renderTabRevisions(container, ctx) {
  const { state, onOpenTopicInQA, onOpenPyqInQA } = ctx;
  const todayIso = getTodayISO();
  const topics = computeTopicSchedule(state.data, todayIso);
  const duePyqRetries = getDuePyqRetries(state.data.pyqHits || [], todayIso);
  const dueWrongCount = duePyqRetries.filter((x) => x.status === 'Wrong').length;
  const dueGuessCount = duePyqRetries.filter((x) => x.status === 'Guessed').length;

  const overdueCount = topics.filter((t) => t.bucket === 'overdue').length;
  const todayCount = topics.filter((t) => t.bucket === 'today').length;
  const upcomingCount = topics.filter((t) => t.bucket === 'upcoming').length;

  const groups = [
    { key: 'overdue', title: 'Overdue', items: topics.filter((t) => t.bucket === 'overdue'), chipCls: 'danger' },
    { key: 'today', title: 'Due Today', items: topics.filter((t) => t.bucket === 'today'), chipCls: 'accent' },
    { key: 'upcoming', title: 'Upcoming', items: topics.filter((t) => t.bucket === 'upcoming'), chipCls: 'info' }
  ];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Revisions</h1>
        <p class="page-subtitle">Tap any topic or due PYQ to recall</p>
      </div>
      <span class="count-chip ${overdueCount + duePyqRetries.length > 0 ? 'danger' : 'success'}">${topics.length} topics</span>
    </div>

    <div class="hero-metrics">
      <div class="metric-box">
        <span class="metric-label">Overdue</span>
        <div class="metric-val ${overdueCount > 0 ? 'text-danger' : 'text-success'}">${overdueCount}</div>
        <div class="metric-note">topics</div>
      </div>
      <div class="metric-box">
        <span class="metric-label">PYQ Retry</span>
        <div class="metric-val ${duePyqRetries.length > 0 ? 'text-danger' : 'text-success'}">${duePyqRetries.length}</div>
        <div class="metric-note">${dueWrongCount}W · ${dueGuessCount}G</div>
      </div>
      <div class="metric-box">
        <span class="metric-label">Today</span>
        <div class="metric-val text-accent">${todayCount}</div>
        <div class="metric-note">upcoming ${upcomingCount}</div>
      </div>
    </div>

    ${duePyqRetries.length > 0 ? `
      <section class="section" id="due-pyq-retries-strip">
        <div class="section-header">
          <h2 class="section-title">Due PYQ Retries</h2>
          <span class="count-chip danger">${dueWrongCount > 0 ? `${dueWrongCount} wrong` : ''}${dueWrongCount > 0 && dueGuessCount > 0 ? ' · ' : ''}${dueGuessCount > 0 ? `${dueGuessCount} guessed` : ''}</span>
        </div>
        <div class="pyq-retry-strip">
          ${duePyqRetries.map(({ hit, status, delta }) => {
            const pk = pyqHitKey(hit);
            const subj = hit.matchedSubject || hit.subject || '';
            const topic = hit.matchedTopic || hit.topic || '';
            const dueLbl = delta < 0 ? `${Math.abs(delta)}d overdue` : 'Due today';
            const countLbl = status === 'Wrong'
              ? `Wrong ×${Number(hit.wrongCount) || 1}`
              : `Guessed ×${Number(hit.guessCount) || 1}`;
            const stem = String(hit.questionStem || hit.stem || '').trim();
            return `
              <button type="button" class="pyq-retry-card status-${status.toLowerCase()}" data-open-pyq="${escapeHtml(subj)}||${escapeHtml(topic)}||${escapeHtml(pk)}">
                <div class="pyq-retry-top">
                  <span class="tag-pill ${status === 'Wrong' ? 'overdue' : 'late'}">${escapeHtml(status)}</span>
                  <span class="mono xsmall muted">${escapeHtml(dueLbl)}</span>
                </div>
                <div class="pyq-retry-ref mono">${escapeHtml(formatPyqRefLabel(hit))}</div>
                <div class="pyq-retry-stem">${escapeHtml(stem.length > 96 ? `${stem.slice(0, 96)}…` : stem)}</div>
                <div class="pyq-retry-meta">
                  <span class="tag-pill">${escapeHtml(subj)}</span>
                  <span class="pyq-retry-topic">${escapeHtml(topic.replace(/_/g, ' '))}</span>
                  <span class="mono xsmall muted">${escapeHtml(countLbl)} · ${Number(hit.intervalDays) || 0}d</span>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </section>
    ` : ''}

    ${topics.length === 0 ? `
      <div class="card empty-state">No topics cached yet. Tap <strong>Pull Live</strong> in the top bar.</div>
    ` : groups.filter((g) => g.items.length > 0).map((g) => `
      <section class="section">
        <div class="section-header">
          <h2 class="section-title">${escapeHtml(g.title)}</h2>
          <span class="count-chip ${g.chipCls}">${g.items.length}</span>
        </div>
        <div class="lane-list">
          ${g.items.map((t) => {
            const dueLabel = t.delta === 9999
              ? 'No date'
              : t.delta < 0
                ? `${t.stage} · ${Math.abs(t.delta)}d overdue`
                : t.delta === 0
                  ? `${t.stage} · Today`
                  : `${t.stage} · in ${t.delta}d`;
            const barCls = t.forgettingPct >= 40 ? 'high' : t.forgettingPct === 0 ? 'zero' : '';
            return `
              <button type="button" class="rev-topic-card bucket-${t.bucket}" data-open-qa="${escapeHtml(t.subject)}||${escapeHtml(t.topic)}">
                <div class="rev-topic-top">
                  <span class="tag-pill">${escapeHtml(t.subject)}</span>
                  <span class="tag-pill ${t.bucket === 'overdue' ? 'overdue' : t.bucket === 'today' ? 'due' : ''}">${escapeHtml(dueLabel)}</span>
                </div>
                <div class="rev-topic-name">${escapeHtml(t.topic.replace(/_/g, ' '))}</div>
                <div class="rev-topic-meta">
                  <span class="mono">Pages <strong>${escapeHtml(t.pageRange)}</strong></span>
                  <span>Next <strong>${escapeHtml(formatShortDate(t.dueDate))}</strong></span>
                  <span><strong>${t.masteredCount}/${t.total}</strong> mastered</span>
                </div>
                <div class="forget-bar-wrap">
                  <div class="forget-bar-track">
                    <div class="forget-bar-fill ${barCls}" style="width:${t.forgettingPct}%"></div>
                  </div>
                  <span class="small mono ${t.forgettingPct >= 40 ? 'text-danger' : t.forgettingPct > 0 ? 'text-accent' : 'text-success'} fw-700" style="white-space:nowrap;">
                    ${t.forgettingPct}% forgetting
                  </span>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </section>
    `).join('')}
  `;

  container.querySelectorAll('[data-open-qa]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [subject, topic] = btn.dataset.openQa.split('||');
      onOpenTopicInQA(subject, topic);
    });
  });

  container.querySelectorAll('[data-open-pyq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [subject, topic, pk] = btn.dataset.openPyq.split('||');
      if (onOpenPyqInQA) onOpenPyqInQA(subject, topic, pk);
      else onOpenTopicInQA(subject, topic);
    });
  });
}
