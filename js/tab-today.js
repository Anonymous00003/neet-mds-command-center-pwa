/* ==========================================================================
   TAB 1: Today Cockpit (v6)
   Order:
     1. Hero Metrics (Covered, Hours Left, Forecast) + Progress Bar
     2. Watch Lanes — matches EVERY subject in Daily Target (NO "OLD"/"NEW" tags),
        shows FROM/TO timestamps, left hrs, % left, and <=1.0h finish/overflow banner
     3. Revisions Due — top 3 most overdue with "Show all" toggle
     4. Editable Mock Window & Pace Calculator (seeded NEET MDS 2027 schedule,
        default End = Start + 3d, editable dates persisted in localStorage)
     5. Dynamic Daily Target & Subject-Hour Allocator (placed at bottom above Quick Log;
        floor = remainingLectureHrs / daysUntil(2027-03-14), NO 4h downgrade)
     6. Quick Log (Lecture / Quiz + Mock OMR +4/−1)
   ========================================================================== */

import { PLANNER_DEFAULTS, SUBJECT_CODES, MOCK_SCHEDULE_SEED, addDaysISO } from './config.js';
import { escapeHtml } from './sync.js';

const DAILY_TARGET_KEY = 'mds27:daily_target_v1';
const MOCK_SCHEDULE_KEY = 'mds27:mock_schedule_v1';
const MOCK_SELECTED_KEY = 'mds27:mock_selected_v1';

const DEFAULT_DAILY_TARGET = {
  goalHrs: 6.0,
  rows: [
    { subject: 'CONS', hrs: 2.5 },
    { subject: 'PHARMA', hrs: 2.5 },
    { subject: 'ORTHO', hrs: 1.0 }
  ]
};

function loadDailyTarget() {
  try {
    const raw = localStorage.getItem(DAILY_TARGET_KEY);
    if (!raw) return structuredClone(DEFAULT_DAILY_TARGET);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.rows) || parsed.rows.length === 0) return structuredClone(DEFAULT_DAILY_TARGET);
    return {
      goalHrs: Number(parsed.goalHrs) > 0 ? Number(parsed.goalHrs) : 6.0,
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
  try { localStorage.setItem(DAILY_TARGET_KEY, JSON.stringify(target)); } catch {}
}

function loadMockSchedule() {
  try {
    const raw = localStorage.getItem(MOCK_SCHEDULE_KEY);
    if (!raw) return structuredClone(MOCK_SCHEDULE_SEED);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return structuredClone(MOCK_SCHEDULE_SEED);
    return parsed;
  } catch {
    return structuredClone(MOCK_SCHEDULE_SEED);
  }
}

function saveMockSchedule(list) {
  try { localStorage.setItem(MOCK_SCHEDULE_KEY, JSON.stringify(list)); } catch {}
}

function loadSelectedMockId(list) {
  try {
    const id = localStorage.getItem(MOCK_SELECTED_KEY);
    if (id && list.some((m) => m.id === id)) return id;
  } catch {}
  return list[0]?.id || '';
}

