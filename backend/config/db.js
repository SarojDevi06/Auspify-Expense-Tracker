import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve database path inside project-root/database/expense_tracker.db
const defaultDbPath = path.resolve(__dirname, '../../database/expense_tracker.db');
const dbPath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : defaultDbPath;

// Ensure the database directory exists before opening SQLite file
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);

// Enable foreign key constraints and Write-Ahead Logging for concurrency & integrity
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

/**
 * Automatically initialize database schema if tables do not yet exist.
 */
export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      preferred_currency TEXT NOT NULL DEFAULT 'USD',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      description TEXT DEFAULT '',
      receipt_url TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_user_date
      ON transactions (user_id, date DESC);

    CREATE INDEX IF NOT EXISTS idx_transactions_user_type
      ON transactions (user_id, type);

    CREATE INDEX IF NOT EXISTS idx_transactions_user_category
      ON transactions (user_id, category);

    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      monthly_limit REAL NOT NULL CHECK (monthly_limit > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, category),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_budgets_user
      ON budgets (user_id, category);

    CREATE TABLE IF NOT EXISTS savings_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      target_amount REAL NOT NULL CHECK (target_amount > 0),
      saved_amount REAL NOT NULL DEFAULT 0 CHECK (saved_amount >= 0),
      target_date TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_savings_goals_user
      ON savings_goals (user_id, created_at DESC);
  `);

  // Idempotent migration for existing SQLite databases created before preferred_currency
  const userColumns = db.prepare('PRAGMA table_info(users)').all();
  const hasPreferredCurrency = userColumns.some(
    (col) => col.name === 'preferred_currency'
  );
  if (!hasPreferredCurrency) {
    db.exec(
      `ALTER TABLE users ADD COLUMN preferred_currency TEXT NOT NULL DEFAULT 'USD';`
    );
  }

  // Idempotent migration for existing SQLite databases created before receipt_url
  const transactionColumns = db.prepare('PRAGMA table_info(transactions)').all();
  const hasReceiptUrl = transactionColumns.some(
    (col) => col.name === 'receipt_url'
  );
  if (!hasReceiptUrl) {
    db.exec(`ALTER TABLE transactions ADD COLUMN receipt_url TEXT DEFAULT '';`);
  }
}

initializeDatabase();

export default db;
