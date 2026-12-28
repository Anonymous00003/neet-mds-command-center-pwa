/* ==========================================================================
   NEET MDS 2027 Command Center — Main Application Controller
   Local-first orchestrator connecting IndexedDB, 3 tabs, and Apps Script sync.
   ========================================================================== */

import { WORKSPACE_CONFIG, sanitizeTopicName, buildDocTitle } from './config.js';
import {
  cacheGet, cacheSet, enqueueSyncItem, listQueue, removeQueueItem
} from './db.js';
import { INITIAL_SEED_DATA } from './seed.js';
import {
  buildDryRunDiff, executeBatchSync, pullSnapshotFromServer,
  exportDocFromServer, buildOfflineTopicDocHtml, triggerBlobDownload, escapeHtml
} from './sync.js';
import { renderTabToday } from './tab-today.js';
import { renderTabSkeleton, applyGeneratedDraft, openAddNotesSubTab } from './tab-skeleton.js';
import { renderTabSync } from './tab-sync.js';

const DEFAULT_SETTINGS = {
  appsScriptUrl: WORKSPACE_CONFIG.defaultAppsScriptUrl || '',
  apiToken: '',
  dryRun: WORKSPACE_CONFIG.defaultDryRun !== false, // Safe default! Never write live until explicitly switched.
  theme: 'dark'
};

const state = {
  activeTab: 'today',
  settings: { ...DEFAULT_SETTINGS },
  data: structuredClone(INITIAL_SEED_DATA),
  queue: [],
  online: navigator.onLine
};

// DOM refs
const els = {
  tabToday: document.getElementById('tab-today'),
  tabSkeleton: document.getElementById('tab-skeleton'),
  tabSync: document.getElementById('tab-sync'),
  tabTodayContent: document.getElementById('tab-today-content'),
  tabSkeletonContent: document.getElementById('tab-skeleton-content'),
  tabSyncContent: document.getElementById('tab-sync-content'),
  banners: document.getElementById('global-banners'),
  modePill: document.getElementById('mode-toggle-pill'),
  modePillText: document.getElementById('mode-pill-text'),
  netDot: document.getElementById('net-status-dot'),
  navBadge: document.getElementById('nav-sync-badge'),
  themeBtn: document.getElementById('theme-toggle-btn'),
  themeIcon: document.getElementById('theme-icon'),
  settingsModal: document.getElementById('settings-modal'),
  settingsBody: document.getElementById('settings-modal-body'),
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
  }, 3200);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f6f8' : '#0c1014');
  els.themeIcon.innerHTML = theme === 'light'
    ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
    : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
}

