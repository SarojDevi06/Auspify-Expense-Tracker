import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { EXPENSE_CATEGORIES, getCurrencySymbol } from '../utils/formatters.js';

export default function BudgetModal({
  isOpen,
  initialBudget = null,
  isSubmitting = false,
  onClose,
  onSubmit,
}) {
  const { currency } = useAuth();
  const currencySymbol = getCurrencySymbol(currency);
  const isEditing = Boolean(
    initialBudget?.id || initialBudget?.monthly_limit !== undefined
  );
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialBudget) {
      setCategory(initialBudget.category || EXPENSE_CATEGORIES[0]);
      setMonthlyLimit(
        initialBudget.monthly_limit !== undefined
          ? String(initialBudget.monthly_limit)
          : ''
      );
    } else {
      setCategory(EXPENSE_CATEGORIES[0]);
      setMonthlyLimit('');
    }
    setFormError('');
  }, [isOpen, initialBudget]);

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

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    const numericLimit = Number(monthlyLimit);
    if (!category) {
      setFormError('Please select an expense category.');
      return;
    }

    if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
      setFormError('Monthly budget limit must be greater than 0.');
      return;
    }

    try {
      await onSubmit({
        category,
        monthly_limit: Math.round(numericLimit * 100) / 100,
      });
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to save budget limit.'
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="budget-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {isEditing ? `Edit ${category} Budget` : 'Set Monthly Category Budget'}
          </h2>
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

          <div>
            <label
              htmlFor="budget-category"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Expense Category
            </label>
            <select
              id="budget-category"
              value={category}
              disabled={isEditing}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none disabled:bg-slate-50 dark:disabled:bg-slate-800 disabled:text-slate-600 dark:disabled:text-slate-400"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="budget-limit"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Monthly Spending Limit ({currencySymbol})
            </label>
            <input
              id="budget-limit"
              type="number"
              required
              min="1"
              step="0.01"
              value={monthlyLimit}
              onChange={(e) => setMonthlyLimit(e.target.value)}
              placeholder="e.g., 500.00"
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              You will see an alert on the Dashboard once monthly spending reaches 80% of this limit.
            </p>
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
              {isSubmitting ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
