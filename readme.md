# Payslip Generator

A React form that downloads a PDF produced by a Node.js API. This is a portfolio demo; use sample data only.

## Run locally

In separate terminals:

- `cd server && npm ci && npm start` (API on port 5000).
- `cd client && npm ci && npm start` (form on port 3000).

Enter a sample employee name and pay period, then choose **Download Payslip PDF**. Salaries are optional; the app prints values entered by the user rather than computing payroll.

Run API checks with `cd server && npm test`. Build the frontend with `cd client && npm run build`.

## Hosting

- Netlify builds the React client from `client/` using `netlify.toml`.
- Vercel deploys the Node.js API with `server/` as the project root. The default production URL is `https://pdf-generator-backend.vercel.app/api/generate-pdf`.
- To use another API, set `REACT_APP_PDF_API_URL` to its full endpoint when building the client. For another deployed frontend origin, add it to Vercel's `PDF_ALLOWED_ORIGINS` (comma-separated origins).
