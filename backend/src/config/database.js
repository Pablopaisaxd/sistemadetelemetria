import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id    TEXT PRIMARY KEY,
    last_lat      REAL    NOT NULL,
    last_lng      REAL    NOT NULL,
    last_seen     INTEGER NOT NULL,
    last_moved_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gps_points (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id  TEXT    NOT NULL REFERENCES vehicles(vehicle_id) ON DELETE CASCADE,
    lat         REAL    NOT NULL,
    lng         REAL    NOT NULL,
    timestamp   INTEGER NOT NULL,
    received_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_gps_points_vehicle ON gps_points(vehicle_id, timestamp);
`;

export function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}
