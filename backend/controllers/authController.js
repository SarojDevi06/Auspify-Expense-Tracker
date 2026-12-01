import bcrypt from 'bcryptjs';
import {
  createUser,
  findUserByEmail,
  findUserByEmailExcludingId,
  findUserWithPasswordById,
  getUserTransactionCount,
  updateUserPassword,
  updateUserProfile,
} from '../models/userModel.js';
import {
  DEFAULT_CURRENCY,
  EMAIL_REGEX,
  normalizeCurrency,
  SUPPORTED_CURRENCIES,
} from '../utils/constants.js';
import { clearAuthCookie, setAuthCookie, signAuthToken } from '../utils/token.js';

/**
 * POST /api/auth/register
 * Register a new user with bcrypt-hashed password and return JWT + user profile.
 */
export async function register(req, res, next) {
  try {
    const fullName =
      typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirm_password === 'string'
        ? req.body.confirm_password
        : '';
    const requestedCurrency = req.body?.preferred_currency;
    const preferredCurrency =
      requestedCurrency !== undefined
        ? normalizeCurrency(requestedCurrency)
        : DEFAULT_CURRENCY;

    if (!fullName || fullName.length < 2 || fullName.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Full name must be between 2 and 100 characters.',
      });
    }

    if (!email || !EMAIL_REGEX.test(email) || email.length > 160) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    if (!password || password.length < 6 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Password must be between 6 and 128 characters.',
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Password and confirm password do not match.',
      });
    }

    if (!SUPPORTED_CURRENCIES.includes(preferredCurrency)) {
      return res.status(400).json({
        success: false,
        message: `Unsupported currency. Please choose one of: ${SUPPORTED_CURRENCIES.join(', ')}.`,
      });
    }

    const existingUser = findUserByEmail(email);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = createUser({
      full_name: fullName,
      email,
      password: hashedPassword,
      preferred_currency: preferredCurrency,
    });

    const token = signAuthToken(newUser);
    setAuthCookie(res, req, token);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: newUser,
    });
  } catch (error) {
    if (error?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }
    next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticate an existing user by email and password.
 */
export async function login(req, res, next) {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required.',
      });
    }

    const userRecord = findUserByEmail(email);

    if (!userRecord) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, userRecord.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const user = {
      id: userRecord.id,
      full_name: userRecord.full_name,
      email: userRecord.email,
      preferred_currency: userRecord.preferred_currency || DEFAULT_CURRENCY,
      created_at: userRecord.created_at,
    };

    const token = signAuthToken(user);
    setAuthCookie(res, req, token);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/logout
 * Clear the HttpOnly session cookie.
 */
export function logout(req, res) {
  clearAuthCookie(res, req);
  return res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
}

/**
 * GET /api/auth/me
 * Return the currently authenticated user profile and account transaction stats.
 */
export function getMe(req, res) {
  const totalTransactions = getUserTransactionCount(req.user.id);

  return res.status(200).json({
    success: true,
    user: {
      ...req.user,
      preferred_currency: req.user.preferred_currency || DEFAULT_CURRENCY,
      total_transactions: totalTransactions,
    },
  });
}

/**
 * PUT /api/auth/profile
 * Update the authenticated user's full name, email address, and preferred currency.
 */
export function updateProfile(req, res, next) {
  try {
    const fullName =
      typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const requestedCurrency = req.body?.preferred_currency;
    const preferredCurrency =
      requestedCurrency !== undefined
        ? normalizeCurrency(requestedCurrency)
        : req.user.preferred_currency || DEFAULT_CURRENCY;

    if (!fullName || fullName.length < 2 || fullName.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Full name must be between 2 and 100 characters.',
      });
    }

    if (!email || !EMAIL_REGEX.test(email) || email.length > 160) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    if (!SUPPORTED_CURRENCIES.includes(preferredCurrency)) {
      return res.status(400).json({
        success: false,
        message: `Unsupported currency. Please choose one of: ${SUPPORTED_CURRENCIES.join(', ')}.`,
      });
    }

    const duplicate = findUserByEmailExcludingId(email, req.user.id);

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'That email address is already in use by another account.',
      });
    }

    const updatedUser = updateUserProfile(req.user.id, {
      full_name: fullName,
      email,
      preferred_currency: preferredCurrency,
    });

    const token = signAuthToken(updatedUser);
    setAuthCookie(res, req, token);

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      token,
      user: updatedUser,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/auth/password
 * Update the authenticated user's password after verifying current password.
 */
export async function changePassword(req, res, next) {
  try {
    const currentPassword =
      typeof req.body?.current_password === 'string'
        ? req.body.current_password
        : '';
    const newPassword =
      typeof req.body?.new_password === 'string' ? req.body.new_password : '';
    const confirmPassword =
      typeof req.body?.confirm_password === 'string'
        ? req.body.confirm_password
        : '';

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'New password must be between 6 and 128 characters.',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match.',
      });
    }

    const userRecord = findUserWithPasswordById(req.user.id);

    const isCurrentValid = await bcrypt.compare(
      currentPassword,
      userRecord.password
    );
    if (!isCurrentValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    updateUserPassword(req.user.id, hashedPassword);

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
}
