import { useEffect, useMemo, useRef, useState } from 'react';
import { classicDetails, deductions, earnings, identity, maskUan, money, monthLabel, payment, sample, sums, templates, validateForExport } from './payslip.mjs';
import './App.css';

const numbers = new Set([...earnings, ...deductions].map(([key]) => key));
const days = new Set(['paidDays', 'lossDays']);
const limits = { ifsc: 11, uan: 12, accountLastFour: 4 };
const placeholders = { ifsc: 'DEMO0000000', uan: '12 digits', accountLastFour: 'Last 4 digits only' };

function MiniSheet({ layout }) {
  return <span className={`mini-sheet mini-${layout}`} aria-hidden="true">
    <i/><b/><span><i/><i/><i/></span><span><i/><i/><i/></span><b/>
  </span>;
}

function TemplatePicker({ selected, onChange }) {
  return <fieldset className="template-set">
    <legend><span>1</span> Choose a template</legend>
    <p className="helper">The same details fit all three layouts. You can switch without retyping.</p>
    <div className="template-grid">
      {templates.map(item => <label key={item.id} className={`template-card ${selected === item.id ? 'selected' : ''}`}>
        <input type="radio" name="layout" value={item.id} checked={selected === item.id}
          onChange={() => onChange(item.id)} />
        <MiniSheet layout={item.id} />
        <strong>{item.name}</strong>
        <small>{item.detail}</small>
      </label>)}
    </div>
  </fieldset>;
}

function ClassicPreview({ data, period, fullUan, totals, isSample }) {
  return <div className="classic-sheet">
    <header><h3>{data.employer || 'Organisation name'}</h3></header>
    <p className="classic-period">Payslip for the month of {period}</p>
    {isSample && <p className="classic-sample">SAMPLE · NOT AN OFFICIAL PAYSLIP</p>}
    <div className="classic-grid">
      <div className="classic-details">{classicDetails(data, fullUan).map((side, i) => (
        <dl key={i}>{side.map(([label, value]) => <div key={label}><dt>{label} :</dt><dd>{value || '—'}</dd></div>)}</dl>
      ))}</div>
      <div className="classic-amounts">
        {[['Earnings', totals.earn, 'Gross earnings', totals.gross], ['Deductions', totals.deduct, 'Total deductions', totals.withheld]]
          .map(([title, rows, totalLabel, total]) => <table key={title}>
            <thead><tr><th scope="col">Description</th><th scope="col">{title}</th></tr></thead>
            <tbody>{rows.map(([label, amount]) => <tr key={label}><td>{label}</td><td>{money(amount)}</td></tr>)}</tbody>
            <tfoot><tr><th scope="row">{totalLabel}</th><td>{money(total)}</td></tr></tfoot>
          </table>)}
      </div>
      <p className="classic-net">Total net pay: ₹{money(totals.net)}</p>
    </div>
  </div>;
}

function Preview({ data, selected, fullUan, totals, isSample }) {
  const template = templates.find(item => item.id === selected);
  const period = data.payPeriod ? monthLabel(data.payPeriod) : 'No month selected';
  const shownUan = maskUan(data.uan, fullUan);
  return <aside className="preview-card" aria-labelledby="preview-heading">
    <div className="preview-title"><h2 id="preview-heading">Live preview</h2><span>{template.name}</span></div>
    {selected === 'classic' ? <ClassicPreview data={data} period={period} fullUan={fullUan} totals={totals} isSample={isSample}/>
      : <div className={`preview-paper preview-${template.id}`}>
      <header>
        {isSample && <small>SAMPLE · NOT AN OFFICIAL PAYSLIP</small>}
        <h3>{data.employer || 'Payslip'}</h3>
        <p>{period}</p>
      </header>
      <div className="preview-identity">
        <span><small>EMPLOYEE</small><strong>{data.employeeName || 'Employee name'}</strong></span>
        <span><small>EMPLOYEE ID</small><strong>{data.employeeId || '—'}</strong></span>
        <span><small>BANK</small><strong>{data.bankName || '—'}</strong></span>
        <span><small>UAN</small><strong>{shownUan || '—'}</strong></span>
      </div>
      <dl>
        <div><dt>Gross earnings</dt><dd>₹{money(totals.gross)}</dd></div>
        <div><dt>Deductions</dt><dd>₹{money(totals.withheld)}</dd></div>
        <div className="preview-net"><dt>Net pay</dt><dd>₹{money(totals.net)}</dd></div>
      </dl>
    </div>}
    <p className="helper preview-note">{selected === 'classic' ? 'The PDF uses this layout on an A4 page.' : 'Preview shows a summary. Download includes the itemized tables.'}</p>
  </aside>;
}

