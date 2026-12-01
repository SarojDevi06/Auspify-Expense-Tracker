import express from 'express';
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
  getTransactions,
  updateTransaction,
  uploadReceiptImage,
} from '../controllers/transactionController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect all transaction routes with JWT authentication
router.use(requireAuth);

router.get('/', getTransactions);
router.post('/', createTransaction);
router.post('/receipt', uploadReceiptImage);
router.get('/:id', getTransactionById);
router.put('/:id', updateTransaction);
router.delete('/:id', deleteTransaction);

export default router;
