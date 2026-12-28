/* ==========================================================================
   NEET MDS 2027 Command Center — Google Apps Script Sync Client & Exporter
   Handles Dry-Run diffs, safe batched pushes (idempotent composite keys),
   formula-column protection checks, and local PDF/DOCX/HTML offline export.
   ========================================================================== */

import { WORKSPACE_CONFIG, buildDocTitle, buildDriveDocPath } from './config.js';
import { listQueue, updateQueueItem, clearSyncedQueueItems } from './db.js';

export function buildDryRunDiff(queue, pendingSummaryRecs = []) {
  const ops = [];
  for (const item of queue) {
    if (item.status === 'synced') continue;
    ops.push({
      id: item.id,
      type: item.type,
      sheet: item.sheetTarget,
      compositeKey: item.dedupeKey || 'append-idempotent',
      action: item.type === 'LOG_SESSION' || item.type === 'LOG_MOCK' ? 'APPEND_RAW_ONLY' : 'UPSERT_IN_PLACE',
      protectedColsVerified: item.type === 'PYQ_QUIZ_ATTEMPT'
        ? `PROTECTED ${WORKSPACE_CONFIG.pyqHitsProtectedCols.join(', ')} -> writes ${WORKSPACE_CONFIG.pyqHitsQuizCols}`
        : item.sheetTarget.includes('PYQ_HITS')
          ? `PROTECTED ${WORKSPACE_CONFIG.pyqHitsProtectedCols.join(', ')} -> writes ${WORKSPACE_CONFIG.pyqHitsStatusCol}`
          : item.sheetTarget === 'PYQ_INDEX'
            ? `SKIPPED ${WORKSPACE_CONFIG.pyqProtectedFormulaCols.join(',')}`
          : item.type === 'REVISION_DONE'
            ? 'REVISIONS read-only -> increments LOG!K (Revisions done 0-5)'
            : item.type === 'LOG_MOCK'
              ? 'MOCK_SHEET untouched -> writes LOG cols A-B, I-J, L-S'
              : item.type === 'LOG_SESSION' || item.type === 'DAILY_TARGET_NOTE'
                ? 'DASHBOARD/PLANNER untouched -> appends LOG 19-col (row <= 1000)'
                : 'Revision_Status preserved if != "Not Started"',
      payloadPreview: item.payload
    });
  }

  for (const rec of pendingSummaryRecs) {
    if (rec.status !== 'approved') continue;
    ops.push({
      id: rec.id,
      type: 'SUMMARY_REC',
      sheet: 'PYQ_SUMMARY + Topic Google Doc',
      compositeKey: `${rec.subject}|${rec.topic}|${rec.sourceRef}`,
      action: rec.action.toUpperCase(),
      protectedColsVerified: 'PYQ_SUMMARY read-only -> updates Topic Doc End Summary only',
      payloadPreview: { section: rec.section, text: rec.text }
    });
  }

  return {
    mode: 'DRY_RUN_PREVIEW',
    generatedAt: new Date().toISOString(),
    targetWorkspace: {
      driveFolderId: WORKSPACE_CONFIG.driveFolderId,
      skeletonDocsFolderId: WORKSPACE_CONFIG.skeletonDocsFolderId,
      trackerSheetId: WORKSPACE_CONFIG.trackerSheetId,
      pyqSheetId: WORKSPACE_CONFIG.pyqSheetId,
      skeletonSheetId: WORKSPACE_CONFIG.skeletonSheetId,
      referenceSheetWriteBlocked: true
    },
    operationCount: ops.length,
    operations: ops
  };
}

