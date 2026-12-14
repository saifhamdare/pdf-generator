import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { identity, payment, maskUan, money, monthLabel, sums, templates, validate } from './payslip.mjs';

const W = 595.28, H = 841.89, L = 38, R = W - L, WIDTH = R - L;
const ink = '#17273d', soft = '#52657b', rule = '#d9e3ef', white = '#ffffff';
const disclaimer = 'SAMPLE - NOT AN OFFICIAL PAYSLIP';
const color = hex => rgb(...hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255));
const asString = value => String(value ?? '').trim().replace(/\s+/g, ' ');
const amt = n => `INR ${money(n)}`;
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? value.split('-').reverse().join('/') : value;

export async function createPayslipPdf(data, templateId, fullUan = false) {
  const error = validate(data);
  if (error) throw new Error(error);
  const template = templates.find(item => item.id === templateId) ?? templates[0];
  const accent = template.color, tint = { classic: '#edf2f8', modern: '#edf3ff', ledger: '#eaf4f0' }[template.id];
  const doc = await PDFDocument.create();
  doc.setTitle(`Sample Payslip | ${template.name}`);
  const page = doc.addPage([W, H]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const strong = await doc.embedFont(StandardFonts.HelveticaBold);
  const summary = sums(data);
  const person = [
    ['Employee name', data.employeeName],
    ...identity.map(([key, label]) => [label, key === 'joinDate' ? date(data[key]) : data[key]]),
  ];
  const bank = payment.map(([key, label]) => [label, key === 'uan' ? maskUan(data[key], fullUan) :
    key === 'accountLastFour' && data[key] ? `XXXX ${data[key]}` : data[key]]);
  const rect = (x, y, width, h, fill, stroke) => page.drawRectangle({
    x, y: H - y - h, width, height: h, color: fill ? color(fill) : undefined,
    borderColor: stroke ? color(stroke) : undefined, borderWidth: stroke ? 0.6 : 0,
  });
  const line = (x, y, width, fill = rule) => rect(x, y, width, 0.65, fill);
  const txt = (value, x, top, opt = {}) => {
    let text = asString(value) || '-';
    let size = opt.size ?? 10;
    const font = opt.bold ? strong : regular;
    const frame = opt.width ?? R - x;
    let measured;
    try { measured = font.widthOfTextAtSize(text, size); }
    catch { throw new Error('A text field contains characters this PDF font does not support. Use Latin letters for the PDF.'); }
    if (measured > frame) {
      size = Math.max(7, size * frame / measured);
      measured = font.widthOfTextAtSize(text, size);
      if (measured > frame) {
        text = `${text.slice(0, Math.max(1, Math.floor(text.length * frame / measured) - 3))}...`;
        while (text.length > 3 && font.widthOfTextAtSize(text, size) > frame) text = `${text.slice(0, -4)}...`;
        measured = font.widthOfTextAtSize(text, size);
      }
    }
    const dx = opt.align === 'right' ? frame - measured : opt.align === 'center' ? (frame - measured) / 2 : 0;
    page.drawText(text, { x: x + dx, y: H - top - size, size, font, color: color(opt.c ?? ink) });
  };
  const heading = (value, x, y, width) => {
    rect(x, y, width, 26, tint);
    txt(value, x + 10, y + 7, { size: 10, bold: true, c: accent, width: width - 20 });
  };
  const amountTable = (title, values, sumLabel, total, x, top, width) => {
    heading(title, x, top, width);
    values.forEach(([label, value], i) => {
      const y = top + 26 + i * 25;
      if (i % 2) rect(x, y, width, 25, '#f8fafc');
      line(x, y + 24, width);
      txt(label, x + 10, y + 7, { width: width * 0.56 - 10 });
      txt(money(value), x + width * 0.56, y + 7, { width: width * 0.44 - 10, align: 'right' });
    });
    const y = top + 26 + values.length * 25;
    rect(x, y, width, 27, tint);
    txt(sumLabel, x + 10, y + 8, { bold: true, width: width * 0.54 - 10, c: accent });
    txt(money(total), x + width * 0.54, y + 8, { bold: true, width: width * 0.46 - 10, align: 'right', c: accent });
  };
  const org = data.employer || 'Payroll demonstration';
  const period = monthLabel(data.payPeriod);
  if (template.id === 'classic') {
    txt(org, L, 43, { size: 21, bold: true, align: 'center' });
    txt(`PAYSLIP FOR ${period.toUpperCase()}`, L, 77, { size: 12, bold: true, align: 'center', c: accent });
    line(L, 102, WIDTH, accent);
    txt(disclaimer, L, 112, { size: 8, bold: true, align: 'center', c: soft });
    const half = WIDTH / 2;
    heading('EMPLOYEE DETAILS', L, 140, half - 1);
    heading('PAYMENT & STATUTORY DETAILS', L + half, 140, half);
    const colRows = (arr, x) => arr.forEach(([label, value], i) => {
      const y = 166 + i * 22;
      line(x, y + 21, half - 1);
      txt(label, x + 8, y + 5, { size: 9, c: soft, width: 108 });
      txt(value, x + 120, y + 5, { size: 9, bold: true, width: half - 128 });
    });
    colRows(person, L);
    colRows(bank, L + half);
    rect(L + half - 0.7, 140, 0.7, 225, rule);
    amountTable('EARNINGS (INR)', summary.earn, 'Gross earnings', summary.gross, L, 390, half - 5);
    amountTable('DEDUCTIONS (INR)', summary.deduct, 'Total deductions', summary.withheld, L + half + 5, 390, half - 5);
    rect(L, 565, WIDTH, 44, tint, rule);
    txt('NET PAY', L + 12, 579, { size: 13, bold: true, c: accent, width: 140 });
    txt(amt(summary.net), R - 235, 577, { size: 17, bold: true, align: 'right', width: 220, c: accent });
  } else if (template.id === 'modern') {
    rect(0, 0, W, 170, accent);
    txt(disclaimer, L, 31, { size: 8, bold: true, c: '#d5e6ff' });
    txt('Payslip', L, 57, { size: 34, bold: true, c: white, width: 220 });
    txt(org, L, 106, { size: 13, c: '#d5e6ff', width: 252 });
    txt(period, L, 127, { size: 10, bold: true, c: white, width: 250 });
    rect(R - 205, 66, 205, 71, '#103476');
    txt('NET PAY', R - 192, 78, { size: 9, bold: true, c: '#d5e6ff', width: 180 });
    txt(amt(summary.net), R - 192, 96, { size: 24, c: white, bold: true, width: 180 });
    const cards = [...person, ...bank];
    const col = WIDTH / 3;
    cards.forEach(([label, value], i) => {
      const x = L + (i % 3) * col;
      const y = 196 + Math.floor(i / 3) * 36;
      txt(label, x + 3, y, { size: 8, c: soft, width: col - 13 });
      txt(value, x + 3, y + 13, { size: 10, bold: true, width: col - 13 });
    });
    amountTable('EARNINGS (INR)', summary.earn, 'Gross earnings', summary.gross, L, 393, WIDTH);
    amountTable('DEDUCTIONS (INR)', summary.deduct, 'Total deductions', summary.withheld, L, 562, WIDTH);
  } else {
    rect(L, 43, 4, 67, accent);
    txt('PAYROLL LEDGER', L + 15, 43, { size: 20, bold: true, c: accent, width: 300 });
    txt(org, L + 15, 73, { size: 11, width: 300 });
    txt(period, R - 141, 46, { size: 11, bold: true, align: 'right', width: 140 });
    txt(disclaimer, L + 15, 93, { size: 8, bold: true, c: soft });
    const details = [...person, ...bank];
    const half = WIDTH / 2;
    details.forEach(([label, value], i) => {
      const x = L + (i % 2) * half, y = 141 + Math.floor(i / 2) * 19;
      txt(label, x, y, { size: 8, c: soft, width: 96 });
      txt(value, x + 101, y, { size: 9, bold: true, width: half - 112 });
    });
    const top = 287;
    heading('TYPE', L, top, 113);
    heading('PAYROLL ITEM', L + 113, top, 245);
    heading('AMOUNT (INR)', L + 358, top, WIDTH - 358);
    const entries = [
      ...summary.earn.map(([label, value]) => ['Earning', label, value]),
      ...summary.deduct.map(([label, value]) => ['Deduction', label, value]),
    ];
    entries.forEach(([type, label, value], i) => {
      const y = top + 26 + i * 24;
      line(L, y + 23, WIDTH);
      txt(type, L + 9, y + 7, { size: 9, c: soft, width: 96 });
      txt(label, L + 123, y + 7, { size: 9, width: 246 });
      txt(money(value), R - 155, y + 7, { size: 9, width: 148, align: 'right' });
    });
    const totals = [
      ['Gross earnings', summary.gross], ['Total deductions', summary.withheld], ['Net pay', summary.net],
    ];
    totals.forEach(([label, value], i) => {
      const y = 526 + i * 29;
      if (i === 2) rect(L, y, WIDTH, 26, tint);
      txt(label, L + 10, y + 7, { bold: true, c: accent, width: 215 });
      txt(amt(value), R - 210, y + 7, { bold: true, c: accent, width: 200, align: 'right' });
    });
  }
  line(L, H - 60, WIDTH);
  txt('Illustrative document. Not employer-issued or valid as proof of income.', L, H - 49, {
    size: 8, c: soft, width: WIDTH - 32,
  });
  txt('1 / 1', R - 32, H - 49, { size: 8, c: soft, width: 32, align: 'right' });
  return doc.save();
}