function updateChrome() {
  const pendingCount = state.queue.filter((q) => q.status !== 'synced').length;
  els.navBadge.textContent = pendingCount > 0 ? String(pendingCount) : '';

  els.modePill.classList.toggle('mode-dry', state.settings.dryRun);
  els.modePill.classList.toggle('mode-live', !state.settings.dryRun);
  els.modePillText.textContent = state.online
    ? (state.settings.dryRun ? 'DRY RUN' : 'LIVE')
    : 'OFFLINE';

  els.netDot.className = 'status-dot ' + (!state.online ? 'offline' : state.settings.dryRun ? 'dry' : '');

  // Global status banner
  const banners = [];
  if (!state.online) {
    banners.push(`
      <div class="banner offline">
        <span class="banner-icon">📡</span>
        <div class="banner-body"><strong>Offline Mode (Weak/No 4G).</strong> Study, reveal 5Q-5A, mark 🟡/🔴, and log hours normally — everything saves locally and syncs in one batch later.</div>
      </div>
    `);
  } else if (state.data.isPreviewData) {
    banners.push(`
      <div class="banner dry">
        <span class="banner-icon">🧪</span>
        <div class="banner-body"><strong>${state.settings.dryRun ? 'Dry-Run / Preview Mode' : 'Sample Data Cached'}:</strong> Showing preview rows matching your exact Sheets. Paste your Apps Script URL in <strong>Settings</strong> to pull live data.</div>
      </div>
    `);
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
    onMarkRevisionDone: handleMarkRevisionDone,
    onQuickLogSession: handleQuickLogSession,
    onQuickLogMock: handleQuickLogMock,
    onMirrorDailyTarget: handleMirrorDailyTarget,
    onUpdateSkeletonRow: handleUpdateSkeletonRow,
    onMarkPyqStatus: handleMarkPyqStatus,
    onExportTopicDoc: handleExportTopicDoc,
    onOpenSettings: openSettingsModal,
    onToggleDryRun: handleToggleDryRun,
    onSyncNow: handleSyncNow,
    onPullSnapshot: handlePullSnapshot,
    onPreviewDiff: openPreviewDiffModal,
    onDownloadAllOfflinePack: handleDownloadAllOfflinePack,
    onQueueSkeletonUpload: handleQueueSkeletonUpload,
    onGenerateViaServer: handleGenerateViaServer,
    onRecDecision: handleRecDecision,
    onDeleteQueueItem: handleDeleteQueueItem,
    onCopyPrompt: handleCopyPrompt,
    onJumpToAddNotes: () => { openAddNotesSubTab(); switchTab('skeleton'); },
    onToast: showToast
  };

  if (state.activeTab === 'today') {
    renderTabToday(els.tabTodayContent, ctx);
  } else if (state.activeTab === 'skeleton') {
    renderTabSkeleton(els.tabSkeletonContent, ctx);
  } else {
    renderTabSync(els.tabSyncContent, ctx);
  }
}

function switchTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  els.tabToday.classList.toggle('active', tab === 'today');
  els.tabSkeleton.classList.toggle('active', tab === 'skeleton');
  els.tabSync.classList.toggle('active', tab === 'sync');
  renderActiveTab();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* =========================== TAB 1 HANDLERS =========================== */
async function handleMarkRevisionDone(revId) {
  const rev = state.data.tracker.revisions.find((r) => r.id === revId);
  if (!rev) return;
  rev.status = 'done';
  await persistData();
  await enqueueSyncItem({
    type: 'REVISION_DONE',
    dedupeKey: `REV|${rev.id}`,
    sheetTarget: 'Study Tracker v4 (LOG col K)',
    summary: `Done ${rev.stage}: ${rev.subject} · ${rev.topic.replace(/_/g, ' ')}`,
    payload: {
      revId: rev.id,
      logRow: rev.logRow || 0,
      subject: rev.subject,
      topic: rev.topic,
      sessionDate: rev.sessionDate || '',
      stage: rev.stage,
      doneDate: new Date().toISOString().slice(0, 10)
    }
  });
  await refreshQueue();
  showToast(`Marked ${rev.stage} done locally — queued for LOG!K sync.`, 'success');
  renderActiveTab();
}

async function handleQuickLogSession(entry) {
  // Update local watched/left hours optimistically
  const addHrs = entry.watchMin / 60;
  state.data.tracker.watchedHrs = Number((state.data.tracker.watchedHrs + addHrs).toFixed(2));
  state.data.tracker.leftHrs = Math.max(0, Number((state.data.tracker.leftHrs - addHrs).toFixed(2)));
  await persistData();

  await enqueueSyncItem({
    type: 'LOG_SESSION',
    sheetTarget: 'Study Tracker v4 (LOG A–S)',
    summary: `Log ${entry.subject} (${entry.lane}): ${entry.watchMin}m vid, ${entry.quizMin}m quiz`,
    payload: entry
  });
  await refreshQueue();
  showToast(`Logged ${entry.watchMin}m ${entry.subject} offline — queued for Sync.`, 'success');
  renderActiveTab();
}

async function handleQuickLogMock(entry) {
  await enqueueSyncItem({
    type: 'LOG_MOCK',
    dedupeKey: `MOCK|${entry.mockName}|${entry.date}`,
    sheetTarget: 'Study Tracker v4 (LOG M–S)',
    summary: `Mock ${entry.mockName}: ${entry.score}/${entry.maxScore} (${entry.pct}%)`,
    payload: entry
  });
  await refreshQueue();
  showToast(`Mock queued for LOG (M–S): ${entry.score}/${entry.maxScore} (${entry.pct}%).`, 'success');
  renderActiveTab();
}