function saveSelectedMockId(id) {
  try { localStorage.setItem(MOCK_SELECTED_KEY, id); } catch {}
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

function stripOldPrefix(text) {
  return String(text || '').replace(/^\s*(OLD|NEW)\s*\d+\s*[:\-–·]?\s*/i, '').trim();
}

function findByCodeCI(map, code) {
  if (!map || !code) return null;
  if (map[code]) return map[code];
  const target = String(code).trim().toUpperCase();
  for (const k of Object.keys(map)) {
    if (String(k).trim().toUpperCase() === target) return map[k];
  }
  return null;
}

function getSubjectLeftMeta(subj, watchPlan, subjectStats, pyqSummary) {
  const lane = (watchPlan || []).find((l) => String(l.subject || '').trim().toUpperCase() === String(subj || '').trim().toUpperCase()) || null;
  const st = findByCodeCI(subjectStats, subj);
  const ps = findByCodeCI(pyqSummary, subj);

  let leftHrs = null;
  if (st && Number.isFinite(Number(st.leftHrs))) {
    leftHrs = Number(st.leftHrs);
  } else if (lane && Number.isFinite(Number(lane.leftHrs)) && Number(lane.leftHrs) > 0) {
    leftHrs = Number(lane.leftHrs);
  } else if (lane && Number(lane.leftHrs) === 0 && Number(lane.pct) >= 100) {
    leftHrs = 0;
  }

  let totalHrs = st && Number(st.lectureHrs) > 0 ? Number(st.lectureHrs) : null;
  let pctLeft = null;
  if (totalHrs && leftHrs !== null) {
    pctLeft = Math.max(0, Math.min(100, Math.round((leftHrs / totalHrs) * 100)));
  } else if (st && st.lectureHrs === 0 && st.leftHrs === 0) {
    pctLeft = 0;
  } else if (lane && Number.isFinite(Number(lane.pct))) {
    pctLeft = Math.max(0, Math.min(100, 100 - Number(lane.pct)));
  }

  const pyqPct = ps ? (ps.coveragePct || '0.0%') : null;
  return { lane, st, ps, leftHrs, totalHrs, pctLeft, pyqPct };
}

let activeLogMode = 'session'; // 'session' | 'mock'
let showAllRevisions = false;
let floorLockMsg = '';
let dailyTarget = loadDailyTarget();
let mockSchedule = loadMockSchedule();
let selectedMockId = loadSelectedMockId(mockSchedule);
let showAddMockForm = false;
let allSubjectsExpanded = false;

export function renderTabToday(container, ctx) {
  const { state, onMarkRevisionDone, onQuickLogSession, onQuickLogMock, onMirrorDailyTarget, onToast } = ctx;
  const tracker = state.data.tracker;
  const todayIso = getTodayISO();

  const daysToTarget = Math.max(1, daysBetween(todayIso, PLANNER_DEFAULTS.firstReadTargetDate));
  const daysToHardCap = daysBetween(todayIso, PLANNER_DEFAULTS.firstReadHardCapDate);
  const releasedHrs = Number(tracker.releasedHrs) || 0;
  const watchedHrs = Number(tracker.watchedHrs) || 0;
  const totalLeftHrs = Math.max(0, Number(tracker.leftHrs) || 0);
  const watchedPct = releasedHrs > 0 ? Math.min(100, Math.round((watchedHrs / releasedHrs) * 100)) : 0;
  const overallPctLeft = releasedHrs > 0 ? Math.round((totalLeftHrs / releasedHrs) * 100) : 0;

  // Dynamic Daily Target FLOOR = deadline pace to 2027-03-14 (rounded cleanly up to 1 decimal)
  const dynamicTargetHrs = Math.max(0.5, Math.ceil((totalLeftHrs / daysToTarget) * 10) / 10);

  // Enforce floor so goal never sits below deadline pace
  if (Number(dailyTarget.goalHrs) < dynamicTargetHrs) {
    dailyTarget.goalHrs = dynamicTargetHrs;
    saveDailyTarget(dailyTarget);
  }

  // Daily Target totals
  const allocatedHrs = Number(dailyTarget.rows.reduce((sum, r) => sum + (Number(r.hrs) || 0), 0).toFixed(2));
  const diffHrs = Number((allocatedHrs - dailyTarget.goalHrs).toFixed(2));
  const isOnTarget = diffHrs >= 0;
  const targetPct = dailyTarget.goalHrs > 0
    ? Math.min(100, Math.round((allocatedHrs / dailyTarget.goalHrs) * 100))
    : 0;

  // Match Watch Lanes to EVERY subject entered in Daily Target + calculate <=1.0h finish/overflow
  const watchPlan = tracker.watchPlan || [];
  const subjectStats = tracker.subjectStats || {};
  const pyqSummary = state.data.pyqSummary || {};

  const matchedLanes = dailyTarget.rows.map((row, idx) => {
    const meta = getSubjectLeftMeta(row.subject, watchPlan, subjectStats, pyqSummary);
    return {
      idx,
      subject: row.subject,
      plannedHrs: Number(row.hrs) || 0,
      effectiveHrs: Number(row.hrs) || 0,
      overflowReceivedHrs: 0,
      overflowFrom: [],
      overflowBanner: null,
      ...meta
    };
  });

  // Auto-calculate overflow across remaining subjects if a subject has <= 1.0h left
  matchedLanes.forEach((item, idx) => {
    if (item.leftHrs !== null && item.leftHrs > 0 && item.leftHrs <= 1.0) {
      const finishHrs = Number(item.leftHrs.toFixed(1));
      const overflowHrs = Math.max(0, Number((item.plannedHrs - finishHrs).toFixed(2)));
      // Pick next subject in Daily Target that still has > 1.0h left (fallback: next cyclic row)
      const receiver = matchedLanes.find((cand, cIdx) => cIdx !== idx && (cand.leftHrs === null || cand.leftHrs > 1.0))
        || (matchedLanes.length > 1 ? matchedLanes[(idx + 1) % matchedLanes.length] : null);

      if (overflowHrs > 0 && receiver) {
        item.effectiveHrs = finishHrs;
        receiver.effectiveHrs = Number((receiver.effectiveHrs + overflowHrs).toFixed(2));
        receiver.overflowReceivedHrs = Number((receiver.overflowReceivedHrs + overflowHrs).toFixed(2));
        receiver.overflowFrom.push(item.subject);
        item.overflowBanner = `Finish ${item.subject} (~${fmtHrs(finishHrs)}h left), then switch remaining ${fmtHrs(overflowHrs)}h to ${receiver.subject}`;
      } else if (receiver) {
        item.overflowBanner = `Finish ${item.subject} (~${fmtHrs(finishHrs)}h left) — ready to shift next hours to ${receiver.subject}`;
      } else {
        item.overflowBanner = `Finish ${item.subject} (~${fmtHrs(finishHrs)}h left) today!`;
      }
    }
  });

  const totalWatchMinToday = Math.round(matchedLanes.reduce((s, l) => s + l.effectiveHrs * 60, 0));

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

  // Selected Mock Window & Pace Calculator
  if (!mockSchedule.some((m) => m.id === selectedMockId)) {
    selectedMockId = mockSchedule[0]?.id || '';
  }
  const activeMock = mockSchedule.find((m) => m.id === selectedMockId) || mockSchedule[0];
  const mockDaysToStart = activeMock ? daysBetween(todayIso, activeMock.startDate) : 0;
  const mockDaysToEnd = activeMock ? daysBetween(todayIso, activeMock.endDate) : 0;
  const mockPaceDays = Math.max(1, mockDaysToEnd);
  const overallMockReqPerDay = (totalLeftHrs / mockPaceDays).toFixed(1);

  // Optional subject-specific pace when selected mock maps to known subjects (e.g. GEN SX, PROSTHO, DM, OP+OMR)
  let mockSubjectScope = null;
  if (activeMock && Array.isArray(activeMock.subjects) && activeMock.subjects.length > 0) {
    let sLeft = 0;
    let sTotal = 0;
    let hasAny = false;
    activeMock.subjects.forEach((sc) => {
      const m = getSubjectLeftMeta(sc, watchPlan, subjectStats, pyqSummary);
      if (m.leftHrs !== null) { sLeft += m.leftHrs; hasAny = true; }
      if (m.totalHrs !== null) sTotal += m.totalHrs;
    });
    if (hasAny) {
      mockSubjectScope = {
        label: activeMock.subjects.join(' + '),
        leftHrs: Number(sLeft.toFixed(1)),
        pctLeft: sTotal > 0 ? Math.round((sLeft / sTotal) * 100) : null,
        reqPerDay: (sLeft / mockPaceDays).toFixed(1)
      };
    }
  }

  // Presets >= 5h (4h preset removed!)
  const targetPresets = [5, 6, 7, 8];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Today Cockpit</h1>
        <p class="page-subtitle">${formatShortDate(todayIso)} · Floor ${fmtHrs(dynamicTargetHrs)}h/d → 14 Mar</p>
      </div>
      <span class="count-chip ${daysToTarget <= 30 ? 'danger' : 'accent'}">${daysToTarget}d left</span>
    </div>

    <!-- 1. Hero Metrics -->
    <div class="hero-metrics">
      <div class="metric-box">
        <span class="metric-label">Covered</span>
        <div class="metric-val text-success">${watchedHrs.toFixed(1)}<span class="small muted">h</span></div>
        <div class="metric-note">${watchedPct}% of ${releasedHrs.toFixed(1)}h</div>
      </div>
      <div class="metric-box">
        <span class="metric-label">Hours Left</span>
        <div class="metric-val text-accent">${totalLeftHrs.toFixed(1)}<span class="small muted">h</span></div>
        <div class="metric-note">${overallPctLeft}% left · Cap ${daysToHardCap}d</div>
      </div>
      <div class="metric-box">
        <span class="metric-label">Floor Pace</span>
        <div class="metric-val" style="font-size:17px;">${fmtHrs(dynamicTargetHrs)}<span class="small muted">h/d</span></div>
        <div class="metric-note text-accent">to 14 Mar 27</div>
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

    <!-- 2. Watch Lanes — matches EVERY subject in Daily Target (NO OLD/NEW prefixes) -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Watch Lanes</h2>
        <span class="count-chip info">${matchedLanes.length} subjects · ${fmtHrs(Number((totalWatchMinToday / 60).toFixed(1)))}h</span>
      </div>
      <div class="lane-list">
        ${matchedLanes.map((item) => {
          const lane = item.lane;
          const st = item.st;
          const goatLabel = st && st.goatTotal > 0 ? `${st.goatLeft} left` : (lane?.goatQs || '-');
          const effMin = Math.round(item.effectiveHrs * 60);
          const pctLeftText = item.pctLeft !== null ? `${item.pctLeft}% left` : 'Pending';
          const leftHrsText = item.leftHrs !== null ? `${fmtHrs(item.leftHrs)}h left` : 'Pending sync';

          return `
            <article class="lane-row ${item.overflowBanner ? 'lane-finishing' : ''}">
              ${item.overflowBanner ? `
                <div class="overflow-banner">🏁 ${escapeHtml(item.overflowBanner)}</div>
              ` : ''}
              <div class="lane-top">
                <div class="lane-id-wrap">
                  <span class="lane-subject">${escapeHtml(item.subject)}</span>
                  ${!lane ? `<span class="tag-pill lane-no-active">No active lane in Sheet</span>` : ''}
                  ${item.overflowReceivedHrs > 0 ? `<span class="tag-pill late">+${fmtHrs(item.overflowReceivedHrs)}h from ${escapeHtml(item.overflowFrom.join(', '))}</span>` : ''}
                </div>
                <span class="lane-min">${effMin} min (${fmtHrs(item.effectiveHrs)}h)</span>
              </div>
              <div class="lane-range">
                ${lane ? `
                  FROM <span>${escapeHtml(stripOldPrefix(lane.from))}</span><br>
                  TO &nbsp;&nbsp;<span>${escapeHtml(stripOldPrefix(lane.to))}</span>
                ` : `
                  <span class="muted">Pulls remaining hours from SUBJECTS${item.pyqPct !== null ? ' & PYQ %' : ''} (no active DASHBOARD lane).</span>
                `}
              </div>
              <div class="lane-stats">
                <span>Remaining <strong>${escapeHtml(leftHrsText)}</strong></span>
                <span>Pct Left <strong>${escapeHtml(pctLeftText)}</strong></span>
                ${item.pyqPct !== null ? `<span>PYQ <strong>${escapeHtml(item.pyqPct)}</strong></span>` : ''}
                ${lane ? `<span>Quiz <strong>${escapeHtml(lane.quizMin)}m</strong></span>` : ''}
                ${lane ? `<span>WB <strong>${escapeHtml(lane.wbPages)}</strong></span>` : ''}
                <span>GOAT <strong>${escapeHtml(goatLabel)}</strong></span>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>

    <!-- 2b. Collapsible All Subjects Matrix (18 subjects: Covered, Left, % Left, PYQ %) -->
    <section class="section">
      <details class="card card-tight" id="today-all-subjects-details" ${allSubjectsExpanded ? 'open' : ''}>
        <summary class="collapse-summary">
          <span>All Subjects (${SUBJECT_CODES.length})</span>
          <span class="count-chip info">${watchedPct}% done</span>
        </summary>
        <div class="subj-matrix-wrap">
          <table class="subj-matrix-table">
            <thead>
              <tr>
                <th>Subj</th>
                <th class="num">Cov h</th>
                <th class="num">Left h</th>
                <th class="num">% Left</th>
                <th class="num">PYQ %</th>
              </tr>
            </thead>
            <tbody>
              ${SUBJECT_CODES.map((code) => {
                const m = getSubjectLeftMeta(code, watchPlan, subjectStats, pyqSummary);
                const covH = m.st ? Number(m.st.watchedHrs).toFixed(1) : '—';
                const leftH = m.leftHrs !== null ? Number(m.leftHrs).toFixed(1) : '—';
                const pLeft = m.pctLeft !== null ? `${m.pctLeft}%` : '—';
                const pyqP = m.pyqPct !== null ? m.pyqPct : '—';
                const isInTarget = dailyTarget.rows.some((r) => r.subject === code);
                return `
                  <tr class="${isInTarget ? 'active-row' : ''}">
                    <td><strong>${escapeHtml(code)}</strong></td>
                    <td class="num mono">${covH}</td>
                    <td class="num mono">${leftH}</td>
                    <td class="num mono">${pLeft}</td>
                    <td class="num mono ${m.ps && m.ps.covered > 0 ? 'text-success' : 'muted'}">${escapeHtml(pyqP)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </details>
    </section>

    <!-- 3. Revisions Due (Top 3 most overdue + Show all toggle) -->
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

    <!-- 4. Editable Mock Window & Pace Calculator -->
    <section class="section">
      <div class="section-header">
        <h2 class="section-title">Mock Window</h2>
        <span class="count-chip ${mockDaysToEnd <= 3 ? 'danger' : mockDaysToStart <= 0 ? 'accent' : 'info'}">
          ${activeMock ? (mockDaysToEnd < 0 ? 'Closed' : `${mockDaysToEnd}d to end`) : '—'}
        </span>
      </div>
      <div class="card card-tight">
        ${activeMock ? `
          <div class="field" style="margin-bottom:8px;">
            <label for="mock-window-select">Upcoming Test (NEET MDS 2027 Schedule)</label>
            <select id="mock-window-select">
              ${mockSchedule.map((m) => `
                <option value="${escapeHtml(m.id)}" ${m.id === activeMock.id ? 'selected' : ''}>${escapeHtml(m.name)} (${formatShortDate(m.startDate)})</option>
              `).join('')}
            </select>
          </div>

          <div class="form-grid" style="margin-bottom:10px;">
            <div class="field">
              <label for="mock-start-input">Start Date</label>
              <input id="mock-start-input" type="date" value="${escapeHtml(activeMock.startDate)}">
            </div>
            <div class="field">
              <label for="mock-end-input">End Date (default +3d)</label>
              <input id="mock-end-input" type="date" value="${escapeHtml(activeMock.endDate)}">
            </div>
          </div>

          <div class="mock-pace-grid">
            <div class="intel-cell">
              <span class="intel-lbl">Days Left</span>
              <strong class="mono ${mockDaysToEnd <= 3 ? 'text-danger' : 'text-info'}">${Math.max(0, mockDaysToEnd)}d</strong>
            </div>
            <div class="intel-cell">
              <span class="intel-lbl">Req. Hrs / Day</span>
              <strong class="mono text-accent">${overallMockReqPerDay} h/d</strong>
            </div>
            <div class="intel-cell">
              <span class="intel-lbl">Lectures Left</span>
              <strong class="mono">${overallPctLeft}%</strong>
            </div>
          </div>

          ${mockSubjectScope ? `
            <div class="mock-subj-note">
              <span><strong>${escapeHtml(mockSubjectScope.label)}:</strong> ${mockSubjectScope.leftHrs}h left${mockSubjectScope.pctLeft !== null ? ` (${mockSubjectScope.pctLeft}%)` : ''}</span>
              <strong class="mono text-accent">${mockSubjectScope.reqPerDay} h/d</strong>
            </div>
          ` : ''}

          <div class="btn-row" style="margin-top:9px;">
            <button type="button" class="btn btn-sm btn-ghost" id="btn-mock-add-toggle">${showAddMockForm ? 'Cancel' : '+ Add Test'}</button>
            <button type="button" class="btn btn-sm btn-ghost" style="margin-left:auto;" id="btn-mock-reset">Reset Schedule</button>
          </div>

          ${showAddMockForm ? `
            <div class="divider"></div>
            <form id="add-mock-form" class="form-grid">
              <div class="field form-full">
                <label for="new-mock-name">Test Name</label>
                <input id="new-mock-name" type="text" placeholder="e.g. GT#10 (Full Paper)" required>
              </div>
              <div class="field">
                <label for="new-mock-start">Start Date</label>
                <input id="new-mock-start" type="date" value="${addDaysISO(todayIso, 14)}" required>
              </div>
              <div class="field">
                <label for="new-mock-subj">Subject (optional)</label>
                <select id="new-mock-subj">
                  <option value="">Full Paper / Mixed</option>
                  ${SUBJECT_CODES.map((s) => `<option value="${s}">${s}</option>`).join('')}
                </select>
              </div>
              <div class="form-full">
                <button type="submit" class="btn btn-sm btn-primary btn-block">Save to Schedule (+3d window)</button>
              </div>
            </form>
          ` : ''}
        ` : ''}
      </div>
    </section>

    <!-- 5. DAILY TARGET & SUBJECT-HOUR ALLOCATOR (Moved to bottom above Quick Log; NO 4h preset!) -->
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
          <span class="small fw-600 secondary">Goal ≥ ${fmtHrs(dynamicTargetHrs)}h</span>
          <div class="dt-presets">
            ${targetPresets.map((h) => {
              const belowFloor = h < dynamicTargetHrs;
              return `
                <button type="button" class="dt-preset-btn ${Number(dailyTarget.goalHrs) === h ? 'active' : ''} ${belowFloor ? 'locked' : ''}" data-goal-preset="${h}" title="${belowFloor ? `Locked below deadline pace (${fmtHrs(dynamicTargetHrs)}h/d)` : `Set goal to ${h}h`}">
                  ${belowFloor ? '🔒' : ''}${h}h
                </button>
              `;
            }).join('')}
          </div>
          <input id="dt-goal-input" type="number" step="0.5" min="${dynamicTargetHrs}" max="16" value="${escapeHtml(dailyTarget.goalHrs)}" class="dt-num-input" aria-label="Daily lecture goal in hours">
        </div>

        ${floorLockMsg ? `<div class="floor-lock-note">🔒 ${escapeHtml(floorLockMsg)}</div>` : ''}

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

    <!-- 6. Compact Quick Log -->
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
                ${SUBJECT_CODES.map((s) => `<option value="${s}" ${s === (dailyTarget.rows[0]?.subject || 'ORTHO') ? 'selected' : ''}>${s}</option>`).join('')}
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
              <input id="omr-mock-name" type="text" value="${escapeHtml(activeMock?.name || 'Mock Test')}" required>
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

  /* ---- All Subjects matrix toggle ---- */
  const allSubjDetails = container.querySelector('#today-all-subjects-details');
  if (allSubjDetails) {
    allSubjDetails.addEventListener('toggle', () => {
      allSubjectsExpanded = allSubjDetails.open;
    });
  }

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

  /* ---- Mock Window bindings (persisted in localStorage) ---- */
  const mockSel = container.querySelector('#mock-window-select');
  if (mockSel) {
    mockSel.addEventListener('change', () => {
      selectedMockId = mockSel.value;
      saveSelectedMockId(selectedMockId);
      renderTabToday(container, ctx);
    });
  }

  const mockStartInp = container.querySelector('#mock-start-input');
  const mockEndInp = container.querySelector('#mock-end-input');
  if (mockStartInp && activeMock) {
    mockStartInp.addEventListener('change', () => {
      if (!mockStartInp.value) return;
      activeMock.startDate = mockStartInp.value;
      activeMock.endDate = addDaysISO(mockStartInp.value, 3); // auto +3d default
      saveMockSchedule(mockSchedule);
      renderTabToday(container, ctx);
    });
  }
  if (mockEndInp && activeMock) {
    mockEndInp.addEventListener('change', () => {
      if (!mockEndInp.value) return;
      activeMock.endDate = mockEndInp.value < activeMock.startDate ? activeMock.startDate : mockEndInp.value;
      saveMockSchedule(mockSchedule);
      renderTabToday(container, ctx);
    });
  }

  const addToggle = container.querySelector('#btn-mock-add-toggle');
  if (addToggle) {
    addToggle.addEventListener('click', () => {
      showAddMockForm = !showAddMockForm;
      renderTabToday(container, ctx);
    });
  }

  const resetMockBtn = container.querySelector('#btn-mock-reset');
  if (resetMockBtn) {
    resetMockBtn.addEventListener('click', () => {
      mockSchedule = structuredClone(MOCK_SCHEDULE_SEED);
      selectedMockId = mockSchedule[0].id;
      saveMockSchedule(mockSchedule);
      saveSelectedMockId(selectedMockId);
      if (onToast) onToast('Mock schedule reset to NEET MDS 2027 defaults.', 'info');
      renderTabToday(container, ctx);
    });
  }

  const addMockForm = container.querySelector('#add-mock-form');
  if (addMockForm) {
    addMockForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = container.querySelector('#new-mock-name').value.trim();
      const startDate = container.querySelector('#new-mock-start').value;
      const subj = container.querySelector('#new-mock-subj').value;
      if (!name || !startDate) return;
      const id = `CUSTOM_${Date.now()}`;
      mockSchedule.push({
        id,
        name,
        subjects: subj ? [subj] : [],
        startDate,
        endDate: addDaysISO(startDate, 3),
        type: subj ? 'NM' : 'GT'
      });
      selectedMockId = id;
      saveMockSchedule(mockSchedule);
      saveSelectedMockId(id);
      showAddMockForm = false;
      if (onToast) onToast(`Added "${name}" (+3d window).`, 'success');
      renderTabToday(container, ctx);
    });
  }

  /* ---- Daily Target bindings (with floor lock) ---- */
  const applyGoal = (attempted) => {
    const val = parseFloat(attempted);
    if (!Number.isFinite(val)) return;
    if (val < dynamicTargetHrs) {
      dailyTarget.goalHrs = dynamicTargetHrs;
      floorLockMsg = `Floor locked at ${fmtHrs(dynamicTargetHrs)}h/day (deadline pace to 14 Mar 27). Cannot lower below floor.`;
    } else {
      dailyTarget.goalHrs = Math.min(16, val);
      floorLockMsg = '';
    }
    saveDailyTarget(dailyTarget);
    renderTabToday(container, ctx);
  };

  container.querySelectorAll('[data-goal-preset]').forEach((btn) => {
    btn.addEventListener('click', () => applyGoal(btn.dataset.goalPreset));
  });

  const goalInput = container.querySelector('#dt-goal-input');
  goalInput.addEventListener('change', () => applyGoal(goalInput.value));

  container.querySelectorAll('[data-dt-subj]').forEach((sel) => {
    sel.addEventListener('change', () => {
      dailyTarget.rows[Number(sel.dataset.dtSubj)].subject = sel.value;
      saveDailyTarget(dailyTarget);
      renderTabToday(container, ctx);
    });
  });

  container.querySelectorAll('[data-dt-hrs]').forEach((inp) => {
    inp.addEventListener('change', () => {
      dailyTarget.rows[Number(inp.dataset.dtHrs)].hrs = Math.max(0, parseFloat(inp.value) || 0);
      saveDailyTarget(dailyTarget);
      renderTabToday(container, ctx);
    });
  });

  container.querySelectorAll('[data-dt-rm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (dailyTarget.rows.length <= 1) return;
      dailyTarget.rows.splice(Number(btn.dataset.dtRm), 1);
      saveDailyTarget(dailyTarget);
      renderTabToday(container, ctx);
    });
  });

  container.querySelector('#btn-dt-add').addEventListener('click', () => {
    const used = new Set(dailyTarget.rows.map((r) => r.subject));
    const nextSubj = SUBJECT_CODES.find((s) => !used.has(s)) || 'ORTHO';
    dailyTarget.rows.push({ subject: nextSubj, hrs: 1.0 });
    saveDailyTarget(dailyTarget);
    renderTabToday(container, ctx);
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
