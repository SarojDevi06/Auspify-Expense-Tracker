import {
  deleteUserBudget,
  getCurrentMonthKey,
  getMonthlyCategorySpending,
  getUserBudgetsWithStatus,
  upsertUserBudget,
} from '../models/budgetModel.js';
import { EXPENSE_CATEGORIES } from '../utils/constants.js';

/**
 * GET /api/budgets
 * Fetch all monthly category budgets for the authenticated user with current-month spending.
 */
export function getBudgets(req, res, next) {
  try {
    const month =
      typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
        ? req.query.month
        : getCurrentMonthKey();

    const budgets = getUserBudgetsWithStatus(req.user.id, month);
    const alerts = budgets.filter((item) => item.percentage >= 80);
    const categorySpending = getMonthlyCategorySpending(req.user.id, month);

    return res.status(200).json({
      success: true,
      month,
      budgets,
      alerts,
      categorySpending,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/budgets (and POST /api/budgets)
 * Create or update a monthly spending limit for a specific expense category.
 */
export function saveBudget(req, res, next) {
  try {
    const category =
      typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const month =
      typeof req.body?.month === 'string' && /^\d{4}-\d{2}$/.test(req.body.month)
        ? req.body.month
        : getCurrentMonthKey();
    const rawLimit = req.body?.monthly_limit;
    const monthlyLimit =
      typeof rawLimit === 'number'
        ? rawLimit
        : typeof rawLimit === 'string' && rawLimit.trim() !== ''
        ? Number(rawLimit)
        : NaN;

    if (!category || !EXPENSE_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid expense category.',
      });
    }

    if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Monthly budget limit must be a positive number greater than 0.',
      });
    }

    if (monthlyLimit > 1000000000) {
      return res.status(400).json({
        success: false,
        message: 'Monthly budget limit exceeds the maximum allowed amount.',
      });
    }

    const roundedLimit = Math.round(monthlyLimit * 100) / 100;
    upsertUserBudget(req.user.id, category, roundedLimit);

    const budgets = getUserBudgetsWithStatus(req.user.id, month);
    const saved = budgets.find((item) => item.category === category);

    return res.status(200).json({
      success: true,
      message: `Monthly budget for ${category} saved.`,
      budget: saved,
      budgets,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/budgets/:id
 * Remove a category budget owned by the authenticated user.
 */
export function deleteBudget(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid budget ID.',
      });
    }

    const result = deleteUserBudget(id, req.user.id);
    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: 'Budget setting not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Category budget removed.',
    });
  } catch (error) {
    next(error);
  }
}
