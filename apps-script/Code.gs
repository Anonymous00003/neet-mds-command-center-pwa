/**
 * NEET MDS 2027 Unified Command Center — Google Apps Script Backend (Code.gs)
 * Verified against live Sheet headers & formulas on 2026-12-27.
 *
 * SAFETY GUARANTEES:
 * - Dry-Run / Test Mode ON by default (writes execute ONLY when body.dryRun === false).
 * - Study Tracker v4:
 *     * DASHBOARD, PLANNER, MOCK_SHEET, REVISIONS are strictly READ-ONLY.
 *     * LOG (19 cols A-S, header row 4) receives raw session & mock entries (warns if row > 1000).
 *     * Marking a revision done increments LOG!K (Revisions done 0-5) on the matching row;
 *       never writes to REVISIONS formulas.
 * - NEET_MDS_PYQ_Master (1):
 *     * PYQ_INDEX cols M-R (13..18) and PYQ_SUMMARY are strictly READ-ONLY.
 *     * PYQ_HITS col M ("Checked? (Y)") and formula col N ("key") are NEVER touched.
 *     * PYQ Quiz & Smart Retry reads O:AF (15..32) and writes ONLY Z:AF
 *       (Attempt_Status, Wrong_Count, Guess_Count, Interval_Days, Last_Attempted,
 *        Next_Due_Date, Suggested_Status) matched by PDF_Name + PDF_Page + Q_No.
 * - NEET_MDS_Skeleton_Master:
 *     * Exact 9-col layout (A-I) on NOTE_COVERAGE and all 18 subject tabs.
 *     * Preserves Revision_Status if != "Not Started".
 *     * Inserts MB(...) rows right after the last row of the covered topic.
 * - Optional Reference Workbook is intentionally excluded so it can never be written.
 *
 * Optional Script Properties (Project Settings -> Script Properties):
 *   SYNC_TOKEN      -> Secret passphrase matching Settings in the PWA
 *   GEMINI_API_KEY  -> Optional Gemini API key for server-side 5-8 page Vision generation
 *   GEMINI_MODEL    -> Defaults to 'gemini-2.5-flash'
 */

const DEFAULTS = {
  driveFolderId: '17_Ki7VNVXkdhIxuKarK2xq3mO5am_M3U',
  skeletonDocsFolderId: '1mmS7r6gCgzWwWGhLFZw7HkjiMMZi2t8X', // Pre-created Skeleton_Docs folder
  trackerSheetId: '1zT13PliMdB4We6WV6jVW7psXraVaVS9XNU6mxldzwHY',
  pyqSheetId: '1LKfwV17b8g81JWuCEwNWHH5JAHJ_KCeQg9vudtQ_hO8',
  skeletonSheetId: '1IPTBHweRyyOfuONI8ny6vtn0kN_cm_3cqU2Vu-HHJTk',
};

const SUBJECT_CODES = [
  'OP', 'P+M', 'GEN SX', 'DADH', 'CONS', 'PROSTHO',
  'PERIO', 'PEDO', 'OS', 'PHD', 'BIOCHEM', 'PATHO',
  'MICRO', 'ANAT', 'PHARMA', 'DM', 'OMR', 'ORTHO'
];

// Hard safety guards (1-indexed column numbers)
const PYQ_INDEX_PROTECTED_COLS = [13, 14, 15, 16, 17, 18]; // M..R formulas
const PYQ_HITS_CHECKED_COL = 13;          // M: Checked? (Y) — NEVER overwrite
const PYQ_HITS_KEY_FORMULA_COL = 14;      // N: key formula — NEVER overwrite
const PYQ_HITS_QUIZ_COLS = {
  MATCH_TYPE: 15,       // O
  PDF_NAME: 16,         // P
  PDF_PAGE: 17,         // Q
  Q_NO: 18,             // R
  YEAR: 19,             // S
  MATCHED_SUBJECT: 20,  // T
  MATCHED_TOPIC: 21,    // U
  QUESTION_STEM: 22,    // V
  OPTIONS_ABCD: 23,     // W
  CORRECT_ANSWER: 24,   // X
  EXPLANATION_HOOK: 25, // Y
  ATTEMPT_STATUS: 26,   // Z
  WRONG_COUNT: 27,      // AA
  GUESS_COUNT: 28,      // AB
  INTERVAL_DAYS: 29,    // AC
  LAST_ATTEMPTED: 30,   // AD
  NEXT_DUE_DATE: 31,    // AE
  SUGGESTED_STATUS: 32  // AF
};
const LOG_HEADER_ROW = 4;
const LOG_MAX_TRACKED_ROW = 1000;
const PYQ_HEADER_ROW = 5;

function doGet() {
  return jsonOut({
    ok: true,
    service: 'NEET MDS 2027 Revision PWA Backend',
    version: '1.7.0-v12',
    defaultDryRun: true,
    schemasVerified: '2026-12-29'
  });
}

function doPost(e) {
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');
    assertAuthorized_(body.token);

    const ids = Object.assign({}, DEFAULTS, body.ids || {});
    switch (body.action) {
      case 'pullSnapshot':
        return jsonOut(pullSnapshot_(ids));
      case 'batchSync':
        return jsonOut(batchSync_(ids, body));
      case 'exportDoc':
        return jsonOut(exportTopicDoc_(ids, body.subject, body.topic, body.format || 'pdf', body.docId || ''));
      case 'generateSkeleton':
        return jsonOut(generateSkeletonWithGemini_(body));
      default:
        return jsonOut({ ok: false, error: 'Unknown action: ' + body.action });
    }
  } catch (err) {
    return jsonOut({ ok: false, error: String(err.message || err) });
  }
}

