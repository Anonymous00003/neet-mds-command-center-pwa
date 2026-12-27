/* ==========================================================================
   TAB 1: Today & Tracker (Reads Study Tracker v4)
   Watch Plan (OLD 1-4, NEW 1-3), R1-R5 Revisions, Mock Countdown, Quick Log.
   ========================================================================== */

import { PLANNER_DEFAULTS, SUBJECT_CODES } from './config.js';
import { escapeHtml } from './sync.js';

function daysBetween(dateStrA, dateStrB) {
  const a = new Date(`${dateStrA}T00:00:00`);
  const b = new Date(`${dateStrB}T00:00:00`);
  return Math.round((b - a) / 86400000);
}

function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDate(iso) {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
}

function getPeriodTarget(todayIso) {
  let pct = 60;
  for (const row of PLANNER_DEFAULTS.targetByPeriod) {
    if (todayIso >= row.from) pct = row.pct;
  }
  return pct;
}

let activeLogMode = 'session'; // 'session' | 'mock'

export function renderTabToday(container, ctx) {
  const { state, onMarkRevisionDone, onQuickLogSession, onQuickLogMock } = ctx;
  const tracker = state.data.tracker;
  const todayIso = getTodayISO();

  const daysToTarget = daysBetween(todayIso, PLANNER_DEFAULTS.firstReadTargetDate);
  const daysToHardCap = daysBetween(todayIso, PLANNER_DEFAULTS.firstReadHardCapDate);
  const daysToCutoff = daysBetween(todayIso, PLANNER_DEFAULTS.lateTopicCutoff);
  const isLatePeriod = todayIso >= PLANNER_DEFAULTS.lateTopicCutoff;
  const currentTargetPct = getPeriodTarget(todayIso);

  const watchedPct = tracker.releasedHrs > 0
    ? Math.min(100, Math.round((tracker.watchedHrs / tracker.releasedHrs) * 100))
    : 0;

  const isWeekend = [0, 6].includes(new Date(`${todayIso}T00:00:00`).getDay());
  const todayCapHrs = isWeekend
    ? (PLANNER_DEFAULTS.weekdayVideoHrs * PLANNER_DEFAULTS.weekendFactor).toFixed(2)
    : PLANNER_DEFAULTS.weekdayVideoHrs.toFixed(1);

  const watchPlan = tracker.watchPlan || [];
  const totalWatchMinToday = watchPlan.reduce((sum, l) => sum + (Number(l.watchMin) || 0), 0);
  const totalQuizMinToday = watchPlan.reduce((sum, l) => sum + (Number(l.quizMin) || 0), 0);

  const revisions = tracker.revisions || [];
  const dueOrOverdue = revisions.filter((r) => r.status !== 'done' && r.dueDate <= todayIso);
  const overdueCount = revisions.filter((r) => r.status !== 'done' && r.dueDate < todayIso).length;

  const mocks = tracker.mocks || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Today &amp; Tracker</h1>
        <p class="page-subtitle">${formatShortDate(todayIso)} · ${isWeekend ? `Weekend (${PLANNER_DEFAULTS.weekendFactor}×)` : 'Weekday'} cap: <strong class="mono">${todayCapHrs}h</strong></p>
      </div>
      <span class="count-chip ${daysToTarget <= 30 ? 'danger' : 'accent'}">${daysToTarget}d → 14 Mar</span>
    </div>

    <!-- Hero Countdown & Hours -->
    <div class="hero-metrics">
      <div class="metric-box">
        <span class="metric-label">First-Read</span>
        <div class="metric-val">${daysToTarget}<span class="small muted">d</span></div>
        <div class="metric-note">Hard cap: ${daysToHardCap}d (15 Mar)</div>
      </div>
      <div class="metric-box">
        <span class="metric-label">Left Hrs</span>
        <div class="metric-val">${Number(tracker.leftHrs).toFixed(1)}<span class="small muted">h</span></div>
        <div class="metric-note">of ${Number(tracker.releasedHrs).toFixed(1)}h released</div>
      </div>
      <div class="metric-box">
        <span class="metric-label">Forecast</span>
        <div class="metric-val" style="font-size:15px;padding-top:3px;">${formatShortDate(tracker.forecastFinishDate)}</div>
        <div class="metric-note text-success">${tracker.forecastFinishDate <= PLANNER_DEFAULTS.firstReadHardCapDate ? 'Inside cap' : 'Over cap!'}</div>
      </div>
    </div>

    <div class="card card-tight section">
      <div class="progress-wrap" style="margin-top:0;">
        <div class="progress-meta">
          <span>Watched <strong class="mono">${Number(tracker.watchedHrs).toFixed(1)}h</strong> / ${Number(tracker.releasedHrs).toFixed(1)}h released</span>
          <strong class="mono text-accent">${watchedPct}%</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${watchedPct >= 75 ? 'success' : ''}" style="width:${watchedPct}%"></div>
        </div>
      </div>
      <div class="key-facts-row">
        <span>Goal: <strong>${PLANNER_DEFAULTS.goalScorePct}%</strong> Ortho Mumbai</span>
        <span>Period target: <strong>${currentTargetPct}%</strong></span>
        <span>Cutoff 15-Feb: <strong>${daysToCutoff > 0 ? `${daysToCutoff}d` : 'ACTIVE'}</strong></span>
        <span>Ladder: <strong>${isLatePeriod ? 'Late (1,3,7,14,30)' : 'Std (3,7,21,45,90)'}</strong></span>
        <span>Coaching: <strong>${PLANNER_DEFAULTS.coachingDailyHrs}h/d</strong> till 31-Jan</span>
        <span>Fold-in: <strong>20-Apr-27</strong></span>
      </div>
    </div>

    <!-- Today's Watch Plan (OLD 1-4, NEW 1-3) -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Today’s Watch Plan</h2>
        <span class="count-chip info">${(totalWatchMinToday / 60).toFixed(1)}h vid · ${totalQuizMinToday}m quiz</span>
      </div>
      <div class="lane-list">
        ${watchPlan.length === 0 ? `<div class="card empty-state">No active lanes loaded. Sync with Study Tracker v4.</div>` : watchPlan.map((lane) => `
          <article class="lane-row">
            <div class="lane-top">
              <div class="lane-id-wrap">
                <span class="lane-tag ${lane.type === 'new' ? 'new' : 'old'}">${escapeHtml(lane.lane)}</span>
                <span class="lane-subject">${escapeHtml(lane.subject)}</span>
              </div>
              <span class="lane-min">${escapeHtml(lane.watchMin)} min</span>
            </div>
            <div class="lane-range">
              FROM <span>${escapeHtml(lane.from)}</span><br>
              TO &nbsp;&nbsp;<span>${escapeHtml(lane.to)}</span>
            </div>
            <div class="lane-stats">
              <span>Quiz <strong>${escapeHtml(lane.quizMin)}m</strong></span>
              <span>WB <strong>p.${escapeHtml(lane.wbPages)}</strong></span>
              <span>GOAT <strong>${escapeHtml(lane.goatQs)}Q</strong></span>
              <span>Mock <strong>${escapeHtml(lane.mockStatus)}</strong></span>
              <span>Left <strong>${escapeHtml(lane.leftHrs)}h (${escapeHtml(lane.pct)}%)</strong></span>
            </div>
          </article>
        `).join('')}
      </div>
    </section>

    <!-- Revisions Due / Overdue (R1-R5) -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Revisions Due (R1–R5)</h2>
        <span class="count-chip ${overdueCount > 0 ? 'danger' : 'success'}">${overdueCount > 0 ? `${overdueCount} Overdue` : `${dueOrOverdue.length} Due`}</span>
      </div>
      <div class="lane-list">
        ${revisions.length === 0 ? `<div class="card empty-state">No revisions scheduled yet.</div>` : revisions.map((rev) => {
          const isDone = rev.status === 'done';
          const delta = daysBetween(todayIso, rev.dueDate);
          const isOverdue = !isDone && delta < 0;
          const isDueToday = !isDone && delta === 0;
          return `
            <div class="rev-item ${isOverdue ? 'overdue' : ''} ${isDone ? 'done' : ''}">
              <div class="rev-info">
                <div class="rev-title">${escapeHtml(rev.subject)} · ${escapeHtml(rev.topic.replace(/_/g, ' '))}</div>
                <div class="rev-meta">
                  <span class="tag-pill ${isOverdue ? 'overdue' : isDueToday ? 'due' : isDone ? 'done' : ''}">${escapeHtml(rev.stage)} ${isOverdue ? `OVERDUE ${Math.abs(delta)}d` : isDueToday ? 'TODAY' : isDone ? 'DONE' : `in ${delta}d`}</span>
                  <span class="tag-pill ${rev.ladder === 'Late' ? 'late' : ''}">${escapeHtml(rev.ladder)}</span>
                  <span>Due ${formatShortDate(rev.dueDate)}</span>
                  ${rev.reserveCount > 0 ? `<span>🟡/🔴 <strong>${rev.reserveCount}</strong></span>` : ''}
                </div>
              </div>
              <button type="button" class="btn btn-sm ${isDone ? 'btn-ghost' : 'btn-success'}" data-rev-done="${escapeHtml(rev.id)}" ${isDone ? 'disabled' : ''}>
                ${isDone ? 'Queued' : 'Mark Done'}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Mock Countdown -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Mock Countdown</h2>
        <span class="count-chip">6d window</span>
      </div>
      <div class="lane-list">
        ${mocks.map((m) => {
          const dOpen = daysBetween(todayIso, m.openDate);
          const dClose = daysBetween(todayIso, m.closeDate);
          const isOpen = dOpen <= 0 && dClose >= 0;
          return `
            <div class="mock-row">
              <div>
                <div class="mock-name">${escapeHtml(m.name)}</div>
                <div class="mock-sub">${m.totalQs} Qs · Window: ${formatShortDate(m.openDate)} – ${formatShortDate(m.closeDate)}</div>
              </div>
              <div class="mock-right">
                <span class="tag-pill ${isOpen ? (dClose <= 2 ? 'overdue' : 'due') : ''}">${isOpen ? `OPEN · ${dClose}d left` : dOpen > 0 ? `Opens in ${dOpen}d` : 'Closed'}</span>
              </div>
              <div class="mock-window">
                <span>Hrs/day needed: <strong>${escapeHtml(m.leftHrsNeeded)} h/d</strong></span>
                <span>Window left: <strong>${Math.max(0, dClose)}d / 6d</strong></span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Quick Log (Lecture/Quiz OR Mock OMR +4/-1) -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Quick Log (Offline Queue)</h2>
        <span class="count-chip accent">Raw input only</span>
      </div>
      <div class="card">
        <div class="segmented" role="tablist">
          <button type="button" class="seg-btn ${activeLogMode === 'session' ? 'active' : ''}" data-log-mode="session">Lecture / Quiz</button>
          <button type="button" class="seg-btn ${activeLogMode === 'mock' ? 'active' : ''}" data-log-mode="mock">Mock OMR (+4/−1)</button>
        </div>

        ${activeLogMode === 'session' ? `
          <form id="quick-session-form" class="form-grid">
            <div class="field">
              <label for="log-subject">Subject</label>
              <select id="log-subject" required>
                ${SUBJECT_CODES.map((s) => `<option value="${s}" ${s === 'ORTHO' ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="log-lane">Lane</label>
              <select id="log-lane">
                <option value="OLD 1">OLD 1</option>
                <option value="OLD 2">OLD 2</option>
                <option value="OLD 3">OLD 3</option>
                <option value="OLD 4">OLD 4</option>
                <option value="NEW 1">NEW 1</option>
                <option value="NEW 2">NEW 2</option>
                <option value="NEW 3">NEW 3</option>
              </select>
            </div>
            <div class="field">
              <label for="log-watch-min">Watched (min)</label>
              <input id="log-watch-min" type="number" min="0" max="720" value="45" inputmode="numeric" required>
            </div>
            <div class="field">
              <label for="log-quiz-min">Quiz (min)</label>
              <input id="log-quiz-min" type="number" min="0" max="360" value="15" inputmode="numeric">
            </div>
            <div class="field form-full">
              <label for="log-topic-note">Lecture / Timestamp / Note</label>
              <input id="log-topic-note" type="text" placeholder="e.g. Growth & Dev L05 @ 34:10">
            </div>
            <div class="form-full">
              <button type="submit" class="btn btn-primary btn-block">Queue Session Log</button>
            </div>
          </form>
        ` : `
          <form id="quick-mock-form" class="form-grid">
            <div class="field form-full">
              <label for="omr-mock-name">Mock Test Name</label>
              <input id="omr-mock-name" type="text" value="Subject Test 05 — ORTHO" required>
            </div>
            <div class="field">
              <label for="omr-correct">Correct (+4)</label>
              <input id="omr-correct" type="number" min="0" max="240" value="72" inputmode="numeric" required>
            </div>
            <div class="field">
              <label for="omr-wrong">Wrong (−1)</label>
              <input id="omr-wrong" type="number" min="0" max="240" value="18" inputmode="numeric" required>
            </div>
            <div class="field">
              <label for="omr-left">Left (0)</label>
              <input id="omr-left" type="number" min="0" max="240" value="10" inputmode="numeric" required>
            </div>
            <div class="field">
              <label for="omr-total">Total Qs</label>
              <input id="omr-total" type="number" min="1" max="300" value="100" inputmode="numeric" required>
            </div>
            <div class="form-full omr-summary" id="omr-live-preview"></div>
            <div class="field form-full">
              <label for="omr-wrong-list">Wrong / Left Q Numbers (comma-separated)</label>
              <input id="omr-wrong-list" type="text" placeholder="e.g. 4, 17, 29, 44, 62, 81">
            </div>
            <div class="form-full">
              <button type="submit" class="btn btn-primary btn-block">Queue MOCK_SHEET Entry</button>
            </div>
          </form>
        `}
      </div>
    </section>
  `;

  // Event bindings
  container.querySelectorAll('[data-rev-done]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onMarkRevisionDone(btn.dataset.revDone);
    });
  });

  container.querySelectorAll('[data-log-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeLogMode = btn.dataset.logMode;
      renderTabToday(container, ctx);
    });
  });

  const sessionForm = container.querySelector('#quick-session-form');
  if (sessionForm) {
    sessionForm.addEventListener('submit', (e) => {
      e.preventDefault();
      onQuickLogSession({
        date: todayIso,
        subject: container.querySelector('#log-subject').value,
        lane: container.querySelector('#log-lane').value,
        watchMin: Number(container.querySelector('#log-watch-min').value) || 0,
        quizMin: Number(container.querySelector('#log-quiz-min').value) || 0,
        note: container.querySelector('#log-topic-note').value.trim()
      });
    });
  }

  const mockForm = container.querySelector('#quick-mock-form');
  if (mockForm) {
    const updateOmr = () => {
      const c = Number(container.querySelector('#omr-correct').value) || 0;
      const w = Number(container.querySelector('#omr-wrong').value) || 0;
      const l = Number(container.querySelector('#omr-left').value) || 0;
      const t = Math.max(1, Number(container.querySelector('#omr-total').value) || (c + w + l) || 1);
      const score = c * 4 - w;
      const maxScore = t * 4;
      const pct = ((score / maxScore) * 100).toFixed(1);
      const acc = c + w > 0 ? ((c / (c + w)) * 100).toFixed(1) : '0.0';
      const el = container.querySelector('#omr-live-preview');
      if (el) {
        el.innerHTML = `
          <div>
            <div class="omr-stat-val text-accent">${score}/${maxScore}</div>
            <div class="omr-stat-lbl">Score (+4/−1)</div>
          </div>
          <div>
            <div class="omr-stat-val ${Number(pct) >= PLANNER_DEFAULTS.goalScorePct ? 'text-success' : ''}">${pct}%</div>
            <div class="omr-stat-lbl">Paper % (Goal 78%)</div>
          </div>
          <div>
            <div class="omr-stat-val">${acc}%</div>
            <div class="omr-stat-lbl">Accuracy</div>
          </div>
        `;
      }
      return { score, maxScore, pct: Number(pct), acc: Number(acc), c, w, l, t };
    };
    updateOmr();
    ['#omr-correct', '#omr-wrong', '#omr-left', '#omr-total'].forEach((sel) => {
      container.querySelector(sel).addEventListener('input', updateOmr);
    });
    mockForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const stats = updateOmr();
      onQuickLogMock({
        date: todayIso,
        mockName: container.querySelector('#omr-mock-name').value.trim(),
        ...stats,
        wrongLeftList: container.querySelector('#omr-wrong-list').value.trim()
      });
    });
  }
}
