import {
  Calendar,
  CreditCard,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Pencil,
  Tag,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export default function TransactionDetailsModal({
  isOpen,
  transaction = null,
  onClose,
  onEdit,
}) {
  const { currency } = useAuth();
  const [imageLoadError, setImageLoadError] = useState(false);

  useEffect(() => {
    setImageLoadError(false);
  }, [transaction?.id, transaction?.receipt_url]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !transaction) return null;

  const isIncome = transaction.type === 'income';
  const hasReceipt = Boolean(transaction.receipt_url);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-details-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-lg my-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <span
              className={`text-xs font-semibold uppercase tracking-wider ${
                isIncome
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {isIncome ? 'Income Transaction' : 'Expense Transaction'}
            </span>
            <h2
              id="tx-details-modal-title"
              className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-slate-100 break-words"
            >
              {transaction.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Amount Strip */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 px-4 py-3.5 flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              Amount
            </span>
            <span
              className={`text-2xl font-bold font-mono-tabular ${
                isIncome
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {isIncome ? '+' : '-'}
              {formatCurrency(transaction.amount, currency)}
            </span>
          </div>

          {/* Core Details Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Tag className="w-3.5 h-3.5" />
                <span>Category</span>
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {transaction.category}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <CreditCard className="w-3.5 h-3.5" />
                <span>Payment Method</span>
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {transaction.payment_method}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Calendar className="w-3.5 h-3.5" />
                <span>Date</span>
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 font-mono-tabular">
                {formatDate(transaction.date)}
              </dd>
            </div>
          </dl>

          {/* Description / Notes */}
          {transaction.description && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <FileText className="w-3.5 h-3.5" />
                <span>Notes</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-2.5 whitespace-pre-wrap">
                {transaction.description}
              </p>
            </div>
          )}

          {/* Receipt Photo Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Receipt Photo</span>
              </div>
              {hasReceipt && !imageLoadError && (
                <a
                  href={transaction.receipt_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300"
                >
                  <span>Open Full Image</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {hasReceipt ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
                {!imageLoadError ? (
                  <div className="p-2 flex items-center justify-center bg-slate-100/70 dark:bg-slate-950">
                    <img
                      src={transaction.receipt_url}
                      alt={`Receipt for ${transaction.title}`}
                      onError={() => setImageLoadError(true)}
                      className="max-h-72 w-auto rounded-lg object-contain"
                    />
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Receipt image could not be loaded from {transaction.receipt_url}.
                  </div>
                )}
                <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                  {transaction.receipt_url}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                No receipt photo attached to this transaction.
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(transaction)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Transaction</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
