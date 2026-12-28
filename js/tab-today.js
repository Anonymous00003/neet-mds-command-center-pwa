/* ==========================================================================
   TAB 1: Clean, Topper-Level "Today" Cockpit (No Playback-Speed Math)
   - Lecture hours covered vs. left + days to 14-Mar / 15-Mar hard cap
   - Simple Daily Target & Subject-Hour Allocator (persisted in localStorage)
     showing instant On Target vs. Short by X hr + optional Sheet LOG mirror
   - Exact Watch Lane details (FROM/TO timestamp, Quiz, WB, GOAT Qs remaining)
   - Top 3 most overdue Revisions with "Show all" toggle
   - Mock Countdown & compact Quick Log (Lecture/Quiz + Mock OMR +4/−1)
   ========================================================================== */

import { PLANNER_DEFAULTS, SUBJECT_CODES } from './config.js';
import { escapeHtml } from './sync.js';

const DAILY_TARGET_KEY = 'mds27:daily_target_v1';

const DEFAULT_DAILY_TARGET = {
  goalHrs: 5.0,
  rows: [
    { subject: 'CONS', hrs: 2.5 },
    { subject: 'PHARMA', hrs: 2.0 },
    { subject: 'ORTHO', hrs: 0.5 }
  ]
};

function loadDailyTarget() {
  try {
    const raw = localStorage.getItem(DAILY_TARGET_KEY);
    if (!raw) return structuredClone(DEFAULT_DAILY_TARGET);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.rows)) return structuredClone(DEFAULT_DAILY_TARGET);
    return {
      goalHrs: Number(parsed.goalHrs) > 0 ? Number(parsed.goalHrs) : 5.0,
      rows: parsed.rows.map((r) => ({
        subject: SUBJECT_CODES.includes(r.subject) ? r.subject : 'ORTHO',
        hrs: Math.max(0, Number(r.hrs) || 0)
      }))
    };
  } catch {
    return structuredClone(DEFAULT_DAILY_TARGET);
  }
}

function saveDailyTarget(target) {
  try {
    localStorage.setItem(DAILY_TARGET_KEY, JSON.stringify(target));
  } catch {}
}

function fmtHrs(val) {
  const n = Number(val) || 0;
  return Number.isInteger(n) ? `${n}` : n.toFixed(1).replace(/\.0$/, '');
}

