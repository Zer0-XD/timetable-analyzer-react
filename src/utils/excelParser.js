import * as XLSX from 'xlsx';

// ─── Constants ────────────────────────────────────────────────────────────────

const PERIOD_COUNT = 8;
const FREE_TOKENS  = new Set(['-', '–', '—', '_', 'free', 'off', 'none', '', 'x']);

// Weekday detection — sheet name must contain one of these (case-insensitive)
const WEEKDAY_PATTERNS = [
  { pattern: /mon/i,  label: 'Monday',    order: 0 },
  { pattern: /tue/i,  label: 'Tuesday',   order: 1 },
  { pattern: /wed/i,  label: 'Wednesday', order: 2 },
  { pattern: /thu/i,  label: 'Thursday',  order: 3 },
  { pattern: /fri/i,  label: 'Friday',    order: 4 },
  { pattern: /sat/i,  label: 'Saturday',  order: 5 },
  { pattern: /sun/i,  label: 'Sunday',    order: 6 },
];

function detectWeekday(sheetName) {
  const name = sheetName.trim();
  for (const { pattern, label, order } of WEEKDAY_PATTERNS) {
    if (pattern.test(name)) return { label, order };
  }
  return null;
}

// ─── Cell value parser ────────────────────────────────────────────────────────
// Handles all observed formats:
//   "Urdu 7A"            → { subject: "Urdu",            classCode: "7A" }
//   "Islamic Studies 7A" → { subject: "Islamic Studies",  classCode: "7A" }
//   "6D Math"            → { subject: "Math",             classCode: "6D" }  (reversed)
//   "Urdu"               → { subject: "Urdu",             classCode: null }
//   "Sci 6a"             → { subject: "Sci",              classCode: "6A" }  (normalize case)
//   "Chem 10E"           → { subject: "Chem",             classCode: "10E" }
//   "P.st 8C"            → { subject: "P.st",             classCode: "8C" }
//   "–" / "_" / ""       → null  (free period)

const CLASS_CODE_RE = /^(\d{1,2}[A-Za-z]{1,2})$/;   // e.g. 7A, 10E, 6AB, S/T → but S/T is assigned class not period

export function parsePeriodCell(raw) {
  if (!raw) return null;
  const val = String(raw).trim();
  if (FREE_TOKENS.has(val.toLowerCase()) || val === '') return null;

  const tokens = val.split(/\s+/);
  if (tokens.length === 0) return null;

  // Try last token as class code
  const last = tokens[tokens.length - 1];
  if (tokens.length > 1 && CLASS_CODE_RE.test(last)) {
    return {
      subject:   tokens.slice(0, -1).join(' '),
      classCode: last.toUpperCase(),
    };
  }

  // Try first token as class code (reversed: "6D Math")
  const first = tokens[0];
  if (tokens.length > 1 && CLASS_CODE_RE.test(first)) {
    return {
      subject:   tokens.slice(1).join(' '),
      classCode: first.toUpperCase(),
    };
  }

  // No class code found — just subject
  return { subject: val, classCode: null };
}

// ─── File parsing ─────────────────────────────────────────────────────────────

export function parseExcelFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array', raw: false });
        const result = {};

        // Weekday labels to assign when sheet names don't contain day names
        const FALLBACK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

        const namedSheets   = [];  // sheets where we detected a weekday in the name
        const unnamedSheets = [];  // sheets that didn't match any weekday pattern

        console.log('📋 Sheet names found:', workbook.SheetNames);
        workbook.SheetNames.forEach((sheetName) => {
          console.log(`  Sheet: "${sheetName}" → weekday:`, detectWeekday(sheetName));
          const weekday = detectWeekday(sheetName);
          const ws      = workbook.Sheets[sheetName];

          if (weekday) {
            const parsed = parseSheet(ws, weekday.label);
            if (parsed && parsed.rows.length > 0) {
              namedSheets.push({ ...parsed, order: weekday.order });
            }
          } else {
            const parsed = parseSheet(ws, sheetName); // temp label
            if (parsed && parsed.rows.length > 0) {
              unnamedSheets.push({ parsed, sheetName });
            }
          }
        });

        // If we found named weekday sheets, use those
        if (namedSheets.length > 0) {
          namedSheets.sort((a, b) => a.order - b.order);
          namedSheets.forEach((s) => { result[s.day] = s; });
        } else {
          // Fallback: take only the first 7 unnamed sheets with data,
          // assign Monday–Friday (etc.) labels in order
          const toUse = unnamedSheets.slice(0, 7);
          toUse.forEach(({ parsed }, idx) => {
            const label = FALLBACK_DAYS[idx] || `Day ${idx + 1}`;
            result[label] = {
              day:   label,
              order: idx,
              rows:  parsed.rows.map((r) => ({ ...r, day: label })),
            };
          });
        }

        if (Object.keys(result).length === 0) {
          const names = workbook.SheetNames.join(', ');
          throw new Error(`No timetable data found. Sheets found: "${names}". Ensure sheets have teacher names and period columns 1–8.`);
        }
        resolve(result);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsArrayBuffer(file);
  });
}

// ─── Sheet parser ─────────────────────────────────────────────────────────────
// The sheet has a merged header row (day name) and a sub-header row with period
// numbers. We scan rows to find the sub-header (row containing 1,2,3,...,8),
// then parse all data rows below it.

