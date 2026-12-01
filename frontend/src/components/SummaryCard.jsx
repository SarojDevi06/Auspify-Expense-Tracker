import { useAuth } from '../context/AuthContext.jsx';
import { formatCurrency } from '../utils/formatters.js';

export default function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'neutral',
  isCurrency = true,
  currency: currencyProp,
  isLoading = false,
}) {
  const { currency: userCurrency } = useAuth();
  const activeCurrency = currencyProp || userCurrency;

  const valueColorClass =
    tone === 'positive'
      ? 'text-emerald-700 dark:text-emerald-400'
      : tone === 'negative'
      ? 'text-red-700 dark:text-red-400'
      : 'text-slate-900 dark:text-slate-100';

  const iconWrapClass =
    tone === 'positive'
      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60'
      : tone === 'negative'
      ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/60'
      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors duration-200">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
          {title}
        </span>
        {Icon && (
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors duration-200 ${iconWrapClass}`}
          >
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <div className="h-7 w-32 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
          <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
        </div>
      ) : (
        <div className="space-y-1">
          <div
            className={`text-2xl font-semibold tracking-tight font-mono-tabular ${valueColorClass}`}
          >
            {isCurrency ? formatCurrency(value, activeCurrency) : value}
          </div>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
