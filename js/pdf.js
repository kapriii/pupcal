/* PDF DOWNLOAD (uses the jsPDF library loaded in index.html) */

// Draw the GWA report with jsPDF and return it as a Blob.
// W = page width (mm), M = side margin, X = x position of each table column.
function pdfFile(rec) {
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }),
    W = 210,
    M = 18,
    calc = rec.r || computeGWA(rec.subjects);
  const RED = [128, 0, 0],
    INK = [34, 34, 34],
    GRAY = [102, 103, 109],
    LINE = [216, 216, 208],
    GREEN = [23, 122, 59];
  const cleanText = (s) => String(s).replace(/[’‘]/g, "'").replace(/—/g, '-'),
    setColor = (c) => pdf.setTextColor(...c),
    twoDecimals = (g) => g.toFixed(2),
    trimDecimals = (x) => +x.toFixed(4);
  const font = (w, s, c) => {
    pdf.setFont('helvetica', w);
    pdf.setFontSize(s);
    setColor(c);
  };
  pdf.setFillColor(...RED);
  pdf.rect(0, 0, W, 22, 'F');
  font('bold', 20, [255, 255, 255]);
  pdf.text('PUPCAL', M, 14.5);
  font('normal', 10, [255, 255, 255]);
  pdf.text('GWA', W - M, 14, { align: 'right' });
  let y = 36;
  font('bold', 14, INK);
  pdf.text(cleanText(rec.semester || 'GWA record'), M, y);
  if (rec.date) {
    font('normal', 9, GRAY);
    pdf.text('Saved ' + new Date(rec.date).toLocaleString(), W - M, y, { align: 'right' });
  }
  y += 8;
  pdf.setDrawColor(...LINE);
  pdf.roundedRect(M, y, W - 2 * M, 58, 3, 3);
  font('normal', 10, GRAY);
  pdf.text('General Weighted Average', W / 2, y + 10, { align: 'center' });
  font('bold', 40, INK);
  pdf.text(twoDecimals(calc.gwa), W / 2, y + 28, { align: 'center' });
  font('normal', 10, GRAY);
  pdf.text(`${calc.total} included units`, W / 2, y + 36, { align: 'center' });
  font('bold', 16, RED);
  pdf.text(cleanText(LABEL[rec.standing]), W / 2, y + 49, { align: 'center' });
  y += 72;
  const X = [M + 2, M + 14, M + 112, M + 134, M + 154];
  const rule = () => {
    y += 3;
    pdf.setDrawColor(...LINE);
    pdf.line(M, y, W - M, y);
    y += 7;
  };
  const head = () => {
    font('bold', 10, INK);
    ['#', 'Subject', 'Grade', 'Units', 'Grade Status'].forEach((t, i) =>
      pdf.text(t, X[i], y),
    );
    rule();
  };
  head();
  rec.subjects.forEach((s, i) => {
    if (y > 272) {
      pdf.addPage();
      y = 20;
      head();
    }
    const skip = CONFIG.excluded.test(s.name),
      st = s.grade ? gradeStatus(s.grade) : '-';
    font('normal', 10, INK);
    pdf.text(String(i + 1), X[0], y);
    pdf.text(
      pdf.splitTextToSize(cleanText(s.name) + (skip ? ' (not included)' : ''), 92)[0],
      X[1],
      y,
    );
    pdf.text(s.grade || '-', X[2], y);
    pdf.text(skip ? '-' : String(s.units), X[3], y);
    font('bold', 10, st === 'P' ? GREEN : st === 'F' ? RED : GRAY);
    pdf.text(st, X[4], y);
    rule();
  });
  return pdf.output('blob');
}
// Build the PDF and hand it to the viewer. Returns an error message, or "" when fine.
async function downloadPdf(rec) {
  if (!window.jspdf) return 'The PDF tool did not load. Check your internet connection.';
  let blob;
  try {
    blob = pdfFile(rec);
  } catch (e) {
    return 'Could not create the PDF.';
  }
  const name = 'PUPCAL-' + (rec.semester || 'GWA').replace(/[^\w-]+/g, '-') + '.pdf';
  if (window.claude) {
    let d = null;
    try {
      d = await claude.use('downloads');
    } catch (e) {}
    if (!d) return 'Download is not available in this view.';
    try {
      await d.save({ filename: name, data: blob });
    } catch (e) {
      return e && e.code === 'declined' ? '' : 'Could not download the PDF.';
    }
    return '';
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  return '';
}
