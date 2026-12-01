import {
  contributeToUserSavingsGoal,
  createUserSavingsGoal,
  deleteUserSavingsGoal,
  getUserSavingsGoalById,
  getUserSavingsGoals,
  summarizeSavingsGoals,
  updateUserSavingsGoal,
} from '../models/savingsGoalModel.js';
import { DATE_REGEX, SAVINGS_GOAL_CATEGORIES } from '../utils/constants.js';

function parseGoalPayload(body) {
  const errors = [];

  const category =
    typeof body?.category === 'string' ? body.category.trim() : '';
  const rawTitle = typeof body?.title === 'string' ? body.title.trim() : '';
  const title = rawTitle || category;
  const targetDate =
    typeof body?.target_date === 'string' ? body.target_date.trim() : '';

  const rawTarget = body?.target_amount;
  const targetAmount =
    typeof rawTarget === 'number'
      ? rawTarget
      : typeof rawTarget === 'string' && rawTarget.trim() !== ''
      ? Number(rawTarget)
      : NaN;

  const rawSaved = body?.saved_amount;
  const savedAmount =
    rawSaved === undefined || rawSaved === null || rawSaved === ''
      ? 0
      : typeof rawSaved === 'number'
      ? rawSaved
      : Number(rawSaved);

  if (!category || !SAVINGS_GOAL_CATEGORIES.includes(category)) {
    errors.push('Please select a valid savings goal category.');
  }

  if (!title) {
    errors.push('Goal title is required.');
  } else if (title.length > 100) {
    errors.push('Goal title cannot exceed 100 characters.');
  }

  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    errors.push('Target amount must be a positive number greater than 0.');
  } else if (targetAmount > 1000000000) {
    errors.push('Target amount exceeds the maximum allowed amount.');
  }

  if (!Number.isFinite(savedAmount) || savedAmount < 0) {
    errors.push('Saved amount cannot be negative.');
  } else if (savedAmount > 1000000000) {
    errors.push('Saved amount exceeds the maximum allowed amount.');
  }

  if (targetDate) {
    if (!DATE_REGEX.test(targetDate)) {
      errors.push('Target date must be in YYYY-MM-DD format.');
    } else {
      const parsed = new Date(`${targetDate}T00:00:00Z`);
      if (Number.isNaN(parsed.getTime())) {
        errors.push('Please enter a valid target date.');
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, message: errors[0], errors };
  }

  return {
    valid: true,
    data: {
      title,
      category,
      target_amount: Math.round(targetAmount * 100) / 100,
      saved_amount: Math.round(savedAmount * 100) / 100,
      target_date: targetDate,
    },
  };
}

/**
 * GET /api/savings-goals
 * Fetch all savings goals for the authenticated user.
 */
export function getSavingsGoals(req, res, next) {
  try {
    const goals = getUserSavingsGoals(req.user.id);
    const summary = summarizeSavingsGoals(goals);

    return res.status(200).json({
      success: true,
      goals,
      summary,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/savings-goals
 * Create a new savings goal.
 */
export function createSavingsGoal(req, res, next) {
  try {
    const validation = parseGoalPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const goal = createUserSavingsGoal(req.user.id, validation.data);
    const goals = getUserSavingsGoals(req.user.id);

    return res.status(201).json({
      success: true,
      message: `Savings goal "${goal.title}" created.`,
      goal,
      goals,
      summary: summarizeSavingsGoals(goals),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/savings-goals/:id
 * Update an existing savings goal.
 */
export function updateSavingsGoal(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid savings goal ID.',
      });
    }

    const existing = getUserSavingsGoalById(id, req.user.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Savings goal not found.',
      });
    }

    const validation = parseGoalPayload({
      title: req.body?.title ?? existing.title,
      category: req.body?.category ?? existing.category,
      target_amount: req.body?.target_amount ?? existing.target_amount,
      saved_amount: req.body?.saved_amount ?? existing.saved_amount,
      target_date: req.body?.target_date ?? existing.target_date,
    });

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
        errors: validation.errors,
      });
    }

    const goal = updateUserSavingsGoal(id, req.user.id, validation.data);
    const goals = getUserSavingsGoals(req.user.id);

    return res.status(200).json({
      success: true,
      message: `Savings goal "${goal.title}" updated.`,
      goal,
      goals,
      summary: summarizeSavingsGoals(goals),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/savings-goals/:id/contribute
 * Add savings toward a goal.
 */
export function contributeSavingsGoal(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid savings goal ID.',
      });
    }

    const rawAmount = req.body?.amount;
    const amount =
      typeof rawAmount === 'number'
        ? rawAmount
        : typeof rawAmount === 'string' && rawAmount.trim() !== ''
        ? Number(rawAmount)
        : NaN;

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Contribution amount must be greater than 0.',
      });
    }

    if (amount > 1000000000) {
      return res.status(400).json({
        success: false,
        message: 'Contribution amount exceeds the maximum allowed amount.',
      });
    }

    const rounded = Math.round(amount * 100) / 100;
    const goal = contributeToUserSavingsGoal(id, req.user.id, rounded);

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Savings goal not found.',
      });
    }

    const goals = getUserSavingsGoals(req.user.id);

    return res.status(200).json({
      success: true,
      message: `Added contribution to "${goal.title}".`,
      goal,
      goals,
      summary: summarizeSavingsGoals(goals),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/savings-goals/:id
 * Delete a savings goal owned by the authenticated user.
 */
export function deleteSavingsGoal(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid savings goal ID.',
      });
    }

    const result = deleteUserSavingsGoal(id, req.user.id);
    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: 'Savings goal not found.',
      });
    }

    const goals = getUserSavingsGoals(req.user.id);

    return res.status(200).json({
      success: true,
      message: 'Savings goal deleted.',
      goals,
      summary: summarizeSavingsGoals(goals),
    });
  } catch (error) {
    next(error);
  }
}
