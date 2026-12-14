import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { classicDetails, maskUan, money, sample, sums, templates, validate, validateForExport } from './payslip.mjs';
import { createPayslipPdf } from './templates.mjs';

test('adds earnings and deductions in paise, without rounding each line', () => {
  const total = sums({ basicSalary: '0.10', hra: '0.20', incomeTax: '0.01' });
  assert.equal(total.net, 29);
  assert.equal(money(total.net), '0.29');
  assert.equal(sums(sample).net, 6040000);
});

test('validates the format of optional identifiers and amounts', () => {
  assert.equal(validate(sample), '');
  assert.match(validate({ ...sample, ifsc: 'DEMO1000000' }), /IFSC/);
  assert.match(validate({ ...sample, uan: '1234' }), /12-digit UAN/);
  assert.match(validate({ ...sample, accountLastFour: '12345' }), /last four/);
  assert.match(validate({ ...sample, incomeTax: '1.001' }), /two decimals/);
  assert.equal(maskUan('000000001234'), 'XXXXXXXX1234');
  assert.equal(maskUan('000000001234', true), '000000001234');
});

for (const template of templates) {
  test(`creates a one-page ${template.name} PDF`, async () => {
    const bytes = await createPayslipPdf(sample, template.id);
    assert.equal(Buffer.from(bytes).subarray(0, 5).toString(), '%PDF-');
    const doc = await PDFDocument.load(bytes);
    assert.equal(doc.getTitle(), `Sample Payslip | ${template.name}`);
    assert.equal(doc.getPageCount(), 1);
  });
}

test('company exports require payroll authorization and do not accept the prefilled sample', async () => {
  const data = { ...sample, employer: 'Example Parts Ltd', employeeId: 'E-55', payslipNumber: 'PS-12' };
  assert.match(validateForExport(data, { mode: 'payroll' }), /authorized/);
  await assert.rejects(createPayslipPdf(sample, 'classic', false, {mode: 'payroll', authorized: true }), /example payroll/);
  await assert.rejects(createPayslipPdf({ ...data, employer: '' }, 'classic', false, {mode: 'payroll', authorized: true }), /organisation name/);
  for (const template of templates) {
    const pdf = await PDFDocument.load(await createPayslipPdf(data, template.id, false, {mode: 'payroll', authorized: true }));
    assert.equal(pdf.getTitle(), `Payslip | ${template.name}`);
    assert.equal(pdf.getPageCount(), 1);
  }
});

test('Classic groups employee fields opposite payment fields and masks identifiers by default', () => {
  const [person, payment] = classicDetails(sample, false);
  assert.deepEqual(person.slice(0, 3).map(([label]) => label), ['Employee ID', 'Employee name', 'Date of joining']);
  assert.equal(Object.fromEntries(payment).UAN, 'XXXXXXXX1234');
  assert.equal(Object.fromEntries(payment)['Bank account ending'], 'XXXX 0000');
});
