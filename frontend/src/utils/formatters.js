export const INCOME_CATEGORIES = [
  'Salary',
  'Business',
  'Freelancing',
  'Investment',
  'Gift',
  'Other',
];

export const EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Transportation',
  'Education',
  'Healthcare',
  'Bills',
  'Entertainment',
  'Rent',
  'Travel',
  'Other',
];

export const ALL_CATEGORIES = Array.from(
  new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES])
);

export const SAVINGS_GOAL_CATEGORIES = [
  'Emergency Fund',
  'Travel',
  'Home & Property',
  'Education',
  'Vehicle',
  'Investment',
  'Retirement',
  'Technology',
  'Healthcare',
  'Wedding',
  'Other',
];

export const PAYMENT_METHODS = [
  'Cash',
  'Bank Transfer',
  'Credit Card',
  'Debit Card',
  'UPI / Digital Wallet',
  'Check',
  'Other',
];

export const MONTH_OPTIONS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export const DEFAULT_CURRENCY = 'USD';

export const CURRENCY_OPTIONS = [
  { code: 'USD', label: 'USD — US Dollar ($)', locale: 'en-US' },
  { code: 'EUR', label: 'EUR — Euro (€)', locale: 'en-US' },
  { code: 'GBP', label: 'GBP — British Pound (£)', locale: 'en-GB' },
  { code: 'INR', label: 'INR — Indian Rupee (₹)', locale: 'en-IN' },
  { code: 'CAD', label: 'CAD — Canadian Dollar (CA$)', locale: 'en-US' },
  { code: 'AUD', label: 'AUD — Australian Dollar (A$)', locale: 'en-US' },
  { code: 'JPY', label: 'JPY — Japanese Yen (¥)', locale: 'en-US' },
];

function resolveCurrencyConfig(currency) {
  const normalized =
    typeof currency === 'string' ? currency.trim().toUpperCase() : '';
  return (
    CURRENCY_OPTIONS.find((item) => item.code === normalized) ||
    CURRENCY_OPTIONS[0]
  );
}

export function getCurrencySymbol(currency = DEFAULT_CURRENCY) {
  const { code, locale } = resolveCurrencyConfig(currency);
  const parts = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
  }).formatToParts(0);
  const symbolPart = parts.find((part) => part.type === 'currency');
  return symbolPart?.value || code;
}

export function formatCurrency(amount, currency = DEFAULT_CURRENCY) {
  const num = Number(amount) || 0;
  const { code, locale } = resolveCurrencyConfig(currency);
  const fractionDigits = code === 'JPY' ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(num);
}