function assertAuthorized_(incomingToken) {
  const expected = PropertiesService.getScriptProperties().getProperty('SYNC_TOKEN');
  if (expected && expected.trim() !== '') {
    if (String(incomingToken || '') !== expected) {
      throw new Error('Unauthorized: invalid SYNC_TOKEN passphrase.');
    }
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ======================== FOLDER & GOOGLE DOC HELPERS ======================== */

function getOrCreateSubfolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function getSkeletonDocsRoot_(ids) {
  if (ids.skeletonDocsFolderId) {
    try { return DriveApp.getFolderById(ids.skeletonDocsFolderId); } catch (e) {}
  }
  const root = DriveApp.getFolderById(ids.driveFolderId);
  return getOrCreateSubfolder_(root, 'Skeleton_Docs');
}

function sanitizeTopicName_(topic) {
  return String(topic || 'Untitled_Topic')
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');
}

function normalizePageLabel_(pg) {
  const s = String(pg || '').trim();
  if (!s) return 'P1';
  if (/^P/i.test(s)) return 'P' + s.slice(1);
  return 'P' + s;
}

function getOrCreateTopicDoc_(ids, subject, topic) {
  const skelRoot = getSkeletonDocsRoot_(ids);
  const subFolder = getOrCreateSubfolder_(skelRoot, subject);
  const docTitle = subject + '_' + sanitizeTopicName_(topic);

  const files = subFolder.getFilesByName(docTitle);
  if (files.hasNext()) {
    const f = files.next();
    return { doc: DocumentApp.openById(f.getId()), docId: f.getId(), docUrl: f.getUrl(), title: docTitle };
  }
  const doc = DocumentApp.create(docTitle);
  const file = DriveApp.getFileById(doc.getId());
  subFolder.addFile(file);
  DriveApp.getRootFolder().removeFile(file);
  return { doc: doc, docId: doc.getId(), docUrl: doc.getUrl(), title: docTitle };
}

function writeTopicDocContent_(ids, subject, topic, rows, summary) {
  const handle = getOrCreateTopicDoc_(ids, subject, topic);
  const body = handle.doc.getBody();
  body.clear();

  body.appendParagraph(handle.title)
    .setHeading(DocumentApp.ParagraphHeading.TITLE);
  body.appendParagraph('NEET_MDS_2027_Workspace / Skeleton_Docs / ' + subject + ' / ' + handle.title + ' · Updated ' + new Date().toISOString().slice(0, 10))
    .setHeading(DocumentApp.ParagraphHeading.SUBTITLE);

  // Strict ordering: core rows first, MB(...) rows right after last core row
  const core = rows.filter(function(r) { return !r.isMB && String(r.qNo || '').indexOf('MB(') !== 0; });
  const mbs = rows.filter(function(r) { return r.isMB || String(r.qNo || '').indexOf('MB(') === 0; });
  const ordered = core.concat(mbs);

  for (let i = 0; i < ordered.length; i += 5) {
    const batch = ordered.slice(i, i + 5);
    const bNum = Math.floor(i / 5) + 1;

    body.appendParagraph('Batch ' + bNum + ' — ' + batch.length + ' Questions')
      .setHeading(DocumentApp.ParagraphHeading.HEADING2);
    batch.forEach(function(r, idx) {
      const p = body.appendParagraph('Q' + (i + idx + 1) + ' [' + r.qNo + ' | ' + r.page + '] ' + (r.badges && r.badges !== '—' ? r.badges : '') + '\n' + stripBold_(r.question));
      p.setSpacingAfter(6);
    });

    body.appendParagraph('Batch ' + bNum + ' — ' + batch.length + ' Answers')
      .setHeading(DocumentApp.ParagraphHeading.HEADING3);
    batch.forEach(function(r) {
      let text = r.qNo + ' ' + (r.badges && r.badges !== '—' ? r.badges : '') + ' → ' + stripBold_(r.answer);
      if (r.pyqTwist && r.pyqTwist !== '—') text += '\n' + stripBold_(r.pyqTwist);
      body.appendParagraph(text).setSpacingAfter(6);
    });
  }

  if (summary) {
    body.appendParagraph('⚡ 1-Page Examiner Summary (2017+ First)')
      .setHeading(DocumentApp.ParagraphHeading.HEADING1);
    if (Array.isArray(summary.mustLock) && summary.mustLock.length) {
      body.appendParagraph('Must-Lock Concepts').setHeading(DocumentApp.ParagraphHeading.HEADING3);
      summary.mustLock.forEach(function(x) { body.appendListItem(stripBold_(x)); });
    }
    if (Array.isArray(summary.traps) && summary.traps.length) {
      body.appendParagraph('Confusion Pairs & Traps').setHeading(DocumentApp.ParagraphHeading.HEADING3);
      summary.traps.forEach(function(x) { body.appendListItem(stripBold_(x)); });
    }
    if (Array.isArray(summary.buzzwords) && summary.buzzwords.length) {
      body.appendParagraph('Buzzwords → 5-Sec Pick Rule + Flip-Word').setHeading(DocumentApp.ParagraphHeading.HEADING3);
      summary.buzzwords.forEach(function(b) {
        body.appendListItem(b.buzzword + ' -> Pick ' + b.pick + ' | Wrong opt ' + b.wrongOpt + ' would need "' + b.flipWord + '"');
      });
    }
    if (Array.isArray(summary.recent2017Plus) && summary.recent2017Plus.length) {
      body.appendParagraph('Recent Patterns (2017+ First)').setHeading(DocumentApp.ParagraphHeading.HEADING3);
      summary.recent2017Plus.forEach(function(x) { body.appendListItem(stripBold_(x)); });
    }
  }

  handle.doc.saveAndClose();
  return handle;
}

function stripBold_(s) {
  return String(s || '').replace(/\*\*(.+?)\*\*/g, '$1');
}

function exportTopicDoc_(ids, subject, topic, format, docId) {
  let targetId = docId;
  let title = subject + '_' + sanitizeTopicName_(topic);
  if (!targetId) {
    const skelRoot = getSkeletonDocsRoot_(ids);
    const subFolder = getOrCreateSubfolder_(skelRoot, subject);
    const files = subFolder.getFilesByName(title);
    if (!files.hasNext()) {
      return { ok: false, error: 'Google Doc not created yet for ' + title + '. Run Sync/Upsert first.' };
    }
    targetId = files.next().getId();
  }

  const fmt = format === 'docx' ? 'docx' : 'pdf';
  const url = 'https://docs.google.com/document/d/' + targetId + '/export?format=' + fmt;
  const resp = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) {
    return { ok: false, error: 'Drive export HTTP ' + resp.getResponseCode() };
  }
  const blob = resp.getBlob();
  return {
    ok: true,
    fileName: title + '.' + fmt,
    base64: Utilities.base64Encode(blob.getBytes())
  };
}

/* ======================== PULL SNAPSHOT (100% READ-ONLY) ======================== */

function pullSnapshot_(ids) {
  const trackerSs = SpreadsheetApp.openById(ids.trackerSheetId);
  const skelSs = SpreadsheetApp.openById(ids.skeletonSheetId);
  const pyqSs = SpreadsheetApp.openById(ids.pyqSheetId);

  // 1) Study Tracker v4 — DASHBOARD (read-only)
  const dashSh = trackerSs.getSheetByName('DASHBOARD');
  const watchPlan = [];
  const mocks = [];
  let releasedHrs = 0;
  let watchedHrs = 0;
  let leftHrs = 0;
  let forecastFinishDate = '';
  let forecastRemark = '';

  if (dashSh) {
    // Active watch plan lanes: DASHBOARD!A6:M12 (OLD 1-4, NEW 1-3)
    const laneVals = dashSh.getRange('A6:M12').getDisplayValues();
    laneVals.forEach(function(r) {
      const lane = String(r[0] || '').trim();
      const subj = String(r[1] || '').trim();
      if (!lane || !subj) return;
      const leftDone = String(r[12] || '');
      const leftMatch = leftDone.match(/([\d.]+)\s*h\s*left/i);
      const pctMatch = leftDone.match(/(\d+)\s*%/);
      watchPlan.push({
        lane: lane,
        type: lane.toUpperCase().indexOf('NEW') === 0 ? 'new' : 'old',
        subject: subj,
        watchMin: Number(r[2]) || 0,
        from: String(r[3] || '—'),
        to: String(r[4] || '—'),
        quizMin: Number(r[5]) || 0,
        wbPages: String(r[6] || '-'),
        goatQs: String(r[7] || '-'),
        subjectDoneBy: String(r[8] || '-'),
        mockStatus: String(r[9] || r[10] || '—'),
        readyForMock: String(r[10] || ''),
        revisionDue: String(r[11] || ''),
        leftHrs: leftMatch ? Number(leftMatch[1]) : 0,
        pct: pctMatch ? Number(pctMatch[1]) : 0,
        leftDoneLabel: leftDone
      });
    });

    // Mock countdown rows: DASHBOARD!A31:I34
    const mockVals = dashSh.getRange('A31:I34').getDisplayValues();
    mockVals.forEach(function(r) {
      const subj = String(r[1] || '').trim();
      if (!subj) return;
      mocks.push({
        id: 'MOCK_' + String(r[0] || subj),
        name: subj + ' Mock',
        openDate: normalizeSheetDate_(r[2]),
        closeDate: normalizeSheetDate_(r[3]),
        daysToOpen: r[4] !== '' ? Number(r[4]) : null,
        daysLeftInWindow: r[5] !== '' ? Number(r[5]) : null,
        leftHrs: r[6] !== '' ? Number(r[6]) : 0,
        leftHrsNeeded: r[7] !== '' ? Number(r[7]) : 0,
        status: String(r[8] || 'UPCOMING'),
        totalQs: 100
      });
    });

    // Overall hours & forecast: DASHBOARD!B56:B63
    const overall = dashSh.getRange('B56:B63').getDisplayValues();
    releasedHrs = parseFloat(overall[0][0]) || 0;
    watchedHrs = parseFloat(overall[1][0]) || 0;
    leftHrs = parseFloat(overall[2][0]) || 0;
    forecastFinishDate = normalizeSheetDate_(overall[6][0]);
    forecastRemark = String(overall[7][0] || '');
  }

  // 2) Study Tracker v4 — REVISIONS (header Row 4, data Row 5+, 100% formula-calculated from LOG)
  const revisions = [];
  const revSh = trackerSs.getSheetByName('REVISIONS');
  if (revSh && revSh.getLastRow() >= 5) {
    const rVals = revSh.getRange(5, 1, Math.min(revSh.getLastRow() - 4, 250), 16).getDisplayValues();
    for (let i = 0; i < rVals.length; i++) {
      const r = rVals[i];
      const subj = String(r[2] || '').trim();
      const dateStudied = String(r[1] || '').trim();
      if (!subj || !dateStudied) continue;
      const revDone = Number(r[5]) || 0;
      const nextRevNum = String(r[12] || '').trim();
      const alert = String(r[14] || '').trim();
      revisions.push({
        id: 'REV_ROW_' + (i + 5),
        logRow: i + 5, // 1:1 with LOG row (REVISIONS col F uses INDEX(LOG!$K$5:$K$1014, ROW()-4))
        subject: subj,
        topic: String(r[3] || 'Session'), // Lecture # reached
        stage: nextRevNum ? 'R' + nextRevNum : 'DONE',
        revisionsDone: revDone,
        ladder: String(r[6] || 'Standard'),
        dueDate: normalizeSheetDate_(r[13]),
        sessionDate: normalizeSheetDate_(dateStudied),
        alert: alert,
        videoMin: Number(r[4]) || 0,
        reserveCount: 0,
        status: nextRevNum === '' || revDone >= 5 ? 'done' : 'pending'
      });
    }
  }

  // 2b) Study Tracker v4 — SUBJECTS (read-only: EXACT rows 6-23, stop at row 24 TOTAL!)
  // BUG FIX (v1.7.0): Previous code read 25 rows (6..30) and used `return` instead of `break`,
  // so the second mini-table below TOTAL ("Days left for mock", rows 27-38) overwrote OP, CONS, and OMR
  // (injecting -18 into OMR.watchedHrs and zeroing OP/CONS -> 0.5h / 340.3h instead of 31.9h / 424.6h).
  const subjectStats = {};
  let subjectsTotal = null;
  const subjSh = trackerSs.getSheetByName('SUBJECTS');
  if (subjSh && subjSh.getLastRow() >= 6) {
    const maxSubjectRows = Math.min(subjSh.getLastRow() - 5, 19); // rows 6..24 max (18 subjects + TOTAL)
    const sVals = subjSh.getRange(6, 1, maxSubjectRows, 12).getDisplayValues();
    for (let i = 0; i < sVals.length; i++) {
      const r = sVals[i];
      const code = String(r[0] || '').trim();
      if (!code) break;
      if (code.toUpperCase() === 'TOTAL') {
        subjectsTotal = {
          lectureHrs: parseFloat(String(r[2] || '0').replace(/,/g, '')) || 0,
          watchedHrs: parseFloat(String(r[3] || '0').replace(/,/g, '')) || 0,
          leftHrs: parseFloat(String(r[4] || '0').replace(/,/g, '')) || 0,
          donePct: String(r[5] || '').trim()
        };
        break; // NEVER continue past TOTAL into rows 25+ mini-tables!
      }
      const goatTotal = Number(r[10]) || 0;
      const goatDone = Number(r[11]) || 0;
      subjectStats[code] = {
        subject: code,
        lectureHrs: parseFloat(String(r[2] || '0').replace(/,/g, '')) || 0,
        watchedHrs: parseFloat(String(r[3] || '0').replace(/,/g, '')) || 0,
        leftHrs: parseFloat(String(r[4] || '0').replace(/,/g, '')) || 0,
        donePct: String(r[5] || '0%'),
        wbTotal: Number(r[8]) || 0,
        wbDone: Number(r[9]) || 0,
        goatTotal: goatTotal,
        goatDone: goatDone,
        goatLeft: Math.max(0, goatTotal - goatDone)
      };
    }
  }

  // Attach GOAT remaining count directly to watch plan lanes when available
  watchPlan.forEach(function(wp) {
    const st = subjectStats[wp.subject];
    if (st) {
      wp.goatTotal = st.goatTotal;
      wp.goatDone = st.goatDone;
      wp.goatLeft = st.goatLeft;
    }
  });

  // 3) Skeleton Master — NOTE_COVERAGE (dynamic header read supporting new 10-col & legacy 9-col schemas)
  // New schema: Subject | Topic | Pages_Covered | Total_Topic_Pages | PYQ_Direct_Matched |
  //             PYQ_Total_Subject | PYT_Unique_Covered | PYT_Unique_Total | Recent_2017Plus_Pct | Last_Updated
  const noteCoverage = [];
  const covSh = skelSs.getSheetByName('NOTE_COVERAGE');
  if (covSh && covSh.getLastRow() > 1) {
    const cCols = Math.min(Math.max(10, covSh.getLastColumn()), 16);
    const allCov = covSh.getRange(1, 1, covSh.getLastRow(), cCols).getDisplayValues();
    const cHead = allCov[0].map(function(h) { return String(h || '').trim().toLowerCase(); });
    for (let i = 1; i < allCov.length; i++) {
      const r = allCov[i];
      if (!r[0] || !r[1]) continue;
      const obj = {};
      cHead.forEach(function(h, idx) { obj[h] = String(r[idx] || '').trim(); });
      const pagesCovered = obj.pages_covered || obj['notes pages'] || String(r[2] || '').trim();
      const totalTopicPages = Number(obj.total_topic_pages) || 0;
      const pyqDirectMatched = obj.pyq_direct_matched !== undefined && obj.pyq_direct_matched !== ''
        ? (Number(obj.pyq_direct_matched) || 0)
        : (Number(obj.pyq_hits_count) || 0);
      const pyqTotalSubject = Number(obj.pyq_total_subject) || 0;
      const pytUniqueCovered = Number(obj.pyt_unique_covered) || 0;
      const pytUniqueTotal = Number(obj.pyt_unique_total) || 0;
      const recentPctRaw = String(obj.recent_2017plus_pct || '').replace('%', '').trim();
      noteCoverage.push({
        subject: obj.subject || String(r[0]).trim(),
        topic: obj.topic || String(r[1]).trim(),
        notesPages: pagesCovered,
        pagesCovered: pagesCovered,
        totalTopicPages: totalTopicPages,
        pyqDirectMatched: pyqDirectMatched,
        pyqTotalSubject: pyqTotalSubject,
        pytUniqueCovered: pytUniqueCovered,
        pytUniqueTotal: pytUniqueTotal,
        recent2017Pct: recentPctRaw !== '' ? (parseFloat(recentPctRaw) || 0) : '',
        dateAdded: normalizeSheetDate_(obj['date added'] || ''),
        pyqIndexedThrough: obj.pyq_indexed_through || '',
        totalQs: Number(obj.total_qs) || 0,
        pyqHitsCount: pyqDirectMatched,
        deltaScanStatus: obj.delta_scan_status || 'Current',
        lastDeltaScan: normalizeSheetDate_(obj.last_updated || obj.last_delta_scan || ''),
        lastUpdated: normalizeSheetDate_(obj.last_updated || obj.last_delta_scan || ''),
        docId: '',
        docUrl: '',
        syncStatus: 'Synced'
      });
    }
  }

  // 4) Skeleton Master — all 18 subject tabs (reads ORTHO, CONS, GEN SX & any populated tab)
  const skeletonRows = [];
  SUBJECT_CODES.forEach(function(code) {
    const sh = skelSs.getSheetByName(code);
    if (!sh || sh.getLastRow() <= 1) return;
    const lastCol = Math.max(9, sh.getLastColumn());
    const allVals = sh.getRange(1, 1, sh.getLastRow(), lastCol).getDisplayValues();
    const header = allVals[0].map(function(h) { return String(h || '').trim().toLowerCase(); });
    const volCol = header.findIndex(function(h) { return h === 'is_volatile' || h.indexOf('volatile') >= 0; });

    for (let idx = 1; idx < allVals.length; idx++) {
      const r = allVals[idx];
      if (!r[0] && !r[2]) continue;
      const qNo = String(r[2] || '').trim();
      const badges = String(r[3] || '');
      const revStatus = String(r[8] || 'Not Started').trim();
      const volRaw = volCol >= 0 ? String(r[volCol] || '').trim().toUpperCase() : '';
      const isVolatile = badges.indexOf('🔢') >= 0 || volRaw === 'YES' || volRaw === 'TRUE' || volRaw === 'Y';
      const isRed = revStatus.indexOf('🔴') >= 0 || /forgot\s+again/i.test(revStatus);
      const isYellow = !isRed && (revStatus.indexOf('🟡') >= 0 || /forgot\s+once/i.test(revStatus));
      const isMastered = !isRed && !isYellow && /mastered/i.test(revStatus);

      skeletonRows.push({
        subject: code,
        topic: String(r[0] || '').trim(),
        page: String(r[1] || '').trim(),
        qNo: qNo,
        badges: badges,
        question: String(r[4] || ''),
        answer: String(r[5] || ''),
        pyqTwist: String(r[6] || ''),
        pyqYears: String(r[7] || ''),
        revisionStatus: isMastered ? 'Mastered' : (isRed ? '🔴 Forgot again' : (isYellow ? '🟡 Forgot once' : revStatus)),
        reserveTag: isRed ? 'red' : (isYellow ? 'yellow' : ''),
        isMastered: isMastered,
        isVolatile: isVolatile,
        missType: (revStatus.match(/\[(Concept|Recall|Trap)\]/i) || [])[1] || '',
        isMB: qNo.indexOf('MB(') === 0
      });
    }
  });

  // 4b) Skeleton Master — END_SUMMARY tab (read-only)
  // New schema: Subject | Topic | PYT_Traps_Confusions | PYT_Buzzwords_Pick_Rule |
  //             PYT_Recent_2017Plus | Untested_Core_Lock | Last_Updated
  const endSummaries = [];
  const endSumSh = skelSs.getSheetByName('END_SUMMARY');
  if (endSumSh && endSumSh.getLastRow() > 1) {
    const eVals = endSumSh.getDataRange().getDisplayValues();
    const eHead = eVals[0].map(function(h) { return String(h || '').trim().toLowerCase(); });
    for (let i = 1; i < eVals.length; i++) {
      const r = eVals[i];
      if (!r.some(function(c) { return String(c || '').trim() !== ''; })) continue;
      const obj = {};
      eHead.forEach(function(h, cIdx) { obj[h || ('col_' + cIdx)] = String(r[cIdx] || '').trim(); });
      endSummaries.push({
        subject: obj.subject || String(r[0] || '').trim(),
        topic: obj.topic || String(r[1] || '').trim(),
        traps: obj.pyt_traps_confusions || obj['confusion pairs & traps'] || obj.traps || '',
        buzzwords: obj.pyt_buzzwords_pick_rule || obj.buzzwords || obj['buzzwords -> 5-sec pick rule'] || '',
        recent2017Plus: obj.pyt_recent_2017plus || obj['recent 2017+ patterns'] || obj.recent_2017 || '',
        mustLock: obj.untested_core_lock || obj['must-lock concepts'] || obj.must_lock || '',
        lastUpdated: normalizeSheetDate_(obj.last_updated || ''),
        section: obj.section || obj.category || '',
        content: obj.content || obj.text || obj.summary || ''
      });
    }
  }

  // 5a) PYQ Master — PYQ_SUMMARY (read-only baseline; note sheet formulas currently cover rows 6..1659)
  const pyqSummary = {};
  const pyqSumSh = pyqSs.getSheetByName('PYQ_SUMMARY');
  if (pyqSumSh && pyqSumSh.getLastRow() >= 6) {
    const sumVals = pyqSumSh.getRange(6, 1, Math.min(pyqSumSh.getLastRow() - 5, 22), 10).getDisplayValues();
    sumVals.forEach(function(r) {
      const code = String(r[0] || '').trim();
      if (!code || code.toUpperCase() === 'TOTAL') return;
      pyqSummary[code] = {
        subject: code,
        sheetSummaryTotal: parseInt(String(r[1] || '0').replace(/,/g, ''), 10) || 0,
        sheetSummaryCovered: parseInt(String(r[2] || '0').replace(/,/g, ''), 10) || 0,
        total: parseInt(String(r[1] || '0').replace(/,/g, ''), 10) || 0,
        covered: parseInt(String(r[2] || '0').replace(/,/g, ''), 10) || 0,
        notYet: parseInt(String(r[3] || '0').replace(/,/g, ''), 10) || 0,
        coveragePct: String(r[4] || '0.0%'),
        aiGuess: parseInt(String(r[5] || '0').replace(/,/g, ''), 10) || 0,
        vvvTotal: parseInt(String(r[6] || '0').replace(/,/g, ''), 10) || 0,
        vvvCovered: parseInt(String(r[7] || '0').replace(/,/g, ''), 10) || 0,
        vvvPct: String(r[8] || ''),
        verdict: String(r[9] || ''),
        totalAll: 0,
        totalUnique: 0,
        coveredUnique: 0,
        era2017Total: 0,
        era2017Covered: 0,
        era2017Pct: '0.0%',
        pytUniqueTotal: 0,
        pytUniqueCovered: 0,
        pytPct: '0.0%',
        pendingPlaceholders: 0
      };
    });
  }

  function normPyqKey_(subj, yr, qNo) {
    return String(subj || '').trim().toUpperCase() + '|' +
      String(yr || '').trim().toLowerCase() + '|' +
      String(qNo || '').trim().toUpperCase().replace(/^Q\.?\s*/, '');
  }

  // 5b) Read PYQ_HITS FIRST so we know exact covered keys even for PYQ_INDEX rows past row 1659
  // (where formula col M is blank).
  const pyqHitsRaw = [];
  const pyqHitsKeySet = {};
  const hitsSh = pyqSs.getSheetByName('PYQ_HITS');
  if (hitsSh && hitsSh.getLastRow() > PYQ_HEADER_ROW) {
    const readCols = Math.min(Math.max(32, hitsSh.getLastColumn()), 40);
    const headerRow = hitsSh.getRange(PYQ_HEADER_ROW, 1, 1, readCols).getDisplayValues()[0].map(function(h) {
      return String(h || '').trim().toLowerCase();
    });
    function colIdx_(name, fallback1Based) {
      const i = headerRow.indexOf(name.toLowerCase());
      return i >= 0 ? i : (fallback1Based - 1);
    }
    const cMatchType = colIdx_('Match_Type', PYQ_HITS_QUIZ_COLS.MATCH_TYPE);
    const cPdfName = colIdx_('PDF_Name', PYQ_HITS_QUIZ_COLS.PDF_NAME);
    const cPdfPage = colIdx_('PDF_Page', PYQ_HITS_QUIZ_COLS.PDF_PAGE);
    const cQNo = colIdx_('Q_No', PYQ_HITS_QUIZ_COLS.Q_NO);
    const cYear = colIdx_('Year', PYQ_HITS_QUIZ_COLS.YEAR);
    const cMatchedSubj = colIdx_('Matched_Subject', PYQ_HITS_QUIZ_COLS.MATCHED_SUBJECT);
    const cMatchedTopic = colIdx_('Matched_Topic', PYQ_HITS_QUIZ_COLS.MATCHED_TOPIC);
    const cStem = colIdx_('Question_Stem', PYQ_HITS_QUIZ_COLS.QUESTION_STEM);
    const cOptions = colIdx_('Options_ABCD', PYQ_HITS_QUIZ_COLS.OPTIONS_ABCD);
    const cCorrect = colIdx_('Correct_Answer', PYQ_HITS_QUIZ_COLS.CORRECT_ANSWER);
    const cHook = colIdx_('Explanation_Hook', PYQ_HITS_QUIZ_COLS.EXPLANATION_HOOK);
    const cAttempt = colIdx_('Attempt_Status', PYQ_HITS_QUIZ_COLS.ATTEMPT_STATUS);
    const cWrong = colIdx_('Wrong_Count', PYQ_HITS_QUIZ_COLS.WRONG_COUNT);
    const cGuess = colIdx_('Guess_Count', PYQ_HITS_QUIZ_COLS.GUESS_COUNT);
    const cInterval = colIdx_('Interval_Days', PYQ_HITS_QUIZ_COLS.INTERVAL_DAYS);
    const cLastAttempted = colIdx_('Last_Attempted', PYQ_HITS_QUIZ_COLS.LAST_ATTEMPTED);
    const cNextDue = colIdx_('Next_Due_Date', PYQ_HITS_QUIZ_COLS.NEXT_DUE_DATE);
    const cSuggested = colIdx_('Suggested_Status', PYQ_HITS_QUIZ_COLS.SUGGESTED_STATUS);

    const hVals = hitsSh.getRange(PYQ_HEADER_ROW + 1, 1, hitsSh.getLastRow() - PYQ_HEADER_ROW, readCols).getDisplayValues();
    hVals.forEach(function(r) {
      const legacySubj = String(r[0] || '').trim();
      const matchedSubj = String(r[cMatchedSubj] || '').trim();
      const subj = matchedSubj || legacySubj;
      if (!subj) return;

      const legacyQNo = String(r[5] || '').trim();
      const quizQNo = String(r[cQNo] || '').trim();
      const pyqQNo = quizQNo || legacyQNo;

      const legacyYear = String(r[4] || '').trim();
      const quizYear = String(r[cYear] || '').trim();
      const pyqYear = quizYear || legacyYear;

      if (pyqQNo && pyqQNo.toUpperCase() !== 'NONE') {
        pyqHitsKeySet[normPyqKey_(subj, pyqYear, pyqQNo)] = true;
        if (legacySubj && legacySubj !== subj) {
          pyqHitsKeySet[normPyqKey_(legacySubj, pyqYear, pyqQNo)] = true;
        }
      }

      pyqHitsRaw.push({
        r: r,
        subj: subj,
        legacySubj: legacySubj,
        matchedSubj: matchedSubj,
        legacyTopic: String(r[1] || '').trim(),
        matchedTopic: String(r[cMatchedTopic] || '').trim(),
        notesPage: String(r[2] || '').trim(),
        pyqYear: pyqYear,
        pyqQNo: pyqQNo,
        pyqFilePage: String(r[cPdfPage] || '').trim() || String(r[6] || '').trim(),
        pdfName: String(r[cPdfName] || '').trim(),
        rawMatchType: String(r[cMatchType] || '').trim(),
        rawAsked: String(r[7] || '').trim(),
        quizStem: String(r[cStem] || '').trim(),
        whatNotesSay: String(r[8] || '').trim(),
        checkedY: String(r[12] || '').trim(),
        optionsABCD: String(r[cOptions] || '').trim(),
        quizCorrect: String(r[cCorrect] || '').trim(),
        explanationHook: String(r[cHook] || '').trim(),
        attemptStatus: String(r[cAttempt] || '').trim(),
        wrongCount: parseInt(String(r[cWrong] || '0'), 10) || 0,
        guessCount: parseInt(String(r[cGuess] || '0'), 10) || 0,
        intervalDays: parseInt(String(r[cInterval] || '0'), 10) || 0,
        lastAttempted: normalizeSheetDate_(r[cLastAttempted]),
        nextDueDate: normalizeSheetDate_(r[cNextDue]),
        suggestedStatus: String(r[cSuggested] || 'Suggested').trim() || 'Suggested'
      });
    });
  }

  // 5c) PYQ Master — PYQ_INDEX read-only full scan across ALL rows (deduped counts for 2017+ & PYT topics)
  // BUG FIX (v1.7.0): PYQ_SUMMARY formulas only cover rows 6..1659 (1,654 rows, 0 from 2017+),
  // while PYQ_INDEX has 9,193 rows including 2,801 valid 2017+ rows past row 1659 (where col M is blank).
  // Matching directly against pyqHitsKeySet fixes era2017Covered & aligns total/covered/2017+ denominators!
  const pyqIndexMap = {};
  const pyqIndex = [];
  const seenUniqueBySubjKey = {};
  const seen2017BySubjKey = {};
  const seenPytTopic = {};
  const coveredPytTopic = {};
  const idxSh = pyqSs.getSheetByName('PYQ_INDEX');
  if (idxSh && idxSh.getLastRow() > PYQ_HEADER_ROW) {
    const idxLast = idxSh.getLastRow();
    const idxCols = Math.min(19, Math.max(18, idxSh.getLastColumn()));
    const idxVals = idxSh.getRange(PYQ_HEADER_ROW + 1, 1, idxLast - PYQ_HEADER_ROW, idxCols).getDisplayValues();
    const valid2017Rx = /\b(201[7-9]|202[0-6])\b/;

    idxVals.forEach(function(r) {
      const yr = String(r[0] || '').trim();
      const qNo = String(r[1] || '').trim();
      const pdfPage = String(r[2] || '').trim();
      const subj = String(r[3] || '').trim();
      const topic = String(r[4] || '').trim();
      const stem = String(r[5] || '').trim();
      if (!subj || !yr || !qNo) return;

      const options = {
        A: String(r[6] || '').trim(),
        B: String(r[7] || '').trim(),
        C: String(r[8] || '').trim(),
        D: String(r[9] || '').trim()
      };
      const correct = String(r[10] || '').trim();
      const answerSource = String(r[11] || 'PYQ_INDEX').trim();
      const coveredRaw = String(r[12] || '').trim();
      const normKey = normPyqKey_(subj, yr, qNo);
      const isCovered = Boolean(pyqHitsKeySet[normKey]) || coveredRaw.toLowerCase() === 'covered';
      const notesPage = String(r[13] || '').trim();
      const notesTopic = String(r[14] || '').trim();
      const eraScore = parseInt(String(r[15] || '0'), 10) || 0;
      const importance = String(r[16] || '').trim();
      const matchedIn = String(r[17] || '').trim();
      const buzzTrap = String(r[18] || '').trim();
      const isValid2017Plus = valid2017Rx.test(yr);

      if (!pyqSummary[subj]) {
        pyqSummary[subj] = {
          subject: subj, sheetSummaryTotal: 0, sheetSummaryCovered: 0,
          total: 0, covered: 0, notYet: 0, coveragePct: '0.0%', aiGuess: 0,
          vvvTotal: 0, vvvCovered: 0, vvvPct: '', verdict: '',
          totalAll: 0, totalUnique: 0, coveredUnique: 0,
          era2017Total: 0, era2017Covered: 0, era2017Pct: '0.0%',
          pytUniqueTotal: 0, pytUniqueCovered: 0, pytPct: '0.0%',
          pendingPlaceholders: 0
        };
      }
      pyqSummary[subj].totalAll++;

      if (!seenUniqueBySubjKey[normKey]) {
        seenUniqueBySubjKey[normKey] = true;
        pyqSummary[subj].totalUnique++;
        if (isCovered) pyqSummary[subj].coveredUnique++;

        if (isValid2017Plus && !seen2017BySubjKey[normKey]) {
          seen2017BySubjKey[normKey] = true;
          pyqSummary[subj].era2017Total++;
          if (isCovered) pyqSummary[subj].era2017Covered++;
        }

        // Export deduped PYQ_INDEX fallback cards (only rows with stem, cap kept lightweight)
        if (stem) {
          pyqIndex.push({
            year: yr,
            qNo: qNo,
            pdfPage: pdfPage,
            pdfName: 'PYQ_INDEX',
            subject: subj,
            topic: topic,
            stem: stem,
            options: options,
            correct: correct,
            answerSource: answerSource,
            covered: isCovered ? 'Covered' : 'NOT YET',
            notesPage: notesPage,
            notesTopic: notesTopic,
            eraScore: eraScore || (isValid2017Plus ? 4 : 2),
            importance: importance,
            matchedIn: matchedIn,
            buzzTrap: buzzTrap
          });
        }
      }

      if (topic) {
        const pytKey = subj.toUpperCase() + '|' + topic.toLowerCase();
        if (!seenPytTopic[pytKey]) {
          seenPytTopic[pytKey] = true;
          pyqSummary[subj].pytUniqueTotal++;
        }
        if (isCovered && !coveredPytTopic[pytKey]) {
          coveredPytTopic[pytKey] = true;
          pyqSummary[subj].pytUniqueCovered++;
        }
      }

      pyqIndexMap[subj + '|' + yr + '|' + qNo] = {
        stem: stem,
        options: options,
        correct: correct,
        answerSource: answerSource,
        eraScore: eraScore || (isValid2017Plus ? 4 : 2),
        importance: importance,
        buzzTrap: buzzTrap
      };
      pyqIndexMap[yr + '|' + qNo] = pyqIndexMap[subj + '|' + yr + '|' + qNo];
    });
  }

  // Finalize consistent per-subject denominators & percentages
  Object.keys(pyqSummary).forEach(function(code) {
    const ps = pyqSummary[code];
    if (ps.totalUnique > 0) {
      ps.total = ps.totalUnique;
      ps.covered = ps.coveredUnique;
      ps.notYet = Math.max(0, ps.totalUnique - ps.coveredUnique);
      ps.coveragePct = ((ps.coveredUnique / ps.totalUnique) * 100).toFixed(1) + '%';
    }
    ps.era2017Pct = ps.era2017Total > 0 ? ((ps.era2017Covered / ps.era2017Total) * 100).toFixed(1) + '%' : '0.0%';
    ps.pytPct = ps.pytUniqueTotal > 0 ? ((ps.pytUniqueCovered / ps.pytUniqueTotal) * 100).toFixed(1) + '%' : '0.0%';
  });

  // 5d) Build finalized pyqHits array (with PYQ_INDEX join & stemPending flag)
  const pyqHits = [];
  pyqHitsRaw.forEach(function(h) {
    const subj = h.subj;
    const pyqYear = h.pyqYear;
    const pyqQNo = h.pyqQNo;
    const joined = (pyqYear && pyqQNo && pyqQNo.toUpperCase() !== 'NONE')
      ? (pyqIndexMap[subj + '|' + pyqYear + '|' + pyqQNo] || pyqIndexMap[pyqYear + '|' + pyqQNo] || null)
      : null;
    const stem = h.quizStem || (joined && joined.stem) || h.rawAsked;
    const hasRealRef = Boolean(pyqQNo && pyqQNo.toUpperCase() !== 'NONE');
    const isIndirect = /indirect|pending|not\s*taught|cross/i.test(h.rawMatchType);

    if (!hasRealRef && !stem && !isIndirect) {
      if (pyqSummary[subj]) {
        pyqSummary[subj].pendingPlaceholders = (pyqSummary[subj].pendingPlaceholders || 0) + 1;
      }
      return;
    }

    const matchType = h.rawMatchType ? (isIndirect ? 'INDIRECT' : 'DIRECT') : 'DIRECT';
    const matchKey = h.pdfName ? (h.pdfName + '|' + h.pyqFilePage + '|' + pyqQNo) : '';
    const compositeKey = subj + '|' + (h.pyqFilePage || h.notesPage) + '|' + pyqYear + '|' + pyqQNo;
    const eraScore = joined ? joined.eraScore : (pyqYear.match(/\b(201[7-9]|202[0-6])\b/) ? 4 : 2);
    const correctAnswer = h.quizCorrect || (joined ? joined.correct : '');
    const hook = h.explanationHook || (joined && joined.buzzTrap) || h.whatNotesSay;

    pyqHits.push({
      matchKey: matchKey,
      compositeKey: compositeKey,
      matchType: matchType,
      pdfName: h.pdfName,
      pdfPage: h.pyqFilePage,
      qNo: pyqQNo,
      year: pyqYear || 'N/A',
      subject: subj,
      topic: h.matchedTopic || h.legacyTopic,
      matchedSubject: h.matchedSubj || h.legacySubj,
      matchedTopic: h.matchedTopic || h.legacyTopic,
      notesPage: h.notesPage,
      s1QNo: String(h.r[3] || '').trim(),
      questionStem: stem,
      stem: stem,
      stemPending: !stem,
      optionsABCD: h.optionsABCD,
      options: joined ? joined.options : { A: '', B: '', C: '', D: '' },
      correctAnswer: correctAnswer,
      correct: correctAnswer,
      explanationHook: hook,
      buzzTrap: hook,
      whatNotesSay: h.whatNotesSay,
      matchedIn: String(h.r[10] || ''),
      yearsAsked: String(h.r[11] || ''),
      checkedY: h.checkedY,
      attemptStatus: h.attemptStatus,
      wrongCount: h.wrongCount,
      guessCount: h.guessCount,
      intervalDays: h.intervalDays,
      lastAttempted: h.lastAttempted,
      nextDueDate: h.nextDueDate,
      suggestedStatus: h.suggestedStatus,
      readyState: matchType === 'INDIRECT' ? 'PENDING' : 'READY',
      eraScore: eraScore,
      importance: joined ? joined.importance : '',
      priority: eraScore >= 4 ? 'HIGH' : 'MED',
      answerSource: h.quizCorrect ? 'PYQ_HITS' : (joined ? joined.answerSource : 'PYQ_HITS')
    });
  });

  // 6) Attach Drive Topic Doc IDs/URLs if present inside Skeleton_Docs/<Subject>/
  try {
    const skelRoot = getSkeletonDocsRoot_(ids);
    noteCoverage.forEach(function(cov) {
      const subIt = skelRoot.getFoldersByName(cov.subject);
      if (!subIt.hasNext()) return;
      const title = cov.subject + '_' + sanitizeTopicName_(cov.topic);
      const fIt = subIt.next().getFilesByName(title);
      if (fIt.hasNext()) {
        const f = fIt.next();
        cov.docId = f.getId();
        cov.docUrl = f.getUrl();
      }
    });
  } catch (e) {}

  return {
    ok: true,
    backendVersion: '1.7.0-v12',
    schemasVerified: '2026-12-29',
    tracker: {
      asOfDate: new Date().toISOString().slice(0, 10),
      releasedHrs: subjectsTotal ? subjectsTotal.lectureHrs : releasedHrs,
      watchedHrs: subjectsTotal ? subjectsTotal.watchedHrs : watchedHrs,
      leftHrs: subjectsTotal ? subjectsTotal.leftHrs : leftHrs,
      subjectsTotal: subjectsTotal,
      forecastFinishDate: forecastFinishDate || '2027-03-14',
      forecastRemark: forecastRemark,
      watchPlan: watchPlan,
      revisions: revisions,
      mocks: mocks,
      subjectStats: subjectStats
    },
    noteCoverage: noteCoverage,
    skeletonRows: skeletonRows,
    endSummaries: endSummaries,
    pyqHits: pyqHits,
    pyqIndex: pyqIndex,
    pyqSummary: pyqSummary,
    note: 'Live read-only snapshot v1.7.0-v12: exact SUBJECTS rows 6-23 + TOTAL row 24, deduped PYQ_INDEX/2017+/PYT counts, NOTE_COVERAGE (10-col), END_SUMMARY, and PYQ_HITS (O:AF).'
  };
}

function normalizeSheetDate_(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})$/);
  if (m) {
    const months = { jan:'01', feb:'02', mar:'03', apr:'04', may:'05', jun:'06', jul:'07', aug:'08', sep:'09', oct:'10', nov:'11', dec:'12' };
    const mo = months[m[2].toLowerCase()];
    if (mo) {
      const yr = m[3].length === 2 ? '20' + m[3] : m[3];
      return yr + '-' + mo + '-' + ('0' + m[1]).slice(-2);
    }
  }
  return s;
}

