import db from '../config/db.js';
import { DEFAULT_CURRENCY, TABLES } from '../utils/constants.js';

const insertUserStmt = db.prepare(
  `INSERT INTO ${TABLES.USERS} (full_name, email, password, preferred_currency) VALUES (?, ?, ?, ?)`
);

const findByEmailStmt = db.prepare(
  `SELECT id, full_name, email, password, preferred_currency, created_at FROM ${TABLES.USERS} WHERE email = ?`
);

const findSafeByIdStmt = db.prepare(
  `SELECT id, full_name, email, preferred_currency, created_at FROM ${TABLES.USERS} WHERE id = ?`
);

const findPasswordByIdStmt = db.prepare(
  `SELECT id, password FROM ${TABLES.USERS} WHERE id = ?`
);

const findDuplicateEmailStmt = db.prepare(
  `SELECT id FROM ${TABLES.USERS} WHERE email = ? AND id != ?`
);

const updateProfileStmt = db.prepare(
  `UPDATE ${TABLES.USERS} SET full_name = ?, email = ?, preferred_currency = ? WHERE id = ?`
);

const updatePasswordStmt = db.prepare(
  `UPDATE ${TABLES.USERS} SET password = ? WHERE id = ?`
);

const countTransactionsStmt = db.prepare(
  `SELECT COUNT(*) AS total_transactions FROM ${TABLES.TRANSACTIONS} WHERE user_id = ?`
);

/**
 * Insert a new user record into SQLite and return public profile fields.
 */
export function createUser({
  full_name,
  email,
  password,
  preferred_currency = DEFAULT_CURRENCY,
}) {
  const result = insertUserStmt.run(
    full_name,
    email,
    password,
    preferred_currency
  );
  return findSafeByIdStmt.get(result.lastInsertRowid);
}

/**
 * Find a user record by email address (includes hashed password for authentication).
 */
export function findUserByEmail(email) {
  return findByEmailStmt.get(email);
}

/**
 * Find a user profile by ID without exposing password hash.
 */
export function findUserById(id) {
  return findSafeByIdStmt.get(id);
}

/**
 * Find user ID and password hash for password verification.
 */
export function findUserWithPasswordById(id) {
  return findPasswordByIdStmt.get(id);
}

/**
 * Check whether another user already owns the given email address.
 */
export function findUserByEmailExcludingId(email, excludeUserId) {
  return findDuplicateEmailStmt.get(email, excludeUserId);
}

/**
 * Update a user's full name, email, and preferred currency, returning the updated safe profile.
 */
export function updateUserProfile(
  id,
  { full_name, email, preferred_currency = DEFAULT_CURRENCY }
) {
  updateProfileStmt.run(full_name, email, preferred_currency, id);
  return findSafeByIdStmt.get(id);
}

/**
 * Update a user's hashed password.
 */
export function updateUserPassword(id, hashedPassword) {
  return updatePasswordStmt.run(hashedPassword, id);
}

/**
 * Count total transactions belonging to a user.
 */
export function getUserTransactionCount(userId) {
  const row = countTransactionsStmt.get(userId);
  return row?.total_transactions || 0;
}
