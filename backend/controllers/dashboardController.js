import db from '../config/db.js';
import { getUserBudgetsWithStatus } from '../models/budgetModel.js';
import {
  getUserSavingsGoals,
  summarizeSavingsGoals,
} from '../models/savingsGoalModel.js';
import { DATE_REGEX } from '../utils/constants.js';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatMonthLabel(ym) {
  const [year, month] = ym.split('-');
  const idx = parseInt(month, 10) - 1;
  return `${MONTH_NAMES[idx] || month} ${year}`;
}

function roundTwo(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * Build a rolling list of the last N YYYY-MM strings ending at currentMonth.
 */
function getLastNMonths(count) {
  const now = new Date();
  const months = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    months.push(ym);
  }
  return months;
}

/**
 * GET /api/dashboard/summary
 * Return real-time overall summary cards, monthly overview, recent transactions,
 * and chart datasets strictly scoped to the logged-in user.
 */
export function getDashboardSummary(req, res, next) {
  try {
    const userId = req.user.id;
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const previousMonth = `${prevDate.getFullYear()}-${String(
      prevDate.getMonth() + 1
    ).padStart(2, '0')}`;

    const totals = db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpenses,
          COUNT(*) AS transactionCount
        FROM transactions
        WHERE user_id = ?`
      )
      .get(userId);

    const totalIncome = roundTwo(totals?.totalIncome);
    const totalExpenses = roundTwo(totals?.totalExpenses);
    const totalBalance = roundTwo(totalIncome - totalExpenses);
    const savings = totalBalance;
    const savingsRate =
      totalIncome > 0 ? roundTwo((savings / totalIncome) * 100) : 0;

    const currentMonthStats = db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense,
          COUNT(*) AS count
        FROM transactions
        WHERE user_id = ? AND substr(date, 1, 7) = ?`
      )
      .get(userId, currentMonth);

    const previousMonthStats = db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
        FROM transactions
        WHERE user_id = ? AND substr(date, 1, 7) = ?`
      )
      .get(userId, previousMonth);

    const recentTransactions = db
      .prepare(
        `SELECT id, title, amount, type, category, date, payment_method, description, receipt_url, created_at, updated_at
         FROM transactions
         WHERE user_id = ?
         ORDER BY date DESC, id DESC
         LIMIT 8`
      )
      .all(userId);

    const last6Months = getLastNMonths(6);
    const monthlyRows = db
      .prepare(
        `SELECT
          substr(date, 1, 7) AS month,
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
        FROM transactions
        WHERE user_id = ? AND substr(date, 1, 7) >= ?
        GROUP BY substr(date, 1, 7)
        ORDER BY month ASC`
      )
      .all(userId, last6Months[0]);

    const monthMap = new Map(monthlyRows.map((row) => [row.month, row]));
    const monthlySeries = last6Months.map((ym) => {
      const row = monthMap.get(ym);
      const income = roundTwo(row?.income);
      const expense = roundTwo(row?.expense);
      return {
        month: ym,
        label: formatMonthLabel(ym),
        income,
        expense,
        savings: roundTwo(income - expense),
      };
    });

    const expenseCategories = db
      .prepare(
        `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
         FROM transactions
         WHERE user_id = ? AND type = 'expense'
         GROUP BY category
         ORDER BY total DESC`
      )
      .all(userId);

    const expenseByCategory = expenseCategories.map((item) => ({
      category: item.category,
      total: roundTwo(item.total),
      count: item.count,
      percentage:
        totalExpenses > 0 ? roundTwo((item.total / totalExpenses) * 100) : 0,
    }));

    const incomeCategories = db
      .prepare(
        `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
         FROM transactions
         WHERE user_id = ? AND type = 'income'
         GROUP BY category
         ORDER BY total DESC`
      )
      .all(userId);

    const incomeByCategory = incomeCategories.map((item) => ({
      category: item.category,
      total: roundTwo(item.total),
      count: item.count,
      percentage:
        totalIncome > 0 ? roundTwo((item.total / totalIncome) * 100) : 0,
    }));

    const budgets = getUserBudgetsWithStatus(userId, currentMonth);
    const budgetAlerts = budgets.filter((item) => item.percentage >= 80);
    const savingsGoals = getUserSavingsGoals(userId);
    const savingsGoalSummary = summarizeSavingsGoals(savingsGoals);

    return res.status(200).json({
      success: true,
      summary: {
        totalBalance,
        totalIncome,
        totalExpenses,
        savings,
        savingsRate,
        transactionCount: totals?.transactionCount || 0,
        currentMonth: {
          month: currentMonth,
          label: formatMonthLabel(currentMonth),
          income: roundTwo(currentMonthStats?.income),
          expense: roundTwo(currentMonthStats?.expense),
          savings: roundTwo(
            (currentMonthStats?.income || 0) - (currentMonthStats?.expense || 0)
          ),
          count: currentMonthStats?.count || 0,
        },
        previousMonth: {
          month: previousMonth,
          label: formatMonthLabel(previousMonth),
          income: roundTwo(previousMonthStats?.income),
          expense: roundTwo(previousMonthStats?.expense),
        },
      },
      recentTransactions,
      monthlySeries,
      expenseByCategory,
      incomeByCategory,
      budgets,
      budgetAlerts,
      savingsGoals,
      savingsGoalSummary,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/dashboard/reports
 * Return database-driven financial reports filtered by period (monthly/yearly/custom),
 * year, month, or date range.
 */
export function getFinancialReports(req, res, next) {
  try {
    const userId = req.user.id;
    const now = new Date();
    const currentYear = String(now.getFullYear());
    const currentMonthNum = String(now.getMonth() + 1).padStart(2, '0');

    const period =
      req.query.period === 'yearly' || req.query.period === 'custom'
        ? req.query.period
        : 'monthly';

    const year = /^\d{4}$/.test(String(req.query.year || ''))
      ? String(req.query.year)
      : currentYear;
    const month = /^(0[1-9]|1[0-2])$/.test(String(req.query.month || ''))
      ? String(req.query.month)
      : currentMonthNum;

    const startDate =
      typeof req.query.startDate === 'string' &&
      DATE_REGEX.test(req.query.startDate.trim())
        ? req.query.startDate.trim()
        : '';
    const endDate =
      typeof req.query.endDate === 'string' &&
      DATE_REGEX.test(req.query.endDate.trim())
        ? req.query.endDate.trim()
        : '';

    const typeFilter =
      req.query.type === 'income' || req.query.type === 'expense'
        ? req.query.type
        : '';
    const categoryFilter =
      typeof req.query.category === 'string' &&
      req.query.category.trim() !== '' &&
      req.query.category.trim().toLowerCase() !== 'all'
        ? req.query.category.trim()
        : '';

    const conditions = ['user_id = ?'];
    const params = [userId];

    if (period === 'custom') {
      if (startDate) {
        conditions.push('date >= ?');
        params.push(startDate);
      }
      if (endDate) {
        conditions.push('date <= ?');
        params.push(endDate);
      }
    } else if (period === 'yearly') {
      conditions.push('substr(date, 1, 4) = ?');
      params.push(year);
    } else {
      conditions.push('substr(date, 1, 7) = ?');
      params.push(`${year}-${month}`);
    }

    if (typeFilter) {
      conditions.push('type = ?');
      params.push(typeFilter);
    }

    if (categoryFilter) {
      conditions.push('category = ?');
      params.push(categoryFilter);
    }

    const whereClause = conditions.join(' AND ');

    const totals = db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpenses,
          COALESCE(SUM(CASE WHEN type = 'income' THEN 1 ELSE 0 END), 0) AS incomeCount,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN 1 ELSE 0 END), 0) AS expenseCount
        FROM transactions
        WHERE ${whereClause}`
      )
      .get(...params);

    const totalIncome = roundTwo(totals?.totalIncome);
    const totalExpenses = roundTwo(totals?.totalExpenses);
    const netSavings = roundTwo(totalIncome - totalExpenses);
    const savingsRate =
      totalIncome > 0 ? roundTwo((netSavings / totalIncome) * 100) : 0;

    // Category-wise Expense Report
    const expenseCatRows = db
      .prepare(
        `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
         FROM transactions
         WHERE ${whereClause} AND type = 'expense'
         GROUP BY category
         ORDER BY total DESC`
      )
      .all(...params);

    const categoryExpenseReport = expenseCatRows.map((row) => ({
      category: row.category,
      total: roundTwo(row.total),
      count: row.count,
      percentage:
        totalExpenses > 0 ? roundTwo((row.total / totalExpenses) * 100) : 0,
    }));

    // Category-wise Income Report
    const incomeCatRows = db
      .prepare(
        `SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
         FROM transactions
         WHERE ${whereClause} AND type = 'income'
         GROUP BY category
         ORDER BY total DESC`
      )
      .all(...params);

    const categoryIncomeReport = incomeCatRows.map((row) => ({
      category: row.category,
      total: roundTwo(row.total),
      count: row.count,
      percentage:
        totalIncome > 0 ? roundTwo((row.total / totalIncome) * 100) : 0,
    }));

    // Monthly Income & Expense Comparison + Trend Series
    let comparisonSeries = [];

    if (period === 'yearly') {
      const rows = db
        .prepare(
          `SELECT
            substr(date, 1, 7) AS ym,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
          FROM transactions
          WHERE ${whereClause}
          GROUP BY substr(date, 1, 7)
          ORDER BY ym ASC`
        )
        .all(...params);

      const map = new Map(rows.map((r) => [r.ym, r]));
      comparisonSeries = MONTH_NAMES.map((name, idx) => {
        const ym = `${year}-${String(idx + 1).padStart(2, '0')}`;
        const row = map.get(ym);
        const income = roundTwo(row?.income);
        const expense = roundTwo(row?.expense);
        return {
          key: ym,
          label: name,
          income,
          expense,
          savings: roundTwo(income - expense),
        };
      });
    } else if (period === 'monthly') {
      // Group by day of selected month for daily cashflow trend + monthly breakdown
      const rows = db
        .prepare(
          `SELECT
            date,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
          FROM transactions
          WHERE ${whereClause}
          GROUP BY date
          ORDER BY date ASC`
        )
        .all(...params);

      comparisonSeries = rows.map((row) => {
        const income = roundTwo(row.income);
        const expense = roundTwo(row.expense);
        return {
          key: row.date,
          label: row.date.slice(5),
          income,
          expense,
          savings: roundTwo(income - expense),
        };
      });
    } else {
      // Custom range: group by YYYY-MM
      const rows = db
        .prepare(
          `SELECT
            substr(date, 1, 7) AS ym,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
          FROM transactions
          WHERE ${whereClause}
          GROUP BY substr(date, 1, 7)
          ORDER BY ym ASC`
        )
        .all(...params);

      comparisonSeries = rows.map((row) => {
        const income = roundTwo(row.income);
        const expense = roundTwo(row.expense);
        return {
          key: row.ym,
          label: formatMonthLabel(row.ym),
          income,
          expense,
          savings: roundTwo(income - expense),
        };
      });
    }

    // Monthly Breakdown Table (custom range months or selected year filtered by type/category)
    const monthlyConditions = ['user_id = ?'];
    const monthlyParams = [userId];
    if (period === 'custom') {
      if (startDate) {
        monthlyConditions.push('date >= ?');
        monthlyParams.push(startDate);
      }
      if (endDate) {
        monthlyConditions.push('date <= ?');
        monthlyParams.push(endDate);
      }
    } else {
      monthlyConditions.push('substr(date, 1, 4) = ?');
      monthlyParams.push(year);
    }
    if (typeFilter) {
      monthlyConditions.push('type = ?');
      monthlyParams.push(typeFilter);
    }
    if (categoryFilter) {
      monthlyConditions.push('category = ?');
      monthlyParams.push(categoryFilter);
    }

    const yearMonthlyRows = db
      .prepare(
        `SELECT
          substr(date, 1, 7) AS ym,
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense,
          COUNT(*) AS count
        FROM transactions
        WHERE ${monthlyConditions.join(' AND ')}
        GROUP BY substr(date, 1, 7)
        ORDER BY ym DESC`
      )
      .all(...monthlyParams);

    const monthlyBreakdown = yearMonthlyRows.map((row) => {
      const income = roundTwo(row.income);
      const expense = roundTwo(row.expense);
      return {
        month: row.ym,
        label: formatMonthLabel(row.ym),
        income,
        expense,
        savings: roundTwo(income - expense),
        count: row.count,
      };
    });

    // Distinct years available for this user
    const yearRows = db
      .prepare(
        `SELECT DISTINCT substr(date, 1, 4) AS year
         FROM transactions
         WHERE user_id = ?
         ORDER BY year DESC`
      )
      .all(userId);

    const yearSet = new Set([currentYear, ...yearRows.map((r) => r.year)]);
    const availableYears = Array.from(yearSet).sort((a, b) => b.localeCompare(a));

    return res.status(200).json({
      success: true,
      filters: {
        period,
        year,
        month,
        startDate,
        endDate,
        type: typeFilter || 'all',
        category: categoryFilter || 'all',
      },
      summary: {
        totalIncome,
        totalExpenses,
        netSavings,
        savingsRate,
        incomeCount: totals?.incomeCount || 0,
        expenseCount: totals?.expenseCount || 0,
      },
      categoryExpenseReport,
      categoryIncomeReport,
      comparisonSeries,
      monthlyBreakdown,
      availableYears,
    });
  } catch (error) {
    next(error);
  }
}
