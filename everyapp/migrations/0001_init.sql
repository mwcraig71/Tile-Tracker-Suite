-- Tile Tracker on D1: the Postgres tables of ../lib/db in SQLite.
-- Timestamps are epoch milliseconds. D1 enforces foreign keys, so deletes cascade as before.
CREATE TABLE equipment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tile_uuid TEXT UNIQUE,
  qr_token TEXT NOT NULL UNIQUE,
  custom_qr_code TEXT,
  rfid_tag TEXT UNIQUE,
  label TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  serial_number TEXT,
  notes TEXT,
  in_service_date INTEGER,
  out_of_service_date INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE qr_scans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  accuracy REAL,
  city TEXT,
  user_agent TEXT,
  scanned_at INTEGER NOT NULL
);
CREATE INDEX qr_scans_equipment ON qr_scans(equipment_id, scanned_at);

CREATE TABLE equipment_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  log_type TEXT NOT NULL,
  log_date INTEGER NOT NULL,
  duration_minutes INTEGER,
  operator_name TEXT,
  location TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX equipment_logs_equipment ON equipment_logs(equipment_id, log_date);

CREATE TABLE equipment_components (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  component_type TEXT NOT NULL,
  serial_number TEXT,
  notes TEXT,
  in_service_date INTEGER,
  out_of_service_date INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX equipment_components_parent ON equipment_components(parent_equipment_id);

CREATE TABLE component_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  component_id INTEGER NOT NULL REFERENCES equipment_components(id) ON DELETE CASCADE,
  log_type TEXT NOT NULL,
  log_date INTEGER NOT NULL,
  duration_minutes INTEGER,
  operator_name TEXT,
  location TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX component_logs_component ON component_logs(component_id, log_date);

CREATE TABLE maintenance_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  frequency_days INTEGER NOT NULL,
  last_done_date INTEGER,
  next_due_date INTEGER NOT NULL,
  notes TEXT,
  is_active TEXT NOT NULL DEFAULT 'true',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX maintenance_schedules_equipment ON maintenance_schedules(equipment_id, next_due_date);

CREATE TABLE tile_visibility_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hide_existing INTEGER NOT NULL DEFAULT 0,
  hidden_tile_uuids TEXT NOT NULL DEFAULT '[]',
  snapshot_at INTEGER
);

CREATE TABLE tile_session (
  id INTEGER PRIMARY KEY,
  client_uuid TEXT NOT NULL,
  client_established INTEGER NOT NULL DEFAULT 0,
  cookies TEXT NOT NULL DEFAULT '[]',
  session_expiry INTEGER,
  email TEXT,
  source TEXT,
  auth_failed_at INTEGER
);