async function handleMirrorDailyTarget(entry) {
  await enqueueSyncItem({
    type: 'DAILY_TARGET_NOTE',
    dedupeKey: `DT|${entry.date}`,
    sheetTarget: 'Study Tracker v4 (LOG col L)',
    summary: `Daily Target (${entry.goalHrs}h): ${entry.summaryText}`,
    payload: entry
  });
  await refreshQueue();
  showToast('Daily Target queued as a LOG note (optional mirror).', 'success');
  renderActiveTab();
}

/* =========================== TAB 2 HANDLERS =========================== */
async function handleUpdateSkeletonRow(row, patch) {
  Object.assign(row, patch);
  await persistData();

  const compositeKey = `${row.subject}|${row.topic}|${row.page}|${row.qNo}`;
  await enqueueSyncItem({
    type: 'SKELETON_STATUS',
    dedupeKey: `SKEL_STATUS|${compositeKey}`,
    sheetTarget: `NEET_MDS_Skeleton_Master (${row.subject})`,
    summary: `Status ${row.qNo} (${row.subject}): ${row.reserveTag ? (row.reserveTag === 'red' ? '🔴' : '🟡') : ''} ${row.revisionStatus}${row.missType ? ` [${row.missType}]` : ''}`.trim(),
    payload: {
      subject: row.subject,
      topic: row.topic,
      page: row.page,
      qNo: row.qNo,
      revisionStatus: row.revisionStatus,
      reserveTag: row.reserveTag || '',
      missType: row.missType || ''
    }
  });
  await refreshQueue();
  const label = patch.reserveTag === 'red'
    ? 'Tagged 🔴 (next-day recall)'
    : patch.reserveTag === 'yellow'
      ? 'Tagged 🟡 (3-day recall)'
      : patch.revisionStatus
        ? `Status → ${patch.revisionStatus}`
        : 'Miss type updated';
  showToast(`${row.qNo}: ${label} (queued)`, 'success');
  renderActiveTab();
}

async function handleMarkPyqStatus(compositeKey, status) {
  const pyq = state.data.pyqHits.find((p) => p.compositeKey === compositeKey);
  if (!pyq) return;
  pyq.suggestedStatus = status;
  await persistData();

  await enqueueSyncItem({
    type: 'PYQ_STATUS',
    dedupeKey: `PYQ_HIT|${compositeKey}`,
    sheetTarget: 'PYQ_Master (PYQ_HITS col O)',
    summary: `${pyq.year} ${pyq.qNo} (${pyq.subject}) → ${status}`,
    payload: {
      compositeKey,
      subject: pyq.subject,
      page: pyq.pdfPage,
      year: pyq.year,
      qNo: pyq.qNo,
      suggestedStatus: status
    }
  });
  await refreshQueue();
  showToast(`${pyq.year} ${pyq.qNo} marked ${status} (col O).`, 'success');
  renderActiveTab();
}

async function handleExportTopicDoc(subject, topic, format) {
  const coverage = (state.data.noteCoverage || []).find((c) => c.subject === subject && c.topic === topic);
  const rows = (state.data.skeletonRows || []).filter((r) => r.subject === subject && r.topic === topic);
  const coreRows = rows.filter((r) => !r.isMB && !String(r.qNo).startsWith('MB('));
  const mbRows = rows.filter((r) => r.isMB || String(r.qNo).startsWith('MB('));
  const summary = (state.data.examinerSummaries || {})[`${subject}::${topic}`];

  if (format === 'html') {
    const html = buildOfflineTopicDocHtml(subject, topic, [...coreRows, ...mbRows], summary);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerBlobDownload(blob, `${buildDocTitle(subject, topic)}_Offline.html`);
    showToast(`Saved ${buildDocTitle(subject, topic)}_Offline.html locally.`, 'success');
    return;
  }

  try {
    const res = await exportDocFromServer(state.settings, subject, topic, format, coverage?.docId || '');
    if (res.fallbackOffline) {
      const html = buildOfflineTopicDocHtml(subject, topic, [...coreRows, ...mbRows], summary);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      triggerBlobDownload(blob, `${buildDocTitle(subject, topic)}_Offline.html`);
      showToast(res.reason, 'warn');
    } else {
      showToast(`Downloaded ${res.fileName}`, 'success');
    }
  } catch (err) {
    showToast(`Export failed: ${err.message}`, 'error');
  }
}

