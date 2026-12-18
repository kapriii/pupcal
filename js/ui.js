/* USER INTERFACE
   Rows, buttons, results, saving and page switching. Loaded last because it starts the app. */

// Shortcut for document.getElementById.
const $ = (id) => document.getElementById(id);
// Small helper that creates an element, assigns its properties and appends children.
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
let last = null;

// Clear the old result and error message (used whenever the inputs change).
function stale() {
  last = null;
  $('out').replaceChildren();
  $('msg').textContent = '';
}
// Number the rows 1, 2, 3, ... after adding or deleting a row.
function renumber() {
  [...$('rows').children].forEach((r, i) => {
    r.querySelector('.num').textContent = i + 1;
    r.querySelector('.subj').ariaLabel = 'Subject ' + (i + 1);
  });
}
// Create one subject row (number, subject, grade, units, delete button).
// If "after" is given the new row is inserted below it, otherwise at the end.
function addRow(after) {
  const subj = el('input', { className: 'subj', placeholder: 'e.g. COMP 001' });
  const pick = el(
    'select',
    { ariaLabel: 'Grade' },
    new Option('Select', ''),
    ...CONFIG.grades.map((g) => new Option(g, g)),
  );
  const units = el('input', {
    className: 'units',
    type: 'number',
    min: '0.5',
    step: '0.5',
    value: '3',
    ariaLabel: 'Units',
  });
  const row = el('div', { className: 'row' });
  const del = el('button', {
    className: 'icon del',
    title: 'Delete row',
    ariaLabel: 'Delete row',
    onclick: () => {
      row.remove();
      if (!$('rows').children.length) addRow();
      renumber();
      stale();
    },
  });
  // Trash can icon: handle, lid, tapered body and three lines.
  del.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.8 6 10.2 3.5h3.6L15.2 6"/><rect x="4.5" y="6" width="15" height="2.6" rx="1.1"/><path d="M6.2 8.6 7 20.5h10l.8-11.9"/><path d="M9.6 11.5v6M12 11.5v6M14.4 11.5v6"/></svg>';
  pick.onchange = stale;
  units.oninput = () => {
    units.classList.toggle('bad', !(Number(units.value) > 0));
    stale();
  };
  subj.oninput = stale;
  // Each input sits in a "field" with a small label. The labels are only visible on
  // phones (see style.css), where the table header is hidden.
  const field = (name, control) =>
    el('div', { className: 'field field-' + name }, el('span', { className: 'lab', textContent: name }), control);
  row.append(
    el('span', { className: 'num' }),
    field('Subject', subj),
    field('Grade', pick),
    field('Units', units),
    del,
  );
  after ? after.after(row) : $('rows').append(row);
  renumber();
}
// Replace all rows with 5 blank rows.
function reset() {
  $('rows').replaceChildren();
  for (let i = 0; i < 5; i++) addRow();
  stale();
}

// Validate the rows, compute the GWA and show the result.
// When served by the Python server (app.py) it does the computation; otherwise JavaScript does.
async function calculate() {
  stale();
  const subjects = [],
    errors = [];
  [...$('rows').children].forEach((r, i) => {
    const [s, u] = r.querySelectorAll('input'),
      g = r.querySelector('select');
    const name = s.value.trim(),
      grade = g.value.trim(),
      units = u.value;
    if (!name && !grade && units === '3') return;
    const skip = CONFIG.excluded.test(name);
    if (!skip) {
      const miss = [!validGrade(grade) && 'grade', !(Number(units) > 0) && 'unit'].filter(
        Boolean,
      );
      if (miss.length)
        errors.push(`Please provide a valid ${miss.join(' and ')} for #${i + 1}`);
    }
    subjects.push({
      name: name || '—',
      grade: validGrade(grade) ? Number(grade).toFixed(2) : '',
      units: Number(units),
    });
  });
  const r = computeGWA(subjects);
  if (!errors.length && r.gwa === null)
    errors.push('Enter at least one subject with a grade (NSTP/CWTS does not count).');
  if (errors.length) {
    $('msg').textContent = errors.join('\n');
    return;
  }
  let res = { ...r, standing: standing(r.gwa, r.G) };
  // When the page is served by app.py (localhost or online), Python does the computation.
  if (location.protocol.startsWith('http')) {
    try {
      const x = await fetch('/compute', {
        method: 'POST',
        body: JSON.stringify(subjects),
      });
      if (!x.ok) throw 0;
      res = await x.json();
    } catch (e) {
      // On your own computer the server must be running. Anywhere else, keep the
      // JavaScript result computed above.
      if (['localhost', '127.0.0.1'].includes(location.hostname)) {
        $('msg').textContent =
          'Python server did not respond. Check that app.py is running.';
        return;
      }
    }
  }
  last = { subjects, gwa: res.gwa, standing: res.standing, r: res };
  $('out').append(resultView(last), saveBox());
  $('out').scrollIntoView({ behavior: 'smooth' });
}

