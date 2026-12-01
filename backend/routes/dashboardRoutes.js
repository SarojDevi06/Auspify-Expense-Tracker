import express from 'express';
import {
  getDashboardSummary,
  getFinancialReports,
} from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect all dashboard and report routes with JWT authentication
router.use(requireAuth);

router.get('/summary', getDashboardSummary);
router.get('/reports', getFinancialReports);

export default router;
