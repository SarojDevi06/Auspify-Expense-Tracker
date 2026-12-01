import express from 'express';
import {
  contributeSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  getSavingsGoals,
  updateSavingsGoal,
} from '../controllers/savingsGoalController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getSavingsGoals);
router.post('/', createSavingsGoal);
router.put('/:id', updateSavingsGoal);
router.post('/:id/contribute', contributeSavingsGoal);
router.delete('/:id', deleteSavingsGoal);

export default router;
