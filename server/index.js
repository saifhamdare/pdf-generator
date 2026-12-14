import { createElement as h } from 'react';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 36, fontFamily: 'Helvetica', fontSize: 10, color: '#1e293b' },
  title: { fontSize: 24, fontFamily: 'Helvetica-Bold', marginBottom: 18 },
  section: { marginTop: 18 },
  heading: {
    backgroundColor: '#f1f5f9', padding: 8, fontSize: 11, fontFamily: 'Helvetica-Bold',
  },
  row: {
    flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 7,
    paddingHorizontal: 8, borderBottomWidth: 0.5, borderBottomColor: '#e2e8f0',
  },
  label: { width: '46%', color: '#475569' },
  value: { width: '54%' },
  total: { marginTop: 18, fontSize: 14, fontFamily: 'Helvetica-Bold', textAlign: 'right' },
});

const row = (label, value) => h(View, { key: label, style: styles.row },
  h(Text, { style: styles.label }, label),
  h(Text, { style: styles.value }, value || 'Not provided'));

const section = (title, rows) => h(View, { style: styles.section },
  h(Text, { style: styles.heading }, title),
  ...rows.map(([label, value]) => row(label, value)));

const money = (value) => value === '' ? 'Not provided' : `INR ${Number(value).toLocaleString('en-IN', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
})}`;

export default function PayslipPDF({ data }) {
  return h(Document, { title: 'Salary Payslip' },
    h(Page, { size: 'A4', style: styles.page },
      h(Text, { style: styles.title }, 'Salary Payslip'),
      section('Employee and pay period', [
        ['Payslip number', data.payslipNumber], ['Pay period', data.payPeriod],
        ['Name', data.employeeName], ['Employee ID', data.employeeId],
        ['Department', data.department], ['Designation', data.designation],
      ]),
      section('Earnings', [
        ['Basic salary', money(data.basicSalary)], ['HRA', money(data.hra)],
        ['Other allowances', money(data.otherAllowances)],
      ]),
      section('Deductions', [['Total deductions', money(data.deductions)]]),
      h(Text, { style: styles.total }, `Net salary: ${money(data.netSalary)}`)));
}