/* ======================== BATCH SYNC (DRY-RUN BY DEFAULT) ======================== */

function batchSync_(ids, body) {
  // Safety default: treat missing/truthy dryRun as DRY RUN (never write implicitly!)
  const isDryRun = body.dryRun !== false;
  if (isDryRun) {
    return {
      ok: true,
      dryRun: true,
      results: [],
      note: 'Dry-Run Mode active (default). Zero writes executed against your Sheets or Drive Docs.'
    };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  const props = PropertiesService.getScriptProperties();
  const seenKey = 'PROCESSED_EVENT_IDS';
  let seen = {};
  try { seen = JSON.parse(props.getProperty(seenKey) || '{}'); } catch (e) { seen = {}; }

  const trackerSs = SpreadsheetApp.openById(ids.trackerSheetId);
  const skelSs = SpreadsheetApp.openById(ids.skeletonSheetId);
  const pyqSs = SpreadsheetApp.openById(ids.pyqSheetId);

  const items = Array.isArray(body.items) ? body.items : [];
  const results = [];

  try {
    items.forEach(function(item) {
      if (seen[item.id]) {
        results.push({ id: item.id, ok: true, note: 'Duplicate retry skipped (idempotent).' });
        return;
      }
      try {
        switch (item.type) {
          case 'LOG_SESSION':
            appendTrackerLog_(trackerSs, item.payload, item.id);
            break;
          case 'DAILY_TARGET_NOTE':
            appendTrackerLog_(trackerSs, {
              date: item.payload.date,
              subject: 'PLAN',
              lane: 'Daily Target',
              watchMin: '',
              wbPages: '',
              quizMin: '',
              goatQs: '',
              note: 'Goal ' + item.payload.goalHrs + 'h | ' + item.payload.summaryText
            }, item.id);
            break;
          case 'LOG_MOCK':
            appendMockToLog_(trackerSs, item.payload, item.id);
            break;
          case 'REVISION_DONE':
            incrementLogRevisionDone_(trackerSs, item.payload);
            break;
          case 'SKELETON_STATUS':
            upsertSkeletonStatus_(skelSs, item.payload);
            break;
          case 'PYQ_STATUS':
            upsertPyqHitStatusColAF_(pyqSs, item.payload);
            break;
          case 'PYQ_QUIZ_ATTEMPT':
            upsertPyqQuizAttempt_(pyqSs, item.payload);
            break;
          case 'SKELETON_UPSERT_BATCH':
            upsertSkeletonBatchAndDoc_(skelSs, ids, item.payload);
            break;
          default:
            throw new Error('Unsupported item type: ' + item.type);
        }
        seen[item.id] = Date.now();
        results.push({ id: item.id, ok: true });
      } catch (err) {
        results.push({ id: item.id, ok: false, error: String(err.message || err) });
      }
    });

    const keys = Object.keys(seen);
    if (keys.length > 200) {
      keys.sort(function(a, b) { return seen[a] - seen[b]; });
      keys.slice(0, keys.length - 200).forEach(function(k) { delete seen[k]; });
    }
    props.setProperty(seenKey, JSON.stringify(seen));
    return { ok: true, dryRun: false, results: results };
  } finally {
    lock.releaseLock();
  }
}

function formatDateForTrackerLog_(isoDate) {
  const s = String(isoDate || new Date().toISOString().slice(0, 10));
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return s;
  const mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m[2]) - 1];
  return m[3] + '-' + mon + '-' + m[1].slice(2);
}

