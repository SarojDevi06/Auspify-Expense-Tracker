import express from 'express';
import {
  deleteBudget,
  getBudgets,
  saveBudget,
} from '../controllers/budgetController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getBudgets);
router.post('/', saveBudget);
router.put('/', saveBudget);
router.delete('/:id', deleteBudget);

export default router;