/* =========================== TAB 3 HANDLERS =========================== */
async function handleToggleDryRun(enabled) {
  state.settings.dryRun = enabled;
  await cacheSet('settings', state.settings);
  showToast(enabled ? 'Dry-Run Mode enabled — zero live writes.' : 'LIVE Sync Mode enabled — writes hit real Sheets/Docs.', enabled ? 'warn' : 'success');
  renderActiveTab();
}

function openPreviewDiffModal() {
  const diff = buildDryRunDiff(state.queue, state.data.summaryRecs || []);
  els.previewBody.innerHTML = `
    <div class="banner dry" style="margin-bottom:10px;">
      <span class="banner-icon">🛡</span>
      <div class="banner-body"><strong>Safety Check:</strong> ${diff.operationCount} operation(s). Formula columns <code>M–R</code> in <code>PYQ_INDEX</code> &amp; computed tabs in <code>Study Tracker v4</code> are strictly read-only.</div>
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
    showToast('Dry-Run diff JSON copied.', 'success');
  });
  els.previewBody.querySelector('#btn-close-diff-ok').addEventListener('click', () => {
    els.previewModal.classList.remove('open');
  });
}

async function handleSyncNow() {
  const res = await executeBatchSync(state.settings, state.data.summaryRecs || []);
  await refreshQueue();
  if (res.dryRun) {
    openPreviewDiffModal();
    showToast(`Dry-Run preview ready (${res.diff.operationCount} ops, 0 live writes).`, 'warn');
  } else if (res.ok) {
    showToast(`Synced ${res.syncedCount} item(s) to Google Sheets/Docs!`, 'success');
  } else {
    showToast(res.error || `${res.failedCount} item(s) failed — retained in queue.`, 'error');
  }
  renderActiveTab();
}

async function handlePullSnapshot() {
  if (!state.settings.appsScriptUrl) {
    openSettingsModal();
    showToast('Paste your Google Apps Script Web App URL to pull live data.', 'warn');
    return;
  }
  try {
    showToast('Pulling live snapshot from Google Workspace…', 'info');
    const snap = await pullSnapshotFromServer(state.settings);
    if (snap.tracker) state.data.tracker = snap.tracker;
    if (snap.noteCoverage) state.data.noteCoverage = snap.noteCoverage;
    if (snap.skeletonRows) state.data.skeletonRows = snap.skeletonRows;
    if (snap.pyqHits) state.data.pyqHits = snap.pyqHits;
    if (snap.pyqSummary) state.data.pyqSummary = snap.pyqSummary;
    if (snap.examinerSummaries) state.data.examinerSummaries = snap.examinerSummaries;
    state.data.isPreviewData = false;
    state.data.lastPulledAt = new Date().toISOString();
    await persistData();
    showToast('Live snapshot cached locally for offline study!', 'success');
    renderActiveTab();
  } catch (err) {
    showToast(`Pull failed: ${err.message}`, 'error');
  }
}

async function handleDownloadAllOfflinePack() {
  const covs = state.data.noteCoverage || [];
  if (covs.length === 0) {
    showToast('No topics cached to export.', 'warn');
    return;
  }
  for (let i = 0; i < covs.length; i++) {
    const c = covs[i];
    await handleExportTopicDoc(c.subject, c.topic, state.settings.dryRun || !state.settings.appsScriptUrl ? 'html' : 'pdf');
  }
  showToast(`Exported offline pack for ${covs.length} Topic Doc(s).`, 'success');
}

async function handleQueueSkeletonUpload(payload, opts = {}) {
  const subject = payload.subject;
  const topic = sanitizeTopicName(payload.topic);
  const incomingRows = payload.rows || [];
  const dryPreviewOnly = Boolean(opts.dryPreviewOnly);

  // Calculate added/updated counts safely
  let added = 0;
  let updated = 0;
  for (const r of incomingRows) {
    const exists = state.data.skeletonRows.some(
      (ex) => ex.subject === subject && ex.topic === topic && String(ex.page) === String(r.page) && String(ex.qNo) === String(r.qNo)
    );
    if (exists) updated++;
    else added++;
  }

  // Only mutate local Skeleton cache when user confirms LIVE push (not Dry-Run preview)
  if (!dryPreviewOnly) {
    for (const r of incomingRows) {
      const idx = state.data.skeletonRows.findIndex(
        (ex) => ex.subject === subject && ex.topic === topic && String(ex.page) === String(r.page) && String(ex.qNo) === String(r.qNo)
      );
      if (idx >= 0) {
        const existing = state.data.skeletonRows[idx];
        const keepStatus = existing.revisionStatus && existing.revisionStatus !== 'Not Started'
          ? existing.revisionStatus
          : (r.revisionStatus || 'Not Started');
        state.data.skeletonRows[idx] = { ...existing, ...r, subject, topic, revisionStatus: keepStatus };
      } else {
        state.data.skeletonRows.push({
          ...r,
          subject,
          topic,
          revisionStatus: r.revisionStatus || 'Not Started',
          reserveTag: r.reserveTag || '',
          missType: r.missType || ''
        });
      }
    }

    const covIdx = state.data.noteCoverage.findIndex((c) => c.subject === subject && c.topic === topic);
    const totalQs = state.data.skeletonRows.filter((r) => r.subject === subject && r.topic === topic).length;
    if (covIdx >= 0) {
      state.data.noteCoverage[covIdx].totalQs = totalQs;
      state.data.noteCoverage[covIdx].notesPages = payload.pageRange || state.data.noteCoverage[covIdx].notesPages;
      state.data.noteCoverage[covIdx].syncStatus = 'Queued Upsert';
    } else {
      state.data.noteCoverage.push({
        subject,
        topic,
        notesPages: payload.pageRange || '—',
        dateAdded: new Date().toISOString().slice(0, 10),
        pyqIndexedThrough: '2026',
        totalQs,
        pyqHitsCount: 0,
        deltaScanStatus: 'UP_TO_DATE',
        lastDeltaScan: new Date().toISOString().slice(0, 10),
        docId: '',
        docUrl: '',
        syncStatus: 'Queued Upsert'
      });
    }

    if (payload.examinerSummary) {
      state.data.examinerSummaries[`${subject}::${topic}`] = payload.examinerSummary;
    }

    if (Array.isArray(payload.summaryRecs) && payload.summaryRecs.length > 0) {
      for (const rec of payload.summaryRecs) {
        state.data.summaryRecs.push({
          id: `REC_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          subject,
          topic,
          status: 'pending',
          ...rec
        });
      }
    }
    await persistData();
  }

  await enqueueSyncItem({
    type: 'SKELETON_UPSERT_BATCH',
    dedupeKey: `SKEL_DOC|${subject}|${topic}|${payload.pageRange}`,
    sheetTarget: `Skeleton_Master (${subject}) + Google Doc`,
    summary: `${dryPreviewOnly ? '[Preview] ' : ''}Upsert ${buildDocTitle(subject, topic)} (${added} new, ${updated} upd)`,
    payload: {
      subject,
      topic,
      pageRange: payload.pageRange,
      rows: incomingRows,
      examinerSummary: payload.examinerSummary || null
    }
  });
  await refreshQueue();
  if (dryPreviewOnly) {
    showToast(`Dry-Run preview ready: ${added} new, ${updated} update(s). Draft kept 24h.`, 'warn');
  } else {
    showToast(`Queued ${buildDocTitle(subject, topic)} for Sheet & Drive push.`, 'success');
  }
  renderActiveTab();
}