function findNextLogRow_(logSh) {
  const last = Math.max(logSh.getLastRow(), LOG_HEADER_ROW);
  const next = last + 1;
  if (next > LOG_MAX_TRACKED_ROW) {
    throw new Error('LOG row ' + next + ' exceeds row 1000 REVISIONS tracking limit! Archive/consolidate first.');
  }
  return next;
}

function appendTrackerLog_(trackerSs, p, eventId) {
  const sh = trackerSs.getSheetByName('LOG');
  if (!sh) throw new Error('LOG tab missing in Study Tracker v4.');
  const nextRow = findNextLogRow_(sh);
  // Exact 19-column LOG layout (A..S):
  // A=Date, B=Subject, C=Lecture # reached, D=Video-min watched, E=WB pages done,
  // F=Quiz min done, G=GOAT Qs done, H=MCQ topic, I=MCQs attempted, J=Wrong,
  // K=Revisions done (0-5), L=Forgot-list / note, M-S=Mock columns
  sh.getRange(nextRow, 1, 1, 12).setValues([[
    formatDateForTrackerLog_(p.date),
    p.subject,
    p.lane || '',
    p.watchMin || '',
    p.wbPages || '',
    p.quizMin || '',
    p.goatQs || '',
    '',
    '',
    '',
    0,
    (p.note ? p.note + ' ' : '') + '[' + eventId + ']'
  ]]);
}

