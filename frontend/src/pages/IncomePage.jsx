import { ArrowDownLeft, FilterX, Hash, Tag } from 'lucide-react';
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
import { formatCurrency, INCOME_CATEGORIES } from '../utils/formatters.js';

export default function IncomePage() {
  const { user, currency } = useAuth();
  const { showSuccess, showError } = useToast();

  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({ totalIncome: 0, totalCount: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [category, setCategory] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingTx, setViewingTx] = useState(null);
  const [editingTx, setEditingTx] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingTx, setDeletingTx] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadIncome = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchTransactions({
        type: 'income',
        search: debouncedSearch,
        category,
        startDate,
        endDate,
      });
      setRecords(data.transactions || []);
      setSummary(data.summary || { totalIncome: 0, totalCount: 0 });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load income records.'));
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, category, startDate, endDate]);

  useEffect(() => {
    loadIncome();
  }, [loadIncome]);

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
    Boolean(search) || category !== 'all' || Boolean(startDate) || Boolean(endDate);

  function resetFilters() {
    setSearch('');
    setCategory('all');
    setStartDate('');
    setEndDate('');
  }

  async function handleSave(payload) {
    setIsSaving(true);
    try {
      if (editingTx?.id) {
        await updateTransaction(editingTx.id, { ...payload, type: 'income' });
        showSuccess('Income record updated.');
      } else {
        await createTransaction({ ...payload, type: 'income' });
        showSuccess('Income record added.');
      }
      setIsModalOpen(false);
      setEditingTx(null);
      await loadIncome();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to save income record.'));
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
      showSuccess('Income record deleted.');
      setDeletingTx(null);
      await loadIncome();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to delete income record.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Layout
      title="Income"
      primaryActionLabel="Add Income"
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
              onClick={loadIncome}
              className="text-xs font-medium underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* Income Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SummaryCard
            title="Total Income (Filtered)"
            value={summary.totalIncome}
            tone="positive"
            subtitle="Sum of matching income entries"
            icon={ArrowDownLeft}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Income Entries"
            value={summary.totalCount}
            isCurrency={false}
            subtitle="Recorded income transactions"
            icon={Hash}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Top Income Source"
            value={topCategory}
            isCurrency={false}
            subtitle="Highest earning category in view"
            icon={Tag}
            isLoading={isLoading}
          />
        </section>

        {/* Search & Filter Controls */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="lg:col-span-2">
              <label
                htmlFor="income-search"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Search Income
              </label>
              <RecentSearchInput
                id="income-search"
                value={search}
                debouncedValue={debouncedSearch}
                onChange={setSearch}
                placeholder="Search title, category, or notes..."
                storageKey={`auspify_recent_searches_income_${user?.id || 'guest'}`}
              />
            </div>

            <div>
              <label
                htmlFor="income-category"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Category
              </label>
              <select
                id="income-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              >
                <option value="all">All Categories</option>
                {INCOME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="income-start"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                From Date
              </label>
              <input
                id="income-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label
                  htmlFor="income-end"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  To Date
                </label>
                <input
                  id="income-end"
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

        {/* Income Records Table */}
        <TransactionTable
          transactions={records}
          isLoading={isLoading}
          showTypeColumn={false}
          emptyTitle="No income records found"
          emptyMessage={
            hasFilters
              ? 'No income entries match your current search or date filters.'
              : 'Add your salary, freelancing, or investment income to start tracking inflows.'
          }
          emptyActionLabel={hasFilters ? 'Reset Filters' : 'Add Income'}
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
        defaultType="income"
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
        title="Delete Income Record"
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
