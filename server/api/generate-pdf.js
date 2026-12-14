import { createElement } from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import PayslipPDF from '../documents/index.js';

const textFields = [
  'employeeName', 'employeeId', 'designation', 'department', 'payslipNumber', 'payPeriod',
];
const amountFields = ['basicSalary', 'hra', 'otherAllowances', 'deductions', 'netSalary'];

const allowedOrigins = new Set([
  'https://pdf-generator-frontend.netlify.app',
  'https://pdf-generator-rho.vercel.app',
  ...(process.env.PDF_ALLOWED_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean),
]);

function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('Enter payslip details as JSON.');
  }

  const data = {};
  for (const field of textFields) {
    const value = body[field] ?? '';
    if (typeof value !== 'string' || value.length > 120) {
      throw new Error('Each text field must be 120 characters or fewer.');
    }
    data[field] = value.trim().replace(/\s+/g, ' ');
  }
  if (!data.employeeName || !/^\d{4}-(0[1-9]|1[0-2])$/.test(data.payPeriod)) {
    throw new Error('Enter the employee name and a valid pay period.');
  }

  for (const field of amountFields) {
    const value = body[field] ?? '';
    if (!['string', 'number'].includes(typeof value) ||
        (value !== '' && !/^\d{1,10}(\.\d{1,2})?$/.test(String(value)))) {
      throw new Error('Amounts must be non-negative numbers with up to two decimal places.');
    }
    data[field] = String(value);
  }
  return data;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Origin');
  const origin = req.headers.origin;

  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  } else if (req.method === 'OPTIONS') {
    return res.status(403).json({ error: 'This browser origin is not allowed.' });
  }

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Use POST to generate a payslip.' });
  }

  let data;
  try {
    data = validate(req.body);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  try {
    const buffer = await renderToBuffer(createElement(PayslipPDF, { data }));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="payslip-${data.payPeriod}.pdf"`);
    return res.status(200).end(buffer);
  } catch {
    // Do not log request contents or employee data in a rendering exception.
    console.error('Payslip PDF rendering failed.');
    return res.status(500).json({ error: 'Could not generate the PDF. Please try again.' });
  }
}
