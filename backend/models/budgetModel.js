import db from '../config/db.js';
import { TABLES } from '../utils/constants.js';

const upsertBudgetStmt = db.prepare(`
  INSERT INTO ${TABLES.BUDGETS} (user_id, category, monthly_limit)
  VALUES (?, ?, ?)
  ON CONFLICT (user_id, category)
  DO UPDATE SET
    monthly_limit = excluded.monthly_limit,
    updated_at = datetime('now')
`);

const getBudgetByCategoryStmt = db.prepare(`
  SELECT id, user_id, category, monthly_limit, created_at, updated_at
  FROM ${TABLES.BUDGETS}
  WHERE user_id = ? AND category = ?
`);

const getBudgetsWithSpendingStmt = db.prepare(`
  SELECT
    b.id,
    b.user_id,
    b.category,
    b.monthly_limit,
    b.created_at,
    b.updated_at,
    COALESCE(SUM(t.amount), 0) AS spent
  FROM ${TABLES.BUDGETS} b
  LEFT JOIN ${TABLES.TRANSACTIONS} t
    ON t.user_id = b.user_id
    AND t.category = b.category
    AND t.type = 'expense'
    AND substr(t.date, 1, 7) = ?
  WHERE b.user_id = ?
  GROUP BY b.id
  ORDER BY
    (COALESCE(SUM(t.amount), 0) / b.monthly_limit) DESC,
    b.category ASC
`);

const deleteBudgetByIdStmt = db.prepare(`
  DELETE FROM ${TABLES.BUDGETS}
  WHERE id = ? AND user_id = ?
`);

const getMonthlySpendingByCategoryStmt = db.prepare(`
  SELECT
    category,
    COALESCE(SUM(amount), 0) AS spent
  FROM ${TABLES.TRANSACTIONS}
  WHERE user_id = ?
    AND type = 'expense'
    AND substr(date, 1, 7) = ?
  GROUP BY category
`);

function roundTwo(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Return all user category budgets enriched with current-month spending,
 * remaining balance, usage percentage, and alert status (>= 80% warning / >= 100% exceeded).
 */
export function getUserBudgetsWithStatus(userId, monthKey = getCurrentMonthKey()) {
  const rows = getBudgetsWithSpendingStmt.all(monthKey, userId);

  return rows.map((row) => {
    const monthlyLimit = roundTwo(row.monthly_limit);
    const spent = roundTwo(row.spent);
    const remaining = roundTwo(monthlyLimit - spent);
    const percentage =
      monthlyLimit > 0 ? roundTwo((spent / monthlyLimit) * 100) : 0;

    let status = 'normal';
    if (percentage >= 100) {
      status = 'exceeded';
    } else if (percentage >= 80) {
      status = 'warning';
    }

    return {
      id: row.id,
      category: row.category,
      monthly_limit: monthlyLimit,
      spent,
      remaining,
      percentage,
      status,
      month: monthKey,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });
}

export function upsertUserBudget(userId, category, monthlyLimit) {
  upsertBudgetStmt.run(userId, category, monthlyLimit);
  return getBudgetByCategoryStmt.get(userId, category);
}

export function deleteUserBudget(id, userId) {
  return deleteBudgetByIdStmt.run(id, userId);
}

export function getMonthlyCategorySpending(
  userId,
  monthKey = getCurrentMonthKey()
) {
  const rows = getMonthlySpendingByCategoryStmt.all(userId, monthKey);
  const map = {};
  for (const row of rows) {
    map[row.category] = roundTwo(row.spent);
  }
  return map;
}
