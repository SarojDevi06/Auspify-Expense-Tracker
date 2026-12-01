import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BudgetModal from '../components/BudgetModal.jsx';
import {
  ExpenseCategoryPieChart,
  IncomeExpenseBarChart,
} from '../components/Charts.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ContributeGoalModal from '../components/ContributeGoalModal.jsx';
import Layout from '../components/Layout.jsx';
import SavingsGoalModal from '../components/SavingsGoalModal.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import TransactionDetailsModal from '../components/TransactionDetailsModal.jsx';
import TransactionModal from '../components/TransactionModal.jsx';
import TransactionTable from '../components/TransactionTable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import { deleteBudget, saveBudget } from '../services/budgetService.js';
import {
  contributeSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  updateSavingsGoal,
} from '../services/savingsGoalService.js';
import {
  createTransaction,
  deleteTransaction,
  fetchDashboardSummary,
  updateTransaction,
} from '../services/transactionService.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export default function Dashboard() {
  const { currency } = useAuth();
  const { showSuccess, showError, showInfo } = useToast();

  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingTx, setViewingTx] = useState(null);
  const [editingTx, setEditingTx] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingTx, setDeletingTx] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [isSavingBudget, setIsSavingBudget] = useState(false);
  const [deletingBudget, setDeletingBudget] = useState(null);
  const [isDeletingBudget, setIsDeletingBudget] = useState(false);

  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [isSavingGoal, setIsSavingGoal] = useState(false);
  const [contributingGoal, setContributingGoal] = useState(null);
  const [isContributingGoal, setIsContributingGoal] = useState(false);
  const [deletingGoal, setDeletingGoal] = useState(null);
  const [isDeletingGoal, setIsDeletingGoal] = useState(false);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchDashboardSummary();
      setDashboard(data);
      return data;
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard summary.'));
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function openAddModal() {
    setEditingTx(null);
    setIsModalOpen(true);
  }

  function openEditModal(tx) {
    setEditingTx(tx);
    setIsModalOpen(true);
  }

  async function handleSaveTransaction(payload) {
    setIsSaving(true);
    try {
      if (editingTx?.id) {
        await updateTransaction(editingTx.id, payload);
        showSuccess('Transaction updated.');
      } else {
        await createTransaction(payload);
        showSuccess(
          `${payload.type === 'income' ? 'Income' : 'Expense'} added.`
        );
      }
      setIsModalOpen(false);
      setEditingTx(null);
      const refreshed = await loadDashboard();

      // Notify immediately if the saved expense triggered a >= 80% category budget alert
      if (payload.type === 'expense' && refreshed?.budgetAlerts?.length) {
        const matchedAlert = refreshed.budgetAlerts.find(
          (a) => a.category === payload.category
        );
        if (matchedAlert) {
          showInfo(
            `${matchedAlert.category} spending reached ${matchedAlert.percentage}% of its monthly limit.`
          );
        }
      }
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
      await loadDashboard();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to delete transaction.'));
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleSaveBudget(payload) {
    setIsSavingBudget(true);
    try {
      await saveBudget(payload);
      showSuccess(`Monthly budget for ${payload.category} saved.`);
      setIsBudgetModalOpen(false);
      setEditingBudget(null);
      await loadDashboard();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to save category budget.'));
      throw err;
    } finally {
      setIsSavingBudget(false);
    }
  }

  async function handleConfirmDeleteBudget() {
    if (!deletingBudget?.id) return;
    setIsDeletingBudget(true);
    try {
      await deleteBudget(deletingBudget.id);
      showSuccess(`Removed budget for ${deletingBudget.category}.`);
      setDeletingBudget(null);
      await loadDashboard();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to remove budget.'));
    } finally {
      setIsDeletingBudget(false);
    }
  }

  async function handleSaveGoal(payload) {
    setIsSavingGoal(true);
    try {
      if (editingGoal?.id) {
        await updateSavingsGoal(editingGoal.id, payload);
        showSuccess(`Savings goal "${payload.title}" updated.`);
      } else {
        await createSavingsGoal(payload);
        showSuccess(`Savings goal "${payload.title}" created.`);
      }
      setIsGoalModalOpen(false);
      setEditingGoal(null);
      await loadDashboard();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to save savings goal.'));
      throw err;
    } finally {
      setIsSavingGoal(false);
    }
  }

  async function handleContributeGoal(goalId, amount) {
    setIsContributingGoal(true);
    try {
      const data = await contributeSavingsGoal(goalId, amount);
      showSuccess(
        `Added ${formatCurrency(amount, currency)} to "${data.goal.title}".`
      );
      setContributingGoal(null);
      await loadDashboard();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to add funds to savings goal.'));
      throw err;
    } finally {
      setIsContributingGoal(false);
    }
  }

  async function handleConfirmDeleteGoal() {
    if (!deletingGoal?.id) return;
    setIsDeletingGoal(true);
    try {
      await deleteSavingsGoal(deletingGoal.id);
      showSuccess(`Deleted savings goal "${deletingGoal.title}".`);
      setDeletingGoal(null);
      await loadDashboard();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to delete savings goal.'));
    } finally {
      setIsDeletingGoal(false);
    }
  }

  const summary = dashboard?.summary;
  const currentMonth = summary?.currentMonth;
  const budgets = dashboard?.budgets || [];
  const budgetAlerts = dashboard?.budgetAlerts || [];
  const savingsGoals = dashboard?.savingsGoals || [];
  const savingsGoalSummary = dashboard?.savingsGoalSummary;

  return (
    <Layout
      title="Dashboard"
      primaryActionLabel="Add Transaction"
      onPrimaryAction={openAddModal}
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
              onClick={loadDashboard}
              className="text-xs font-medium underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* Budget Threshold Notification Alerts (>= 80% of monthly category limit) */}
        {budgetAlerts.length > 0 && (
          <section aria-label="Budget alerts" className="space-y-2.5">
            {budgetAlerts.map((alert) => {
              const isExceeded = alert.status === 'exceeded';
              return (
                <div
                  key={alert.id}
                  role="alert"
                  className={`rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isExceeded
                      ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-200'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle
                      className={`w-5 h-5 mt-0.5 shrink-0 ${
                        isExceeded
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <div className="text-sm">
                      <span className="font-semibold">
                        {isExceeded
                          ? `Budget Exceeded · ${alert.category}`
                          : `Approaching Budget Limit · ${alert.category}`}
                      </span>
                      <p className="mt-0.5 text-xs sm:text-sm opacity-90">
                        You have spent{' '}
                        <span className="font-semibold font-mono-tabular">
                          {formatCurrency(alert.spent, currency)}
                        </span>{' '}
                        of your{' '}
                        <span className="font-semibold font-mono-tabular">
                          {formatCurrency(alert.monthly_limit, currency)}
                        </span>{' '}
                        monthly limit (
                        <span className="font-semibold font-mono-tabular">
                          {alert.percentage}%
                        </span>{' '}
                        used
                        {alert.remaining >= 0
                          ? ` · ${formatCurrency(alert.remaining, currency)} remaining`
                          : ` · ${formatCurrency(
                              Math.abs(alert.remaining),
                              currency
                            )} over budget`}
                        ).
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingBudget(alert);
                      setIsBudgetModalOpen(true);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border bg-white dark:bg-slate-900 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center ${
                      isExceeded
                        ? 'border-red-300 dark:border-red-700/70 text-red-800 dark:text-red-200 hover:bg-red-100/60 dark:hover:bg-red-900/40'
                        : 'border-amber-300 dark:border-amber-700/70 text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-amber-900/40'
                    }`}
                  >
                    Adjust Limit
                  </button>
                </div>
              );
            })}
          </section>
        )}

        {/* 4 Summary KPI Cards */}
        <section
          aria-label="Financial summary"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          <SummaryCard
            title="Total Balance"
            value={summary?.totalBalance ?? 0}
            tone={
              (summary?.totalBalance ?? 0) >= 0 ? 'neutral' : 'negative'
            }
            subtitle={`Across ${summary?.transactionCount ?? 0} recorded transactions`}
            icon={Wallet}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Total Income"
            value={summary?.totalIncome ?? 0}
            tone="positive"
            subtitle={
              currentMonth
                ? `This month: ${formatCurrency(currentMonth.income, currency)}`
                : undefined
            }
            icon={ArrowDownLeft}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Total Expenses"
            value={summary?.totalExpenses ?? 0}
            tone="negative"
            subtitle={
              currentMonth
                ? `This month: ${formatCurrency(currentMonth.expense, currency)}`
                : undefined
            }
            icon={ArrowUpRight}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Savings"
            value={summary?.savings ?? 0}
            tone={(summary?.savings ?? 0) >= 0 ? 'positive' : 'negative'}
            subtitle={`Savings rate: ${summary?.savingsRate ?? 0}% of total income`}
            icon={PiggyBank}
            isLoading={isLoading}
          />
        </section>

        {/* Monthly Financial Overview Strip */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Monthly Financial Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {currentMonth
                  ? `${currentMonth.label} cashflow summary`
                  : 'Current month cashflow summary'}
              </p>
            </div>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap"
            >
              <span>Open Detailed Reports</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="pt-4 grid grid-cols-2 lg:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
            <div className="pt-2 sm:pt-0 sm:pr-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Monthly Income
              </div>
              <div className="mt-1 text-lg font-semibold text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                {isLoading
                  ? '—'
                  : formatCurrency(currentMonth?.income ?? 0, currency)}
              </div>
            </div>
            <div className="pt-2 sm:pt-0 sm:px-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Monthly Expenses
              </div>
              <div className="mt-1 text-lg font-semibold text-red-700 dark:text-red-400 font-mono-tabular">
                {isLoading
                  ? '—'
                  : formatCurrency(currentMonth?.expense ?? 0, currency)}
              </div>
            </div>
            <div className="pt-2 sm:pt-0 sm:px-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Monthly Net Savings
              </div>
              <div
                className={`mt-1 text-lg font-semibold font-mono-tabular ${
                  (currentMonth?.savings ?? 0) >= 0
                    ? 'text-slate-900 dark:text-slate-100'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {isLoading
                  ? '—'
                  : formatCurrency(currentMonth?.savings ?? 0, currency)}
              </div>
            </div>
            <div className="pt-2 sm:pt-0 sm:pl-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Previous Month ({summary?.previousMonth?.label || 'Last Month'})
              </div>
              <div className="mt-1 text-sm text-slate-700 dark:text-slate-300 font-mono-tabular">
                {isLoading
                  ? '—'
                  : `+${formatCurrency(
                      summary?.previousMonth?.income ?? 0,
                      currency
                    )} / -${formatCurrency(
                      summary?.previousMonth?.expense ?? 0,
                      currency
                    )}`}
              </div>
            </div>
          </div>
        </section>

        {/* Monthly Category Budgets */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Monthly Category Budgets
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Track category limits for {currentMonth?.label || 'this month'} (alerts trigger at 80% usage)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
              <Link
                to="/budgets"
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap"
              >
                Open Budget Planner
              </Link>
              <button
                type="button"
                onClick={() => {
                  setEditingBudget(null);
                  setIsBudgetModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Set Category Budget</span>
              </button>
            </div>
          </div>

          {budgets.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No monthly category budgets configured yet.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingBudget(null);
                  setIsBudgetModalOpen(true);
                }}
                className="mt-3 px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
              >
                Set Your First Budget
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {budgets.map((budget) => {
                const isExceeded = budget.status === 'exceeded';
                const isWarning = budget.status === 'warning';
                const barWidth = Math.min(100, Math.max(0, budget.percentage));
                const barColor = isExceeded
                  ? 'bg-red-600 dark:bg-red-500'
                  : isWarning
                  ? 'bg-amber-500'
                  : 'bg-teal-700 dark:bg-teal-500';

                return (
                  <div
                    key={budget.id}
                    className="py-4 first:pt-4 last:pb-1 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-sm">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {budget.category}
                        </span>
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
                            ? 'Approaching limit'
                            : 'On track'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-sm font-mono-tabular text-slate-700 dark:text-slate-300">
                          <strong className="text-slate-900 dark:text-slate-100">
                            {formatCurrency(budget.spent, currency)}
                          </strong>{' '}
                          / {formatCurrency(budget.monthly_limit, currency)}{' '}
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            ({budget.percentage}%)
                          </span>
                        </span>

                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBudget(budget);
                              setIsBudgetModalOpen(true);
                            }}
                            aria-label={`Edit ${budget.category} budget`}
                            title="Edit budget limit"
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingBudget(budget)}
                            aria-label={`Remove ${budget.category} budget`}
                            title="Remove budget"
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Savings Goals Progress */}
        <section
          aria-label="Savings goals"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Savings Goals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {savingsGoals.length > 0 && savingsGoalSummary
                  ? `${savingsGoalSummary.totalGoals} ${
                      savingsGoalSummary.totalGoals === 1 ? 'goal' : 'goals'
                    } · ${formatCurrency(
                      savingsGoalSummary.totalSaved,
                      currency
                    )} of ${formatCurrency(
                      savingsGoalSummary.totalTarget,
                      currency
                    )} saved (${savingsGoalSummary.overallPercentage}%)`
                  : 'Define target amounts by category and track progress toward your savings milestones'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
              <Link
                to="/goals"
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap"
              >
                Open Savings Goals
              </Link>
              <button
                type="button"
                onClick={() => {
                  setEditingGoal(null);
                  setIsGoalModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Savings Goal</span>
              </button>
            </div>
          </div>

          {savingsGoals.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No savings goals defined yet.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingGoal(null);
                  setIsGoalModalOpen(true);
                }}
                className="mt-3 px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
              >
                Create Your First Savings Goal
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {savingsGoals.map((goal) => {
                const isCompleted = goal.status === 'completed';
                const isAlmost = goal.status === 'almost_there';
                const barColor = isCompleted
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : isAlmost
                  ? 'bg-teal-600 dark:bg-teal-400'
                  : 'bg-teal-700 dark:bg-teal-500';

                return (
                  <div
                    key={goal.id}
                    className="py-4 first:pt-4 last:pb-1 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {goal.title}
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-slate-300 dark:text-slate-600"
                        >
                          ·
                        </span>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          {goal.category}
                        </span>
                        {goal.target_date && (
                          <>
                            <span
                              aria-hidden="true"
                              className="text-slate-300 dark:text-slate-600"
                            >
                              ·
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                              By {formatDate(goal.target_date)}
                            </span>
                          </>
                        )}
                        <span
                          aria-hidden="true"
                          className="text-slate-300 dark:text-slate-600"
                        >
                          ·
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            isCompleted
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-teal-700 dark:text-teal-400'
                          }`}
                        >
                          {isCompleted
                            ? 'Goal reached'
                            : `${formatCurrency(
                                goal.remaining_amount,
                                currency
                              )} to go`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-mono-tabular text-slate-700 dark:text-slate-300">
                          <strong className="text-slate-900 dark:text-slate-100">
                            {formatCurrency(goal.saved_amount, currency)}
                          </strong>{' '}
                          / {formatCurrency(goal.target_amount, currency)}{' '}
                          <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                            ({goal.percentage}%)
                          </span>
                        </span>

                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setContributingGoal(goal)}
                            title="Add funds to goal"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Funds</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGoal(goal);
                              setIsGoalModalOpen(true);
                            }}
                            aria-label={`Edit ${goal.title} savings goal`}
                            title="Edit savings goal"
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingGoal(goal)}
                            aria-label={`Delete ${goal.title} savings goal`}
                            title="Delete savings goal"
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div
                      className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
                      role="progressbar"
                      aria-label={`${goal.title} savings goal progress`}
                      aria-valuenow={Math.round(goal.percentage)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${goal.percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Charts Row */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Income vs Expenses (Last 6 Months)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Monthly comparison of recorded inflows and outflows
              </p>
            </div>
            <IncomeExpenseBarChart data={dashboard?.monthlySeries || []} />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Expense Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Distribution across spending categories
              </p>
            </div>
            <ExpenseCategoryPieChart
              data={dashboard?.expenseByCategory || []}
            />
          </div>
        </section>

        {/* Recent Transactions */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Transactions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Your latest recorded financial activity
              </p>
            </div>
            <Link
              to="/transactions"
              className="text-sm font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap"
            >
              View All Transactions
            </Link>
          </div>

          <TransactionTable
            transactions={dashboard?.recentTransactions || []}
            isLoading={isLoading}
            emptyTitle="No transactions recorded yet"
            emptyMessage="Add your first income or expense entry to populate your dashboard totals and charts."
            emptyActionLabel="Add First Transaction"
            onEmptyAction={openAddModal}
            onView={setViewingTx}
            onEdit={openEditModal}
            onDelete={setDeletingTx}
          />
        </section>
      </div>

      <TransactionDetailsModal
        isOpen={Boolean(viewingTx)}
        transaction={viewingTx}
        onClose={() => setViewingTx(null)}
        onEdit={(tx) => {
          setViewingTx(null);
          openEditModal(tx);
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
        onSubmit={handleSaveTransaction}
      />

      <BudgetModal
        isOpen={isBudgetModalOpen}
        initialBudget={editingBudget}
        isSubmitting={isSavingBudget}
        onClose={() => {
          setIsBudgetModalOpen(false);
          setEditingBudget(null);
        }}
        onSubmit={handleSaveBudget}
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
        isSubmitting={isDeletingBudget}
        onConfirm={handleConfirmDeleteBudget}
        onCancel={() => setDeletingBudget(null)}
      />

      <SavingsGoalModal
        isOpen={isGoalModalOpen}
        initialGoal={editingGoal}
        isSubmitting={isSavingGoal}
        onClose={() => {
          setIsGoalModalOpen(false);
          setEditingGoal(null);
        }}
        onSubmit={handleSaveGoal}
      />

      <ContributeGoalModal
        isOpen={Boolean(contributingGoal)}
        goal={contributingGoal}
        isSubmitting={isContributingGoal}
        onClose={() => setContributingGoal(null)}
        onSubmit={handleContributeGoal}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingGoal)}
        title="Delete Savings Goal"
        message={
          deletingGoal
            ? `Are you sure you want to delete "${deletingGoal.title}" (${formatCurrency(
                deletingGoal.target_amount,
                currency
              )} target)?`
            : ''
        }
        isSubmitting={isDeletingGoal}
        onConfirm={handleConfirmDeleteGoal}
        onCancel={() => setDeletingGoal(null)}
      />
    </Layout>
  );
}