// Build the result card: GWA, standing, subject table and the step-by-step computation.
// "dl" adds the download button (used for saved records).
function resultView(rec, dl) {
  const calc = rec.r || computeGWA(rec.subjects);
  const body = el('tbody');
  rec.subjects.forEach((s, i) => {
    const skip = CONFIG.excluded.test(s.name),
      st = s.grade ? gradeStatus(s.grade) : '';
    body.append(
      el(
        'tr',
        {},
        el('td', { textContent: i + 1 }),
        el('td', { textContent: s.name + (skip ? ' (not included)' : '') }),
        el('td', { textContent: s.grade || '—' }),
        el('td', { textContent: st || '—', className: st }),
      ),
    );
  });
  const table = el(
    'table',
    {},
    el(
      'thead',
      {},
      el(
        'tr',
        {},
        ...['#', 'Subject', 'Grade', 'Grade Status'].map((textSpan) =>
          el('th', { textContent: textSpan }),
        ),
      ),
    ),
    body,
  );
  const twoDecimals = (g) => g.toFixed(2),
    trimDecimals = (x) => +x.toFixed(6),
    k = calc.G.length;
  const textSpan = (s) => el('span', { textContent: s });
  const vec = (a, cls = '') => el('span', { className: 'vec ' + cls }, ...a.map(textSpan));
  const eq = (...x) =>
    el('div', { className: 'eq' }, ...x.map((y) => (typeof y === 'string' ? textSpan(y) : y)));
  const frac = (a, b) => el('span', { className: 'frac' }, textSpan(a), textSpan(b));
  const h3 = (s) => el('h3', { textContent: s });
  const math = el(
    'div',
    { className: 'math' },
    h3('Step 1: Vector Representation'),
    eq('G =', vec(calc.G.map(twoDecimals)), 'U =', vec(calc.U)),
    h3('Step 2: Matrix Construction'),
    eq(
      'A =',
      vec(
        calc.G.flatMap((g, i) => [twoDecimals(g), calc.U[i]]),
        'mat',
      ),
    ),
    h3('Step 3: Dot Product'),
    eq('G · U = Σ gᵢuᵢ'),
    eq(
      '=',
      vec(calc.G.map((g, i) => `(${twoDecimals(g)})(${calc.U[i]})`)),
      '→ sum of',
      vec(calc.G.map((g, i) => trimDecimals(g * calc.U[i]))),
    ),
    eq(`G · U = ${trimDecimals(calc.product)}`),
    eq(`ΣU = ${calc.U.join(' + ')} = ${calc.total}`),
    h3('Step 4: Solve for the GWA'),
    eq(
      'GWA =',
      frac('G · U', 'ΣU'),
      '=',
      frac(trimDecimals(calc.product), calc.total),
      `= ${calc.gwa.toFixed(4)} ≈ ${twoDecimals(calc.gwa)}`,
    ),
  );
  const top = el(
    'div',
    { className: 'summary' },
    el('div', { textContent: 'General Weighted Average' }),
    el('div', { className: 'gwa', textContent: twoDecimals(rec.gwa) }),
    el('div', { textContent: `${calc.total} included units` }),
    el('div', { className: 'badge', textContent: LABEL[rec.standing] }),
  );
  const det = el('details', {}, el('summary', { textContent: 'View computation' }), math);
  return el(
    'section',
    {},
    top,
    el('div', { className: 'scroll' }, table),
    dl ? el('div', { className: 'foot' }, det, pdfBtn(rec, '')) : det,
  );
}

