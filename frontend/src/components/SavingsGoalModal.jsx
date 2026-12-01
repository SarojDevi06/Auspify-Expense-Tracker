import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getCurrencySymbol,
  SAVINGS_GOAL_CATEGORIES,
} from '../utils/formatters.js';

export default function SavingsGoalModal({
  isOpen,
  initialGoal = null,
  isSubmitting = false,
  onClose,
  onSubmit,
}) {
  const { currency } = useAuth();
  const currencySymbol = getCurrencySymbol(currency);
  const isEditing = Boolean(initialGoal?.id);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(SAVINGS_GOAL_CATEGORIES[0]);
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialGoal) {
      setTitle(initialGoal.title || initialGoal.category || '');
      setCategory(initialGoal.category || SAVINGS_GOAL_CATEGORIES[0]);
      setTargetAmount(
        initialGoal.target_amount !== undefined
          ? String(initialGoal.target_amount)
          : ''
      );
      setSavedAmount(
        initialGoal.saved_amount !== undefined
          ? String(initialGoal.saved_amount)
          : '0'
      );
      setTargetDate(initialGoal.target_date || '');
    } else {
      setTitle('');
      setCategory(SAVINGS_GOAL_CATEGORIES[0]);
      setTargetAmount('');
      setSavedAmount('0');
      setTargetDate('');
    }
    setFormError('');
  }, [isOpen, initialGoal]);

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

    const numericTarget = Number(targetAmount);
    const numericSaved = savedAmount === '' ? 0 : Number(savedAmount);
    const trimmedTitle = title.trim() || category;

    if (!category) {
      setFormError('Please select a goal category.');
      return;
    }

    if (!Number.isFinite(numericTarget) || numericTarget <= 0) {
      setFormError('Target amount must be greater than 0.');
      return;
    }

    if (!Number.isFinite(numericSaved) || numericSaved < 0) {
      setFormError('Current saved amount cannot be negative.');
      return;
    }

    try {
      await onSubmit({
        title: trimmedTitle,
        category,
        target_amount: Math.round(numericTarget * 100) / 100,
        saved_amount: Math.round(numericSaved * 100) / 100,
        target_date: targetDate.trim(),
      });
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to save savings goal.'
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="savings-goal-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-lg">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="savings-goal-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {isEditing ? 'Edit Savings Goal' : 'Create Savings Goal'}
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
              htmlFor="goal-category"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Category
            </label>
            <select
              id="goal-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
            >
              {SAVINGS_GOAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="goal-title"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Goal Name
            </label>
            <input
              id="goal-title"
              type="text"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g., ${category} Reserve`}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="goal-target"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Target Amount ({currencySymbol})
              </label>
              <input
                id="goal-target"
                type="number"
                required
                min="1"
                step="0.01"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="5000.00"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="goal-saved"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Current Saved ({currencySymbol})
              </label>
              <input
                id="goal-saved"
                type="number"
                min="0"
                step="0.01"
                value={savedAmount}
                onChange={(e) => setSavedAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-date"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Target Date <span className="text-xs font-normal text-slate-500 dark:text-slate-400">(optional)</span>
            </label>
            <input
              id="goal-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono-tabular dark:[color-scheme:dark] focus:border-teal-700 dark:focus:border-teal-500 focus:outline-none"
            />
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
              {isSubmitting
                ? 'Saving...'
                : isEditing
                ? 'Update Goal'
                : 'Save Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
