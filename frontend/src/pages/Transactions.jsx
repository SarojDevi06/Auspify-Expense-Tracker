import {
  ChevronLeft,
  ChevronRight,
  Download,
  FilterX,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Layout from '../components/Layout.jsx';
import RecentSearchInput from '../components/RecentSearchInput.jsx';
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
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  exportTransactionsToCsv,
  formatCurrency,
} from '../utils/formatters.js';

const PAGE_SIZE = 10;

export default function Transactions() {
  const { user, currency } = useAuth();
  const { showSuccess, showError } = useToast();

  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    totalIncome: 0,
    totalExpenses: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    totalCount: 0,
    totalPages: 1,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingTx, setViewingTx] = useState(null);
  const [editingTx, setEditingTx] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingTx, setDeletingTx] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const availableCategories =
    typeFilter === 'income'
      ? INCOME_CATEGORIES
      : typeFilter === 'expense'
      ? EXPENSE_CATEGORIES
      : ALL_CATEGORIES;

  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchTransactions({
        search: debouncedSearch,
        type: typeFilter,
        category: categoryFilter,
        startDate,
        endDate,
        sort,
        page,
        limit: PAGE_SIZE,
      });
      setTransactions(data.transactions || []);
      setSummary(
        data.summary || { totalCount: 0, totalIncome: 0, totalExpenses: 0 }
      );
      setPagination(
        data.pagination || {
          page: 1,
          limit: PAGE_SIZE,
          totalCount: 0,
          totalPages: 1,
        }
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load transaction history.'));
    } finally {
      setIsLoading(false);
    }
  }, [
    debouncedSearch,
    typeFilter,
    categoryFilter,
    startDate,
    endDate,
    sort,
    page,
  ]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  function handleTypeChange(nextType) {
    setTypeFilter(nextType);
    setCategoryFilter('all');
    setPage(1);
  }

  function resetFilters() {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStartDate('');
    setEndDate('');
    setSort('newest');
    setPage(1);
  }

  const hasFilters =
    Boolean(search) ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    Boolean(startDate) ||
    Boolean(endDate) ||
    sort !== 'newest';

  async function handleSave(payload) {
    setIsSaving(true);
    try {
      if (editingTx?.id) {
        await updateTransaction(editingTx.id, payload);
        showSuccess('Transaction updated.');
      } else {
        await createTransaction(payload);
        showSuccess('Transaction added.');
      }
      setIsModalOpen(false);
      setEditingTx(null);
      await loadTransactions();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to save transaction.'));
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
      showSuccess('Transaction deleted.');
      setDeletingTx(null);
      await loadTransactions();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to delete transaction.'));
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleExportCsv() {
    try {
      const data = await fetchTransactions({
        search: debouncedSearch,
        type: typeFilter,
        category: categoryFilter,
        startDate,
        endDate,
        sort,
      });
      if (!data.transactions?.length) {
        showError('No matching transactions to export.');
        return;
      }
      exportTransactionsToCsv(
        data.transactions,
        'auspify-transactions.csv',
        currency
      );
      showSuccess(`Exported ${data.transactions.length} transactions to CSV.`);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to export CSV.'));
    }
  }

  const startItem =
    pagination.totalCount === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(
    pagination.page * pagination.limit,
    pagination.totalCount
  );

  return (
    <Layout
      title="Transactions"
      primaryActionLabel="Add Transaction"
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
              onClick={loadTransactions}
              className="text-xs font-medium underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* Search, Filter & Sort Toolbar */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div className="lg:col-span-2">
              <label
                htmlFor="tx-search"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Search
              </label>
              <RecentSearchInput
                id="tx-search"
                value={search}
                debouncedValue={debouncedSearch}
                onChange={(nextValue) => {
                  setSearch(nextValue);
                  setPage(1);
                }}
                placeholder="Search title, category, description..."
                storageKey={`auspify_recent_searches_transactions_${user?.id || 'guest'}`}
              />
            </div>

            <div>
              <label
                htmlFor="tx-type-filter"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Type
              </label>
              <select
                id="tx-type-filter"
                value={typeFilter}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              >
                <option value="all">All Types</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-category-filter"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Category
              </label>
              <select
                id="tx-category-filter"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              >
                <option value="all">All Categories</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-start-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                From Date
              </label>
              <input
                id="tx-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="tx-end-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                To Date
              </label>
              <input
                id="tx-end-date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <span>
                Matching records:{' '}
                <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
                  {summary.totalCount}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Income:{' '}
                <strong className="font-mono-tabular text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(summary.totalIncome, currency)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Expenses:{' '}
                <strong className="font-mono-tabular text-red-700 dark:text-red-400">
                  {formatCurrency(summary.totalExpenses, currency)}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Sort transactions"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="amount_desc">Sort: Highest Amount</option>
                <option value="amount_asc">Sort: Lowest Amount</option>
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <FilterX className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        </section>

        {/* Transactions Table */}
        <TransactionTable
          transactions={transactions}
          isLoading={isLoading}
          showTypeColumn
          emptyTitle="No matching transactions"
          emptyMessage={
            hasFilters
              ? 'Try clearing or adjusting your search, category, type, or date range filters.'
              : 'Add your first income or expense transaction to build your ledger.'
          }
          emptyActionLabel={hasFilters ? 'Reset Filters' : 'Add Transaction'}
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

        {/* Pagination */}
        {pagination.totalCount > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-3">
            <p className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
              Showing {startItem}–{endItem} of {pagination.totalCount} transactions
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1 || isLoading}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <span className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular px-2">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                disabled={pagination.page >= pagination.totalPages || isLoading}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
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
        isSubmitting={isSaving}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSave}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTx)}
        title="Delete Transaction"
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
