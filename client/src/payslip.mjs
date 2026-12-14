export const templates = [
  { id: 'classic', name: 'Payroll Classic', detail: 'Bordered, black-and-white payroll sheet', color: '#292929' },
  { id: 'modern', name: 'Modern Summary', detail: 'Net pay up front with a blue header', color: '#1645a3' },
  { id: 'ledger', name: 'Compact Ledger', detail: 'Minimal, print-friendly itemized layout', color: '#126357' },
];

export const identity = [
  ['employeeId', 'Employee ID'], ['designation', 'Designation'], ['department', 'Department'],
  ['location', 'Work location'], ['joinDate', 'Date of joining'], ['paidDays', 'Paid days'],
  ['lossDays', 'Loss of pay days'], ['payslipNumber', 'Payslip number'],
];
export const payment = [
  ['bankName', 'Bank name'], ['ifsc', 'IFSC code'], ['accountLastFour', 'Bank account ending'], ['uan', 'UAN'],
];
export const earnings = [
  ['basicSalary', 'Basic salary'], ['hra', 'House rent allowance'],
  ['specialAllowance', 'Special allowance'], ['otherAllowances', 'Other allowances'],
];
export const deductions = [
  ['providentFund', 'Provident fund'], ['professionalTax', 'Professional tax'],
  ['incomeTax', 'Income tax / TDS'], ['otherDeductions', 'Other deductions'],
];

export const sample = {
  employer: 'Northstar Demo Services', employeeName: 'Sample Employee',
  employeeId: 'DEMO-024', designation: 'Software Engineer', department: 'Product',
  location: 'Thane', joinDate: '2025-04-15', payPeriod: '2026-12',
  paidDays: '31', lossDays: '0', payslipNumber: 'DEMO-2026-12',
  bankName: 'Example Bank', ifsc: 'DEMO0000000', accountLastFour: '0000', uan: '000000001234',
  basicSalary: '42000', hra: '16000', specialAllowance: '5500', otherAllowances: '1500',
  providentFund: '1800', professionalTax: '200', incomeTax: '2600', otherDeductions: '0',
};

export const money = cents => new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(cents / 100);

export function sums(data) {
  const cents = value => {
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(String(value ?? ''))) return 0;
    const [whole, decimal = ''] = String(value).split('.');
    return Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
  };
  const rows = fields => fields.map(([key, label]) => [label, cents(data[key])]);
  const earn = rows(earnings);
  const deduct = rows(deductions);
  const total = entries => entries.reduce((sum, [, value]) => sum + value, 0);
  const gross = total(earn);
  const withheld = total(deduct);
  return { earn, deduct, gross, withheld, net: gross - withheld };
}

export function monthLabel(value) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value ?? '')) return 'Select a month';
  const [year, month] = value.split('-');
  return `${['January','February','March','April','May','June','July','August','September','October','November','December'][Number(month) - 1]} ${year}`;
}

export function maskUan(value, full = false) {
  const digits = String(value ?? '');
  return digits ? (full ? digits : `XXXXXXXX${digits.slice(-4)}`) : '';
}

export function displayDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? value.split('-').reverse().join('/') : value;
}

export function classicDetails(data, fullUan) {
  return [
    [
      ['Employee ID', data.employeeId], ['Employee name', data.employeeName],
      ['Date of joining', displayDate(data.joinDate)], ['Designation', data.designation],
      ['Department', data.department], ['Paid days', data.paidDays],
      ['Loss of pay days', data.lossDays],
    ],
    [
      ['UAN', maskUan(data.uan, fullUan)], ['Payslip number', data.payslipNumber],
      ['IFSC code', data.ifsc], ['Bank name', data.bankName],
      ['Bank account ending', data.accountLastFour && `XXXX ${data.accountLastFour}`],
      ['Work location', data.location],
    ],
  ];
}

export function validateForExport(data, { mode = 'sample', authorized = false } = {}) {
  const error = validate(data);
  if (error) return error;
  if (mode === 'sample') return '';
  if (mode !== 'payroll' || !authorized) return 'Confirm you are authorized to prepare this organisation’s payslip.';
  if (!data.employer?.trim()) return 'Enter the organisation name.';
  if ([['employer', sample.employer], ['employeeId', sample.employeeId], ['payslipNumber', sample.payslipNumber]]
    .some(([key, value]) => data[key]?.trim().toLowerCase() === value.toLowerCase())) {
    return 'Replace the example payroll details before creating a company payslip.';
  }
  return '';
}

export function validate(data) {
  if (!data.employeeName?.trim()) return 'Enter the employee name.';
  if (monthLabel(data.payPeriod) === 'Select a month') return 'Choose the pay period.';
  if (data.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(data.ifsc)) return 'Enter a valid IFSC format (11 characters, with zero in position five).';
  if (data.uan && !/^\d{12}$/.test(data.uan)) return 'Enter a 12-digit UAN or leave it blank.';
  if (data.accountLastFour && !/^\d{4}$/.test(data.accountLastFour)) return 'Enter only the last four bank-account digits.';
  if ([...earnings, ...deductions].some(([key]) => data[key] && !/^\d{1,8}(\.\d{1,2})?$/.test(String(data[key])))) {
    return 'Amounts must be non-negative, with up to eight digits and two decimals.';
  }
  if (['paidDays', 'lossDays'].some(key => data[key] && (!/^\d{1,2}(\.\d{1,2})?$/.test(data[key]) || Number(data[key]) > 31))) {
    return 'Paid days and loss of pay days must be between 0 and 31.';
  }
  return '';
}
