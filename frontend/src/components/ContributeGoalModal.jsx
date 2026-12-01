import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCurrency, getCurrencySymbol } from '../utils/formatters.js';

export default function ContributeGoalModal({
  isOpen,
  goal = null,
  isSubmitting = false,
  onClose,
  onSubmit,
}) {
  const { currency } = useAuth();
  const currencySymbol = getCurrencySymbol(currency);

  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setAmount('');
    setFormError('');
  }, [isOpen, goal]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !goal) return null;

  const numericContribution = Number(amount);
  const projectedSaved =
    Number(goal.saved_amount || 0) +
    (Number.isFinite(numericContribution) && numericContribution > 0
      ? numericContribution
      : 0);
  const projectedPercent =
    goal.target_amount > 0
      ? Math.min(
          100,
          Math.round((projectedSaved / goal.target_amount) * 1000) / 10
        )
      : 0;

  const presets = [50, 100, 250];

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    if (!Number.isFinite(numericContribution) || numericContribution <= 0) {
      setFormError('Contribution amount must be greater than 0.');
      return;
    }

    try {
      await onSubmit(goal.id, Math.round(numericContribution * 100) / 100);
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to add funds to savings goal.'
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contribute-goal-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="contribute-goal-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Add Savings Contribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {goal.title} · {goal.category}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 px-3.5 py-2.5 text-sm text-red-800 dark:text-red-200"
            >
              {formError}
            </div>
          )}

          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                Projected Progress
              </span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                {formatCurrency(projectedSaved, currency)} /{' '}
                {formatCurrency(goal.target_amount, currency)} ({projectedPercent}%)
              </span>
            </div>
            <div className="h-2 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                style={{ width: `${projectedPercent}%` }}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="contribute-amount"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Contribution Amount ({currencySymbol})
            </label>
            <input
              id="contribute-amount"
              type="number"
              required
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g., 100.00"
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className="px-2.5 py-1.5 text-xs font-medium font-mono-tabular text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                +{formatCurrency(preset, currency)}
              </button>
            ))}
            {goal.remaining_amount > 0 && (
              <button
                type="button"
                onClick={() => setAmount(String(goal.remaining_amount))}
                className="px-2.5 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 hover:bg-teal-100 dark:hover:bg-teal-900/50 rounded-lg transition-colors"
              >
                Complete Remaining ({formatCurrency(goal.remaining_amount, currency)})
              </button>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isSubmitting ? 'Adding...' : 'Add Funds'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