function appendMockToLog_(trackerSs, p, eventId) {
  // Never append to MOCK_SHEET (interactive OMR calculator)! Write completed mock to LOG A-B, I-J, L-S.
  const sh = trackerSs.getSheetByName('LOG');
  if (!sh) throw new Error('LOG tab missing in Study Tracker v4.');
  const nextRow = findNextLogRow_(sh);
  const row = [
    formatDateForTrackerLog_(p.date), // A Date
    p.subject || 'MOCK',                // B Subject
    p.mockName || 'Mock Test',          // C Lecture # / Test label
    '',                                 // D Video-min
    '',                                 // E WB pages
    '',                                 // F Quiz min
    '',                                 // G GOAT Qs
    p.mockName || '',                   // H MCQ topic
    (Number(p.c) || 0) + (Number(p.w) || 0), // I MCQs attempted
    Number(p.w) || 0,                   // J Wrong
    '',                                 // K Revisions done
    '[' + eventId + ']',                // L Note
    p.source || 'MOCK',                 // M MCQ Source
    p.mockName || '',                   // N Chapter
    'Score: ' + p.score + '/' + p.maxScore, // O Score
    p.pct + '%',                        // P Score %
    '-',                                // Q Avg Speed
    p.wrongLeftList || 'None',          // R Wrong Qs
    String(p.l || 0)                    // S Left Qs
  ];
  sh.getRange(nextRow, 1, 1, 19).setValues([row]);
}

