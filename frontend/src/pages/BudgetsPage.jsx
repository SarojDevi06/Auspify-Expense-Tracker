import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import BudgetModal from '../components/BudgetModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Layout from '../components/Layout.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import {
  deleteBudget,
  fetchBudgets,
  saveBudget,
} from '../services/budgetService.js';
import { EXPENSE_CATEGORIES, formatCurrency } from '../utils/formatters.js';

function getCurrentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '';
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export default function BudgetsPage() {
  const { currency } = useAuth();
  const { showSuccess, showError } = useToast();

  const currentMonthKey = useMemo(() => getCurrentMonthValue(), []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [statusFilter, setStatusFilter] = useState('all');

  const [budgets, setBudgets] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [categorySpending, setCategorySpending] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialBudget, setModalInitialBudget] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingBudget, setDeletingBudget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadBudgets = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchBudgets(selectedMonth);
      setBudgets(data.budgets || []);
      setAlerts(data.alerts || []);
      setCategorySpending(data.categorySpending || {});
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load category budgets.'));
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  const totals = useMemo(() => {
    const totalBudgeted = budgets.reduce(
      (sum, item) => sum + Number(item.monthly_limit || 0),
      0
    );
    const totalSpent = budgets.reduce(
      (sum, item) => sum + Number(item.spent || 0),
      0
    );
    const totalRemaining = totalBudgeted - totalSpent;
    const overallPercentage =
      totalBudgeted > 0
        ? Math.round((totalSpent / totalBudgeted) * 1000) / 10
        : 0;

    return {
      totalBudgeted,
      totalSpent,
      totalRemaining,
      overallPercentage,
    };
  }, [budgets]);

  const filteredBudgets = useMemo(() => {
    if (statusFilter === 'alerted') {
      return budgets.filter((b) => b.percentage >= 80);
    }
    if (statusFilter === 'on_track') {
      return budgets.filter((b) => b.percentage < 80);
    }
    return budgets;
  }, [budgets, statusFilter]);

  const unbudgetedCategories = useMemo(() => {
    const configured = new Set(budgets.map((b) => b.category));
    return EXPENSE_CATEGORIES.filter((cat) => !configured.has(cat)).map(
      (cat) => ({
        category: cat,
        spent: Number(categorySpending[cat] || 0),
      })
    );
  }, [budgets, categorySpending]);

  const selectedMonthLabel = formatMonthLabel(selectedMonth);

  function openCreateModal(presetCategory) {
    setModalInitialBudget(
      presetCategory ? { category: presetCategory } : null
    );
    setIsModalOpen(true);
  }

  function openEditModal(budget) {
    setModalInitialBudget(budget);
    setIsModalOpen(true);
  }

  async function handleSaveBudget(payload) {
    setIsSaving(true);
    try {
      await saveBudget({ ...payload, month: selectedMonth });
      showSuccess(`Monthly budget for ${payload.category} saved.`);
      setIsModalOpen(false);
      setModalInitialBudget(null);
      await loadBudgets();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to save category budget.'));
      throw err;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingBudget?.id) return;
    setIsDeleting(true);
    try {
      await deleteBudget(deletingBudget.id);
      showSuccess(`Removed budget for ${deletingBudget.category}.`);
      setDeletingBudget(null);
      await loadBudgets();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to remove budget.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Layout
      title="Budget Planning"
      primaryActionLabel="Set Category Budget"
      onPrimaryAction={() => openCreateModal()}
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
              onClick={loadBudgets}
              className="text-xs font-medium underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* Month & Status Controls */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label
                htmlFor="budget-month-picker"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Planning Month
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="budget-month-picker"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
                />
                {selectedMonth !== currentMonthKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(currentMonthKey)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Current Month</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Filter Categories
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {[
                { id: 'all', label: `All (${budgets.length})` },
                { id: 'alerted', label: `Near / Over Limit (${alerts.length})` },
                {
                  id: 'on_track',
                  label: `On Track (${Math.max(0, budgets.length - alerts.length)})`,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Budget Summary Cards */}
        <section
          aria-label="Budget summary"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          <SummaryCard
            title="Total Monthly Budget"
            value={totals.totalBudgeted}
            subtitle={`Across ${budgets.length} configured ${
              budgets.length === 1 ? 'category' : 'categories'
            }`}
            icon={Target}
            isLoading={isLoading}
          />
          <SummaryCard
            title={`Spent (${selectedMonthLabel})`}
            value={totals.totalSpent}
            tone={totals.overallPercentage >= 100 ? 'negative' : 'neutral'}
            subtitle={`${totals.overallPercentage}% of total budgeted limits used`}
            icon={Wallet}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Remaining Allowance"
            value={totals.totalRemaining}
            tone={totals.totalRemaining >= 0 ? 'positive' : 'negative'}
            subtitle={
              totals.totalRemaining >= 0
                ? `Available across budgeted categories`
                : `Exceeded total monthly allowance`
            }
            icon={PiggyBank}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Threshold Alerts"
            value={alerts.length}
            isCurrency={false}
            tone={alerts.length > 0 ? 'negative' : 'positive'}
            subtitle={
              alerts.length > 0
                ? `${alerts.length} ${
                    alerts.length === 1 ? 'category' : 'categories'
                  } at 80% or higher`
                : 'All budgeted categories under 80%'
            }
            icon={alerts.length > 0 ? AlertTriangle : CheckCircle2}
            isLoading={isLoading}
          />
        </section>

        {/* Overall Monthly Budget Utilization Progress */}
        {budgets.length > 0 && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Overall Budget Utilization · {selectedMonthLabel}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Combined progress across all configured category spending limits
                </p>
              </div>
              <div className="text-sm font-mono-tabular text-slate-700 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatCurrency(totals.totalSpent, currency)}
                </strong>{' '}
                / {formatCurrency(totals.totalBudgeted, currency)}{' '}
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  ({totals.overallPercentage}%)
                </span>
              </div>
            </div>

            <div className="relative h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  totals.overallPercentage >= 100
                    ? 'bg-red-600 dark:bg-red-500'
                    : totals.overallPercentage >= 80
                    ? 'bg-amber-500'
                    : 'bg-teal-700 dark:bg-teal-500'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, totals.overallPercentage))}%`,
                }}
              />
              <div
                aria-hidden="true"
                title="80% alert threshold"
                className="absolute top-0 bottom-0 left-[80%] w-px bg-slate-400/70 dark:bg-slate-500/70"
              />
            </div>
          </section>
        )}

        {/* Configured Category Budgets with Visual Progress Bars */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Category Spending Limits
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Track category progress for {selectedMonthLabel}. Vertical marker indicates the 80% warning threshold.
              </p>
            </div>
            <Link
              to="/expenses"
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap"
            >
              View Expense Transactions
            </Link>
          </div>

          {isLoading ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {[1, 2, 3].map((item) => (
                <div key={item} className="p-5 space-y-3">
                  <div className="flex justify-between">
                    <div className="h-4 w-36 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                    <div className="h-4 w-44 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full animate-pulse" />
                </div>
              ))}
            </div>
          ) : budgets.length === 0 ? (
            <div className="p-10 text-center">
              <div className="w-11 h-11 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                <Target className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                No category budgets configured yet
              </h3>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Set a monthly spending limit for categories like Food, Rent, or Shopping to track progress and receive alerts at 80% usage.
              </p>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Set Your First Budget</span>
              </button>
            </div>
          ) : filteredBudgets.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No category budgets match the selected filter.
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="mt-3 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 underline"
              >
                Show all configured budgets
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredBudgets.map((budget) => {
                const isExceeded = budget.status === 'exceeded';
                const isWarning = budget.status === 'warning';
                const barWidth = Math.min(100, Math.max(0, budget.percentage));
                const barColor = isExceeded
                  ? 'bg-red-600 dark:bg-red-500'
                  : isWarning
                  ? 'bg-amber-500'
                  : 'bg-teal-700 dark:bg-teal-500';

                return (
                  <div key={budget.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {budget.category}
                        </h3>
                        <span
                          aria-hidden="true"
                          className="text-slate-300 dark:text-slate-600"
                        >
                          ·
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            isExceeded
                              ? 'text-red-700 dark:text-red-400'
                              : isWarning
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isExceeded
                            ? 'Limit exceeded'
                            : isWarning
                            ? 'Approaching limit (80%+)'
                            : 'On track'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <div className="text-sm font-mono-tabular text-slate-700 dark:text-slate-300">
                          <strong className="text-slate-900 dark:text-slate-100">
                            {formatCurrency(budget.spent, currency)}
                          </strong>{' '}
                          / {formatCurrency(budget.monthly_limit, currency)}
                        </div>

                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(budget)}
                            aria-label={`Edit ${budget.category} budget`}
                            title="Edit monthly limit"
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingBudget(budget)}
                            aria-label={`Remove ${budget.category} budget`}
                            title="Remove budget"
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div
                      className="relative h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
                      role="progressbar"
                      aria-label={`${budget.category} budget usage`}
                      aria-valuenow={Math.round(budget.percentage)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${barWidth}%` }}
                      />
                      <div
                        aria-hidden="true"
                        title="80% alert threshold"
                        className="absolute top-0 bottom-0 left-[80%] w-px bg-slate-400/70 dark:bg-slate-500/70"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                        {budget.percentage}% of monthly limit used
                      </span>
                      <span
                        className={`font-mono-tabular font-medium ${
                          budget.remaining >= 0
                            ? 'text-slate-700 dark:text-slate-300'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {budget.remaining >= 0
                          ? `${formatCurrency(budget.remaining, currency)} remaining`
                          : `${formatCurrency(
                              Math.abs(budget.remaining),
                              currency
                            )} over budget`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Unbudgeted Categories Quick Setup */}
        {unbudgetedCategories.length > 0 && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Unbudgeted Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Expense categories without a monthly limit for {selectedMonthLabel}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-200 dark:bg-slate-800">
              {unbudgetedCategories.map((item) => (
                <div
                  key={item.category}
                  className="bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.category}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                      Spent: {formatCurrency(item.spent, currency)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openCreateModal(item.category)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Set Limit</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <BudgetModal
        isOpen={isModalOpen}
        initialBudget={modalInitialBudget}
        isSubmitting={isSaving}
        onClose={() => {
          setIsModalOpen(false);
          setModalInitialBudget(null);
        }}
        onSubmit={handleSaveBudget}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingBudget)}
        title="Remove Category Budget"
        message={
          deletingBudget
            ? `Are you sure you want to remove the ${formatCurrency(
                deletingBudget.monthly_limit,
                currency
              )} monthly budget for ${deletingBudget.category}?`
            : ''
        }
        confirmLabel="Remove"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingBudget(null)}
      />
    </Layout>
  );
}