export default function App() {
  const [selected, setSelected] = useState('classic');
  const [data, setData] = useState({});
  const [fullUan, setFullUan] = useState(false);
  const [isSample, setIsSample] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [prepared, setPrepared] = useState(null);
  const [status, setStatus] = useState({ message: '', error: false });
  const link = useRef(null);
  const totals = sums(data);
  const exportRequest = useMemo(() => ({
    values: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value.trim()])),
    selected, fullUan, options: { mode: isSample ? 'sample' : 'payroll', authorized },
  }), [data, selected, fullUan, isSample, authorized]);
  const problem = validateForExport(exportRequest.values, exportRequest.options);
  const result = prepared?.request === exportRequest ? prepared : null;

  // Prepare the current layout before tapping Download. A native link can start
  // the download within the tap, without losing the mobile browser's user activation.
  useEffect(() => {
    if (problem) return;
    let cancelled = false;
    let url;
    const timer = setTimeout(async () => {
      try {
        const { createPayslipPdf } = await import('./templates.mjs');
        if (cancelled) return;
        const { values, selected, fullUan, options } = exportRequest;
        const bytes = await createPayslipPdf(values, selected, fullUan, options);
        if (cancelled) return;
        url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        setPrepared({ request: exportRequest, url, filename: `${options.mode === 'sample' ? 'sample-' : ''}payslip-${values.payPeriod}-${selected}.pdf` });
      } catch (error) {
        if (!cancelled) setPrepared({ request: exportRequest, error: error.message?.startsWith('A text field')
          ? error.message : 'Couldn’t prepare the PDF. Change a field or switch templates to try again.' });
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [exportRequest, problem]);

  const setValue = (key, value) => {
    setStatus({ message: '', error: false });
    setData(previous => ({ ...previous, [key]: key === 'ifsc' ? value.toUpperCase() : value }));
  };

  const fields = list => list.map(([key, label, required]) => {
    const type = numbers.has(key) || days.has(key) ? 'number' :
      key === 'payPeriod' ? 'month' : key === 'joinDate' ? 'date' : 'text';
    return <label className="field" key={key} htmlFor={key}>
      <span>{label}{required ? <b className="required"> *</b> : null}</span>
      <input id={key} name={key} type={type} required={required}
        placeholder={placeholders[key] || (type === 'number' ? '0.00' : undefined)}
        autoComplete="off" spellCheck={false}
        inputMode={type === 'number' ? 'decimal' : (key === 'uan' || key === 'accountLastFour' ? 'numeric' : undefined)}
        maxLength={type === 'text' ? (limits[key] ?? 72) : undefined}
        min={type === 'number' ? '0' : undefined}
        max={numbers.has(key) ? '99999999.99' : days.has(key) ? '31' : undefined}
        step={type === 'number' ? '0.01' : undefined}
        value={data[key] ?? ''} onChange={event => setValue(key, event.target.value)} />
    </label>;
  });

  const download = event => {
    event.preventDefault();
    if (problem) return setStatus({ message: problem, error: true });
    if (result?.url) link.current?.click();
  };

  const fillSample = () => {
    setData({ ...sample }); setFullUan(false); setIsSample(true); setAuthorized(false);
    setStatus({ message: 'Sample data loaded. Its PDFs stay marked as samples.', error: false });
  };
  const reset = () => {
    setData({}); setFullUan(false); setIsSample(false); setAuthorized(false);
    setStatus({ message: 'Form cleared.', error: false });
  };
  const selectTemplate = id => {
    setSelected(id);
    setStatus({ message: '', error: false });
  };

  return <main className="workspace">
    <header className="page-header">
      <div>
        <div className="eyebrow"><span aria-hidden="true">▤</span> FREE PAYROLL TOOL</div>
        <h1>Payslip Generator</h1>
        <p>Create and download employee payslips for your organisation. Free to use, no account required.</p>
      </div>
      <div className="header-actions">
        <button className="secondary" type="button" onClick={fillSample}>Use sample data</button>
        <button className="text-button" type="button" onClick={reset}>Clear form</button>
      </div>
    </header>
    <div className="use-notice"><strong>For authorized payroll administration only.</strong> Use accurate payroll records for your own organisation or a client you’re authorized to serve. Do not use this tool for personal payslips or to create false or misleading documents.</div>
    <form onSubmit={download} autoComplete="off" noValidate>
      <TemplatePicker selected={selected} onChange={selectTemplate}/>
      <div className="editor-layout">
        <div className="editor">
          <fieldset className="panel">
            <legend><span>2</span> Employee &amp; pay period</legend>
            <p className="helper">Fields marked * are required. All others are optional.</p>
            <div className="field-grid">
              {fields([['employeeName', 'Employee name', true], ['payPeriod', 'Pay period', true], ['employer', 'Organisation name', !isSample], ...identity])}
            </div>
          </fieldset>
          <fieldset className="panel">
            <legend><span>3</span> Bank &amp; statutory details</legend>
            <div className="field-grid">{fields(payment)}</div>
            <label className="checkbox"><input type="checkbox" checked={fullUan} onChange={e => setFullUan(e.target.checked)}/>
              Show full UAN in the PDF
            </label>
            <p className="helper">Only the last four UAN digits show by default. Never enter a full bank account number.</p>
          </fieldset>
          <fieldset className="panel">
            <legend><span>4</span> Earnings &amp; deductions</legend>
            <p className="helper">Amounts are in INR. Enter taxes and contributions from your payroll records. Net pay is earnings minus deductions.</p>
            <div className="amount-grid">
              <section><h3>Earnings</h3>{fields(earnings)}</section>
              <section><h3>Deductions</h3>{fields(deductions)}</section>
            </div>
          </fieldset>
          {!isSample && <label className="checkbox authorization">
            <input type="checkbox" checked={authorized} onChange={event => {
              setAuthorized(event.target.checked);
              setStatus({ message: '', error: false });
            }}/>
            <span>I’m authorized to prepare this payslip, and the details are from accurate payroll records.</span>
          </label>}
          <div className="download-box">
            <div>
              <strong>Your details stay in this tab</strong>
              <p className="helper">The PDF is generated on your device. The app does not send or save form entries.</p>
            </div>
            <div className="download-actions">
              {result?.url ? <>
                <a ref={link} className="primary" href={result.url} download={result.filename}
                  onClick={() => setStatus({ message: '', error: false })}>{isSample ? 'Download sample PDF' : 'Download Payslip PDF'}</a>
                <a className="open-pdf" href={result.url} target="_blank" rel="noopener noreferrer">Open PDF instead</a>
              </> : <button className="primary" type="submit" disabled={!problem}>
                {!problem && !result?.error ? 'Preparing PDF…' : isSample ? 'Download sample PDF' : 'Download Payslip PDF'}
              </button>}
            </div>
          </div>
          {(result?.error || status.message) && <p className={`status ${status.error || result?.error ? 'error' : ''}`}
            role={status.error || result?.error ? 'alert' : 'status'}>
            {result?.error || status.message}
          </p>}
        </div>
        <Preview data={data} selected={selected} fullUan={fullUan} totals={totals} isSample={isSample}/>
      </div>
    </form>
  </main>;
}
