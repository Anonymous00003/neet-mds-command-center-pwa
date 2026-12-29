/* ==========================================================================
   NEET MDS 2027 Revision PWA (v8) — Lean Anki-Style App Controller
   4 clean tabs: Revisions | Q&A | Volatile | Summary
   Minimal header: App Title | Pull Live | Sync Status (Dry-Run ON default)
   ========================================================================== */

import { WORKSPACE_CONFIG } from './config.js';
import {
  cacheGet, cacheSet, enqueueSyncItem, listQueue, removeQueueItem
} from './db.js';
import { INITIAL_SEED_DATA } from './seed.js';
import { buildDryRunDiff, executeBatchSync, pullSnapshotFromServer, escapeHtml } from './sync.js';
import { computePyqRetryUpdate, pyqHitKey, getTodayISO } from './pyq-utils.js';
import { renderTabRevisions } from './tab-revisions.js';
import { renderTabQA, setQASelection } from './tab-qa.js';
import { renderTabVolatile } from './tab-volatile.js';
import { renderTabSummary } from './tab-summary.js';

const DEFAULT_SETTINGS = {
  appsScriptUrl: WORKSPACE_CONFIG.defaultAppsScriptUrl || '',
  apiToken: '',
  dryRun: WORKSPACE_CONFIG.defaultDryRun !== false, // Safe default ON
  theme: 'dark'
};

const state = {
  activeTab: 'revisions',
  settings: { ...DEFAULT_SETTINGS },
  data: structuredClone(INITIAL_SEED_DATA),
  queue: [],
  online: navigator.onLine,
  pulling: false
};

const els = {
  tabRevisions: document.getElementById('tab-revisions'),
  tabQA: document.getElementById('tab-qa'),
  tabVolatile: document.getElementById('tab-volatile'),
  tabSummary: document.getElementById('tab-summary'),
  tabRevisionsContent: document.getElementById('tab-revisions-content'),
  tabQAContent: document.getElementById('tab-qa-content'),
  tabVolatileContent: document.getElementById('tab-volatile-content'),
  tabSummaryContent: document.getElementById('tab-summary-content'),
  banners: document.getElementById('global-banners'),
  btnPull: document.getElementById('btn-hdr-pull'),
  btnSync: document.getElementById('btn-hdr-sync'),
  netDot: document.getElementById('net-status-dot'),
  syncText: document.getElementById('hdr-sync-text'),
  syncModal: document.getElementById('sync-modal'),
  syncBody: document.getElementById('sync-modal-body'),
  previewModal: document.getElementById('preview-modal'),
  previewBody: document.getElementById('preview-modal-body'),
  toasts: document.getElementById('toast-container')
};

function showToast(message, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  els.toasts.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 200ms ease';
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f6f8' : '#0c1014');
}

function updateChrome() {
  const pendingCount = state.queue.filter((q) => q.status !== 'synced').length;
  els.btnPull.classList.toggle('spinning', state.pulling);
  els.btnPull.disabled = state.pulling;

  els.btnSync.classList.toggle('mode-dry', state.settings.dryRun);
  els.btnSync.classList.toggle('mode-live', !state.settings.dryRun);
  els.netDot.className = 'status-dot ' + (!state.online ? 'offline' : state.settings.dryRun ? 'dry' : '');
  els.syncText.textContent = pendingCount > 0 ? `Sync (${pendingCount})` : (state.settings.dryRun ? 'Sync · Dry' : 'Sync');

  const banners = [];
  if (!state.online) {
    banners.push(`<div class="banner offline"><span class="banner-icon">📡</span><div class="banner-body"><strong>Offline.</strong> All Anki &amp; PYQ ratings save locally and sync later.</div></div>`);
  } else if (state.data.isPreviewData) {
    banners.push(`<div class="banner dry"><span class="banner-icon">🧪</span><div class="banner-body"><strong>Preview cache</strong> (Dry-Run ON). Tap <strong>Pull Live</strong> to load your Google Sheets.</div></div>`);
  } else if (parseFloat(String(state.data.backendVersion || '0')) < 1.7) {
    banners.push(`<div class="banner dry"><span class="banner-icon">⚠️</span><div class="banner-body"><strong>Old Apps Script backend (${escapeHtml(state.data.backendVersion || 'v1.1.0')}).</strong> Push &amp; redeploy <code>Code.gs v1.7.0-v12</code> to fix <code>SUBJECTS</code> hours (424.6h/31.9h), <code>2017+</code> counts, and <code>NOTE_COVERAGE</code>.</div></div>`);
  }
  els.banners.innerHTML = banners.join('');
}