function daysBetween(dateStrA, dateStrB) {
  if (!dateStrA || !dateStrB) return 0;
  const a = new Date(`${dateStrA}T00:00:00`);
  const b = new Date(`${dateStrB}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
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
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
}

let activeLogMode = 'session'; // 'session' | 'mock'
let showAllRevisions = false;
let dailyTarget = loadDailyTarget();

export function renderTabToday(container, ctx) {
  const { state, onMarkRevisionDone, onQuickLogSession, onQuickLogMock, onMirrorDailyTarget } = ctx;
  const tracker = state.data.tracker;
  const todayIso = getTodayISO();

  const daysToTarget = daysBetween(todayIso, PLANNER_DEFAULTS.firstReadTargetDate);
  const daysToHardCap = daysBetween(todayIso, PLANNER_DEFAULTS.firstReadHardCapDate);
  const watchedPct = tracker.releasedHrs > 0
    ? Math.min(100, Math.round((tracker.watchedHrs / tracker.releasedHrs) * 100))
    : 0;

  // Daily Target calculations (straight hours — ZERO playback-speed math)
  const allocatedHrs = dailyTarget.rows.reduce((sum, r) => sum + (Number(r.hrs) || 0), 0);
  const diffHrs = Number((allocatedHrs - dailyTarget.goalHrs).toFixed(2));
  const isOnTarget = diffHrs >= 0;
  const targetPct = dailyTarget.goalHrs > 0
    ? Math.min(100, Math.round((allocatedHrs / dailyTarget.goalHrs) * 100))
    : 0;

  // Watch Plan lanes
  const watchPlan = tracker.watchPlan || [];
  const totalWatchMinToday = watchPlan.reduce((sum, l) => sum + (Number(l.watchMin) || 0), 0);
  const totalQuizMinToday = watchPlan.reduce((sum, l) => sum + (Number(l.quizMin) || 0), 0);
  const subjectStats = tracker.subjectStats || {};

  // Revisions: sort most overdue first, cap to top 3 unless toggled
  const allRevs = [...(tracker.revisions || [])].sort((a, b) => {
    const aDone = a.status === 'done' ? 1 : 0;
    const bDone = b.status === 'done' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'));
  });
  const overdueCount = allRevs.filter((r) => r.status !== 'done' && r.dueDate && r.dueDate < todayIso).length;
  const pendingRevCount = allRevs.filter((r) => r.status !== 'done').length;
  const visibleRevs = showAllRevisions ? allRevs : allRevs.slice(0, 3);

  const mocks = tracker.mocks || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Today Cockpit</h1>
        <p class="page-subtitle">${formatShortDate(todayIso)} · Target 14 Mar · Cap 15 Mar</p>
      </div>
      <span class="count-chip ${daysToTarget <= 30 ? 'danger' : 'accent'}">${daysToTarget}d left</span>
    </div>

    <!-- Compact Topper Hero Metrics (No playback-speed math) -->
    <div class="hero-metrics">
      <div class="metric-box">
        <span class="metric-label">Covered</span>
        <div class="metric-val text-success">${Number(tracker.watchedHrs).toFixed(1)}<span class="small muted">h</span></div>
        <div class="metric-note">${watchedPct}% of ${Number(tracker.releasedHrs).toFixed(1)}h</div>
      </div>
      <div class="metric-box">
        <span class="metric-label">Hours Left</span>
        <div class="metric-val text-accent">${Number(tracker.leftHrs).toFixed(1)}<span class="small muted">h</span></div>
        <div class="metric-note">Hard cap: ${daysToHardCap}d</div>
      </div>
      <div class="metric-box">
        <span class="metric-label">Forecast</span>
        <div class="metric-val" style="font-size:15px;padding-top:3px;">${formatShortDate(tracker.forecastFinishDate)}</div>
        <div class="metric-note ${tracker.forecastFinishDate <= PLANNER_DEFAULTS.firstReadHardCapDate ? 'text-success' : 'text-danger'}">
          ${tracker.forecastFinishDate <= PLANNER_DEFAULTS.firstReadHardCapDate ? 'On pace' : 'Over cap'}
        </div>
      </div>
    </div>

    <div class="card card-tight section">
      <div class="progress-wrap" style="margin-top:0;">
        <div class="progress-meta">
          <span>Released lectures watched</span>
          <strong class="mono text-accent">${watchedPct}%</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${watchedPct >= 75 ? 'success' : ''}" style="width:${watchedPct}%"></div>
        </div>
      </div>
      <div class="key-facts-row">
        <span>Goal: <strong>${PLANNER_DEFAULTS.goalScorePct}%</strong> GDC Mumbai Ortho</span>
        <span>Cutoff: <strong>15-Feb-27</strong></span>
        <span>Fold-in: <strong>20-Apr-27</strong></span>
      </div>
    </div>

    <!-- SIMPLE DAILY TARGET & SUBJECT-HOUR ALLOCATOR (localStorage) -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Daily Target</h2>
        <span class="count-chip ${isOnTarget ? 'success' : 'danger'}" id="dt-status-chip">
          ${isOnTarget
            ? (diffHrs > 0 ? `On Target (+${fmtHrs(diffHrs)}h)` : 'On Target')
            : `Short by ${fmtHrs(Math.abs(diffHrs))} hr`}
        </span>
      </div>
      <div class="card card-tight">
        <div class="dt-goal-row">
          <span class="small fw-600 secondary">Goal (hrs/day)</span>
          <div class="dt-presets">
            ${[4, 5, 6, 7].map((h) => `
              <button type="button" class="dt-preset-btn ${Number(dailyTarget.goalHrs) === h ? 'active' : ''}" data-goal-preset="${h}">${h}h</button>
            `).join('')}
          </div>
          <input id="dt-goal-input" type="number" step="0.5" min="0.5" max="16" value="${escapeHtml(dailyTarget.goalHrs)}" class="dt-num-input" aria-label="Daily lecture goal in hours">
        </div>

        <div class="dt-rows" id="dt-rows">
          ${dailyTarget.rows.map((row, idx) => `
            <div class="dt-row">
              <select data-dt-subj="${idx}" aria-label="Subject ${idx + 1}">
                ${SUBJECT_CODES.map((s) => `<option value="${s}" ${s === row.subject ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              <input type="number" step="0.5" min="0" max="16" value="${escapeHtml(row.hrs)}" data-dt-hrs="${idx}" class="dt-num-input" aria-label="Hours for ${escapeHtml(row.subject)}">
              <span class="small muted">h</span>
              <button type="button" class="reserve-btn dt-rm-btn" data-dt-rm="${idx}" aria-label="Remove row" ${dailyTarget.rows.length <= 1 ? 'disabled' : ''}>✕</button>
            </div>
          `).join('')}
        </div>

        <div class="progress-wrap" style="margin-top:9px;">
          <div class="progress-meta">
            <span>Planned <strong class="mono">${fmtHrs(allocatedHrs)}h</strong> / <strong class="mono">${fmtHrs(dailyTarget.goalHrs)}h</strong></span>
            <span class="xsmall ${isOnTarget ? 'text-success' : 'text-danger'} fw-600">
              ${isOnTarget ? 'Saved locally' : `Add ${fmtHrs(Math.abs(diffHrs))}h`}
            </span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${isOnTarget ? 'success' : ''}" style="width:${targetPct}%"></div>
          </div>
        </div>

        <div class="btn-row" style="margin-top:9px;">
          <button type="button" class="btn btn-sm" id="btn-dt-add">+ Subject</button>
          <button type="button" class="btn btn-sm btn-ghost" style="margin-left:auto;" id="btn-dt-mirror" title="Optional: queue note to LOG col L">Mirror to LOG</button>
        </div>
      </div>
    </section>

    <!-- Today's Watch Plan (exact lanes from DASHBOARD!A6:M12) -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Watch Lanes</h2>
        <span class="count-chip info">${fmtHrs(Number((totalWatchMinToday / 60).toFixed(1)))}h · ${totalQuizMinToday}m quiz</span>
      </div>
      <div class="lane-list">
        ${watchPlan.length === 0 ? `<div class="card empty-state">No active lanes loaded. Pull Live in Sync tab.</div>` : watchPlan.map((lane) => {
          const st = subjectStats[lane.subject];
          const goatLeftVal = lane.goatLeft !== undefined ? lane.goatLeft : (st ? st.goatLeft : null);
          const goatLabel = goatLeftVal !== null && (lane.goatTotal > 0 || (st && st.goatTotal > 0))
            ? `${goatLeftVal} left`
            : (lane.goatQs || '-');
          return `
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
                <span>WB <strong>${escapeHtml(lane.wbPages)}</strong></span>
                <span>GOAT <strong>${escapeHtml(goatLabel)}</strong></span>
                <span>Mock <strong>${escapeHtml(lane.mockStatus)}</strong></span>
                <span>Left <strong>${escapeHtml(lane.leftHrs)}h (${escapeHtml(lane.pct)}%)</strong></span>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Revisions Due (Top 3 most overdue + Show all toggle) -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Revisions Due</h2>
        <span class="count-chip ${overdueCount > 0 ? 'danger' : 'success'}">
          ${overdueCount > 0 ? `${overdueCount} Overdue` : `${pendingRevCount} Pending`}
        </span>
      </div>
      <div class="lane-list">
        ${visibleRevs.length === 0 ? `<div class="card empty-state">No revisions scheduled yet.</div>` : visibleRevs.map((rev) => {
          const isDone = rev.status === 'done';
          const delta = daysBetween(todayIso, rev.dueDate);
          const isOverdue = !isDone && rev.dueDate && delta < 0;
          const isDueToday = !isDone && rev.dueDate && delta === 0;
          return `
            <div class="rev-item ${isOverdue ? 'overdue' : ''} ${isDone ? 'done' : ''}">
              <div class="rev-info">
                <div class="rev-title">${escapeHtml(rev.subject)} · ${escapeHtml(String(rev.topic || '').replace(/_/g, ' '))}</div>
                <div class="rev-meta">
                  <span class="tag-pill ${isOverdue ? 'overdue' : isDueToday ? 'due' : isDone ? 'done' : ''}">${escapeHtml(rev.stage)} ${isOverdue ? `OVERDUE ${Math.abs(delta)}d` : isDueToday ? 'TODAY' : isDone ? 'DONE' : `in ${delta}d`}</span>
                  <span class="tag-pill ${rev.ladder === 'Late' ? 'late' : ''}">${escapeHtml(rev.ladder)}</span>
                  <span>Due ${formatShortDate(rev.dueDate)}</span>
                </div>
              </div>
              <button type="button" class="btn btn-sm ${isDone ? 'btn-ghost' : 'btn-success'}" data-rev-done="${escapeHtml(rev.id)}" ${isDone ? 'disabled' : ''}>
                ${isDone ? 'Queued' : 'Mark Done'}
              </button>
            </div>
          `;
        }).join('')}
      </div>
      ${allRevs.length > 3 ? `
        <button type="button" class="btn btn-sm btn-ghost btn-block" style="margin-top:8px;" id="btn-toggle-all-revs">
          ${showAllRevisions ? 'Show top 3 only' : `Show all (${allRevs.length})`}
        </button>
      ` : ''}
    </section>

    <!-- Mock Countdown -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Mock Countdown</h2>
        <span class="count-chip">6d window</span>
      </div>
      <div class="lane-list">
        ${mocks.length === 0 ? `<div class="card empty-state">No upcoming mocks in Dashboard.</div>` : mocks.map((m) => {
          const dOpen = daysBetween(todayIso, m.openDate);
          const dClose = daysBetween(todayIso, m.closeDate);
          const isOpen = dOpen <= 0 && dClose >= 0;
          return `
            <div class="mock-row">
              <div>
                <div class="mock-name">${escapeHtml(m.name)}</div>
                <div class="mock-sub">${m.totalQs || 100} Qs · Window: ${formatShortDate(m.openDate)} – ${formatShortDate(m.closeDate)}</div>
              </div>
              <div class="mock-right">
                <span class="tag-pill ${isOpen ? (dClose <= 2 ? 'overdue' : 'due') : ''}">${isOpen ? `OPEN · ${dClose}d left` : dOpen > 0 ? `Opens in ${dOpen}d` : 'Closed'}</span>
              </div>
              <div class="mock-window">
                <span>Hrs left: <strong>${escapeHtml(m.leftHrs ?? '—')}h</strong></span>
                <span>Hrs/day needed: <strong>${escapeHtml(m.leftHrsNeeded ?? '—')} h/d</strong></span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Compact Quick Log -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Quick Log</h2>
        <span class="count-chip accent">LOG raw input</span>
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
              <label for="log-lane">Lecture # / Timestamp</label>
              <input id="log-lane" type="text" placeholder="e.g. Lec 6 @ 1h 20m">
            </div>
            <div class="field">
              <label for="log-watch-min">Video (min)</label>
              <input id="log-watch-min" type="number" min="0" max="720" value="45" inputmode="numeric" required>
            </div>
            <div class="field">
              <label for="log-quiz-min">Quiz (min)</label>
              <input id="log-quiz-min" type="number" min="0" max="360" value="0" inputmode="numeric">
            </div>
            <div class="field form-full">
              <label for="log-topic-note">Notes / Missed Skeleton Items</label>
              <input id="log-topic-note" type="text" placeholder="Optional note or reserve Qs">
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
              <label for="omr-wrong-list">Wrong / Left Q Numbers</label>
              <input id="omr-wrong-list" type="text" placeholder="e.g. 4, 17, 29, 44">
            </div>
            <div class="form-full">
              <button type="submit" class="btn btn-primary btn-block">Queue Mock Log (LOG M–S)</button>
            </div>
          </form>
        `}
      </div>
    </section>
  `;

  /* ---- Daily Target bindings (persisted in localStorage) ---- */
  const refreshTarget = () => {
    saveDailyTarget(dailyTarget);
    renderTabToday(container, ctx);
  };

  container.querySelectorAll('[data-goal-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      dailyTarget.goalHrs = Number(btn.dataset.goalPreset);
      refreshTarget();
    });
  });

  const goalInput = container.querySelector('#dt-goal-input');
  goalInput.addEventListener('change', () => {
    const val = parseFloat(goalInput.value);
    if (Number.isFinite(val) && val > 0) {
      dailyTarget.goalHrs = Math.min(16, Math.max(0.5, val));
      refreshTarget();
    }
  });

  container.querySelectorAll('[data-dt-subj]').forEach((sel) => {
    sel.addEventListener('change', () => {
      dailyTarget.rows[Number(sel.dataset.dtSubj)].subject = sel.value;
      saveDailyTarget(dailyTarget);
    });
  });

  container.querySelectorAll('[data-dt-hrs]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const idx = Number(inp.dataset.dtHrs);
      dailyTarget.rows[idx].hrs = Math.max(0, parseFloat(inp.value) || 0);
      refreshTarget();
    });
  });

  container.querySelectorAll('[data-dt-rm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (dailyTarget.rows.length <= 1) return;
      dailyTarget.rows.splice(Number(btn.dataset.dtRm), 1);
      refreshTarget();
    });
  });

  container.querySelector('#btn-dt-add').addEventListener('click', () => {
    const used = new Set(dailyTarget.rows.map((r) => r.subject));
    const nextSubj = SUBJECT_CODES.find((s) => !used.has(s)) || 'ORTHO';
    dailyTarget.rows.push({ subject: nextSubj, hrs: 1.0 });
    refreshTarget();
  });

  container.querySelector('#btn-dt-mirror').addEventListener('click', () => {
    const summaryText = dailyTarget.rows.map((r) => `${r.subject}:${fmtHrs(r.hrs)}h`).join(', ');
    onMirrorDailyTarget({
      date: todayIso,
      goalHrs: dailyTarget.goalHrs,
      allocatedHrs,
      summaryText
    });
  });

  /* ---- Revisions bindings ---- */
  container.querySelectorAll('[data-rev-done]').forEach((btn) => {
    btn.addEventListener('click', () => onMarkRevisionDone(btn.dataset.revDone));
  });

  const revToggleBtn = container.querySelector('#btn-toggle-all-revs');
  if (revToggleBtn) {
    revToggleBtn.addEventListener('click', () => {
      showAllRevisions = !showAllRevisions;
      renderTabToday(container, ctx);
    });
  }

  /* ---- Quick Log bindings ---- */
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
        lane: container.querySelector('#log-lane').value.trim(),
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
            <div class="omr-stat-lbl">Paper % (78% goal)</div>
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
