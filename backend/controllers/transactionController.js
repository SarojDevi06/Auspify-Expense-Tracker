import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import db from '../config/db.js';
import { DATE_REGEX, validateTransactionInput } from '../utils/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const receiptsDir = path.resolve(__dirname, '../../database/uploads/receipts');
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const MIME_EXT_MAP = {
  jpeg: 'jpg',
  jpg: 'jpg',
  png: 'png',
  webp: 'webp',
};

/**
 * Build parameterized WHERE clause and params array for transaction queries.
 */
function buildTransactionFilters(userId, query) {
  const conditions = ['user_id = ?'];
  const params = [userId];

  const type = typeof query.type === 'string' ? query.type.trim().toLowerCase() : '';
  if (type === 'income' || type === 'expense') {
    conditions.push('type = ?');
    params.push(type);
  }

  const category = typeof query.category === 'string' ? query.category.trim() : '';
  if (category && category !== 'all') {
    conditions.push('category = ?');
    params.push(category);
  }

  const paymentMethod =
    typeof query.payment_method === 'string' ? query.payment_method.trim() : '';
  if (paymentMethod && paymentMethod !== 'all') {
    conditions.push('payment_method = ?');
    params.push(paymentMethod);
  }

  const startDate =
    typeof query.startDate === 'string' ? query.startDate.trim() : '';
  if (startDate && DATE_REGEX.test(startDate)) {
    conditions.push('date >= ?');
    params.push(startDate);
  }

  const endDate = typeof query.endDate === 'string' ? query.endDate.trim() : '';
  if (endDate && DATE_REGEX.test(endDate)) {
    conditions.push('date <= ?');
    params.push(endDate);
  }

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    conditions.push(
      '(LOWER(title) LIKE ? OR LOWER(category) LIKE ? OR LOWER(description) LIKE ? OR LOWER(payment_method) LIKE ?)'
    );
    const pattern = `%${search.toLowerCase()}%`;
    params.push(pattern, pattern, pattern, pattern);
  }

  return {
    whereClause: conditions.join(' AND '),
    params,
  };
}

/**
 * GET /api/transactions
 * Fetch user transactions with filtering, search, sorting, summary totals, and optional pagination.
 */
