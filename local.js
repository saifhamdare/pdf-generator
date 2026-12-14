import express from 'express';
import handler from './api/generate-pdf.js';

export const app = express();
app.all('/api/generate-pdf', express.json({ limit: '16kb' }), handler);
app.use((error, _req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Enter payslip details as valid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The payslip details are too long.' });
  }
  return next(error);
});