export function formatCurrencyAxis(amount, currency = DEFAULT_CURRENCY) {
  const num = Number(amount) || 0;
  const { code, locale } = resolveCurrencyConfig(currency);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateString) {
  if (!dateString) return '';
  const parts = String(dateString).split('-');
  if (parts.length !== 3) return dateString;
  const dateObj = new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2])
  );
  if (Number.isNaN(dateObj.getTime())) return dateString;
  return dateObj.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getTodayDateInput() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getInitials(name) {
  if (!name || typeof name !== 'string') return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function escapeCsvCell(val, protectFormula = true) {
  let str = String(val ?? '');
  if (protectFormula && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(csvContent, filename) {
  // Include UTF-8 BOM so currency symbols (€, £, ₹, ¥) render accurately in Excel
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTransactionsToCsv(
  transactions,
  filename = 'auspify-transactions.csv',
  currency = DEFAULT_CURRENCY
) {
  if (!Array.isArray(transactions) || transactions.length === 0) return;

  const currencyCode = resolveCurrencyConfig(currency).code;
  const headers = [
    'Date',
    'Formatted Date',
    'Title',
    'Type',
    'Category',
    `Formatted Amount (${currencyCode})`,
    'Numeric Amount',
    `Signed Amount (${currencyCode})`,
    'Payment Method',
    'Description',
    'Receipt URL',
  ];

  const rows = transactions.map((tx) => {
    const numericAmount = Number(tx.amount) || 0;
    const signedAmount =
      tx.type === 'income' ? numericAmount : -Math.abs(numericAmount);
    return [
      escapeCsvCell(tx.date, false),
      escapeCsvCell(formatDate(tx.date), false),
      escapeCsvCell(tx.title, true),
      escapeCsvCell(tx.type === 'income' ? 'Income' : 'Expense', false),
      escapeCsvCell(tx.category, false),
      escapeCsvCell(formatCurrency(numericAmount, currencyCode), false),
      escapeCsvCell(numericAmount.toFixed(2), false),
      escapeCsvCell(signedAmount.toFixed(2), false),
      escapeCsvCell(tx.payment_method, false),
      escapeCsvCell(tx.description || '', true),
      escapeCsvCell(tx.receipt_url || '', false),
    ].join(',');
  });

  downloadCsvFile([headers.join(','), ...rows].join('\n'), filename);
}

export function exportMonthlySummaryToCsv({
  periodLabel,
  filterLabel = 'All Types · All Categories',
  currency = DEFAULT_CURRENCY,
  monthlyBreakdown = [],
  filename = 'auspify-monthly-summary.csv',
}) {
  const currencyCode = resolveCurrencyConfig(currency).code;
  const lines = [];

  lines.push('AUSPIFY MONTHLY FINANCIAL SUMMARY');
  lines.push(['Report Scope', escapeCsvCell(periodLabel, false)].join(','));
  lines.push(['Active Filters', escapeCsvCell(filterLabel, false)].join(','));
  lines.push(['Currency', escapeCsvCell(currencyCode, false)].join(','));
  lines.push([
    'Exported At',
    escapeCsvCell(new Date().toISOString().slice(0, 10), false),
  ].join(','));
  lines.push('');

  lines.push(
    [
      'Month',
      'Transactions',
      `Income (${currencyCode})`,
      'Numeric Income',
      `Expenses (${currencyCode})`,
      'Numeric Expenses',
      `Net Savings (${currencyCode})`,
      'Numeric Net Savings',
    ].join(',')
  );

  if (monthlyBreakdown.length > 0) {
    monthlyBreakdown.forEach((row) => {
      lines.push(
        [
          escapeCsvCell(row.label, false),
          row.count ?? 0,
          escapeCsvCell(formatCurrency(row.income, currencyCode), false),
          Number(row.income || 0).toFixed(2),
          escapeCsvCell(formatCurrency(row.expense, currencyCode), false),
          Number(row.expense || 0).toFixed(2),
          escapeCsvCell(formatCurrency(row.savings, currencyCode), false),
          Number(row.savings || 0).toFixed(2),
        ].join(',')
      );
    });
  } else {
    lines.push('No monthly records in this selection');
  }

  downloadCsvFile(lines.join('\n'), filename);
}

export function exportFinancialReportToCsv({
  reportType = 'Financial Report',
  periodLabel,
  dateRangeLabel = '',
  filterLabel = 'All Types · All Categories',
  currency = DEFAULT_CURRENCY,
  summary,
  categoryExpenseReport = [],
  categoryIncomeReport = [],
  monthlyBreakdown = [],
  transactions = [],
  filename = 'auspify-financial-report.csv',
}) {
  const currencyCode = resolveCurrencyConfig(currency).code;
  const lines = [];

  lines.push(`AUSPIFY ${String(reportType || 'FINANCIAL REPORT').toUpperCase()}`);
  lines.push(['Field', 'Value'].join(','));
  lines.push([escapeCsvCell('Report Type', false), escapeCsvCell(reportType, false)].join(','));
  lines.push([escapeCsvCell('Report Period', false), escapeCsvCell(periodLabel, false)].join(','));
  if (dateRangeLabel) {
    lines.push([escapeCsvCell('Date Range', false), escapeCsvCell(dateRangeLabel, false)].join(','));
  }
  lines.push([escapeCsvCell('Active Filters', false), escapeCsvCell(filterLabel, false)].join(','));
  lines.push([escapeCsvCell('Currency', false), escapeCsvCell(currencyCode, false)].join(','));
  lines.push([escapeCsvCell('Generated On', false), escapeCsvCell(new Date().toISOString().slice(0, 10), false)].join(','));
  lines.push('');

  lines.push('PERIOD FINANCIAL SUMMARY');
  lines.push(['Metric', `Formatted (${currencyCode})`, 'Numeric Value'].join(','));
  lines.push([
    escapeCsvCell('Total Income', false),
    escapeCsvCell(formatCurrency(summary?.totalIncome || 0, currencyCode), false),
    Number(summary?.totalIncome || 0).toFixed(2),
  ].join(','));
  lines.push([
    escapeCsvCell('Total Expenses', false),
    escapeCsvCell(formatCurrency(summary?.totalExpenses || 0, currencyCode), false),
    Number(summary?.totalExpenses || 0).toFixed(2),
  ].join(','));
  lines.push([
    escapeCsvCell('Net Savings', false),
    escapeCsvCell(formatCurrency(summary?.netSavings || 0, currencyCode), false),
    Number(summary?.netSavings || 0).toFixed(2),
  ].join(','));
  lines.push([
    escapeCsvCell('Savings Rate (%)', false),
    `${Number(summary?.savingsRate || 0).toFixed(2)}%`,
    Number(summary?.savingsRate || 0).toFixed(2),
  ].join(','));
  lines.push([
    escapeCsvCell('Total Transactions', false),
    String((summary?.incomeCount || 0) + (summary?.expenseCount || 0)),
    String((summary?.incomeCount || 0) + (summary?.expenseCount || 0)),
  ].join(','));
  lines.push('');

  lines.push('MONTHLY FINANCIAL SUMMARY');
  lines.push([
    'Month',
    'Transactions',
    `Income (${currencyCode})`,
    'Numeric Income',
    `Expenses (${currencyCode})`,
    'Numeric Expenses',
    `Net Savings (${currencyCode})`,
    'Numeric Net Savings',
  ].join(','));
  if (monthlyBreakdown.length > 0) {
    monthlyBreakdown.forEach((row) => {
      lines.push(
        [
          escapeCsvCell(row.label, false),
          row.count ?? 0,
          escapeCsvCell(formatCurrency(row.income, currencyCode), false),
          Number(row.income || 0).toFixed(2),
          escapeCsvCell(formatCurrency(row.expense, currencyCode), false),
          Number(row.expense || 0).toFixed(2),
          escapeCsvCell(formatCurrency(row.savings, currencyCode), false),
          Number(row.savings || 0).toFixed(2),
        ].join(',')
      );
    });
  } else {
    lines.push('No monthly records in this period');
  }
  lines.push('');

  lines.push('CATEGORY-WISE EXPENSE BREAKDOWN');
  lines.push(['Category', 'Entries', 'Share (%)', `Formatted Total (${currencyCode})`, 'Numeric Total'].join(','));
  if (categoryExpenseReport.length > 0) {
    categoryExpenseReport.forEach((row) => {
      lines.push(
        [
          escapeCsvCell(row.category, false),
          row.count,
          `${row.percentage}%`,
          escapeCsvCell(formatCurrency(row.total, currencyCode), false),
          Number(row.total).toFixed(2),
        ].join(',')
      );
    });
  } else {
    lines.push('No expense records in this period');
  }
  lines.push('');

  lines.push('INCOME SOURCE BREAKDOWN');
  lines.push(['Category', 'Entries', 'Share (%)', `Formatted Total (${currencyCode})`, 'Numeric Total'].join(','));
  if (categoryIncomeReport.length > 0) {
    categoryIncomeReport.forEach((row) => {
      lines.push(
        [
          escapeCsvCell(row.category, false),
          row.count,
          `${row.percentage}%`,
          escapeCsvCell(formatCurrency(row.total, currencyCode), false),
          Number(row.total).toFixed(2),
        ].join(',')
      );
    });
  } else {
    lines.push('No income records in this period');
  }
  lines.push('');

  lines.push('ACCOUNTING TRANSACTION HISTORY');
  lines.push([
    'Date',
    'Formatted Date',
    'Title',
    'Type',
    'Category',
    `Formatted Amount (${currencyCode})`,
    'Numeric Amount',
    `Signed Amount (${currencyCode})`,
    'Payment Method',
    'Description',
    'Receipt URL',
  ].join(','));
  if (transactions.length > 0) {
    transactions.forEach((tx) => {
      const numericAmount = Number(tx.amount) || 0;
      const signedAmount =
        tx.type === 'income' ? numericAmount : -Math.abs(numericAmount);
      lines.push(
        [
          escapeCsvCell(tx.date, false),
          escapeCsvCell(formatDate(tx.date), false),
          escapeCsvCell(tx.title, true),
          escapeCsvCell(tx.type === 'income' ? 'Income' : 'Expense', false),
          escapeCsvCell(tx.category, false),
          escapeCsvCell(formatCurrency(numericAmount, currencyCode), false),
          numericAmount.toFixed(2),
          signedAmount.toFixed(2),
          escapeCsvCell(tx.payment_method, false),
          escapeCsvCell(tx.description || '', true),
          escapeCsvCell(tx.receipt_url || '', false),
        ].join(',')
      );
    });
  } else {
    lines.push('No matching transactions in this period');
  }

  downloadCsvFile(lines.join('\n'), filename);
}
