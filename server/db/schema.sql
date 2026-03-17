-- Schema database per CasaFolino Treasury App

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  odoo_id INTEGER UNIQUE,
  type TEXT,
  partner_id INTEGER,
  partner_name TEXT,
  amount_total REAL,
  amount_residual REAL,
  date TEXT,
  due_date TEXT,
  payment_state TEXT,
  currency TEXT,
  origin TEXT,
  category_id INTEGER,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  odoo_id INTEGER UNIQUE,
  amount REAL,
  date TEXT,
  type TEXT,
  partner_id INTEGER,
  partner_name TEXT,
  state TEXT,
  ref TEXT,
  journal_id INTEGER,
  category_id INTEGER,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS bank_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  odoo_id INTEGER UNIQUE,
  amount REAL,
  date TEXT,
  partner_name TEXT,
  ref TEXT,
  is_reconciled INTEGER,
  category_id INTEGER,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS partners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  odoo_id INTEGER UNIQUE,
  name TEXT,
  vat TEXT,
  category TEXT,
  credit_limit REAL,
  payment_term TEXT,
  synced_at TEXT
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  type TEXT,
  color TEXT,
  rules_json TEXT
);

CREATE TABLE IF NOT EXISTS scenarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  is_base INTEGER DEFAULT 0,
  modifications_json TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS recurring_costs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  amount REAL,
  frequency TEXT,
  payment_day INTEGER,
  start_date TEXT,
  end_date TEXT,
  category_id INTEGER,
  notes TEXT,
  FOREIGN KEY(category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS sync_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT,
  model TEXT,
  records_imported INTEGER,
  records_updated INTEGER,
  errors TEXT,
  duration_ms INTEGER
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS dunning_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER,
  sent_at TEXT,
  method TEXT,
  details TEXT,
  FOREIGN KEY(invoice_id) REFERENCES invoices(id)
);
