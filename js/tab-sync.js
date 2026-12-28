/* ==========================================================================
   TAB 3: Minimal, Decluttered Sync Tab
   Strictly: Dry-Run toggle, Pull Live, Preview/Push Batch Sync,
   collapsed Pending Queue, and End Summary Updates behind a "Review (N)" pill.
   (Upload Notes & Doc Generator live cleanly inside Skeleton -> Add Notes.)
   ========================================================================== */

import { escapeHtml } from './sync.js';

let showReviewRecs = false;
let queueExpanded = false;

export function renderTabSync(container, ctx) {
  const {
    state,
    onToggleDryRun,
    onSyncNow,
    onPullSnapshot,
    onPreviewDiff,
    onDownloadAllOfflinePack,
    onRecDecision,
    onDeleteQueueItem,
    onJumpToAddNotes
  } = ctx;

  const queue = state.queue || [];
  const pendingQueue = queue.filter((q) => q.status !== 'synced');
  const errorCount = pendingQueue.filter((q) => q.status === 'error').length;
  const recs = state.data.summaryRecs || [];
  const pendingRecsCount = recs.filter((r) => r.status === 'pending').length;
  const isDry = state.settings.dryRun;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Sync</h1>
        <p class="page-subtitle">Dry-Run safety · Batched Google Workspace sync</p>
      </div>
      <span class="count-chip ${errorCount > 0 ? 'danger' : pendingQueue.length > 0 ? 'accent' : 'success'}">
        ${pendingQueue.length} queued
      </span>
    </div>

    <!-- Dry-Run / Test Mode Safety Switch -->
    <div class="card card-tight section" style="border-color:${isDry ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.35)'};">
      <div class="toggle-row">
        <div>
          <div class="fw-700" style="font-size:13.5px;">
            ${isDry ? 'Dry-Run / Test Mode (ON)' : 'LIVE Sync Mode (ON)'}
          </div>
          <div class="small muted">
            ${isDry
              ? 'Preview exact upsert diffs safely. Zero live writes.'
              : 'Ready to commit queued raw inputs & Topic Docs.'}
          </div>
        </div>
        <label class="switch" aria-label="Toggle Dry-Run Mode">
          <input type="checkbox" id="sync-dryrun-toggle" ${isDry ? 'checked' : ''}>
          <span class="slider"></span>
        </label>
      </div>
    </div>

    <!-- Primary Batch Sync Actions (Two-Step Push) -->
    <section class="section">
      <div class="card">
        <div class="btn-row" style="margin-bottom:8px;">
          <button type="button" class="btn ${isDry ? 'btn-primary' : 'btn-success'}" style="flex:1;" id="btn-sync-now">
            ${isDry ? 'Preview Sync (No writes)' : `Push to Sheet & Drive (${pendingQueue.length})`}
          </button>
          <button type="button" class="btn" id="btn-pull-snapshot">Pull Live</button>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-sm btn-ghost" style="flex:1;" id="btn-preview-diff">Diff JSON</button>
          <button type="button" class="btn btn-sm btn-info" style="flex:1;" id="btn-offline-pack">Download Docs</button>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-goto-add-notes">Add Notes</button>
        </div>
        <div class="xsmall muted" style="margin-top:8px;">
          ${state.data.lastPulledAt
            ? `Last live pull: ${escapeHtml(new Date(state.data.lastPulledAt).toLocaleString('en-IN'))}`
            : 'Preview data cached · Tap Pull Live to load your real Sheets.'}
        </div>
      </div>
    </section>

    <!-- Collapsed Pending Queue -->
    <section class="section">
      <details class="card card-tight" id="sync-queue-details" ${queueExpanded ? 'open' : ''}>
        <summary class="collapse-summary">
          <span>Pending Queue</span>
          <span class="count-chip ${errorCount > 0 ? 'danger' : pendingQueue.length > 0 ? 'accent' : 'success'}">
            ${errorCount > 0 ? `${errorCount} err · ` : ''}${pendingQueue.length}
          </span>
        </summary>
        <div style="margin-top:10px;">
          ${pendingQueue.length === 0 ? `
            <div class="small muted" style="text-align:center;padding:6px 0;">Queue is clean. All logs, revisions &amp; reserve tags synced.</div>
          ` : `
            <div class="queue-list">
              ${pendingQueue.map((item) => `
                <div class="queue-item">
                  <div style="min-width:0;flex:1;">
                    <div class="fw-600">${escapeHtml(item.summary)}</div>
                    <div class="xsmall muted mono">${escapeHtml(item.sheetTarget)} · ${escapeHtml(item.type)}</div>
                    ${item.lastError ? `<div class="xsmall text-danger" style="margin-top:3px;">Error: ${escapeHtml(item.lastError)}</div>` : ''}
                  </div>
                  <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                    <span class="tag-pill ${item.status === 'error' ? 'overdue' : 'late'}">${escapeHtml(item.status)}</span>
                    <button type="button" class="reserve-btn" style="min-height:26px;padding:2px 6px;" data-del-queue="${escapeHtml(item.id)}" aria-label="Remove queued item">✕</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </details>
    </section>

    <!-- End Summary Updates collapsed behind "Review (N)" pill -->
    <section class="section">
      <div class="review-pill-bar">
        <button type="button" class="btn btn-sm ${pendingRecsCount > 0 ? 'btn-primary' : 'btn-ghost'}" id="btn-toggle-review-recs">
          Review (${pendingRecsCount}) ${showReviewRecs ? '▴' : '▾'}
        </button>
        <span class="xsmall muted">End Summary updates (Add / Update / Replace)</span>
      </div>

      ${showReviewRecs ? `
        <div class="card card-tight" style="margin-top:8px;">
          ${recs.length === 0 ? `<div class="small muted">No summary recommendations flagged.</div>` : `
            <div class="queue-list" style="max-height:none;">
              ${recs.map((rec) => `
                <div class="queue-item" style="flex-direction:column;">
                  <div style="display:flex;width:100%;justify-content:space-between;align-items:center;gap:6px;">
                    <span class="fw-600">
                      <span class="tag-pill ${rec.action === 'Add' ? 'done' : 'late'}">${escapeHtml(rec.action)}</span>
                      ${escapeHtml(rec.subject)} · ${escapeHtml(rec.topic.replace(/_/g, ' '))}
                    </span>
                    <span class="tag-pill mb">${escapeHtml(rec.sourceRef)}</span>
                  </div>
                  <div class="small secondary">${escapeHtml(rec.section)}: ${escapeHtml(rec.text)}</div>
                  <div style="display:flex;gap:6px;width:100%;margin-top:2px;">
                    <button type="button" class="reserve-btn ${rec.status === 'approved' ? 'active-ok' : ''}" data-rec-act="${escapeHtml(rec.id)}::approved">✓ Approve</button>
                    <button type="button" class="reserve-btn ${rec.status === 'dismissed' ? 'active-red' : ''}" data-rec-act="${escapeHtml(rec.id)}::dismissed">Dismiss</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      ` : ''}
    </section>
  `;

  // Bindings
  container.querySelector('#sync-dryrun-toggle').addEventListener('change', (e) => {
    onToggleDryRun(e.target.checked);
  });

  container.querySelector('#btn-sync-now').addEventListener('click', () => {
    if (!isDry && pendingQueue.length > 0) {
      const ok = window.confirm(`Push ${pendingQueue.length} queued item(s) to your live Google Sheets & Drive Docs?`);
      if (!ok) return;
    }
    onSyncNow();
  });

  container.querySelector('#btn-pull-snapshot').addEventListener('click', onPullSnapshot);
  container.querySelector('#btn-preview-diff').addEventListener('click', onPreviewDiff);
  container.querySelector('#btn-offline-pack').addEventListener('click', onDownloadAllOfflinePack);
  container.querySelector('#btn-goto-add-notes').addEventListener('click', onJumpToAddNotes);

  const qDetails = container.querySelector('#sync-queue-details');
  qDetails.addEventListener('toggle', () => {
    queueExpanded = qDetails.open;
  });

  container.querySelector('#btn-toggle-review-recs').addEventListener('click', () => {
    showReviewRecs = !showReviewRecs;
    renderTabSync(container, ctx);
  });

  container.querySelectorAll('[data-del-queue]').forEach((btn) => {
    btn.addEventListener('click', () => onDeleteQueueItem(btn.dataset.delQueue));
  });

  container.querySelectorAll('[data-rec-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, status] = btn.dataset.recAct.split('::');
      onRecDecision(id, status);
    });
  });
}
