-- Run: npx wrangler d1 execute dukaan-ai-db --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  country TEXT DEFAULT 'IN', currency TEXT DEFAULT 'INR', language TEXT DEFAULT 'hi',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL COLLATE NOCASE, balance_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE (owner_id, name));
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT NOT NULL,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  type TEXT NOT NULL CHECK (type IN ('add_credit','record_payment')),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0), original_command TEXT,
  idempotency_key TEXT NOT NULL UNIQUE, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS connections (
  id TEXT PRIMARY KEY, requester_user_id TEXT NOT NULL REFERENCES users(id),
  recipient_user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, responded_at TEXT);
CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'connected', connection_id TEXT REFERENCES connections(id),
  created_by_user_id TEXT NOT NULL, lender_user_id TEXT NOT NULL, borrower_user_id TEXT NOT NULL,
  principal_paise INTEGER NOT NULL CHECK (principal_paise > 0), currency TEXT NOT NULL DEFAULT 'INR',
  original_command TEXT, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected')),
  confirmed_by_user_id TEXT, confirmed_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS repayments (
  id TEXT PRIMARY KEY, debt_id TEXT NOT NULL REFERENCES debts(id),
  created_by_user_id TEXT NOT NULL, payer_user_id TEXT NOT NULL, payer_side TEXT,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected')),
  idempotency_key TEXT UNIQUE, original_command TEXT,
  confirmed_by_user_id TEXT, confirmed_at TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_tx_customer ON transactions(customer_id, owner_id);
CREATE INDEX IF NOT EXISTS idx_debts_users ON debts(lender_user_id, borrower_user_id);
CREATE INDEX IF NOT EXISTS idx_rep_debt ON repayments(debt_id, status);