async function persistData() {
  await cacheSet('workspace_data', state.data);
}

async function refreshQueue() {
  state.queue = await listQueue();
}

function renderActiveTab() {
  updateChrome();
  const ctx = {
    state,
    onOpenTopicInQA: (subject, topic) => {
      setQASelection(subject, topic);
      switchTab('qa');
    },
    onOpenPyqInQA: (subject, topic, focusPyqKey) => {
      setQASelection(subject, topic, { openDirectPyq: true, focusPyqKey });
      switchTab('qa');
    },
    onRateRow: handleRateRow,
    onRatePyq: handleRatePyq
  };

  if (state.activeTab === 'revisions') renderTabRevisions(els.tabRevisionsContent, ctx);
  else if (state.activeTab === 'qa') renderTabQA(els.tabQAContent, ctx);
  else if (state.activeTab === 'volatile') renderTabVolatile(els.tabVolatileContent, ctx);
  else renderTabSummary(els.tabSummaryContent, ctx);
}

function switchTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  els.tabRevisions.classList.toggle('active', tab === 'revisions');
  els.tabQA.classList.toggle('active', tab === 'qa');
  els.tabVolatile.classList.toggle('active', tab === 'volatile');
  els.tabSummary.classList.toggle('active', tab === 'summary');
  renderActiveTab();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* =========================== ANKI RATING HANDLER =========================== */
async function handleRateRow(row, rating, opts = {}) {
  if (rating === 'mastered') {
    row.revisionStatus = 'Mastered';
    row.reserveTag = '';
    row.isMastered = true;
  } else if (rating === 'yellow') {
    row.revisionStatus = '🟡 Forgot once';
    row.reserveTag = 'yellow';
    row.isMastered = false;
  } else if (rating === 'red') {
    row.revisionStatus = '🔴 Forgot again';
    row.reserveTag = 'red';
    row.isMastered = false;
  } else {
    row.revisionStatus = 'Not Started';
    row.reserveTag = '';
    row.isMastered = false;
  }

  await persistData();

  const compositeKey = `${row.subject}|${row.topic}|${row.page}|${row.qNo}`;
  await enqueueSyncItem({
    type: 'SKELETON_STATUS',
    dedupeKey: `SKEL_STATUS|${compositeKey}`,
    sheetTarget: `NEET_MDS_Skeleton_Master (${row.subject})`,
    summary: `${row.qNo} (${row.subject}) → ${row.revisionStatus}`,
    payload: {
      subject: row.subject,
      topic: row.topic,
      page: row.page,
      qNo: row.qNo,
      revisionStatus: row.revisionStatus,
      reserveTag: row.reserveTag,
      missType: row.missType || ''
    }
  });
  await refreshQueue();
  if (!opts.stayQuiet) {
    showToast(`${row.qNo} → ${row.revisionStatus} (queued)`, rating === 'mastered' ? 'success' : rating === 'red' ? 'warn' : 'info');
  }
  renderActiveTab();
}

