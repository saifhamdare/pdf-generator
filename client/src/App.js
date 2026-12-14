import { useState } from 'react';
import { saveAs } from 'file-saver';
import { deductions, earnings, identity, maskUan, money, monthLabel, payment, sample, sums, templates, validate } from './payslip.mjs';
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

function Preview({ data, selected, fullUan, totals }) {
  const template = templates.find(item => item.id === selected);
  const period = data.payPeriod ? monthLabel(data.payPeriod) : 'No month selected';
  const shownUan = maskUan(data.uan, fullUan);
  return <aside className="preview-card" aria-labelledby="preview-heading">
    <div className="preview-title"><h2 id="preview-heading">Live preview</h2><span>{template.name}</span></div>
    <div className={`preview-paper preview-${template.id}`}>
      <header>
        <small>SAMPLE · NOT AN OFFICIAL PAYSLIP</small>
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
    </div>
    <p className="helper preview-note">Preview shows a summary. Download includes the itemized tables.</p>
  </aside>;
}

export default function App() {
  const [selected, setSelected] = useState('classic');
  const [data, setData] = useState({});
  const [fullUan, setFullUan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ message: '', error: false });
  const totals = sums(data);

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

  const download = async event => {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value.trim()]));
    const problem = validate(values);
    if (problem) return setStatus({ message: problem, error: true });
    setBusy(true);
    setStatus({ message: '', error: false });
    try {
      const { createPayslipPdf } = await import('./templates.mjs');
      const bytes = await createPayslipPdf(values, selected, fullUan);
      saveAs(new Blob([bytes], { type: 'application/pdf' }), `payslip-${values.payPeriod}-${selected}.pdf`);
      setStatus({ message: 'Your PDF download has started.', error: false });
    } catch (error) {
      const message = error.message?.startsWith('A text field') ? error.message : 'Couldn’t generate the PDF. Please try again.';
      setStatus({ message, error: true });
    } finally {
      setBusy(false);
    }
  };

  const fillSample = () => {
    setData({ ...sample }); setFullUan(false);
    setStatus({ message: 'Fictional sample details loaded.', error: false });
  };
  const reset = () => {
    setData({}); setFullUan(false);
    setStatus({ message: 'Form cleared.', error: false });
  };

  return <main className="workspace">
    <header className="page-header">
      <div>
        <div className="eyebrow"><span aria-hidden="true">▤</span> PAYROLL TOOLS / PORTFOLIO DEMO</div>
        <h1>Payslip Generator</h1>
        <p>Pick a layout, enter your details, and download a sample payslip.</p>
      </div>
      <div className="header-actions">
        <button className="secondary" type="button" onClick={fillSample}>Use sample data</button>
        <button className="text-button" type="button" onClick={reset}>Clear form</button>
      </div>
    </header>
    <form onSubmit={download} autoComplete="off">
      <TemplatePicker selected={selected} onChange={setSelected}/>
      <div className="editor-layout">
        <div className="editor">
          <fieldset className="panel">
            <legend><span>2</span> Employee &amp; pay period</legend>
            <p className="helper">Fields marked * are required. All others are optional.</p>
            <div className="field-grid">
              {fields([['employeeName', 'Employee name', true], ['payPeriod', 'Pay period', true], ['employer', 'Organisation name'], ...identity])}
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
            <p className="helper">Amounts are in INR. Net pay is earnings minus deductions. This demo does not calculate taxes or contributions.</p>
            <div className="amount-grid">
              <section><h3>Earnings</h3>{fields(earnings)}</section>
              <section><h3>Deductions</h3>{fields(deductions)}</section>
            </div>
          </fieldset>
          <div className="download-box">
            <div>
              <strong>Your details stay in this tab</strong>
              <p className="helper">The PDF is generated on your device. The app does not send or save form entries.</p>
            </div>
            <button className="primary" type="submit" disabled={busy}>
              {busy ? 'Generating…' : 'Download Payslip PDF'}
            </button>
          </div>
          {status.message && <p className={`status ${status.error ? 'error' : ''}`} role={status.error ? 'alert' : 'status'}>
            {status.message}
          </p>}
        </div>
        <Preview data={data} selected={selected} fullUan={fullUan} totals={totals}/>
      </div>
    </form>
  </main>;
}