function incrementLogRevisionDone_(trackerSs, p) {
  // REVISIONS tab is 100% formula-calculated from LOG!K5:K1014 (row-for-row).
  // Increment LOG!K instead of touching REVISIONS.
  const logSh = trackerSs.getSheetByName('LOG');
  if (!logSh) throw new Error('LOG tab missing in Study Tracker v4.');

  let targetRow = Number(p.logRow) || 0;
  if (!targetRow && p.revId && String(p.revId).indexOf('REV_ROW_') === 0) {
    targetRow = Number(String(p.revId).replace('REV_ROW_', '')) || 0;
  }

  // Fallback match by Subject + Date/Lecture
  if (!targetRow || targetRow < 5 || targetRow > LOG_MAX_TRACKED_ROW) {
    const last = Math.min(logSh.getLastRow(), LOG_MAX_TRACKED_ROW);
    if (last < 5) return;
    const vals = logSh.getRange(5, 1, last - 4, 3).getDisplayValues();
    for (let i = 0; i < vals.length; i++) {
      const d = normalizeSheetDate_(vals[i][0]);
      if (String(vals[i][1]).trim() === String(p.subject).trim() &&
          (d === p.sessionDate || String(vals[i][2]).trim() === String(p.topic).trim())) {
        targetRow = i + 5;
        break;
      }
    }
  }

  if (!targetRow) {
    throw new Error('Matching LOG row not found for revision ' + p.subject + ' ' + p.topic);
  }
  const cur = Number(logSh.getRange(targetRow, 11).getValue()) || 0; // Col K = 11
  logSh.getRange(targetRow, 11).setValue(Math.min(5, cur + 1));
}

