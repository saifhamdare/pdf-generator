import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { maskUan, money, sample, sums, templates, validate } from './payslip.mjs';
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
