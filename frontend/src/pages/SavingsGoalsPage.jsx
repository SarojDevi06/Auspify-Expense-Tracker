import {
  CheckCircle2,
  Pencil,
  Percent,
  PiggyBank,
  Plus,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ContributeGoalModal from '../components/ContributeGoalModal.jsx';
import Layout from '../components/Layout.jsx';
import SavingsGoalModal from '../components/SavingsGoalModal.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { getErrorMessage } from '../services/api.js';
import {
  contributeSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  fetchSavingsGoals,
  updateSavingsGoal,
} from '../services/savingsGoalService.js';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export default function SavingsGoalsPage() {
  const { currency } = useAuth();
  const { showSuccess, showError } = useToast();

  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState({
    totalGoals: 0,
    completedCount: 0,
    activeCount: 0,
    totalTarget: 0,
    totalSaved: 0,
    totalRemaining: 0,
    overallPercentage: 0,
  });
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [contributingGoal, setContributingGoal] = useState(null);
  const [isContributing, setIsContributing] = useState(false);

  const [deletingGoal, setDeletingGoal] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadGoals = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchSavingsGoals();
      setGoals(data.goals || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load savings goals.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const filteredGoals = useMemo(() => {
    if (statusFilter === 'completed') {
      return goals.filter((g) => g.status === 'completed');
    }
    if (statusFilter === 'in_progress') {
      return goals.filter((g) => g.status !== 'completed');
    }
    return goals;
  }, [goals, statusFilter]);

  async function handleSaveGoal(payload) {
    setIsSaving(true);
    try {
      if (editingGoal?.id) {
        await updateSavingsGoal(editingGoal.id, payload);
        showSuccess(`Savings goal "${payload.title}" updated.`);
      } else {
        await createSavingsGoal(payload);
        showSuccess(`Savings goal "${payload.title}" created.`);
      }
      setIsModalOpen(false);
      setEditingGoal(null);
      await loadGoals();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to save savings goal.'));
      throw err;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleContribute(goalId, amount) {
    setIsContributing(true);
    try {
      const data = await contributeSavingsGoal(goalId, amount);
      showSuccess(
        `Added ${formatCurrency(amount, currency)} to "${data.goal.title}".`
      );
      setContributingGoal(null);
      await loadGoals();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to add contribution.'));
      throw err;
    } finally {
      setIsContributing(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingGoal?.id) return;
    setIsDeleting(true);
    try {
      await deleteSavingsGoal(deletingGoal.id);
      showSuccess(`Deleted savings goal "${deletingGoal.title}".`);
      setDeletingGoal(null);
      await loadGoals();
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to delete savings goal.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Layout
      title="Savings Goals"
      primaryActionLabel="New Savings Goal"
      onPrimaryAction={() => {
        setEditingGoal(null);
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
              onClick={loadGoals}
              className="text-xs font-medium underline whitespace-nowrap"
            >
              Retry
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <section
          aria-label="Savings goals summary"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          <SummaryCard
            title="Total Saved Toward Goals"
            value={summary.totalSaved}
            tone="positive"
            subtitle={`Across ${summary.totalGoals} ${
              summary.totalGoals === 1 ? 'goal' : 'goals'
            }`}
            icon={PiggyBank}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Combined Goal Target"
            value={summary.totalTarget}
            subtitle={`${formatCurrency(summary.totalRemaining, currency)} remaining overall`}
            icon={Target}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Overall Progress"
            value={`${summary.overallPercentage}%`}
            isCurrency={false}
            tone={summary.overallPercentage >= 100 ? 'positive' : 'neutral'}
            subtitle="Percentage of combined target saved"
            icon={Percent}
            isLoading={isLoading}
          />
          <SummaryCard
            title="Goals Completed"
            value={summary.completedCount}
            isCurrency={false}
            tone={summary.completedCount > 0 ? 'positive' : 'neutral'}
            subtitle={`${summary.activeCount} active ${
              summary.activeCount === 1 ? 'goal' : 'goals'
            } in progress`}
            icon={summary.completedCount > 0 ? CheckCircle2 : Wallet}
            isLoading={isLoading}
          />
        </section>

        {/* Combined Progress & Filter Bar */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Overall Goal Progress
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Combined savings accumulated across all defined targets
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-center">
              {[
                { id: 'all', label: `All (${goals.length})` },
                { id: 'in_progress', label: `In Progress (${summary.activeCount})` },
                { id: 'completed', label: `Completed (${summary.completedCount})` },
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

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-slate-600 dark:text-slate-400">
                {summary.overallPercentage}% completed
              </span>
              <span className="text-slate-700 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatCurrency(summary.totalSaved, currency)}
                </strong>{' '}
                / {formatCurrency(summary.totalTarget, currency)}
              </span>
            </div>
            <div
              className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
              role="progressbar"
              aria-label="Overall savings goal progress"
              aria-valuenow={Math.round(summary.overallPercentage)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-teal-700 dark:bg-teal-500 transition-all duration-300"
                style={{ width: `${summary.overallPercentage}%` }}
              />
            </div>
          </div>
        </section>

        {/* Goals List */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Your Savings Goals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Define target amounts by category and record contributions as you save
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {[1, 2, 3].map((item) => (
                <div key={item} className="p-5 space-y-3">
                  <div className="flex justify-between">
                    <div className="h-4 w-40 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                    <div className="h-4 w-36 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full animate-pulse" />
                </div>
              ))}
            </div>
          ) : goals.length === 0 ? (
            <div className="p-10 text-center">
              <div className="w-11 h-11 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                <PiggyBank className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
                No savings goals yet
              </h3>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Set a target amount for an emergency fund, upcoming trip, or major purchase to track your percentage progress right on the dashboard.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingGoal(null);
                  setIsModalOpen(true);
                }}
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Goal</span>
              </button>
            </div>
          ) : filteredGoals.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No savings goals match this filter.
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="mt-3 text-xs font-medium text-teal-700 dark:text-teal-400 underline"
              >
                Show all goals
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredGoals.map((goal) => {
                const isCompleted = goal.status === 'completed';
                const isAlmost = goal.status === 'almost_there';
                const barColor = isCompleted
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : isAlmost
                  ? 'bg-teal-600 dark:bg-teal-400'
                  : 'bg-teal-700 dark:bg-teal-500';

                return (
                  <div key={goal.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {goal.title}
                        </h3>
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
                              Target {formatDate(goal.target_date)}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-mono-tabular text-slate-700 dark:text-slate-300">
                          <strong className="text-slate-900 dark:text-slate-100">
                            {formatCurrency(goal.saved_amount, currency)}
                          </strong>{' '}
                          / {formatCurrency(goal.target_amount, currency)}{' '}
                          <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                            ({goal.percentage}%)
                          </span>
                        </span>

                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setContributingGoal(goal)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Funds</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGoal(goal);
                              setIsModalOpen(true);
                            }}
                            aria-label={`Edit ${goal.title}`}
                            title="Edit goal"
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingGoal(goal)}
                            aria-label={`Delete ${goal.title}`}
                            title="Delete goal"
                            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div
                      className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
                      role="progressbar"
                      aria-label={`${goal.title} progress`}
                      aria-valuenow={Math.round(goal.percentage)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${goal.percentage}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-medium ${
                          isCompleted
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {isCompleted
                          ? 'Goal achieved!'
                          : `${goal.percentage}% of target funded`}
                      </span>
                      <span className="font-mono-tabular text-slate-600 dark:text-slate-400">
                        {isCompleted
                          ? '100% funded'
                          : `${formatCurrency(goal.remaining_amount, currency)} remaining`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <SavingsGoalModal
        isOpen={isModalOpen}
        initialGoal={editingGoal}
        isSubmitting={isSaving}
        onClose={() => {
          setIsModalOpen(false);
          setEditingGoal(null);
        }}
        onSubmit={handleSaveGoal}
      />

      <ContributeGoalModal
        isOpen={Boolean(contributingGoal)}
        goal={contributingGoal}
        isSubmitting={isContributing}
        onClose={() => setContributingGoal(null)}
        onSubmit={handleContribute}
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
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingGoal(null)}
      />
    </Layout>
  );
}