async function handleGenerateViaServer({ subject, topic, pageRange, files }) {
  if (!state.settings.appsScriptUrl) {
    showToast('Set Apps Script URL in Settings (with GEMINI_API_KEY Script Property) or use Copy Exact Prompt.', 'warn');
    return;
  }
  if (!files || files.length === 0) {
    showToast('Attach 5–8 JPG/PNG/PDF note pages first.', 'warn');
    return;
  }
  try {
    showToast(`Uploading ${files.length} page(s) to Apps Script Gemini Vision…`, 'info');
    const encoded = [];
    for (const f of files.slice(0, 8)) {
      if (!f.fileObj) continue;
      const b64 = await fileToBase64(f.fileObj);
      encoded.push({ name: f.name, mimeType: f.type || 'image/jpeg', base64: b64 });
    }
    const res = await fetch(state.settings.appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'generateSkeleton',
        token: state.settings.apiToken || '',
        subject,
        topic,
        pageRange,
        files: encoded
      })
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Generation failed');
    applyGeneratedDraft(data.skeleton, JSON.stringify(data.skeleton, null, 2));
    showToast('Draft generated — review in 5Q→5A preview (auto-saved 24h)!', 'success');
    renderActiveTab();
  } catch (err) {
    showToast(`Generation error: ${err.message}`, 'error');
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      resolve(str.split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handleRecDecision(id, status) {
  const rec = (state.data.summaryRecs || []).find((r) => r.id === id);
  if (!rec) return;
  rec.status = status;
  await persistData();
  showToast(`Recommendation ${status}.`, status === 'approved' ? 'success' : 'info');
  renderActiveTab();
}

async function handleDeleteQueueItem(id) {
  await removeQueueItem(id);
  await refreshQueue();
  showToast('Removed from queue.', 'info');
  renderActiveTab();
}

function handleCopyPrompt(text) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Exact Skeleton Prompt copied! Paste in Gemini app with your 5–8 note photos.', 'success');
    }).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast('Exact Skeleton Prompt copied.', 'success');
}

