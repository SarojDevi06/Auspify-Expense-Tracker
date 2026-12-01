import { ArrowUpRight, FilterX, Hash, Tag } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Layout from '../components/Layout.jsx';
import RecentSearchInput from '../components/RecentSearchInput.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import TransactionDetailsModal from '../components/TransactionDetailsModal.jsx';
import TransactionModal from '../components/TransactionModal.jsx';
import TransactionTable from '../components/TransactionTable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDebounce } from '../hooks/useDebounce.js';
import { getErrorMessage } from '../services/api.js';
import {
  createTransaction,
  deleteTransaction,
  fetchTransactions,
  updateTransaction,
} from '../services/transactionService.js';
import {
  EXPENSE_CATEGORIES,
  formatCurrency,
  PAYMENT_METHODS,
} from '../utils/formatters.js';

export default function ExpensesPage() {
  const { user, currency } = useAuth();
  const { showSuccess, showError } = useToast();

  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({ totalExpenses: 0, totalCount: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [category, setCategory] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingTx, setViewingTx] = useState(null);
  const [editingTx, setEditingTx] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingTx, setDeletingTx] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadExpenses = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchTransactions({
        type: 'expense',
        search: debouncedSearch,
        category,
        payment_method: paymentMethod,
        startDate,
        endDate,
      });
      setRecords(data.transactions || []);
      setSummary(data.summary || { totalExpenses: 0, totalCount: 0 });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load expense records.'));
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, category, paymentMethod, startDate, endDate]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const topCategory = useMemo(() => {
    if (!records.length) return 'None yet';
    const totals = {};
    records.forEach((r) => {
      totals[r.category] = (totals[r.category] || 0) + Number(r.amount);
    });
    const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    return sorted[0]
      ? `${sorted[0][0]} (${formatCurrency(sorted[0][1], currency)})`
      : 'None yet';
  }, [records, currency]);

  const hasFilters =
    Boolean(search) ||
    category !== 'all' ||
    paymentMethod !== 'all' ||
    Boolean(startDate) ||
    Boolean(endDate);

  function resetFilters() {
    setSearch('');
    setCategory('all');
    setPaymentMethod('all');
    setStartDate('');
    setEndDate('');
  }

  async function handleSave(payload) {
    setIsSaving(true);
    try {
      if (editingTx?.id) {
        await updateTransaction(editingTx.id, { ...payload, type: 'expense' });
        showSuccess('Expense record updated.');
      } else {
        await createTransaction({ ...payload, type: 'expense' });
        showSuccess('Expense record added.');
      }
      setIsModalOpen(false);
      setEditingTx(null);
      await loadExpenses();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to save expense record.'));
      throw err;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTx?.id) return;
    setIsDeleting(true);
    try {
      await deleteTransaction(deletingTx.id);
      showSuccess('Expense record deleted.');
      setDeletingTx(null);
      await loadExpenses();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to delete expense record.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Layout
      title="Expenses"
      primaryActionLabel="Add Expense"
      onPrimaryAction={() => {
        setEditingTx(null);
        setIsModalOpen(true);
      }}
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
              onClick={loadExpenses}
              className="text-xs font-medium underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* Expense Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SummaryCard
            title="Total Expenses (Filtered)"
            value={summary.totalExpenses}
            tone="negative"
            subtitle="Sum of matching expense entries"
            icon={ArrowUpRight}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Expense Entries"
            value={summary.totalCount}
            isCurrency={false}
            subtitle="Recorded expense transactions"
            icon={Hash}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Top Spending Category"
            value={topCategory}
            isCurrency={false}
            subtitle="Highest expense category in view"
            icon={Tag}
            isLoading={isLoading}
          />
        </section>

        {/* Search & Filter Controls */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div className="lg:col-span-2">
              <label
                htmlFor="expense-search"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Search Expenses
              </label>
              <RecentSearchInput
                id="expense-search"
                value={search}
                debouncedValue={debouncedSearch}
                onChange={setSearch}
                placeholder="Search title, category, or notes..."
                storageKey={`auspify_recent_searches_expenses_${user?.id || 'guest'}`}
              />
            </div>

            <div>
              <label
                htmlFor="expense-category"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Category
              </label>
              <select
                id="expense-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              >
                <option value="all">All Categories</option>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="expense-method"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Payment Method
              </label>
              <select
                id="expense-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              >
                <option value="all">All Methods</option>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="expense-start"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                From Date
              </label>
              <input
                id="expense-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label
                  htmlFor="expense-end"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  To Date
                </label>
                <input
                  id="expense-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
                />
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset filters"
                  className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  <FilterX className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Expense Records Table */}
        <TransactionTable
          transactions={records}
          isLoading={isLoading}
          showTypeColumn={false}
          emptyTitle="No expense records found"
          emptyMessage={
            hasFilters
              ? 'No expense entries match your current filters.'
              : 'Log your bills, groceries, rent, or daily spending to track where your money goes.'
          }
          emptyActionLabel={hasFilters ? 'Reset Filters' : 'Add Expense'}
          onEmptyAction={
            hasFilters
              ? resetFilters
              : () => {
                  setEditingTx(null);
                  setIsModalOpen(true);
                }
          }
          onView={setViewingTx}
          onEdit={(tx) => {
            setEditingTx(tx);
            setIsModalOpen(true);
          }}
          onDelete={setDeletingTx}
        />
      </div>

      <TransactionDetailsModal
        isOpen={Boolean(viewingTx)}
        transaction={viewingTx}
        onClose={() => setViewingTx(null)}
        onEdit={(tx) => {
          setViewingTx(null);
          setEditingTx(tx);
          setIsModalOpen(true);
        }}
      />

      <TransactionModal
        isOpen={isModalOpen}
        initialData={editingTx}
        defaultType="expense"
        lockType
        isSubmitting={isSaving}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSave}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTx)}
        title="Delete Expense Record"
        message={
          deletingTx
            ? `Are you sure you want to delete "${deletingTx.title}" (${formatCurrency(
                deletingTx.amount,
                currency
              )})?`
            : ''
        }
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </Layout>
  );
}