export async function pullSnapshotFromServer(settings) {
  if (!settings.appsScriptUrl) {
    throw new Error('Add your Google Apps Script Web App URL in Settings first.');
  }
  const res = await fetch(settings.appsScriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // avoids CORS preflight on GAS
    body: JSON.stringify({
      action: 'pullSnapshot',
      token: settings.apiToken || '',
      ids: {
        driveFolderId: WORKSPACE_CONFIG.driveFolderId,
        skeletonDocsFolderId: WORKSPACE_CONFIG.skeletonDocsFolderId,
        trackerSheetId: WORKSPACE_CONFIG.trackerSheetId,
        pyqSheetId: WORKSPACE_CONFIG.pyqSheetId,
        skeletonSheetId: WORKSPACE_CONFIG.skeletonSheetId
      }
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from Apps Script`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Apps Script returned error');
  return data;
}

export async function executeBatchSync(settings, pendingSummaryRecs = []) {
  const queue = await listQueue();
  const active = queue.filter((q) => q.status !== 'synced');
  const approvedRecs = pendingSummaryRecs.filter((r) => r.status === 'approved');

  // Always enforce Dry-Run safety first
  if (settings.dryRun) {
    return {
      ok: true,
      dryRun: true,
      diff: buildDryRunDiff(active, approvedRecs),
      syncedCount: 0,
      failedCount: 0
    };
  }

  if (!navigator.onLine) {
    return {
      ok: false,
      dryRun: false,
      error: 'You are offline. All items remain safely queued in IndexedDB.',
      syncedCount: 0,
      failedCount: active.length
    };
  }

  if (!settings.appsScriptUrl) {
    return {
      ok: false,
      dryRun: false,
      error: 'Apps Script Web App URL not configured. Open Settings to paste your /exec URL.',
      syncedCount: 0,
      failedCount: active.length
    };
  }

  let syncedCount = 0;
  let failedCount = 0;
  const errors = [];

  try {
    const res = await fetch(settings.appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'batchSync',
        dryRun: false,
        token: settings.apiToken || '',
        ids: {
          driveFolderId: WORKSPACE_CONFIG.driveFolderId,
          skeletonDocsFolderId: WORKSPACE_CONFIG.skeletonDocsFolderId,
          trackerSheetId: WORKSPACE_CONFIG.trackerSheetId,
          pyqSheetId: WORKSPACE_CONFIG.pyqSheetId,
          skeletonSheetId: WORKSPACE_CONFIG.skeletonSheetId
        },
        items: active,
        summaryRecs: approvedRecs
      })
    });

    if (!res.ok) throw new Error(`HTTP ${res.status} from Apps Script`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Batch sync rejected by Apps Script');

    const results = data.results || [];
    for (const item of active) {
      const r = results.find((x) => x.id === item.id);
      if (r && r.ok) {
        await updateQueueItem(item.id, { status: 'synced', attempts: (item.attempts || 0) + 1, lastError: null });
        syncedCount++;
      } else {
        const msg = r ? r.error : 'No confirmation from server';
        await updateQueueItem(item.id, { status: 'error', attempts: (item.attempts || 0) + 1, lastError: msg });
        failedCount++;
        errors.push(`${item.summary}: ${msg}`);
      }
    }

    await clearSyncedQueueItems();
    return {
      ok: failedCount === 0,
      dryRun: false,
      syncedCount,
      failedCount,
      errors,
      serverNote: data.note || ''
    };
  } catch (err) {
    for (const item of active) {
      await updateQueueItem(item.id, {
        status: 'error',
        attempts: (item.attempts || 0) + 1,
        lastError: err.message
      });
      failedCount++;
    }
    return {
      ok: false,
      dryRun: false,
      syncedCount,
      failedCount,
      errors: [err.message]
    };
  }
}

export async function exportDocFromServer(settings, subject, topic, format = 'pdf', docId = '') {
  if (settings.dryRun || !settings.appsScriptUrl) {
    return {
      fallbackOffline: true,
      reason: settings.dryRun
        ? 'Dry-Run Mode active — downloading offline printable HTML copy from local cache.'
        : 'No Apps Script URL set — downloading offline printable HTML copy from local cache.'
    };
  }
  const res = await fetch(settings.appsScriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'exportDoc',
      token: settings.apiToken || '',
      format,
      subject,
      topic,
      docId,
      driveFolderId: WORKSPACE_CONFIG.driveFolderId
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Export failed');

  // Convert base64 to Blob download
  const bin = atob(data.base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const mime = format === 'docx'
    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : 'application/pdf';
  const blob = new Blob([bytes], { type: mime });
  triggerBlobDownload(blob, `${buildDocTitle(subject, topic)}.${format}`);
  return { ok: true, fileName: `${buildDocTitle(subject, topic)}.${format}` };
}

export function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 800);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mdBoldToHtml(str) {
  return escapeHtml(str).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

export function buildOfflineTopicDocHtml(subject, topic, rows, summary) {
  const title = buildDocTitle(subject, topic);
  const path = buildDriveDocPath(subject, topic);
  const batches = [];
  for (let i = 0; i < rows.length; i += 5) batches.push(rows.slice(i, i + 5));

  const bodyBatches = batches.map((b, idx) => {
    const qs = b.map((r) => `
      <div class="item">
        <div class="meta"><strong>${escapeHtml(r.qNo)}</strong> (p.${escapeHtml(r.page)}) ${escapeHtml(r.badges || '')}</div>
        <div>${mdBoldToHtml(r.question)}</div>
      </div>`).join('');
    const as = b.map((r) => `
      <div class="item ans">
        <div class="meta"><strong>${escapeHtml(r.qNo)}</strong> ${escapeHtml(r.badges || '')} ${r.reserveTag === 'red' ? '🔴' : r.reserveTag === 'yellow' ? '🟡' : ''}</div>
        <div>${mdBoldToHtml(r.answer)}</div>
        ${r.pyqTwist ? `<div class="twist">${mdBoldToHtml(r.pyqTwist).replace(/\n/g, '<br>')}</div>` : ''}
      </div>`).join('');
    return `<h2>Batch ${idx + 1} — 5 Questions</h2>${qs}<h3>Batch ${idx + 1} — 5 Answers</h3>${as}`;
  }).join('\n');

  const summaryHtml = summary ? `
    <div class="summary">
      <h2>⚡ 1-Page Examiner Summary (2017+ First)</h2>
      <h3>Must-Lock Concepts</h3>
      <ul>${(summary.mustLock || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
      <h3>Confusion Pairs &amp; Traps</h3>
      <ul>${(summary.traps || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
      <h3>Buzzwords → 5-Sec Pick Rule + Flip-Word</h3>
      <ul>${(summary.buzzwords || []).map((x) => `<li><strong>${escapeHtml(x.buzzword)}</strong> → Pick <strong>${escapeHtml(x.pick)}</strong> | Wrong opt ${escapeHtml(x.wrongOpt)} would need "${escapeHtml(x.flipWord)}"</li>`).join('')}</ul>
      <h3>Recent Patterns (2017+ First)</h3>
      <ul>${(summary.recent2017Plus || []).map((x) => `<li>${mdBoldToHtml(x)}</li>`).join('')}</ul>
    </div>` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)} — NEET MDS 2027</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 20px auto; padding: 0 16px; color: #111827; line-height: 1.5; }
  h1 { font-size: 22px; margin-bottom: 4px; }
  .path { font-family: monospace; font-size: 12px; color: #475569; margin-bottom: 18px; }
  h2 { font-size: 16px; border-bottom: 2px solid #f59e0b; padding-bottom: 4px; margin-top: 22px; }
  h3 { font-size: 13px; text-transform: uppercase; color: #475569; margin: 14px 0 6px; }
  .item { padding: 8px 10px; border: 1px solid #e2e8f0; border-radius: 6px; margin-bottom: 8px; }
  .item.ans { background: #f8fafc; }
  .meta { font-size: 12px; color: #334155; margin-bottom: 3px; }
  .twist { margin-top: 5px; font-size: 12.5px; color: #334155; border-top: 1px dashed #cbd5e1; padding-top: 4px; }
  .summary { border: 2px solid #f59e0b; border-radius: 8px; padding: 12px 16px; margin-top: 24px; background: #fffbeb; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:12px;"><button onclick="window.print()" style="padding:8px 14px;font-weight:700;cursor:pointer;">Save as PDF / Print</button></div>
  <h1>${escapeHtml(title)}</h1>
  <div class="path">${escapeHtml(path)} · Exported offline ${new Date().toLocaleDateString('en-IN')}</div>
  ${bodyBatches}
  ${summaryHtml}
</body>
</html>`;
}
