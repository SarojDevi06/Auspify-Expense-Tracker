import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Percent,
  PiggyBank,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  ExpenseCategoryPieChart,
  FinancialTrendLineChart,
  IncomeExpenseBarChart,
} from '../components/Charts.jsx';
import Layout from '../components/Layout.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import {
  fetchFinancialReports,
  fetchTransactions,
} from '../services/transactionService.js';
import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  exportFinancialReportToCsv,
  exportMonthlySummaryToCsv,
  exportTransactionsToCsv,
  formatCurrency,
  INCOME_CATEGORIES,
  MONTH_OPTIONS,
} from '../utils/formatters.js';

export default function Reports() {
  const { currency } = useAuth();
  const { showSuccess, showError } = useToast();
  const now = new Date();
  const [period, setPeriod] = useState('monthly');
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(
    String(now.getMonth() + 1).padStart(2, '0')
  );
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState('');

  const availableCategories =
    typeFilter === 'income'
      ? INCOME_CATEGORIES
      : typeFilter === 'expense'
      ? EXPENSE_CATEGORIES
      : ALL_CATEGORIES;

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchFinancialReports({
        period,
        year,
        month,
        startDate,
        endDate,
        type: typeFilter,
        category: categoryFilter,
      });
      setReport(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load financial reports.'));
    } finally {
      setIsLoading(false);
    }
  }, [period, year, month, startDate, endDate, typeFilter, categoryFilter]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  function handleTypeFilterChange(nextType) {
    setTypeFilter(nextType);
    setCategoryFilter('all');
  }

  const summary = report?.summary;
  const availableYears = report?.availableYears || [String(now.getFullYear())];
  const selectedMonthLabel =
    MONTH_OPTIONS.find((m) => m.value === month)?.label || month;

  const periodHeading =
    period === 'yearly'
      ? `Year ${year}`
      : period === 'custom'
      ? startDate || endDate
        ? `${startDate || 'Start'} to ${endDate || 'Present'}`
        : 'All Recorded Dates'
      : `${selectedMonthLabel} ${year}`;

  const filterLabel = `${
    typeFilter === 'income'
      ? 'Income Only'
      : typeFilter === 'expense'
      ? 'Expenses Only'
      : 'All Types'
  } · ${categoryFilter === 'all' ? 'All Categories' : categoryFilter}`;

  function buildPeriodQueryDates(targetPeriod = period) {
    let txStartDate = startDate;
    let txEndDate = endDate;

    if (targetPeriod === 'monthly') {
      const lastDay = new Date(Number(year), Number(month), 0).getDate();
      txStartDate = `${year}-${month}-01`;
      txEndDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
    } else if (targetPeriod === 'yearly') {
      txStartDate = `${year}-01-01`;
      txEndDate = `${year}-12-31`;
    }

    const slug =
      targetPeriod === 'yearly'
        ? year
        : targetPeriod === 'monthly'
        ? `${year}-${month}`
        : 'custom';

    return { txStartDate, txEndDate, slug };
  }

  async function handleExportScopedReportCsv(targetPeriod = period) {
    setIsExporting(true);
    try {
      const { txStartDate, txEndDate, slug } =
        buildPeriodQueryDates(targetPeriod);

      const [reportData, txResponse] = await Promise.all([
        fetchFinancialReports({
          period: targetPeriod,
          year,
          month,
          startDate,
          endDate,
          type: typeFilter,
          category: categoryFilter,
        }),
        fetchTransactions({
          startDate: txStartDate,
          endDate: txEndDate,
          type: typeFilter,
          category: categoryFilter,
          sort: 'newest',
        }),
      ]);

      const reportTypeLabel =
        targetPeriod === 'yearly'
          ? 'Yearly Financial Report'
          : targetPeriod === 'monthly'
          ? 'Monthly Financial Report'
          : 'Custom Range Financial Report';

      const targetHeading =
        targetPeriod === 'yearly'
          ? `Year ${year}`
          : targetPeriod === 'monthly'
          ? `${selectedMonthLabel} ${year}`
          : periodHeading;

      const dateRangeLabel =
        txStartDate || txEndDate
          ? `${txStartDate || 'Start'} to ${txEndDate || 'Present'}`
          : 'All Recorded Dates';

      exportFinancialReportToCsv({
        reportType: reportTypeLabel,
        periodLabel: targetHeading,
        dateRangeLabel,
        filterLabel,
        currency,
        summary: reportData.summary,
        categoryExpenseReport: reportData.categoryExpenseReport || [],
        categoryIncomeReport: reportData.categoryIncomeReport || [],
        monthlyBreakdown: reportData.monthlyBreakdown || [],
        transactions: txResponse.transactions || [],
        filename: `auspify-${targetPeriod}-report-${slug}.csv`,
      });

      showSuccess(
        `${reportTypeLabel} (${txResponse.transactions?.length || 0} transactions) exported to CSV.`
      );
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to export financial report CSV.'));
    } finally {
      setIsExporting(false);
    }
  }

  function handleExportMonthlySummaryCsv() {
    if (!report) {
      showError('Report data is still loading.');
      return;
    }

    const { slug } = buildPeriodQueryDates();
    exportMonthlySummaryToCsv({
      periodLabel: period === 'custom' ? periodHeading : `Year ${year}`,
      filterLabel,
      currency,
      monthlyBreakdown: report.monthlyBreakdown || [],
      filename: `auspify-monthly-summary-${slug}.csv`,
    });
    showSuccess('Monthly financial summary exported to CSV.');
  }

  async function handleExportFilteredTransactionsCsv() {
    setIsExporting(true);
    try {
      const { txStartDate, txEndDate, slug } = buildPeriodQueryDates();
      const txResponse = await fetchTransactions({
        startDate: txStartDate,
        endDate: txEndDate,
        type: typeFilter,
        category: categoryFilter,
        sort: 'newest',
      });

      if (!txResponse.transactions?.length) {
        showError('No transactions match the selected filters.');
        return;
      }

      exportTransactionsToCsv(
        txResponse.transactions,
        `auspify-transactions-${slug}.csv`,
        currency
      );
      showSuccess(
        `Exported ${txResponse.transactions.length} filtered transactions to CSV.`
      );
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to export filtered transactions.'));
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Layout
      title="Financial Reports"
      primaryActionLabel={isExporting ? 'Exporting...' : 'Export Report CSV'}
      onPrimaryAction={() => handleExportScopedReportCsv(period)}
    >
      <div className="space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-300 flex items-center justify-between gap-4"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={loadReports}
              className="text-xs font-medium underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* Report Period, Type/Category Filter & CSV Export Bar */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Report Scope
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {[
                  { id: 'monthly', label: 'Monthly Report' },
                  { id: 'yearly', label: 'Yearly Report' },
                  { id: 'custom', label: 'Custom Range' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPeriod(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      period === tab.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              {period !== 'custom' && (
                <div>
                  <label
                    htmlFor="report-year"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Year
                  </label>
                  <select
                    id="report-year"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {period === 'monthly' && (
                <div>
                  <label
                    htmlFor="report-month"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Month
                  </label>
                  <select
                    id="report-month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {period === 'custom' && (
                <>
                  <div>
                    <label
                      htmlFor="report-start"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      From Date
                    </label>
                    <input
                      id="report-start"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="report-end"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      To Date
                    </label>
                    <input
                      id="report-end"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="report-type"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Type
                </label>
                <select
                  id="report-type"
                  value={typeFilter}
                  onChange={(e) => handleTypeFilterChange(e.target.value)}
                  className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
                >
                  <option value="all">All Types</option>
                  <option value="income">Income Only</option>
                  <option value="expense">Expenses Only</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="report-category"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Category
                </label>
                <select
                  id="report-category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
                >
                  <option value="all">All Categories</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Showing{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {periodHeading}
              </strong>{' '}
              ({filterLabel})
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportFilteredTransactionsCsv}
                disabled={isLoading || isExporting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Transactions CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportMonthlySummaryCsv}
                disabled={isLoading || isExporting || !report}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Monthly Summary CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportScopedReportCsv('monthly')}
                disabled={isLoading || isExporting}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  period === 'monthly'
                    ? 'text-white bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500'
                    : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExporting ? 'Exporting...' : 'Monthly Report CSV'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportScopedReportCsv('yearly')}
                disabled={isLoading || isExporting}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  period === 'yearly'
                    ? 'text-white bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500'
                    : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExporting ? 'Exporting...' : 'Yearly Report CSV'}</span>
              </button>
              {period === 'custom' && (
                <button
                  type="button"
                  onClick={() => handleExportScopedReportCsv('custom')}
                  disabled={isLoading || isExporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExporting ? 'Exporting...' : 'Custom Range CSV'}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Savings & Period Summary KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <SummaryCard
            title="Income Report"
            value={summary?.totalIncome ?? 0}
            tone="positive"
            subtitle={`${summary?.incomeCount ?? 0} entries in ${periodHeading}`}
            icon={ArrowDownLeft}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Expense Report"
            value={summary?.totalExpenses ?? 0}
            tone="negative"
            subtitle={`${summary?.expenseCount ?? 0} entries in ${periodHeading}`}
            icon={ArrowUpRight}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Net Savings Summary"
            value={summary?.netSavings ?? 0}
            tone={(summary?.netSavings ?? 0) >= 0 ? 'positive' : 'negative'}
            subtitle={`Income minus expenses (${periodHeading})`}
            icon={PiggyBank}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Savings Rate"
            value={`${summary?.savingsRate ?? 0}%`}
            isCurrency={false}
            tone={(summary?.savingsRate ?? 0) >= 0 ? 'neutral' : 'negative'}
            subtitle="Percentage of income retained"
            icon={Percent}
            isLoading={isLoading}
          />
        </section>

        {/* Income vs Expense Bar Chart + Expense Category Pie Chart */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Income vs Expense Comparison
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {period === 'yearly'
                  ? `Monthly income and expenses across ${year}`
                  : `Cashflow comparison for ${periodHeading}`}
              </p>
            </div>
            <IncomeExpenseBarChart data={report?.comparisonSeries || []} />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Category-wise Expense Report
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Expense distribution for {periodHeading}
              </p>
            </div>
            <ExpenseCategoryPieChart
              data={report?.categoryExpenseReport || []}
            />
          </div>
        </section>

        {/* Financial Trend Line Chart */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Financial Trends Over Time
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Income, expenses, and net savings trajectory for {periodHeading}
            </p>
          </div>
          <FinancialTrendLineChart data={report?.comparisonSeries || []} />
        </section>

        {/* Detailed Report Tables */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Category-wise Expense & Income Tables */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Expense Breakdown by Category
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {periodHeading} spending summary
              </p>
            </div>
            {report?.categoryExpenseReport?.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Category
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                        Count
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                        Share
                      </th>
                      <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {report.categoryExpenseReport.map((row) => (
                      <tr key={row.category}>
                        <td className="px-5 py-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {row.category}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 text-right font-mono-tabular">
                          {row.count}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 text-right font-mono-tabular">
                          {row.percentage}%
                        </td>
                        <td className="px-5 py-3 text-sm font-semibold text-red-700 dark:text-red-400 text-right font-mono-tabular">
                          {formatCurrency(row.total, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No expenses recorded for {periodHeading}.
              </div>
            )}
          </div>

          {/* Monthly Income & Expense Summary Table for Selected Year */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Monthly Income & Expense Summary ({year})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Month-by-month ledger totals for {year}
              </p>
            </div>
            {report?.monthlyBreakdown?.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Month
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                        Income
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                        Expenses
                      </th>
                      <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                        Savings
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {report.monthlyBreakdown.map((row) => (
                      <tr key={row.month}>
                        <td className="px-5 py-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {row.label}
                        </td>
                        <td className="px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400 text-right font-mono-tabular">
                          {formatCurrency(row.income, currency)}
                        </td>
                        <td className="px-4 py-3 text-sm text-red-700 dark:text-red-400 text-right font-mono-tabular">
                          {formatCurrency(row.expense, currency)}
                        </td>
                        <td
                          className={`px-5 py-3 text-sm font-semibold text-right font-mono-tabular ${
                            row.savings >= 0
                              ? 'text-slate-900 dark:text-slate-100'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {formatCurrency(row.savings, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No transactions recorded in {year}.
              </div>
            )}
          </div>
        </section>

        {/* Income Breakdown by Category */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Income Breakdown by Source ({periodHeading})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Detailed summary of income sources for the selected period
            </p>
          </div>
          {report?.categoryIncomeReport?.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Source Category
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                      Entries
                    </th>
                    <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                      Share
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                      Total Income
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {report.categoryIncomeReport.map((row) => (
                    <tr key={row.category}>
                      <td className="px-5 py-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {row.category}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 text-right font-mono-tabular">
                        {row.count}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 text-right font-mono-tabular">
                        {row.percentage}%
                      </td>
                      <td className="px-5 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400 text-right font-mono-tabular">
                        {formatCurrency(row.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No income recorded for {periodHeading}.
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
