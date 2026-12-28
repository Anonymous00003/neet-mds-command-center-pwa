/* ==========================================================================
   PYQ Quiz & Smart Retry Utilities (v9)
   Shared helpers for parsing PYQ_HITS (O:AF), computing spaced-retry intervals,
   matching Subject + Topic, and collecting Due PYQ Retries.
   ========================================================================== */

import { addDaysISO } from './config.js';

export function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysBetweenISO(aIso, bIso) {
  if (!aIso || !bIso) return 9999;
  const a = new Date(`${aIso}T00:00:00`);
  const b = new Date(`${bIso}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 9999;
  return Math.round((b - a) / 86400000);
}

export function normalizeToken(str) {
  return String(str || '').trim().toLowerCase().replace(/[_\s]+/g, ' ');
}

export function pyqHitKey(hit) {
  const pdf = String(hit.pdfName || '').trim();
  const pg = String(hit.pdfPage || '').trim();
  const q = String(hit.qNo || '').trim();
  if (pdf && q) return `${pdf}|${pg}|${q}`;
  return String(hit.matchKey || hit.compositeKey || `${hit.subject}|${pg}|${hit.year}|${q}`);
}

export function formatPyqRefLabel(hit) {
  const yr = String(hit.year || 'N/A').trim();
  const pdf = String(hit.pdfName || 'PYQ').trim();
  const pgRaw = String(hit.pdfPage || '').trim();
  const pg = pgRaw ? `p.${pgRaw.replace(/^p\.?/i, '')}` : '';
  const qRaw = String(hit.qNo || '').trim();
  const q = qRaw ? `Q${qRaw.replace(/^q/i, '')}` : '';
  return [yr, [pdf, pg, q].filter(Boolean).join(' ')].filter(Boolean).join(' | ');
}

export function formatPyqPipeRefLabel(hit) {
  const yr = String(hit.year || 'N/A').trim();
  const pdf = String(hit.pdfName || '').trim();
  const pgRaw = String(hit.pdfPage || '').trim();
  const pg = pgRaw ? `p.${pgRaw.replace(/^p\.?/i, '')}` : '';
  const qRaw = String(hit.qNo || '').trim();
  const q = qRaw ? `Q${qRaw.replace(/^q/i, '')}` : '';
  return [yr, pdf, pg, q].filter(Boolean).join(' | ');
}

export function isIndirectPyq(hit) {
  const mt = String(hit.matchType || '').trim().toLowerCase();
  if (mt.includes('indirect') || mt.includes('pending') || mt.includes('not taught') || mt.includes('cross')) {
    return true;
  }
  return String(hit.readyState || '').toUpperCase() === 'PENDING' && !mt;
}

const TOPIC_STOPWORDS = new Set([
  'and', 'or', 'of', 'the', 'in', 'to', 'for', 'with', 'on', 'at', 'by', 'from', 'a', 'an', 'vs', 'part', 'topic', 'notes', 'misc'
]);

export function tokenizeTopic(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !TOPIC_STOPWORDS.has(w));
}

function tokensMatch(a, b) {
  if (a === b) return true;
  const minLen = Math.min(a.length, b.length);
  if (minLen >= 5 && (a.startsWith(b) || b.startsWith(a))) return true;
  if (minLen >= 6 && a.slice(0, 6) === b.slice(0, 6)) return true;
  return false;
}

/**
 * Matches PYQ_HITS row by Subject (case-insensitive) + normalized keyword/token overlap
 * across Matched_Topic, legacy topic, and matchedIn against the selected topic label.
 * e.g. "Introduction, Growth & Development, Classification & Cephalometry" matches
 * "Growth_and_Development", "Cephalometrics", "Classification", or "Introduction".
 */
export function matchesSubjectTopic(hit, subject, topic) {
  const hs = String(hit.matchedSubject || hit.subject || '').trim().toUpperCase();
  const s = String(subject || '').trim().toUpperCase();
  if (hs !== s) return false;

  const selectedRaw = normalizeToken(topic || '');
  if (!selectedRaw) return true;

  const candidateTexts = [hit.matchedTopic, hit.topic, hit.matchedIn]
    .map((v) => normalizeToken(v))
    .filter(Boolean);
  if (candidateTexts.length === 0) return true;

  for (const ct of candidateTexts) {
    if (ct === selectedRaw || ct.includes(selectedRaw) || selectedRaw.includes(ct)) {
      return true;
    }
  }

  const selTokens = tokenizeTopic(topic);
  if (selTokens.length === 0) return true;
  const hitTokens = [...new Set(candidateTexts.flatMap(tokenizeTopic))];
  if (hitTokens.length === 0) return false;

  return selTokens.some((st) => hitTokens.some((ht) => tokensMatch(st, ht)));
}

export function isPlaceholderPyqRow(hit) {
  if (!hit) return true;
  if (isIndirectPyq(hit)) return false;
  const q = String(hit.qNo || '').trim().toUpperCase();
  const stem = String(hit.questionStem || hit.stem || '').trim();
  return (!q || q === 'NONE') && !stem;
}

/**
 * Ensures Q&A cards show PYQ year or Q# tag even when Badges col only has bare 📌 or lacks [year].
 * Skips generic "Subject PYQ (Year N/A)" boilerplate so rows without real dates stay clean.
 */
export function buildTopicBadgesDisplay(row) {
  const rawBadges = String(row?.badges || '').trim();
  const cleanBadges = rawBadges === '—' || rawBadges === '-' ? '' : rawBadges;
  const hasBracketTag = /\[[^\]]+\]/.test(cleanBadges);

  if (hasBracketTag) return cleanBadges;

  const pyqYearsRaw = String(row?.pyqYears || '').trim();
  const yearMatches = pyqYearsRaw.match(/\b(19|20)\d{2}\b/g) || [];
  const uniqueYears = [...new Set(yearMatches)].sort((a, b) => Number(b) - Number(a));
  const twist = String(row?.pyqTwist || '').trim();
  const qMatch = twist.match(/\b(Q\.?\s*\d+[a-z]?)\b/i);
  const qRef = qMatch ? qMatch[1].replace(/\s+/g, '').replace(/^q\.?/i, 'Q') : '';

  if (cleanBadges.includes('📌')) {
    if (uniqueYears.length > 0) {
      return cleanBadges.replace('📌', `📌[${uniqueYears.join(', ')}]`);
    }
    if (qRef) {
      return cleanBadges.replace('📌', `📌[${qRef}]`);
    }
    return cleanBadges;
  }

  if (uniqueYears.length > 0) {
    return `${cleanBadges ? cleanBadges + ' ' : ''}📌[${uniqueYears.join(', ')}]`;
  }
  return cleanBadges;
}

/**
 * Merges PYQ_HITS rows with read-only PYQ_INDEX rows (deduped by subject|year|qNo),
 * so topics with NONE placeholders in PYQ_HITS still show real PYQ MCQs from PYQ_INDEX.
 */
export function mergePyqHitsWithIndex(pyqHits, pyqIndex) {
  const realHits = (pyqHits || []).filter((h) => !isPlaceholderPyqRow(h));
  const seen = new Set(
    realHits.map((h) => {
      const s = String(h.matchedSubject || h.subject || '').trim().toUpperCase();
      const y = String(h.year || '').trim().toLowerCase();
      const q = String(h.qNo || '').trim().toUpperCase().replace(/^Q\.?/, '');
      return `${s}|${y}|${q}`;
    })
  );

  const extras = [];
  for (const row of (pyqIndex || [])) {
    const s = String(row.subject || '').trim().toUpperCase();
    const y = String(row.year || '').trim().toLowerCase();
    const q = String(row.qNo || '').trim().toUpperCase().replace(/^Q\.?/, '');
    const k = `${s}|${y}|${q}`;
    if (!s || !q || seen.has(k)) continue;
    seen.add(k);
    extras.push({
      ...row,
      fromPyqIndex: true,
      matchType: 'DIRECT',
      readyState: String(row.covered || '').toLowerCase() === 'covered' ? 'READY' : 'READY',
      matchedSubject: row.subject,
      matchedTopic: row.notesTopic || row.topic || '',
      questionStem: row.stem || '',
      correctAnswer: row.correct || '',
      explanationHook: row.buzzTrap || ''
    });
  }
  return [...realHits, ...extras];
}

/**
 * Strict natural Page_No -> Q_No comparator (e.g. P1 < P2 < P10; 1.1 < 1.2 < 2.1a < 2.1b).
 */
export function comparePageThenQNo(a, b) {
  const pa = parseInt((String(a.page || '').match(/\d+/) || ['999999'])[0], 10);
  const pb = parseInt((String(b.page || '').match(/\d+/) || ['999999'])[0], 10);
  if (pa !== pb) return pa - pb;
  const qa = String(a.qNo || '').trim();
  const qb = String(b.qNo || '').trim();
  return qa.localeCompare(qb, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Parses Options_ABCD (object, JSON string, newline/pipe-delimited, or inline A) B) C) D))
 * into { entries: [{ key: 'A', text: '...' }, ...], raw: string }.
 */
export function parseOptionsABCD(hit) {
  const obj = hit && hit.options && typeof hit.options === 'object' ? hit.options : null;
  if (obj && (obj.A || obj.B || obj.C || obj.D)) {
    const entries = ['A', 'B', 'C', 'D']
      .map((k) => ({ key: k, text: String(obj[k] || '').trim() }))
      .filter((e) => e.text !== '');
    if (entries.length > 0) return { entries, raw: '' };
  }

  const raw = String((hit && hit.optionsABCD) || '').trim();
  if (!raw) return { entries: [], raw: '' };

  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      const entries = ['A', 'B', 'C', 'D']
        .map((k) => ({ key: k, text: String(parsed[k] || parsed[k.toLowerCase()] || '').trim() }))
        .filter((e) => e.text !== '');
      if (entries.length > 0) return { entries, raw: '' };
    } catch (_) {}
  }

  // Split by newline or pipe first
  const lines = raw.split(/\r?\n|\s*\|\s*/).map((s) => s.trim()).filter(Boolean);
  if (lines.length >= 2) {
    const entries = [];
    for (const line of lines) {
      const m = line.match(/^(?:[-*•]\s*)?\(?([A-D])\)?[.):\-]\s*(.+)$/i);
      if (m) entries.push({ key: m[1].toUpperCase(), text: m[2].trim() });
    }
    if (entries.length >= 2) return { entries, raw: '' };
  }

  // Inline "A) ... B) ... C) ... D) ..."
  const regex = /(?:^|\s)\(?([A-D])\)?[.):]\s*([\s\S]*?)(?=(?:\s+\(?[A-D]\)?[.):]\s)|$)/gi;
  const inline = [];
  let match;
  while ((match = regex.exec(raw)) !== null) {
    inline.push({ key: match[1].toUpperCase(), text: match[2].trim() });
  }
  if (inline.length >= 2) return { entries: inline, raw: '' };

  return { entries: [], raw };
}

export function extractCorrectLetter(hit) {
  const c = String((hit && (hit.correctAnswer || hit.correct)) || '').trim();
  if (!c) return '';
  const exact = c.match(/^\(?([A-D])\)?(?:[.):\s]|$)/i);
  if (exact) return exact[1].toUpperCase();
  return '';
}

/**
 * Smart Retry spacing formula:
 * - Correct -> Interval_Days: 0->7, 7->15, 15->30; Attempt_Status = 'Correct'
 * - Guessed -> Guess_Count + 1; Interval_Days: 2 (then 5); Attempt_Status = 'Guessed'
 * - Wrong   -> Wrong_Count + 1; Interval_Days: 1 (then 3); Attempt_Status = 'Wrong'
 * Always computes Last_Attempted = today and Next_Due_Date = today + Interval_Days.
 */
export function computePyqRetryUpdate(hit, outcome, todayIso = getTodayISO()) {
  const prevStatus = String(hit.attemptStatus || '').trim();
  const prevWrong = Number(hit.wrongCount) || 0;
  const prevGuess = Number(hit.guessCount) || 0;
  const prevInterval = Number(hit.intervalDays) || 0;

  let attemptStatus = prevStatus;
  let wrongCount = prevWrong;
  let guessCount = prevGuess;
  let intervalDays = prevInterval;
  let suggestedStatus = hit.suggestedStatus || 'Suggested';

  if (outcome === 'Correct') {
    attemptStatus = 'Correct';
    if (prevInterval < 7) intervalDays = 7;
    else if (prevInterval < 15) intervalDays = 15;
    else intervalDays = 30;
    suggestedStatus = 'Attempted-Correct';
  } else if (outcome === 'Guessed') {
    attemptStatus = 'Guessed';
    guessCount = prevGuess + 1;
    intervalDays = (prevStatus === 'Guessed' || prevInterval === 2) ? 5 : 2;
    suggestedStatus = 'Attempted-Guessed';
  } else if (outcome === 'Wrong') {
    attemptStatus = 'Wrong';
    wrongCount = prevWrong + 1;
    intervalDays = (prevStatus === 'Wrong' || prevInterval === 1) ? 3 : 1;
    suggestedStatus = 'Attempted-Wrong';
  } else {
    throw new Error(`Unknown PYQ outcome: ${outcome}`);
  }

  return {
    attemptStatus,
    wrongCount,
    guessCount,
    intervalDays,
    lastAttempted: todayIso,
    nextDueDate: addDaysISO(todayIso, intervalDays),
    suggestedStatus
  };
}

/**
 * Returns Wrong and Guessed PYQs where Next_Due_Date <= today,
 * sorted Wrong first, then Guessed, then earliest Next_Due_Date.
 */
export function getDuePyqRetries(pyqHits, todayIso = getTodayISO()) {
  return (pyqHits || [])
    .filter((h) => {
      const st = String(h.attemptStatus || '').trim();
      if (st !== 'Wrong' && st !== 'Guessed') return false;
      const due = String(h.nextDueDate || '').trim();
      return Boolean(due && due <= todayIso);
    })
    .map((h) => ({
      hit: h,
      status: String(h.attemptStatus || '').trim(),
      delta: daysBetweenISO(todayIso, h.nextDueDate)
    }))
    .sort((a, b) => {
      // Wrong first, then Guessed
      if (a.status !== b.status) return a.status === 'Wrong' ? -1 : 1;
      if (a.delta !== b.delta) return a.delta - b.delta;
      const ac = a.status === 'Wrong' ? (Number(a.hit.wrongCount) || 0) : (Number(a.hit.guessCount) || 0);
      const bc = b.status === 'Wrong' ? (Number(b.hit.wrongCount) || 0) : (Number(b.hit.guessCount) || 0);
      return bc - ac;
    });
}