/* ======================= PYQ QUIZ SMART RETRY HANDLER ======================= */
async function handleRatePyq(hit, outcome) {
  const todayIso = getTodayISO();
  const next = computePyqRetryUpdate(hit, outcome, todayIso);
  hit.attemptStatus = next.attemptStatus;
  hit.wrongCount = next.wrongCount;
  hit.guessCount = next.guessCount;
  hit.intervalDays = next.intervalDays;
  hit.lastAttempted = next.lastAttempted;
  hit.nextDueDate = next.nextDueDate;
  hit.suggestedStatus = next.suggestedStatus;

  await persistData();

  if (hit.fromPyqIndex) {
    // Also mirror state onto the matching pyqIndex entry so ratings persist across renders/reloads
    const matchIdx = (state.data.pyqIndex || []).find((x) =>
      String(x.subject || '').toUpperCase() === String(hit.subject || '').toUpperCase() &&
      String(x.year || '') === String(hit.year || '') &&
      String(x.qNo || '') === String(hit.qNo || '')
    );
    if (matchIdx) Object.assign(matchIdx, next);
    await persistData();
    showToast(`PYQ_INDEX Q${hit.qNo} → ${next.attemptStatus} · ${next.intervalDays}d (local only)`, 'info');
    renderActiveTab();
    return;
  }

  const key = pyqHitKey(hit);
  await enqueueSyncItem({
    type: 'PYQ_QUIZ_ATTEMPT',
    dedupeKey: `PYQ_QUIZ|${key}`,
    sheetTarget: 'NEET_MDS_PYQ_Master (PYQ_HITS)',
    summary: `${hit.pdfName || hit.year} p.${hit.pdfPage || '?'} Q${hit.qNo} → ${next.attemptStatus} (${next.intervalDays}d)`,
    payload: {
      pdfName: hit.pdfName || '',
      pdfPage: hit.pdfPage || '',
      qNo: hit.qNo || '',
      compositeKey: hit.compositeKey || '',
      attemptStatus: next.attemptStatus,
      wrongCount: next.wrongCount,
      guessCount: next.guessCount,
      intervalDays: next.intervalDays,
      lastAttempted: next.lastAttempted,
      nextDueDate: next.nextDueDate,
      suggestedStatus: next.suggestedStatus
    }
  });
  await refreshQueue();
  showToast(
    `PYQ Q${hit.qNo} → ${next.attemptStatus} · next in ${next.intervalDays}d (queued)`,
    outcome === 'Correct' ? 'success' : outcome === 'Wrong' ? 'warn' : 'info'
  );
  renderActiveTab();
}

/* =========================== PULL LIVE =========================== */
async function handlePullLive() {
  if (!state.settings.appsScriptUrl) {
    openSyncModal();
    showToast('Add your Apps Script /exec URL in Sync Status first.', 'warn');
    return;
  }
  state.pulling = true;
  updateChrome();
  try {
    const snap = await pullSnapshotFromServer(state.settings);
    if (snap.tracker) state.data.tracker = snap.tracker;
    if (snap.noteCoverage) state.data.noteCoverage = snap.noteCoverage;
    if (snap.skeletonRows) state.data.skeletonRows = snap.skeletonRows;
    if (Array.isArray(snap.pyqHits)) state.data.pyqHits = snap.pyqHits;
    if (Array.isArray(snap.pyqIndex)) state.data.pyqIndex = snap.pyqIndex;
    if (snap.pyqSummary) state.data.pyqSummary = snap.pyqSummary;
    if (Array.isArray(snap.endSummaries)) state.data.endSummaries = snap.endSummaries;
    if (snap.examinerSummaries) state.data.examinerSummaries = snap.examinerSummaries;
    state.data.backendVersion = snap.backendVersion || '';
    state.data.isPreviewData = false;
    state.data.lastPulledAt = new Date().toISOString();
    await persistData();
    const pyqCount = Array.isArray(state.data.pyqHits) ? state.data.pyqHits.length : 0;
    const idxCount = Array.isArray(state.data.pyqIndex) ? state.data.pyqIndex.length : 0;
    if (parseFloat(String(state.data.backendVersion || '0')) < 1.7) {
      showToast(`Pulled live (old Apps Script): ${state.data.skeletonRows.length} Q&As. Push Code.gs v1.7.0-v12!`, 'warn');
    } else {
      showToast(`Pulled live: ${state.data.skeletonRows.length} Q&As, ${pyqCount} PYQ_HITS, ${idxCount} PYQ_INDEX.`, 'success');
    }
  } catch (err) {
    showToast(`Pull failed: ${err.message}`, 'error');
  } finally {
    state.pulling = false;
    renderActiveTab();
  }
}