/* =========================== SETTINGS MODAL =========================== */
function openSettingsModal() {
  els.settingsBody.innerHTML = `
    <div class="field" style="margin-bottom:10px;">
      <label for="set-gas-url">Google Apps Script Web App URL (/exec)</label>
      <input id="set-gas-url" type="url" value="${escapeHtml(state.settings.appsScriptUrl)}" placeholder="https://script.google.com/macros/s/…/exec">
    </div>
    <div class="field" style="margin-bottom:10px;">
      <label for="set-token">Optional Sync Passphrase (matches Script Property <code>SYNC_TOKEN</code>)</label>
      <input id="set-token" type="password" value="${escapeHtml(state.settings.apiToken)}" placeholder="Leave blank if unset">
    </div>

    <div class="card card-tight" style="margin-bottom:12px;">
      <div class="toggle-row">
        <div>
          <div class="fw-600 small">Dry-Run / Test Mode</div>
          <div class="xsmall muted">Preview diffs before committing writes to Google Sheets/Docs</div>
        </div>
        <label class="switch">
          <input type="checkbox" id="set-dryrun" ${state.settings.dryRun ? 'checked' : ''}>
          <span class="slider"></span>
        </label>
      </div>
    </div>

    <div class="btn-row" style="margin-bottom:14px;">
      <button type="button" class="btn btn-primary" style="flex:1;" id="btn-save-settings">Save Settings</button>
      <button type="button" class="btn btn-ghost" id="btn-reset-demo">Reset Cache</button>
    </div>

    <div class="divider"></div>
    <div class="small fw-700 secondary" style="margin-bottom:7px;text-transform:uppercase;letter-spacing:0.04em;">Connected Sources of Truth</div>
    <div class="queue-list" style="max-height:none;">
      <a class="link-item" href="${WORKSPACE_CONFIG.driveFolderUrl}" target="_blank" rel="noopener noreferrer">
        <span><strong>NEET_MDS_2027_Workspace</strong><small>Drive · Skeleton_Docs/&lt;Subject&gt;/</small></span><span>↗</span>
      </a>
      <a class="link-item" href="${WORKSPACE_CONFIG.trackerSheetUrl}" target="_blank" rel="noopener noreferrer">
        <span><strong>Study Tracker v4</strong><small>Active tracker (formulas read-only)</small></span><span>↗</span>
      </a>
      <a class="link-item" href="${WORKSPACE_CONFIG.pyqSheetUrl}" target="_blank" rel="noopener noreferrer">
        <span><strong>NEET_MDS_PYQ_Master (1)</strong><small>Cols M–R protected</small></span><span>↗</span>
      </a>
      <a class="link-item" href="${WORKSPACE_CONFIG.skeletonSheetUrl}" target="_blank" rel="noopener noreferrer">
        <span><strong>NEET_MDS_Skeleton_Master</strong><small>NOTE_COVERAGE + 18 Subject tabs</small></span><span>↗</span>
      </a>
      <a class="link-item" href="${WORKSPACE_CONFIG.referenceSheetUrl}" target="_blank" rel="noopener noreferrer">
        <span><strong>Cram &amp; Mistakes (Read-Only Ref)</strong><small>Never written automatically</small></span><span>↗</span>
      </a>
    </div>
  `;
  els.settingsModal.classList.add('open');

  els.settingsBody.querySelector('#btn-save-settings').addEventListener('click', async () => {
    state.settings.appsScriptUrl = els.settingsBody.querySelector('#set-gas-url').value.trim();
    state.settings.apiToken = els.settingsBody.querySelector('#set-token').value;
    state.settings.dryRun = els.settingsBody.querySelector('#set-dryrun').checked;
    await cacheSet('settings', state.settings);
    els.settingsModal.classList.remove('open');
    showToast('Settings saved locally.', 'success');
    renderActiveTab();
  });

  els.settingsBody.querySelector('#btn-reset-demo').addEventListener('click', async () => {
    state.data = structuredClone(INITIAL_SEED_DATA);
    await persistData();
    els.settingsModal.classList.remove('open');
    showToast('Local preview cache reset.', 'info');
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
  if (savedData) state.data = savedData;

  await refreshQueue();
  applyTheme(state.settings.theme);

  // Navigation
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Topbar actions
  els.modePill.addEventListener('click', () => {
    if (!state.online) {
      showToast('Currently offline — changes queue safely until 4G returns.', 'warn');
      return;
    }
    handleToggleDryRun(!state.settings.dryRun);
  });

  els.themeBtn.addEventListener('click', async () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.settings.theme);
    await cacheSet('settings', state.settings);
  });

  document.getElementById('settings-open-btn').addEventListener('click', openSettingsModal);
  document.getElementById('settings-close-btn').addEventListener('click', () => els.settingsModal.classList.remove('open'));
  document.getElementById('preview-close-btn').addEventListener('click', () => els.previewModal.classList.remove('open'));

  els.settingsModal.addEventListener('click', (e) => {
    if (e.target === els.settingsModal) els.settingsModal.classList.remove('open');
  });
  els.previewModal.addEventListener('click', (e) => {
    if (e.target === els.previewModal) els.previewModal.classList.remove('open');
  });

  // Network listeners
  window.addEventListener('online', () => {
    state.online = true;
    showToast('Connection restored — tap Sync Now when on strong 4G.', 'success');
    renderActiveTab();
  });
  window.addEventListener('offline', () => {
    state.online = false;
    showToast('Offline — local study cache active.', 'warn');
    renderActiveTab();
  });

  // Service worker registration (for offline Android Chrome PWA install)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  renderActiveTab();
}

init();