// Download icon.
const DL_SVG =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 14v6h14v-6"/></svg>';
// Download button (with label) or icon-only button (without label).
function pdfBtn(rec, label) {
  const note = el('span', { className: 'nt', role: 'status' });
  const b = el('button', {
    className: 'dl ' + (label ? 'main' : 'icon'),
    title: 'Download PDF',
    ariaLabel: 'Download PDF',
    onclick: async () => {
      note.textContent = await downloadPdf(rec);
    },
  });
  b.innerHTML = DL_SVG + (label ? '<span></span>' : '');
  if (label) b.lastChild.textContent = label;
  return el('div', {}, b, note);
}
// The Save / Not now box shown under a result.
function saveBox() {
  const box = el('section'),
    rec = last;
  const ask = () =>
    box.replaceChildren(
      el('h2', { textContent: 'Save this record?' }),
      el(
        'div',
        { className: 'save' },
        el('button', { className: 'main', textContent: 'Save', onclick: form }),
        el('button', { textContent: 'Not now', onclick: () => box.remove() }),
      ),
    );
  const form = () => {
    const name = el('input', {
        placeholder: 'e.g. 1st Sem, A.Y. 2026–2027',
        ariaLabel: 'Semester or academic period',
      }),
      note = el('span', { role: 'status' });
    const ok = el('button', {
      className: 'main',
      textContent: 'Save record',
      onclick: () => {
        if (!name.value.trim()) {
          note.textContent = 'Enter a semester name.';
          return;
        }
        const all = load();
        const saved = {
          ...rec,
          id: Date.now(),
          semester: name.value.trim(),
          date: new Date().toISOString(),
        };
        if (!all || !store([saved, ...all])) {
          note.textContent =
            'Could not save. Browser storage is unavailable or unreadable.';
          return;
        }
        box.replaceChildren(
          el('p', {
            className: 'P',
            textContent: 'Saved. Open “Saved records” to view it.',
          }),
          pdfBtn(saved, 'Download PDF'),
        );
      },
    });
    box.replaceChildren(
      el('h2', { textContent: 'Semester or academic period' }),
      el(
        'div',
        { className: 'save' },
        name,
        ok,
        el('button', { textContent: 'Cancel', onclick: ask }),
        note,
      ),
    );
    name.focus();
  };
  ask();
  return box;
}
// Show the Saved records page: list, open and delete (with confirmation).
function renderSaved() {
  const all = load(),
    view = $('saved');
  const list = el(
    'section',
    {},
    el('h2', { textContent: 'Saved records' }),
    el('p', { textContent: 'Records are stored only in this browser on this device.' }),
  );
  const detail = el('div');
  if (!all)
    list.append(
      el('p', { textContent: 'Saved records could not be read in this browser.' }),
    );
  else if (!all.length)
    list.append(
      el('p', {
        textContent: 'No saved records yet. Calculate your GWA, then press Save.',
      }),
    );
  else
    all.forEach((rec) => {
      const del = el('button', { textContent: 'Delete' });
      del.onclick = () => {
        if (del.textContent === 'Delete') {
          del.textContent = 'Confirm delete';
          del.className = 'F';
          cancel.hidden = false;
          return;
        }
        if (store(load().filter((x) => x.id !== rec.id))) renderSaved();
        else del.textContent = 'Delete failed';
      };
      const cancel = el('button', {
        textContent: 'Cancel',
        hidden: true,
        onclick: () => {
          del.textContent = 'Delete';
          del.className = '';
          cancel.hidden = true;
        },
      });
      const open = el('button', {
        className: 'main',
        textContent: 'Open',
        onclick: () => {
          detail.replaceChildren(
            el('h2', { textContent: rec.semester }),
            resultView(rec, true),
          );
          detail.scrollIntoView({ behavior: 'smooth' });
        },
      });
      list.append(
        el(
          'div',
          { className: 'save' },
          el('span', {
            textContent: `${rec.semester}: GWA ${rec.gwa.toFixed(2)}, ${LABEL[rec.standing]}, saved ${new Date(rec.date).toLocaleString()}`,
          }),
          open,
          del,
          cancel,
        ),
      );
    });
  view.replaceChildren(list, detail);
}
// Show the Calculator or Saved records page depending on the URL hash.
function route() {
  const s = location.hash === '#records';
  $('calc').hidden = s;
  $('saved').hidden = !s;
  $('navCalc').ariaCurrent = s ? null : 'page';
  $('navSaved').ariaCurrent = s ? 'page' : null;
  if (s) renderSaved();
}
$('navCalc').onclick = () => (location.hash = 'calculator');
$('navSaved').onclick = () => (location.hash = 'records');
$('addRow').onclick = () => {
  addRow();
  stale();
};
$('clear').onclick = reset;
$('go').onclick = calculate;
// ---- Start the app
addEventListener('hashchange', route);
reset();
route();