function upsertSkeletonStatus_(skelSs, p) {
  const sh = skelSs.getSheetByName(p.subject);
  if (!sh) throw new Error('Tab not found: ' + p.subject);
  const vals = sh.getDataRange().getDisplayValues();
  const baseStatus = String(p.revisionStatus || 'Not Started').replace(/^[🔴🟡]\s*/, '').trim();
  let statusVal = baseStatus;
  if (p.reserveTag === 'red') statusVal = '🔴 ' + (baseStatus && baseStatus !== 'Mastered' ? baseStatus : 'Forgot again');
  else if (p.reserveTag === 'yellow') statusVal = '🟡 ' + (baseStatus && baseStatus !== 'Mastered' ? baseStatus : 'Forgot once');
  if (p.missType) statusVal += ' [' + p.missType + ']';

  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][0]).trim() === String(p.topic).trim() &&
        String(vals[i][1]).trim().toUpperCase() === normalizePageLabel_(p.page).toUpperCase() &&
        String(vals[i][2]).trim() === String(p.qNo).trim()) {
      sh.getRange(i + 1, 9).setValue(statusVal); // Col I = Revision_Status
      return;
    }
  }
}

function findPyqHitsHeaderCols_(sh) {
  const readCols = Math.min(Math.max(32, sh.getLastColumn()), 40);
  const headerRow = sh.getRange(PYQ_HEADER_ROW, 1, 1, readCols).getDisplayValues()[0].map(function(h) {
    return String(h || '').trim().toLowerCase();
  });
  function idx(name, fallback1Based) {
    const i = headerRow.indexOf(name.toLowerCase());
    return i >= 0 ? (i + 1) : fallback1Based; // 1-indexed
  }
  return {
    readCols: readCols,
    pdfName: idx('PDF_Name', PYQ_HITS_QUIZ_COLS.PDF_NAME),
    pdfPage: idx('PDF_Page', PYQ_HITS_QUIZ_COLS.PDF_PAGE),
    qNo: idx('Q_No', PYQ_HITS_QUIZ_COLS.Q_NO),
    attemptStatus: idx('Attempt_Status', PYQ_HITS_QUIZ_COLS.ATTEMPT_STATUS),
    wrongCount: idx('Wrong_Count', PYQ_HITS_QUIZ_COLS.WRONG_COUNT),
    guessCount: idx('Guess_Count', PYQ_HITS_QUIZ_COLS.GUESS_COUNT),
    intervalDays: idx('Interval_Days', PYQ_HITS_QUIZ_COLS.INTERVAL_DAYS),
    lastAttempted: idx('Last_Attempted', PYQ_HITS_QUIZ_COLS.LAST_ATTEMPTED),
    nextDueDate: idx('Next_Due_Date', PYQ_HITS_QUIZ_COLS.NEXT_DUE_DATE),
    suggestedStatus: idx('Suggested_Status', PYQ_HITS_QUIZ_COLS.SUGGESTED_STATUS)
  };
}

function normKeyPart_(v) {
  return String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');
}

function findPyqHitsRowByMatchOrComposite_(sh, cols, p) {
  const lastRow = sh.getLastRow();
  if (lastRow <= PYQ_HEADER_ROW) return -1;
  const vals = sh.getRange(PYQ_HEADER_ROW + 1, 1, lastRow - PYQ_HEADER_ROW, cols.readCols).getDisplayValues();
  const targetPdf = normKeyPart_(p.pdfName);
  const targetPage = normKeyPart_(p.pdfPage).replace(/^p\./, '');
  const targetQ = normKeyPart_(p.qNo).replace(/^q/, '');

  // Primary match: PDF_Name + PDF_Page + Q_No
  if (targetPdf && targetQ) {
    for (let i = 0; i < vals.length; i++) {
      const rPdf = normKeyPart_(vals[i][cols.pdfName - 1]);
      const rPage = normKeyPart_(vals[i][cols.pdfPage - 1]).replace(/^p\./, '');
      const rQ = normKeyPart_(vals[i][cols.qNo - 1]).replace(/^q/, '');
      if (rPdf === targetPdf && rPage === targetPage && rQ === targetQ) {
        return PYQ_HEADER_ROW + 1 + i;
      }
    }
  }

  // Fallback match for legacy rows without PDF_Name: compositeKey
  if (p.compositeKey) {
    for (let i = 0; i < vals.length; i++) {
      const subj = String(vals[i][0] || '').trim();
      const nPage = String(vals[i][2] || '').trim();
      const yr = String(vals[i][4] || '').trim();
      const qNo = String(vals[i][5] || '').trim();
      const fPage = String(vals[i][6] || '').trim();
      const key = subj + '|' + (fPage || nPage) + '|' + yr + '|' + qNo;
      const altKey = subj + '|' + nPage + '|' + yr + '|' + qNo;
      if (key === p.compositeKey || altKey === p.compositeKey) {
        return PYQ_HEADER_ROW + 1 + i;
      }
    }
  }
  return -1;
}

