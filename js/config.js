/* ==========================================================================
   NEET MDS 2027 Command Center — Exact Workspace & Protocol Config
   Single source of truth IDs provided by the user. Do NOT duplicate schemas.
   ========================================================================== */

export const WORKSPACE_CONFIG = {
  driveFolderId: '17_Ki7VNVXkdhIxuKarK2xq3mO5am_M3U',
  skeletonDocsFolderId: '1mmS7r6gCgzWwWGhLFZw7HkjiMMZi2t8X',
  driveFolderUrl: 'https://drive.google.com/drive/folders/17_Ki7VNVXkdhIxuKarK2xq3mO5am_M3U',
  skeletonSubfolderPath: 'NEET_MDS_2027_Workspace / Skeleton_Docs',

  trackerSheetId: '1zT13PliMdB4We6WV6jVW7psXraVaVS9XNU6mxldzwHY',
  trackerSheetUrl: 'https://docs.google.com/spreadsheets/d/1zT13PliMdB4We6WV6jVW7psXraVaVS9XNU6mxldzwHY/edit',
  trackerTabs: ['DASHBOARD', 'PLANNER', 'MOCK_SHEET', 'SUBJECTS', 'LECTURE_DB', 'QUIZ_DB', 'LOG', 'REVISIONS'],

  pyqSheetId: '1LKfwV17b8g81JWuCEwNWHH5JAHJ_KCeQg9vudtQ_hO8',
  pyqSheetUrl: 'https://docs.google.com/spreadsheets/d/1LKfwV17b8g81JWuCEwNWHH5JAHJ_KCeQg9vudtQ_hO8/edit',
  pyqTabs: ['PYQ_INDEX', 'PYQ_HITS', 'PYQ_SUMMARY'],
  pyqProtectedFormulaCols: ['M', 'N', 'O', 'P', 'Q', 'R'],
  pyqHitsProtectedCols: ['M (Checked? Y)', 'N (key formula)', 'O:Y (quiz metadata)'],
  pyqHitsQuizCols: 'Z:AF (Attempt_Status, Wrong_Count, Guess_Count, Interval_Days, Last_Attempted, Next_Due_Date, Suggested_Status)',
  pyqHitsStatusCol: 'AF (Suggested_Status)',

  skeletonSheetId: '1IPTBHweRyyOfuONI8ny6vtn0kN_cm_3cqU2Vu-HHJTk',
  skeletonSheetUrl: 'https://docs.google.com/spreadsheets/d/1IPTBHweRyyOfuONI8ny6vtn0kN_cm_3cqU2Vu-HHJTk/edit',

  referenceSheetId: '1I3KbIXgrUhPd3JgMdIn_24dPTbRPasERCbLBEDd3i9k',
  referenceSheetUrl: 'https://docs.google.com/spreadsheets/d/1I3KbIXgrUhPd3JgMdIn_24dPTbRPasERCbLBEDd3i9k/edit',

  defaultAppsScriptUrl: 'https://script.google.com/macros/s/AKfycbxZ6Uqp_KigghpY6zSqVG8Mh3iaIyVrVAtwqZP-MGNOT1gyuoY4BcRPmnDZojFG1VOEfw/exec',
  defaultDryRun: true,
};

export const SUBJECT_CODES = [
  'OP', 'P+M', 'GEN SX', 'DADH', 'CONS', 'PROSTHO',
  'PERIO', 'PEDO', 'OS', 'PHD', 'BIOCHEM', 'PATHO',
  'MICRO', 'ANAT', 'PHARMA', 'DM', 'OMR', 'ORTHO'
];

export const SUBJECT_LABELS = {
  'OP': 'Oral Pathology',
  'P+M': 'Physiology + Medicine',
  'GEN SX': 'General Surgery',
  'DADH': 'Dental Anatomy & Histology',
  'CONS': 'Conservative & Endodontics',
  'PROSTHO': 'Prosthodontics',
  'PERIO': 'Periodontics',
  'PEDO': 'Pedodontics',
  'OS': 'Oral Surgery',
  'PHD': 'Public Health Dentistry',
  'BIOCHEM': 'Biochemistry',
  'PATHO': 'General Pathology',
  'MICRO': 'Microbiology',
  'ANAT': 'General Anatomy',
  'PHARMA': 'Pharmacology',
  'DM': 'Dental Materials',
  'OMR': 'Oral Medicine & Radiology',
  'ORTHO': 'Orthodontics'
};

export const PLANNER_DEFAULTS = {
  planStartDate: '2026-11-25',
  firstReadTargetDate: '2027-03-14',
  firstReadHardCapDate: '2027-03-15',
  weekdayVideoHrs: 7.0,
  weekendFactor: 0.45,
  lateTopicCutoff: '2027-02-15',
  foldInDate: '2027-04-20',
  coachingReleaseUntil: '2027-01-31',
  coachingDailyHrs: 2.5,
  mockAttemptWindowDays: 6,
  goalScorePct: 78,
  goalLabel: 'GDC Mumbai Ortho (Open)',
  targetByPeriod: [
    { from: '2026-11-01', pct: 60 },
    { from: '2027-01-01', pct: 70 },
    { from: '2027-03-01', pct: 80 }
  ],
  standardLadder: [3, 7, 21, 45, 90],
  lateLadder: [1, 3, 7, 14, 30]
};

export const BADGE_LEGEND = [
  { emoji: '🔥', label: 'High-yield' },
  { emoji: '⚠️', label: 'Trap / confusion' },
  { emoji: '📌', label: 'PYQ / MB match (newest-first)' },
  { emoji: '🧠', label: 'Verbatim note mnemonic' },
  { emoji: '💡', label: 'Natural HELP-grade hook' },
  { emoji: '🔢', label: 'Volatile number / class' }
];

