import { Camera, Eye, Pencil, Receipt, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export default function TransactionTable({
  transactions = [],
  isLoading = false,
  showTypeColumn = true,
  emptyTitle = 'No transactions found',
  emptyMessage = 'Add a record or adjust your search and filters to see transactions here.',
  emptyActionLabel,
  onEmptyAction,
  onView,
  onEdit,
  onDelete,
}) {
  const { currency } = useAuth();
  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors duration-200">
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {[1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="px-5 py-4 flex items-center justify-between gap-4"
            >
              <div className="space-y-2 flex-1">
                <div className="h-4 w-48 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                <div className="h-3 w-32 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
              </div>
              <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!transactions || transactions.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center transition-colors duration-200">
        <div className="w-11 h-11 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
          <Receipt className="w-5 h-5" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
          {emptyTitle}
        </h3>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {emptyMessage}
        </p>
        {emptyActionLabel && onEmptyAction && (
          <button
            type="button"
            onClick={onEmptyAction}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
          >
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors duration-200">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tracking-wide">
                Transaction
              </th>
              {showTypeColumn && (
                <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tracking-wide">
                  Type
                </th>
              )}
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tracking-wide">
                Category
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tracking-wide">
                Payment Method
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tracking-wide">
                Date
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tracking-wide text-right">
                Amount
              </th>
              {(onView || onEdit || onDelete) && (
                <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tracking-wide text-right">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
            {transactions.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <tr
                  key={tx.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="px-5 py-3.5 align-middle">
                    <div className="flex items-center gap-2">
                      {onView ? (
                        <button
                          type="button"
                          onClick={() => onView(tx)}
                          className="text-sm font-medium text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-400 text-left transition-colors"
                        >
                          {tx.title}
                        </button>
                      ) : (
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {tx.title}
                        </div>
                      )}
                      {tx.receipt_url && (
                        <span
                          title="Receipt photo attached"
                          aria-label="Receipt photo attached"
                          className="text-teal-700 dark:text-teal-400 shrink-0"
                        >
                          <Camera className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    {tx.description && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1 max-w-xs">
                        {tx.description}
                      </div>
                    )}
                  </td>

                  {showTypeColumn && (
                    <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          isIncome
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {isIncome ? 'Income' : 'Expense'}
                      </span>
                    </td>
                  )}

                  <td className="px-4 py-3.5 align-middle text-sm text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {tx.category}
                  </td>

                  <td className="px-4 py-3.5 align-middle text-sm text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {tx.payment_method}
                  </td>

                  <td className="px-4 py-3.5 align-middle text-sm text-slate-600 dark:text-slate-400 font-mono-tabular whitespace-nowrap">
                    {formatDate(tx.date)}
                  </td>

                  <td
                    className={`px-4 py-3.5 align-middle text-sm font-semibold text-right font-mono-tabular whitespace-nowrap ${
                      isIncome
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatCurrency(tx.amount, currency)}
                  </td>

                  {(onView || onEdit || onDelete) && (
                    <td className="px-5 py-3.5 align-middle text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {onView && (
                          <button
                            type="button"
                            onClick={() => onView(tx)}
                            aria-label={`View details for ${tx.title}`}
                            title="View transaction details"
                            className="p-2 text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        {onEdit && (
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            aria-label={`Edit ${tx.title}`}
                            title="Edit transaction"
                            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {onDelete && (
                          <button
                            type="button"
                            onClick={() => onDelete(tx)}
                            aria-label={`Delete ${tx.title}`}
                            title="Delete transaction"
                            className="p-2 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