function upsertPyqQuizAttempt_(pyqSs, p) {
  const sh = pyqSs.getSheetByName('PYQ_HITS');
  if (!sh) throw new Error('PYQ_HITS tab missing.');

  const cols = findPyqHitsHeaderCols_(sh);
  const targetRow = findPyqHitsRowByMatchOrComposite_(sh, cols, p);
  if (targetRow < 0) {
    throw new Error('PYQ_HITS row not found for PDF_Name=' + (p.pdfName || '') + ' p.' + (p.pdfPage || '') + ' Q' + (p.qNo || ''));
  }

  // Safety guard: NEVER touch cols M (13), N (14), or O:Y (15..25)
  const writePairs = [
    [cols.attemptStatus, p.attemptStatus || ''],
    [cols.wrongCount, Number(p.wrongCount) || 0],
    [cols.guessCount, Number(p.guessCount) || 0],
    [cols.intervalDays, Number(p.intervalDays) || 0],
    [cols.lastAttempted, p.lastAttempted || ''],
    [cols.nextDueDate, p.nextDueDate || '']
  ];
  if (p.suggestedStatus) {
    writePairs.push([cols.suggestedStatus, p.suggestedStatus]);
  }
  writePairs.forEach(function(pair) {
    if (pair[0] <= 25) {
      throw new Error('Blocked unsafe write to protected PYQ_HITS col ' + pair[0]);
    }
    sh.getRange(targetRow, pair[0]).setValue(pair[1]);
  });
}

function upsertPyqHitStatusColAF_(pyqSs, p) {
  const sh = pyqSs.getSheetByName('PYQ_HITS');
  if (!sh) throw new Error('PYQ_HITS tab missing.');

  const cols = findPyqHitsHeaderCols_(sh);
  // Ensure header AF5 = "Suggested_Status" without EVER touching col M (13), N (14), or O:AE (15..31)
  const curHeader = String(sh.getRange(PYQ_HEADER_ROW, cols.suggestedStatus).getValue() || '').trim();
  if (!curHeader) {
    sh.getRange(PYQ_HEADER_ROW, cols.suggestedStatus).setValue('Suggested_Status');
  }

  const targetRow = findPyqHitsRowByMatchOrComposite_(sh, cols, p);
  if (targetRow < 0) {
    throw new Error('PYQ_HITS row not found for compositeKey: ' + p.compositeKey);
  }
  if (cols.suggestedStatus <= 25) {
    throw new Error('Blocked unsafe write to protected PYQ_HITS col ' + cols.suggestedStatus);
  }
  sh.getRange(targetRow, cols.suggestedStatus).setValue(p.suggestedStatus);
}

function upsertSkeletonBatchAndDoc_(skelSs, ids, payload) {
  const subject = payload.subject;
  const topic = String(payload.topic || '').trim();
  const incoming = Array.isArray(payload.rows) ? payload.rows : [];
  const sh = skelSs.getSheetByName(subject);
  if (!sh) throw new Error('Subject tab missing in Skeleton Master: ' + subject);

  const vals = sh.getDataRange().getDisplayValues();
  const rowIndexMap = {};
  let lastTopicRow = 1;
  for (let i = 1; i < vals.length; i++) {
    const t = String(vals[i][0] || '').trim();
    const pg = normalizePageLabel_(vals[i][1]).toUpperCase();
    const qn = String(vals[i][2] || '').trim();
    rowIndexMap[t + '|' + pg + '|' + qn] = i + 1;
    if (t === topic) lastTopicRow = i + 1;
  }

  incoming.forEach(function(r) {
    const pgLabel = normalizePageLabel_(r.page);
    const key = topic + '|' + pgLabel.toUpperCase() + '|' + String(r.qNo || '').trim();
    const existingRow = rowIndexMap[key];
    const badges = r.badges || '—';
    const twist = r.pyqTwist || '—';
    if (existingRow) {
      const oldRevStatus = String(sh.getRange(existingRow, 9).getValue() || 'Not Started');
      // Hard rule: preserve Revision_Status if NOT "Not Started"
      const finalStatus = oldRevStatus !== 'Not Started' && oldRevStatus !== ''
        ? oldRevStatus
        : (r.revisionStatus || 'Not Started');
      sh.getRange(existingRow, 1, 1, 9).setValues([[
        topic, pgLabel, r.qNo, badges, r.question || '', r.answer || '', twist, r.pyqYears || '', finalStatus
      ]]);
    } else {
      // Insert cleanly RIGHT AFTER last row of that Topic (keeps MB(...) right below topic!)
      const insertAt = lastTopicRow > 1 ? lastTopicRow + 1 : sh.getLastRow() + 1;
      if (insertAt <= sh.getLastRow()) {
        sh.insertRowAfter(lastTopicRow);
      }
      sh.getRange(insertAt, 1, 1, 9).setValues([[
        topic, pgLabel, r.qNo, badges, r.question || '', r.answer || '', twist, r.pyqYears || '', r.revisionStatus || 'Not Started'
      ]]);
      lastTopicRow = insertAt;
      rowIndexMap[key] = insertAt;
    }
  });

  // Upsert NOTE_COVERAGE by Subject + Topic
  const covSh = skelSs.getSheetByName('NOTE_COVERAGE');
  const allTopicRows = sh.getDataRange().getDisplayValues().slice(1).filter(function(r) {
    return String(r[0] || '').trim() === topic;
  }).map(function(r) {
    return {
      topic: r[0], page: r[1], qNo: r[2], badges: r[3],
      question: r[4], answer: r[5], pyqTwist: r[6], pyqYears: r[7],
      isMB: String(r[2] || '').indexOf('MB(') === 0
    };
  });

  if (covSh) {
    const cVals = covSh.getDataRange().getDisplayValues();
    const cHead = cVals[0].map(function(h) { return String(h || '').trim().toLowerCase(); });
    const isNewSchema = cHead.indexOf('pages_covered') >= 0;
    let found = -1;
    for (let i = 1; i < cVals.length; i++) {
      if (String(cVals[i][0]).trim() === subject && String(cVals[i][1]).trim() === topic) {
        found = i + 1;
        break;
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    if (isNewSchema) {
      if (found > 0) {
        covSh.getRange(found, 3).setValue(payload.pageRange || cVals[found - 1][2]);
        covSh.getRange(found, 10).setValue(today);
      } else {
        const pgNums = String(payload.pageRange || '').match(/\d+/g) || [];
        const totalPgs = pgNums.length ? Math.max.apply(null, pgNums.map(Number)) : 0;
        covSh.appendRow([subject, topic, payload.pageRange || '', totalPgs, 0, 0, 0, 0, 0, today]);
      }
    } else if (found > 0) {
      covSh.getRange(found, 3).setValue(payload.pageRange || cVals[found - 1][2]);
      covSh.getRange(found, 6).setValue(allTopicRows.length);
      covSh.getRange(found, 8).setValue('UP_TO_DATE');
      covSh.getRange(found, 9).setValue(today);
    } else {
      covSh.appendRow([subject, topic, payload.pageRange || '', today, 'Subject PYQ (Year N/A)', allTopicRows.length, 0, 'UP_TO_DATE', today]);
    }
  }

  return writeTopicDocContent_(ids, subject, topic, allTopicRows, payload.examinerSummary || null);
}

/* ======================== OPTIONAL GEMINI VISION GENERATOR ======================== */

function generateSkeletonWithGemini_(body) {
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY Script Property is not set. Use "Copy Exact Prompt" in the PWA or add your key in Apps Script Project Settings.');
  }
  const model = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || 'gemini-2.5-flash';
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(apiKey);

  const parts = [{
    text: 'Convert these handwritten NEET MDS notes pages (' + body.pageRange + ') for Subject=' + body.subject + ', Topic=' + body.topic +
      ' into strict JSON with keys: subject, topic, pageRange, rows[] ({page, qNo, badges, question, answer, pyqTwist, pyqYears, isMB}), examinerSummary ({mustLock[], traps[], buzzwords[] ({buzzword, pick, wrongOpt, flipWord}), recent2017Plus[]}), summaryRecs[]. ' +
      'Rules: strict top-to-bottom note flow, faithful to notes with [?] on uncertain words, max 2 ____ blanks per Q, split multi-part tables into <page>.1a/<page>.1b, preserve emoji badges (🔥 ⚠️ 📌[Years] 🧠 💡 🔢) on Q and A, PYQ Breakdown options A-D on separate "- A) ..." lines, MB(<pdf#>.<q#>) <skeleton#> format, Examiner Summary 2017+ first, uppercase page labels like P1. Return ONLY raw JSON.'
  }];

  (body.files || []).slice(0, 8).forEach(function(f) {
    parts.push({ inline_data: { mime_type: f.mimeType || 'image/jpeg', data: f.base64 } });
  });

  const resp = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ contents: [{ parts: parts }] }),
    muteHttpExceptions: true
  });
  const json = JSON.parse(resp.getContentText());
  if (resp.getResponseCode() !== 200) {
    throw new Error((json.error && json.error.message) || 'Gemini API HTTP ' + resp.getResponseCode());
  }
  const text = json.candidates[0].content.parts[0].text
    .replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  return { ok: true, skeleton: JSON.parse(text) };
}
