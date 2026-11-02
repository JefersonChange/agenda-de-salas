// The database: SQLite through node:sqlite (built into Node 22), no dependency to install.
import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

const ROOMS = [
  { name: "Aquário", capacity: 6 },
  { name: "Jardim", capacity: 12 },
  { name: "Auditório", capacity: 40 },
];

const USERS = [
  { name: "ana", role: "member" },
  { name: "bruno", role: "member" },
  { name: "carla", role: "admin" },
];

/** Opens (and on first use creates) the database. ":memory:" for tests. */
export function openDb(path: string = ":memory:"): Db {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      capacity INTEGER NOT NULL CHECK (capacity > 0)
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin'))
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY,
      room_id INTEGER NOT NULL REFERENCES rooms(id),
      owner TEXT NOT NULL,
      title TEXT NOT NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL
    );
  `);
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM rooms").get() as { n: number };
  if (n === 0) {
    const room = db.prepare("INSERT INTO rooms (name, capacity) VALUES (?, ?)");
    for (const r of ROOMS) room.run(r.name, r.capacity);
    const user = db.prepare("INSERT INTO users (name, role) VALUES (?, ?)");
    for (const u of USERS) user.run(u.name, u.role);
  }
  return db;
}
