import crypto from 'crypto';

// Read JWT signing key from environment, falling back to an ephemeral cryptographic key in memory
export const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export const JWT_EXPIRES_IN = '7d';
export const AUTH_COOKIE_NAME = 'auspify_token';

export const TABLES = Object.freeze({
  USERS: 'users',
  TRANSACTIONS: 'transactions',
  BUDGETS: 'budgets',
  SAVINGS_GOALS: 'savings_goals',
});

export const DEFAULT_CURRENCY = 'USD';

export const SUPPORTED_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'INR',
  'CAD',
  'AUD',
  'JPY',
];

export function normalizeCurrency(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toUpperCase();
}

export const INCOME_CATEGORIES = [
  'Salary',
  'Business',
  'Freelancing',
  'Investment',
  'Gift',
  'Other',
];

export const EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Transportation',
  'Education',
  'Healthcare',
  'Bills',
  'Entertainment',
  'Rent',
  'Travel',
  'Other',
];

export const SAVINGS_GOAL_CATEGORIES = [
  'Emergency Fund',
  'Travel',
  'Home & Property',
  'Education',
  'Vehicle',
  'Investment',
  'Retirement',
  'Technology',
  'Healthcare',
  'Wedding',
  'Other',
];

export const PAYMENT_METHODS = [
  'Cash',
  'Bank Transfer',
  'Credit Card',
  'Debit Card',
  'UPI / Digital Wallet',
  'Check',
  'Other',
];

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate transaction payload for create/update requests.
 * Returns { valid: boolean, errors: string[], data?: object }.
 */
export function validateTransactionInput(body) {
  const errors = [];

  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const type = typeof body?.type === 'string' ? body.type.trim().toLowerCase() : '';
  const category = typeof body?.category === 'string' ? body.category.trim() : '';
  const date = typeof body?.date === 'string' ? body.date.trim() : '';
  const paymentMethod =
    typeof body?.payment_method === 'string' ? body.payment_method.trim() : '';
  const description =
    typeof body?.description === 'string' ? body.description.trim() : '';
  const receiptUrl =
    typeof body?.receipt_url === 'string' ? body.receipt_url.trim() : '';
  const rawAmount = body?.amount;
  const amount =
    typeof rawAmount === 'number'
      ? rawAmount
      : typeof rawAmount === 'string' && rawAmount.trim() !== ''
      ? Number(rawAmount)
      : NaN;

  if (!title) {
    errors.push('Title is required.');
  } else if (title.length > 120) {
    errors.push('Title cannot exceed 120 characters.');
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    errors.push('Amount must be a positive number greater than 0.');
  } else if (amount > 1000000000) {
    errors.push('Amount exceeds the maximum allowed limit.');
  }

  if (type !== 'income' && type !== 'expense') {
    errors.push('Transaction type must be either income or expense.');
  }

  const allowedCategories =
    type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!category) {
    errors.push('Category is required.');
  } else if (
    (type === 'income' || type === 'expense') &&
    !allowedCategories.includes(category)
  ) {
    errors.push(`Invalid ${type} category selected.`);
  }

  if (!date || !DATE_REGEX.test(date)) {
    errors.push('Date must be in YYYY-MM-DD format.');
  } else {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
      errors.push('Please enter a valid calendar date.');
    }
  }

  if (!paymentMethod) {
    errors.push('Payment method is required.');
  } else if (!PAYMENT_METHODS.includes(paymentMethod)) {
    errors.push('Invalid payment method selected.');
  }

  if (description.length > 500) {
    errors.push('Description cannot exceed 500 characters.');
  }

  if (receiptUrl) {
    const isLocalReceipt =
      receiptUrl.startsWith('/uploads/receipts/') && !receiptUrl.includes('..');
    let isValidHttpUrl = false;
    if (!isLocalReceipt) {
      try {
        const parsedUrl = new URL(receiptUrl);
        isValidHttpUrl =
          parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
      } catch {
        isValidHttpUrl = false;
      }
    }

    if (receiptUrl.length > 1000 || (!isLocalReceipt && !isValidHttpUrl)) {
      errors.push('Receipt image URL must be a valid uploaded receipt or HTTP(S) URL.');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    data: {
      title,
      amount: Math.round(amount * 100) / 100,
      type,
      category,
      date,
      payment_method: paymentMethod,
      description,
      receipt_url: receiptUrl,
    },
  };
}
