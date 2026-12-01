import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Line, Pie } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { formatCurrency, formatCurrencyAxis } from '../utils/formatters.js';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

const CATEGORY_COLORS = [
  '#0F766E',
  '#0284C7',
  '#D97706',
  '#DC2626',
  '#4F46E5',
  '#059669',
  '#7C3AED',
  '#DB2777',
  '#475569',
  '#EA580C',
];

const DARK_CATEGORY_COLORS = [
  '#14B8A6',
  '#38BDF8',
  '#FBBF24',
  '#F87171',
  '#818CF8',
  '#34D399',
  '#A78BFA',
  '#F472B6',
  '#94A3B8',
  '#FB923C',
];

const commonFont = {
  family: "'DM Sans', system-ui, sans-serif",
  size: 12,
};

function getChartThemeTokens(isDark) {
  return {
    legendColor: isDark ? '#CBD5E1' : '#334155',
    tickColor: isDark ? '#94A3B8' : '#64748B',
    gridColor: isDark ? 'rgba(148, 163, 184, 0.14)' : '#F1F5F9',
    tooltipBg: isDark ? '#020617' : '#0F172A',
    tooltipBorder: isDark ? '#334155' : '#0F172A',
    pieBorder: isDark ? '#0F172A' : '#FFFFFF',
    incomeColor: isDark ? '#22C55E' : '#16A34A',
    expenseColor: isDark ? '#F87171' : '#DC2626',
    savingsColor: isDark ? '#2DD4BF' : '#0F766E',
    savingsFill: isDark
      ? 'rgba(45, 212, 191, 0.14)'
      : 'rgba(15, 118, 110, 0.1)',
  };
}

export function IncomeExpenseBarChart({ data = [], emptyMessage = 'No income or expense data available for this period.' }) {
  const { currency } = useAuth();
  const { isDark } = useTheme();
  const tokens = getChartThemeTokens(isDark);
  const hasValues = data.some((d) => d.income > 0 || d.expense > 0);

  if (!data.length || !hasValues) {
    return (
      <div className="h-72 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 text-center px-4">
        {emptyMessage}
      </div>
    );
  }

  const chartData = {
    labels: data.map((item) => item.label),
    datasets: [
      {
        label: 'Income',
        data: data.map((item) => item.income),
        backgroundColor: tokens.incomeColor,
        borderRadius: 6,
        maxBarThickness: 28,
      },
      {
        label: 'Expenses',
        data: data.map((item) => item.expense),
        backgroundColor: tokens.expenseColor,
        borderRadius: 6,
        maxBarThickness: 28,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 250 },
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: {
          usePointStyle: true,
          boxWidth: 8,
          color: tokens.legendColor,
          font: commonFont,
        },
      },
      tooltip: {
        backgroundColor: tokens.tooltipBg,
        borderColor: tokens.tooltipBorder,
        borderWidth: isDark ? 1 : 0,
        padding: 10,
        callbacks: {
          label(context) {
            return `${context.dataset.label}: ${formatCurrency(context.raw, currency)}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: tokens.tickColor, font: commonFont },
      },
      y: {
        beginAtZero: true,
        grid: { color: tokens.gridColor },
        ticks: {
          color: tokens.tickColor,
          font: commonFont,
          callback(value) {
            return formatCurrencyAxis(value, currency);
          },
        },
      },
    },
  };

  return (
    <div className="h-72 w-full">
      <Bar data={chartData} options={options} />
    </div>
  );
}

export function ExpenseCategoryPieChart({
  data = [],
  emptyMessage = 'No expense records available to break down by category.',
}) {
  const { currency } = useAuth();
  const { isDark } = useTheme();
  const tokens = getChartThemeTokens(isDark);
  const palette = isDark ? DARK_CATEGORY_COLORS : CATEGORY_COLORS;

  if (!data.length) {
    return (
      <div className="h-72 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 text-center px-4">
        {emptyMessage}
      </div>
    );
  }

  const chartData = {
    labels: data.map((item) => item.category),
    datasets: [
      {
        data: data.map((item) => item.total),
        backgroundColor: data.map((_, idx) => palette[idx % palette.length]),
        borderColor: tokens.pieBorder,
        borderWidth: 2,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 250 },
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          usePointStyle: true,
          boxWidth: 8,
          padding: 14,
          color: tokens.legendColor,
          font: commonFont,
        },
      },
      tooltip: {
        backgroundColor: tokens.tooltipBg,
        borderColor: tokens.tooltipBorder,
        borderWidth: isDark ? 1 : 0,
        padding: 10,
        callbacks: {
          label(context) {
            const item = data[context.dataIndex];
            const pct = item ? ` (${item.percentage}%)` : '';
            return `${context.label}: ${formatCurrency(context.raw, currency)}${pct}`;
          },
        },
      },
    },
  };

  return (
    <div className="h-72 w-full">
      <Pie data={chartData} options={options} />
    </div>
  );
}

export function FinancialTrendLineChart({
  data = [],
  emptyMessage = 'Add transactions in this period to view financial trends.',
}) {
  const { currency } = useAuth();
  const { isDark } = useTheme();
  const tokens = getChartThemeTokens(isDark);

  const hasValues = data.some(
    (d) => d.income > 0 || d.expense > 0 || d.savings !== 0
  );

  if (!data.length || !hasValues) {
    return (
      <div className="h-72 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 text-center px-4">
        {emptyMessage}
      </div>
    );
  }

  const chartData = {
    labels: data.map((item) => item.label),
    datasets: [
      {
        label: 'Income',
        data: data.map((item) => item.income),
        borderColor: tokens.incomeColor,
        backgroundColor: 'rgba(22, 163, 74, 0.08)',
        tension: 0.28,
        fill: false,
        pointRadius: 3,
      },
      {
        label: 'Expenses',
        data: data.map((item) => item.expense),
        borderColor: tokens.expenseColor,
        backgroundColor: 'rgba(220, 38, 38, 0.08)',
        tension: 0.28,
        fill: false,
        pointRadius: 3,
      },
      {
        label: 'Net Savings',
        data: data.map((item) => item.savings),
        borderColor: tokens.savingsColor,
        backgroundColor: tokens.savingsFill,
        tension: 0.28,
        fill: true,
        pointRadius: 3,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 250 },
    plugins: {
      legend: {
        position: 'top',
        align: 'end',
        labels: {
          usePointStyle: true,
          boxWidth: 8,
          color: tokens.legendColor,
          font: commonFont,
        },
      },
      tooltip: {
        backgroundColor: tokens.tooltipBg,
        borderColor: tokens.tooltipBorder,
        borderWidth: isDark ? 1 : 0,
        padding: 10,
        callbacks: {
          label(context) {
            return `${context.dataset.label}: ${formatCurrency(context.raw, currency)}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: tokens.tickColor, font: commonFont },
      },
      y: {
        grid: { color: tokens.gridColor },
        ticks: {
          color: tokens.tickColor,
          font: commonFont,
          callback(value) {
            return formatCurrencyAxis(value, currency);
          },
        },
      },
    },
  };

  return (
    <div className="h-72 w-full">
      <Line data={chartData} options={options} />
    </div>
  );
}
