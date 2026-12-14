const localOrigins = ['http://localhost:3000', 'http://127.0.0.1:3000'];
process.env.PDF_ALLOWED_ORIGINS = [process.env.PDF_ALLOWED_ORIGINS, ...localOrigins].filter(Boolean).join(',');

const { app } = await import('./local.js');
const port = process.env.PORT || 5000;
app.listen(port, '127.0.0.1', () => console.log(`Payslip API on http://127.0.0.1:${port}`));
