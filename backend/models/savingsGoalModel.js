import db from '../config/db.js';
import { TABLES } from '../utils/constants.js';

const getGoalsByUserStmt = db.prepare(`
  SELECT
    id,
    user_id,
    title,
    category,
    target_amount,
    saved_amount,
    target_date,
    created_at,
    updated_at
  FROM ${TABLES.SAVINGS_GOALS}
  WHERE user_id = ?
  ORDER BY
    CASE WHEN saved_amount >= target_amount THEN 1 ELSE 0 END ASC,
    (saved_amount / target_amount) DESC,
    id DESC
`);

const getGoalByIdStmt = db.prepare(`
  SELECT
    id,
    user_id,
    title,
    category,
    target_amount,
    saved_amount,
    target_date,
    created_at,
    updated_at
  FROM ${TABLES.SAVINGS_GOALS}
  WHERE id = ? AND user_id = ?
`);

const insertGoalStmt = db.prepare(`
  INSERT INTO ${TABLES.SAVINGS_GOALS} (
    user_id,
    title,
    category,
    target_amount,
    saved_amount,
    target_date
  )
  VALUES (?, ?, ?, ?, ?, ?)
`);

const updateGoalStmt = db.prepare(`
  UPDATE ${TABLES.SAVINGS_GOALS}
  SET
    title = ?,
    category = ?,
    target_amount = ?,
    saved_amount = ?,
    target_date = ?,
    updated_at = datetime('now')
  WHERE id = ? AND user_id = ?
`);

const contributeGoalStmt = db.prepare(`
  UPDATE ${TABLES.SAVINGS_GOALS}
  SET
    saved_amount = ROUND(MAX(0, saved_amount + ?), 2),
    updated_at = datetime('now')
  WHERE id = ? AND user_id = ?
`);

const deleteGoalStmt = db.prepare(`
  DELETE FROM ${TABLES.SAVINGS_GOALS}
  WHERE id = ? AND user_id = ?
`);

function roundTwo(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function formatSavingsGoal(row) {
  if (!row) return null;
  const targetAmount = roundTwo(row.target_amount);
  const savedAmount = roundTwo(row.saved_amount);
  const remainingAmount = roundTwo(Math.max(0, targetAmount - savedAmount));
  const rawPercentage =
    targetAmount > 0 ? roundTwo((savedAmount / targetAmount) * 100) : 0;
  const percentage = Math.min(100, Math.max(0, rawPercentage));

  let status = 'in_progress';
  if (rawPercentage >= 100) {
    status = 'completed';
  } else if (rawPercentage >= 75) {
    status = 'almost_there';
  }

  return {
    id: row.id,
    title: row.title,
    category: row.category,
    target_amount: targetAmount,
    saved_amount: savedAmount,
    remaining_amount: remainingAmount,
    percentage,
    raw_percentage: rawPercentage,
    status,
    target_date: row.target_date || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function getUserSavingsGoals(userId) {
  const rows = getGoalsByUserStmt.all(userId);
  return rows.map(formatSavingsGoal);
}

export function summarizeSavingsGoals(goals = []) {
  const totalGoals = goals.length;
  const completedCount = goals.filter((g) => g.status === 'completed').length;
  const totalTarget = roundTwo(
    goals.reduce((sum, g) => sum + Number(g.target_amount || 0), 0)
  );
  const totalSaved = roundTwo(
    goals.reduce((sum, g) => sum + Number(g.saved_amount || 0), 0)
  );
  const overallPercentage =
    totalTarget > 0
      ? Math.min(100, roundTwo((totalSaved / totalTarget) * 100))
      : 0;

  return {
    totalGoals,
    completedCount,
    activeCount: Math.max(0, totalGoals - completedCount),
    totalTarget,
    totalSaved,
    totalRemaining: roundTwo(Math.max(0, totalTarget - totalSaved)),
    overallPercentage,
  };
}

export function getUserSavingsGoalById(id, userId) {
  return formatSavingsGoal(getGoalByIdStmt.get(id, userId));
}

export function createUserSavingsGoal(
  userId,
  { title, category, target_amount, saved_amount, target_date }
) {
  const result = insertGoalStmt.run(
    userId,
    title,
    category,
    target_amount,
    saved_amount,
    target_date || ''
  );
  return getUserSavingsGoalById(result.lastInsertRowid, userId);
}

export function updateUserSavingsGoal(
  id,
  userId,
  { title, category, target_amount, saved_amount, target_date }
) {
  const result = updateGoalStmt.run(
    title,
    category,
    target_amount,
    saved_amount,
    target_date || '',
    id,
    userId
  );
  if (result.changes === 0) return null;
  return getUserSavingsGoalById(id, userId);
}

export function contributeToUserSavingsGoal(id, userId, amount) {
  const result = contributeGoalStmt.run(amount, id, userId);
  if (result.changes === 0) return null;
  return getUserSavingsGoalById(id, userId);
}

export function deleteUserSavingsGoal(id, userId) {
  return deleteGoalStmt.run(id, userId);
}
