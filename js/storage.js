/* SAVED RECORDS STORAGE (localStorage, this browser only) */

// localStorage key where saved records are kept.
const KEY = 'pupGradeRecords';
// Read all saved records. Returns null when storage is unreadable.
function load() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(a) ? a : null;
  } catch (e) {
    return null;
  }
}
// Write all saved records. Returns true on success, false on failure.
function store(a) {
  try {
    localStorage.setItem(KEY, JSON.stringify(a));
    return true;
  } catch (e) {
    return false;
  }
}