function parseSheet(ws, sheetName) {
  // Convert to array-of-arrays (raw values, no header inference)
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });

  if (aoa.length < 3) return null;

  // ── Find the sub-header row (contains period numbers 1..8) ──────────────
  let headerRowIdx = -1;
  let periodCols   = []; // column indices for periods 1-8

  for (let r = 0; r < Math.min(aoa.length, 6); r++) {
    const row = aoa[r].map((v) => String(v).trim());
    // Find consecutive numeric columns 1-8
    const numericIdxs = row.reduce((acc, v, i) => {
      if (/^\d+$/.test(v)) acc.push({ col: i, num: parseInt(v, 10) });
      return acc;
    }, []);

    // Check if we have at least periods 1-8 in order
    const nums = numericIdxs.map((x) => x.num);
    const has1to8 = [1,2,3,4,5,6,7,8].every((n) => nums.includes(n));
    if (has1to8) {
      headerRowIdx = r;
      // Map period number → column index
      const periodMap = {};
      numericIdxs.forEach(({ col, num }) => { periodMap[num] = col; });
      for (let p = 1; p <= PERIOD_COUNT; p++) {
        if (periodMap[p] !== undefined) periodCols.push(periodMap[p]);
      }
      break;
    }
  }

  if (headerRowIdx === -1 || periodCols.length === 0) {
    // Fallback: assume columns 3-10 are periods (0-indexed)
    headerRowIdx = 1;
    periodCols = [3, 4, 5, 6, 7, 8, 9, 10];
  }

  // ── Determine teacher name and assigned class column indices ─────────────
  // We look at the sub-header row itself to find "Teacher" and non-numeric cols
  const subHeader = aoa[headerRowIdx].map((v) => String(v).trim().toLowerCase());

  // Teacher col: first column with 'teacher' or 'name', or column index 1
  let teacherCol = subHeader.findIndex((v) => v.includes('teacher') || v.includes('name'));
  if (teacherCol === -1) teacherCol = 1;

  // Assigned class col: column right before first period col (usually period index - 1)
  let assignedClassCol = periodCols[0] - 1;
  if (assignedClassCol < 0) assignedClassCol = 2;

  // ── Parse data rows ──────────────────────────────────────────────────────
  const rows = [];
  for (let r = headerRowIdx + 1; r < aoa.length; r++) {
    const row = aoa[r];
    const teacherName   = clean(row[teacherCol]);
    const assignedClass = clean(row[assignedClassCol]);

    // Skip rows with no teacher name (empty/total rows)
    if (!teacherName || isFreeValue(teacherName)) continue;

    const periods = periodCols.map((col, idx) => {
      const cellRaw = clean(row[col]);
      const parsed  = parsePeriodCell(cellRaw);
      return {
        periodNum: idx + 1,
        raw:       cellRaw || '',
        subject:   parsed?.subject   || null,
        classCode: parsed?.classCode || null,
        isFree:    parsed === null,
      };
    });

    rows.push({
      teacher:       teacherName,
      assignedClass: assignedClass || '',
      day:           sheetName,
      periods,
    });
  }

  return { day: sheetName, rows };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function clean(val) {
  return String(val ?? '').trim().replace(/\s+/g, ' ');
}

function isFreeValue(val) {
  return FREE_TOKENS.has(val.toLowerCase());
}

// ─── Build unified schedule ───────────────────────────────────────────────────
// Merges all days into a flat list of slot records for easy querying.

export function buildSchedule(sheets) {
  const slots = []; // { teacher, assignedClass, day, periodNum, subject, classCode, isFree }

  Object.values(sheets).forEach(({ day, rows }) => {
    rows.forEach((row) => {
      row.periods.forEach((period) => {
        slots.push({
          teacher:       row.teacher,
          assignedClass: row.assignedClass,
          day,
          periodNum:     period.periodNum,
          subject:       period.subject,
          classCode:     period.classCode,
          isFree:        period.isFree,
          raw:           period.raw,
        });
      });
    });
  });

  return slots;
}

// ─── Conflict detection ───────────────────────────────────────────────────────
// Two types:
//   1. Teacher conflict: same teacher, same day, same period appears more than once
//      (shouldn't happen per-sheet, but might across merged data or data entry errors)
//   2. Class conflict: same classCode, same day, same period → two different teachers

export function findConflicts(slots) {
  const teacherMap = {}; // `teacher|day|period` → slots[]
  const classMap   = {}; // `classCode|day|period` → slots[]

  slots.filter((s) => !s.isFree).forEach((slot) => {
    const tk = `${norm(slot.teacher)}|${norm(slot.day)}|${slot.periodNum}`;
    (teacherMap[tk] = teacherMap[tk] || []).push(slot);

    if (slot.classCode) {
      const ck = `${norm(slot.classCode)}|${norm(slot.day)}|${slot.periodNum}`;
      (classMap[ck] = classMap[ck] || []).push(slot);
    }
  });

  const teacherConflicts = Object.entries(teacherMap)
    .filter(([, g]) => g.length > 1)
    .map(([key, group]) => ({ type: 'teacher', key, group }));

  const classConflicts = Object.entries(classMap)
    .filter(([, g]) => g.length > 1)
    .map(([key, group]) => ({ type: 'class', key, group }));

  return { teacherConflicts, classConflicts, total: teacherConflicts.length + classConflicts.length };
}

// ─── Derived lists ────────────────────────────────────────────────────────────

export function getTeachers(sheets) {
  const set = new Map();
  Object.values(sheets).forEach(({ rows }) => {
    rows.forEach((r) => {
      if (!set.has(norm(r.teacher))) {
        set.set(norm(r.teacher), { name: r.teacher, assignedClass: r.assignedClass });
      }
    });
  });
  return [...set.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function getClasses(slots) {
  const set = new Set();
  slots.forEach((s) => {
    if (s.classCode) set.add(s.classCode.toUpperCase());
  });
  return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function getDays(sheets) {
  return Object.keys(sheets);
}

export function norm(val) {
  return String(val ?? '').trim().toLowerCase();
}