/* =========================== SYNC STATUS MODAL =========================== */
function openPreviewDiffModal() {
  const diff = buildDryRunDiff(state.queue, []);
  els.previewBody.innerHTML = `
    <div class="banner dry" style="margin-bottom:10px;">
      <span class="banner-icon">🛡</span>
      <div class="banner-body"><strong>Formula-Safe Dry-Run:</strong> ${diff.operationCount} update(s) queued (Skeleton col <code>I</code> / PYQ_HITS cols <code>Z:AF</code>). Formulas untouched.</div>
    </div>
    <div class="code-preview">${escapeHtml(JSON.stringify(diff, null, 2))}</div>
    <div class="btn-row" style="margin-top:12px;">
      <button type="button" class="btn btn-sm" id="btn-copy-diff">Copy JSON</button>
      <button type="button" class="btn btn-sm btn-primary" style="margin-left:auto;" id="btn-close-diff-ok">Done</button>
    </div>
  `;
  els.previewModal.classList.add('open');
  els.previewBody.querySelector('#btn-copy-diff').addEventListener('click', () => {
    navigator.clipboard?.writeText(JSON.stringify(diff, null, 2));
    showToast('Diff JSON copied.', 'success');
  });
  els.previewBody.querySelector('#btn-close-diff-ok').addEventListener('click', () => {
    els.previewModal.classList.remove('open');
  });
}

function openSyncModal() {
  const pending = state.queue.filter((q) => q.status !== 'synced');
  const isDry = state.settings.dryRun;

  els.syncBody.innerHTML = `
    <div class="card card-tight" style="margin-bottom:12px;border-color:${isDry ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.4)'};">
      <div class="toggle-row">
        <div>
          <div class="fw-700 small">${isDry ? 'Dry-Run / Test Mode (ON)' : 'LIVE Push Mode (ON)'}</div>
          <div class="xsmall muted">${isDry ? 'Previews diff safely. Zero Sheet writes.' : 'Pushes Revision_Status updates to col I.'}</div>
        </div>
        <label class="switch" aria-label="Toggle Dry-Run Mode">
          <input type="checkbox" id="modal-dryrun-toggle" ${isDry ? 'checked' : ''}>
          <span class="slider"></span>
        </label>
      </div>
    </div>

    <div class="btn-row" style="margin-bottom:12px;">
      <button type="button" class="btn ${isDry ? 'btn-primary' : 'btn-success'}" style="flex:1;" id="modal-push-btn">
        ${isDry ? `Preview Sync (${pending.length})` : `Push ${pending.length} Update${pending.length === 1 ? '' : 's'}`}
      </button>
      <button type="button" class="btn btn-sm btn-ghost" id="modal-theme-btn">${state.settings.theme === 'dark' ? 'Light' : 'Dark'}</button>
    </div>

    <div class="small muted" style="margin-bottom:10px;">
      ${state.data.lastPulledAt
        ? `Last Pull Live: ${escapeHtml(new Date(state.data.lastPulledAt).toLocaleString('en-IN'))}`
        : 'Using offline preview cache.'}
    </div>

    <details class="card card-tight" style="margin-bottom:12px;" ${pending.length > 0 ? 'open' : ''}>
      <summary class="collapse-summary">
        <span>Pending Status Updates</span>
        <span class="count-chip ${pending.length > 0 ? 'accent' : 'success'}">${pending.length}</span>
      </summary>
      <div style="margin-top:8px;">
        ${pending.length === 0 ? `<div class="small muted">All ratings synced.</div>` : `
          <div class="queue-list">
            ${pending.map((item) => `
              <div class="queue-item">
                <div style="min-width:0;flex:1;">
                  <div class="fw-600">${escapeHtml(item.summary)}</div>
                  ${item.lastError ? `<div class="xsmall text-danger">${escapeHtml(item.lastError)}</div>` : ''}
                </div>
                <button type="button" class="reserve-btn" style="min-height:24px;padding:1px 6px;" data-del-q="${escapeHtml(item.id)}" aria-label="Remove">✕</button>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </details>

    <details class="card card-tight">
      <summary class="collapse-summary"><span>Connection Settings</span></summary>
      <div style="margin-top:10px;">
        <div class="field" style="margin-bottom:8px;">
          <label for="set-gas-url">Apps Script Web App URL (/exec)</label>
          <input id="set-gas-url" type="url" value="${escapeHtml(state.settings.appsScriptUrl)}">
        </div>
        <div class="field" style="margin-bottom:10px;">
          <label for="set-token">Optional SYNC_TOKEN</label>
          <input id="set-token" type="password" value="${escapeHtml(state.settings.apiToken)}" placeholder="Leave blank if unset">
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-sm btn-primary" style="flex:1;" id="btn-save-settings">Save</button>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-reset-demo">Reset Preview</button>
        </div>
      </div>
    </details>
  `;

  els.syncModal.classList.add('open');

  els.syncBody.querySelector('#modal-dryrun-toggle').addEventListener('change', async (e) => {
    state.settings.dryRun = e.target.checked;
    await cacheSet('settings', state.settings);
    updateChrome();
    openSyncModal();
  });

  els.syncBody.querySelector('#modal-push-btn').addEventListener('click', async () => {
    if (!state.settings.dryRun && pending.length > 0) {
      const ok = window.confirm(`Push ${pending.length} Revision_Status update(s) to Google Sheets?`);
      if (!ok) return;
    }
    const res = await executeBatchSync(state.settings, []);
    await refreshQueue();
    if (res.dryRun) {
      els.syncModal.classList.remove('open');
      openPreviewDiffModal();
      showToast(`Dry-Run preview ready (${res.diff.operationCount} ops, 0 writes).`, 'warn');
    } else if (res.ok) {
      showToast(`Synced ${res.syncedCount} status update(s)!`, 'success');
      openSyncModal();
    } else {
      showToast(res.error || `${res.failedCount} update(s) failed — kept in queue.`, 'error');
      openSyncModal();
    }
    renderActiveTab();
  });

  els.syncBody.querySelector('#modal-theme-btn').addEventListener('click', async () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.settings.theme);
    await cacheSet('settings', state.settings);
    openSyncModal();
  });

  els.syncBody.querySelectorAll('[data-del-q]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await removeQueueItem(btn.dataset.delQ);
      await refreshQueue();
      updateChrome();
      openSyncModal();
    });
  });

  els.syncBody.querySelector('#btn-save-settings').addEventListener('click', async () => {
    state.settings.appsScriptUrl = els.syncBody.querySelector('#set-gas-url').value.trim();
    state.settings.apiToken = els.syncBody.querySelector('#set-token').value;
    await cacheSet('settings', state.settings);
    showToast('Settings saved.', 'success');
    els.syncModal.classList.remove('open');
    updateChrome();
  });

  els.syncBody.querySelector('#btn-reset-demo').addEventListener('click', async () => {
    state.data = structuredClone(INITIAL_SEED_DATA);
    await persistData();
    els.syncModal.classList.remove('open');
    showToast('Preview cache reset.', 'info');
    renderActiveTab();
  });
}

