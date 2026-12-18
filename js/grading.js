/* GRADING RULES AND LINEAR ALGEBRA
   No HTML or DOM code in this file, only the math and the rules. */

// All grading rules live here, so a rule can be changed in one place.
// grades: allowed numerical grades | PL / DL: GWA ranges | worstAllowed: highest grade that still qualifies
// excluded: subject names (NSTP, CWTS, ROTC) that are left out of the GWA
const CONFIG = {
  grades: [
    '1.00',
    '1.25',
    '1.50',
    '1.75',
    '2.00',
    '2.25',
    '2.50',
    '2.75',
    '3.00',
    '5.00',
  ],
  PL: [1, 1.45],
  DL: [1.4501, 1.75],
  worstAllowed: 2.5,
  excluded: /\b(NSTP|CWTS|ROTC)\b|national service training|civic welfare training/i,
};
// True when the grade is one of the allowed grades in CONFIG.grades.
const validGrade = (g) => CONFIG.grades.some((v) => Number(v) === Number(g));
// Grade status: "P" (passed) for 3.00 or better, otherwise "F" (failed).
const gradeStatus = (g) => (Number(g) <= 3 ? 'P' : 'F');
// Dot product of two vectors: a1*b1 + a2*b2 + ... + an*bn.
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
// Linear Algebra part. Builds the grade vector G and units vector U from the
// included subjects, then GWA = (G . U) / (sum of units). NSTP/CWTS are skipped.
function computeGWA(subjects) {
  const inc = subjects.filter((s) => !CONFIG.excluded.test(s.name));
  const G = inc.map((s) => Number(s.grade)),
    U = inc.map((s) => Number(s.units));
  const total = U.reduce((a, b) => a + b, 0),
    product = dot(G, U);
  return { inc, G, U, total, product, gwa: total ? product / total : null };
}
// Academic standing: "PL", "DL" or "NQ". The GWA is rounded to 4 decimals first so it
// matches what is shown. A grade worse than CONFIG.worstAllowed disqualifies the student.
function standing(gwa, grades) {
  const g = Number(gwa.toFixed(4)),
    within = (r) => g >= r[0] && g <= r[1];
  const level = within(CONFIG.PL) ? 'PL' : within(CONFIG.DL) ? 'DL' : null;
  return level && !grades.some((x) => x > CONFIG.worstAllowed) ? level : 'NQ';
}

// Text shown for each standing code.
const LABEL = { PL: 'President’s Lister', DL: 'Dean’s Lister', NQ: 'NOT QUALIFIED' };