export function getTransactions(req, res, next) {
  try {
    const { whereClause, params } = buildTransactionFilters(req.user.id, req.query);

    const sortParam = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
    let orderBy = 'date DESC, id DESC';
    if (sortParam === 'oldest') {
      orderBy = 'date ASC, id ASC';
    } else if (sortParam === 'amount_desc') {
      orderBy = 'amount DESC, date DESC';
    } else if (sortParam === 'amount_asc') {
      orderBy = 'amount ASC, date DESC';
    }

    const totalRow = db
      .prepare(
        `SELECT
          COUNT(*) AS totalCount,
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS totalIncome,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS totalExpenses
        FROM transactions
        WHERE ${whereClause}`
      )
      .get(...params);

    const hasPagination =
      req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const offset = (page - 1) * limit;

    let transactions;
    if (hasPagination) {
      transactions = db
        .prepare(
          `SELECT id, user_id, title, amount, type, category, date, payment_method, description, receipt_url, created_at, updated_at
           FROM transactions
           WHERE ${whereClause}
           ORDER BY ${orderBy}
           LIMIT ? OFFSET ?`
        )
        .all(...params, limit, offset);
    } else {
      transactions = db
        .prepare(
          `SELECT id, user_id, title, amount, type, category, date, payment_method, description, receipt_url, created_at, updated_at
           FROM transactions
           WHERE ${whereClause}
           ORDER BY ${orderBy}`
        )
        .all(...params);
    }

    const totalCount = totalRow?.totalCount || 0;
    const totalPages = hasPagination ? Math.max(1, Math.ceil(totalCount / limit)) : 1;

    return res.status(200).json({
      success: true,
      transactions,
      summary: {
        totalCount,
        totalIncome: Math.round((totalRow?.totalIncome || 0) * 100) / 100,
        totalExpenses: Math.round((totalRow?.totalExpenses || 0) * 100) / 100,
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/transactions/:id
 * Fetch a single transaction owned by the authenticated user.
 */
export function getTransactionById(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction ID.',
      });
    }

    const transaction = db
      .prepare(
        `SELECT id, user_id, title, amount, type, category, date, payment_method, description, receipt_url, created_at, updated_at
         FROM transactions
         WHERE id = ? AND user_id = ?`
      )
      .get(id, req.user.id);

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found.',
      });
    }

    return res.status(200).json({
      success: true,
      transaction,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/transactions
 * Create a new income or expense transaction for the authenticated user.
 */
export function createTransaction(req, res, next) {
  try {
    const validation = validateTransactionInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const {
      title,
      amount,
      type,
      category,
      date,
      payment_method,
      description,
      receipt_url,
    } = validation.data;

    const result = db
      .prepare(
        `INSERT INTO transactions
          (user_id, title, amount, type, category, date, payment_method, description, receipt_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        title,
        amount,
        type,
        category,
        date,
        payment_method,
        description,
        receipt_url
      );

    const created = db
      .prepare(
        `SELECT id, user_id, title, amount, type, category, date, payment_method, description, receipt_url, created_at, updated_at
         FROM transactions
         WHERE id = ? AND user_id = ?`
      )
      .get(result.lastInsertRowid, req.user.id);

    return res.status(201).json({
      success: true,
      message: `${type === 'income' ? 'Income' : 'Expense'} added successfully.`,
      transaction: created,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/transactions/:id
 * Update an existing transaction owned by the authenticated user.
 */
export function updateTransaction(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction ID.',
      });
    }

    const existing = db
      .prepare('SELECT id FROM transactions WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found or you do not have permission to edit it.',
      });
    }

    const validation = validateTransactionInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.errors[0],
        errors: validation.errors,
      });
    }

    const {
      title,
      amount,
      type,
      category,
      date,
      payment_method,
      description,
      receipt_url,
    } = validation.data;

    db.prepare(
      `UPDATE transactions
       SET title = ?, amount = ?, type = ?, category = ?, date = ?, payment_method = ?, description = ?, receipt_url = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(
      title,
      amount,
      type,
      category,
      date,
      payment_method,
      description,
      receipt_url,
      id,
      req.user.id
    );

    const updated = db
      .prepare(
        `SELECT id, user_id, title, amount, type, category, date, payment_method, description, receipt_url, created_at, updated_at
         FROM transactions
         WHERE id = ? AND user_id = ?`
      )
      .get(id, req.user.id);

    return res.status(200).json({
      success: true,
      message: 'Transaction updated successfully.',
      transaction: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/transactions/:id
 * Delete a transaction owned by the authenticated user.
 */
export function deleteTransaction(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction ID.',
      });
    }

    const result = db
      .prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message:
          'Transaction not found or you do not have permission to delete it.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/transactions/receipt
 * Upload a captured or selected receipt image (base64 data URL) and return its stored URL.
 */
export function uploadReceiptImage(req, res, next) {
  try {
    const rawImageData =
      typeof req.body?.imageData === 'string' ? req.body.imageData.trim() : '';

    const match = rawImageData.match(
      /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i
    );

    if (!match) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid JPEG, PNG, or WebP receipt image.',
      });
    }

    const mimeSubtype = match[1].toLowerCase();
    const ext = MIME_EXT_MAP[mimeSubtype] || 'jpg';
    const buffer = Buffer.from(match[2], 'base64');

    if (!buffer || buffer.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Uploaded receipt image is empty.',
      });
    }

    if (buffer.length > MAX_RECEIPT_BYTES) {
      return res.status(413).json({
        success: false,
        message: 'Receipt image exceeds the 5 MB maximum size.',
      });
    }

    if (!fs.existsSync(receiptsDir)) {
      fs.mkdirSync(receiptsDir, { recursive: true });
    }

    const filename = `receipt-${req.user.id}-${Date.now()}-${crypto
      .randomBytes(6)
      .toString('hex')}.${ext}`;
    const filePath = path.join(receiptsDir, filename);
    fs.writeFileSync(filePath, buffer);

    return res.status(201).json({
      success: true,
      receiptUrl: `/uploads/receipts/${filename}`,
    });
  } catch (error) {
    next(error);
  }
}