/* =========================== BOOTSTRAP =========================== */
async function init() {
  const savedSettings = await cacheGet('settings');
  if (savedSettings) {
    state.settings = {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      appsScriptUrl: savedSettings.appsScriptUrl || DEFAULT_SETTINGS.appsScriptUrl
    };
  }

  const savedData = await cacheGet('workspace_data');
  // Migrate cleanly if old v7/v8/v9 schema lacked Revision-only, PYQ Quiz, or Subject Progress preview fields
  if (savedData && Array.isArray(savedData.skeletonRows)) {
    state.data = savedData;
    if (state.data.isPreviewData) {
      if (!Array.isArray(state.data.pyqHits)) {
        state.data.pyqHits = structuredClone(INITIAL_SEED_DATA.pyqHits);
      }
      if (!state.data.tracker) state.data.tracker = structuredClone(INITIAL_SEED_DATA.tracker);
      if (!state.data.tracker.subjectStats) {
        state.data.tracker.subjectStats = structuredClone(INITIAL_SEED_DATA.tracker.subjectStats);
      }
    }
  }

  await refreshQueue();
  applyTheme(state.settings.theme);

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  els.btnPull.addEventListener('click', handlePullLive);
  els.btnSync.addEventListener('click', openSyncModal);
  document.getElementById('sync-close-btn').addEventListener('click', () => els.syncModal.classList.remove('open'));
  document.getElementById('preview-close-btn').addEventListener('click', () => els.previewModal.classList.remove('open'));
  els.syncModal.addEventListener('click', (e) => { if (e.target === els.syncModal) els.syncModal.classList.remove('open'); });
  els.previewModal.addEventListener('click', (e) => { if (e.target === els.previewModal) els.previewModal.classList.remove('open'); });

  window.addEventListener('online', () => { state.online = true; updateChrome(); showToast('Back online.', 'success'); });
  window.addEventListener('offline', () => { state.online = false; updateChrome(); showToast('Offline — saving ratings locally.', 'warn'); });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  renderActiveTab();
}

init();