export const MISS_TYPES = ['', 'Concept', 'Recall', 'Trap'];
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24-hour draft auto-expiry

export function parseMaxCoveredPage(noteCoverageRows, subjectCode) {
  const rows = (noteCoverageRows || []).filter((c) => c.subject === subjectCode);
  let maxPage = 0;
  for (const r of rows) {
    const raw = String(r.notesPages || '');
    const nums = raw.match(/\d+/g);
    if (!nums) continue;
    for (const n of nums) {
      const val = Number(n);
      if (Number.isFinite(val) && val > maxPage) maxPage = val;
    }
  }
  return maxPage;
}

export function suggestNextPageRange(noteCoverageRows, subjectCode, batchSize = 6) {
  const maxPage = parseMaxCoveredPage(noteCoverageRows, subjectCode);
  const start = maxPage + 1;
  const end = start + batchSize - 1;
  return { maxPage, suggested: `P${start}-P${end}` };
}

export function addDaysISO(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + Number(days));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Default NEET MDS 2027 Test Schedule (end date defaults to start + 3 days / 72h window)
export const MOCK_SCHEDULE_SEED = [
  { id: 'NM12_GS', name: 'NM#12 GEN SURG', subjects: ['GEN SX'], startDate: '2027-01-02', endDate: addDaysISO('2027-01-02', 3), type: 'NM' },
  { id: 'GT06', name: 'GT#06 (Full Paper)', subjects: [], startDate: '2027-01-03', endDate: addDaysISO('2027-01-03', 3), type: 'GT' },
  { id: 'NM14_PROS', name: 'NM#14 PROSTHO', subjects: ['PROSTHO'], startDate: '2027-01-09', endDate: addDaysISO('2027-01-09', 3), type: 'NM' },
  { id: 'NM15', name: 'NM#15', subjects: [], startDate: '2027-01-10', endDate: addDaysISO('2027-01-10', 3), type: 'NM' },
  { id: 'NM16_DM', name: 'NM#16 DENTAL MATERIALS', subjects: ['DM'], startDate: '2027-01-16', endDate: addDaysISO('2027-01-16', 3), type: 'NM' },
  { id: 'GT08', name: 'GT#08 (Full Paper)', subjects: [], startDate: '2027-01-17', endDate: addDaysISO('2027-01-17', 3), type: 'GT' },
  { id: 'NM18_19_OPOMR', name: 'NM#18/19 OPAT+OMR', subjects: ['OP', 'OMR'], startDate: '2027-01-23', endDate: addDaysISO('2027-01-23', 3), type: 'NM' },
  { id: 'GT09', name: 'GT#09 (Full Paper)', subjects: [], startDate: '2027-01-24', endDate: addDaysISO('2027-01-24', 3), type: 'GT' }
];

export function buildSkeletonPrompt(subjectCode, topic, pageRange) {
  return `You are creating a NEET MDS 2027 Active Recall Skeleton + Google Doc for:
Subject Code: ${subjectCode}
Topic: ${topic}
Notes Pages: ${pageRange}
Target Doc Path: NEET_MDS_2027_Workspace / Skeleton_Docs / ${subjectCode} / ${subjectCode}_${sanitizeTopicName(topic)}

STRICT RULES (follow 100%):
1. Strict top-to-bottom note flow matching the uploaded handwritten pages (${pageRange}). Do NOT skip or reorder.
2. Answers strictly faithful to my notes. Put [?] immediately after any uncertain word or number.
3. Alternating 5 Questions -> 5 Answers (5Q-5A) batch rhythm.
4. Clean mobile readability: plain text + clean **bold** ONLY for key labels/answers. Max 1–2 ____ blanks per question. Split multi-part tables into <page>.1a, <page>.1b, etc.
5. Preserve EXACT emoji badges on BOTH Question and Answer:
   🔥 High-yield | ⚠️ Trap/confusion | 📌[Years] PYQ/MB match (newest-first) | 🧠 Verbatim note mnemonic ONLY | 💡 Natural HELP-grade hook (omit if forced) | 🔢 Volatile number/classification.
6. Mixed Bag additions use exact ID format: MB(<pdf#>.<q#>) <skeleton#> (e.g. MB(1.18) 1), placed right after the last row of the covered topic.
7. On every 📌 PYQ Breakdown, put each option (A–D) on its own short sub-bullet line:
   - A) ...
   - B) ...
   - C) ...
   - D) ...
8. End with ONE "⚡ 1-Page Examiner Summary" (recent 2017+ patterns FIRST):
   - Must-Lock Concepts
   - Confusion Pairs & Traps
   - Buzzwords -> 5-Sec Pick Rule + Flip-Word (<Buzzword> -> Pick <Right Option> | Wrong opt <X> would need "<flip word>")
   - Recent Patterns (2017+ First)
9. Upsert key for NEET_MDS_Skeleton_Master (${subjectCode} tab): Topic + Page + Q_No (preserve Revision_Status if not "Not Started").
10. Output JSON (for direct PWA import) with keys: subject, topic, pageRange, rows[] ({page, qNo, badges, question, answer, pyqTwist, pyqYears, isMB, mbSource}), examinerSummary ({mustLock[], traps[], buzzwords[], recent2017Plus[]}), summaryRecs[] ({action, section, reason, sourceRef}).`;
}

export function sanitizeTopicName(topic) {
  return String(topic || 'Untitled_Topic')
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');
}

export function buildDocTitle(subjectCode, topic) {
  return `${subjectCode}_${sanitizeTopicName(topic)}`;
}

export function buildDriveDocPath(subjectCode, topic) {
  return `NEET_MDS_2027_Workspace / Skeleton_Docs / ${subjectCode} / ${buildDocTitle(subjectCode, topic)}`;
}
