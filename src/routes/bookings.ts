// Bookings: list, create and cancel. The checks live in src/rules/, one file per rule.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Db } from "../db.ts";
import { HttpError, readJson, sendJson } from "../http.ts";
import { runRules } from "../rules/index.ts";
import { findRoom } from "./rooms.ts";

export type Booking = {
  id: number;
  room_id: number;
  owner: string;
  title: string;
  starts_at: string;
  ends_at: string;
};

const COLUMNS = "id, room_id, owner, title, starts_at, ends_at";

const PER_PAGE = 10;
const MAX_PER_PAGE = 50;

function positive(value: string | null, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

/** GET /api/bookings[?room_id=N][&page=P][&per_page=M]: bookings by start time, a page at a time. */
export function listBookings(db: Db, req: IncomingMessage, res: ServerResponse): void {
  const url = new URL(req.url ?? "/", "http://localhost");
  const roomId = url.searchParams.get("room_id");
  const page = positive(url.searchParams.get("page"), 1);
  const perPage = Math.min(positive(url.searchParams.get("per_page"), PER_PAGE), MAX_PER_PAGE);
  const where = roomId === null ? "" : "WHERE room_id = ?";
  const params = roomId === null ? [] : [Number(roomId)];

  const { total } = db
    .prepare(`SELECT COUNT(*) AS total FROM bookings ${where}`)
    .get(...params) as { total: number };
  const totalPages = Math.max(1, Math.floor(total / perPage));
  const meta = { page, per_page: perPage, total, total_pages: totalPages };
  if (page > totalPages) {
    sendJson(res, 200, { bookings: [], ...meta });
    return;
  }
  const bookings = db
    .prepare(`SELECT ${COLUMNS} FROM bookings ${where} ORDER BY starts_at, id LIMIT ? OFFSET ?`)
    .all(...params, perPage, (page - 1) * perPage) as Booking[];
  sendJson(res, 200, { bookings, ...meta });
}

function text(body: Record<string, unknown>, field: string): string {
  const value = body[field];
  if (typeof value !== "string" || value.trim() === "") {
    throw new HttpError(400, `campo obrigatório: ${field}`);
  }
  return value.trim();
}

function instant(body: Record<string, unknown>, field: string): string {
  const value = text(body, field);
  const time = Date.parse(value);
  if (Number.isNaN(time)) throw new HttpError(400, `data inválida em ${field}`);
  return new Date(time).toISOString();
}

/** POST /api/bookings {room_id, owner, title, starts_at, ends_at}: a new booking. */
export async function createBooking(
  db: Db,
  req: IncomingMessage,
  res: ServerResponse,
  now: Date,
) {
  const body = await readJson(req);
  const roomId = Number(body.room_id);
  if (!Number.isInteger(roomId) || findRoom(db, roomId) === undefined) {
    throw new HttpError(404, "sala não encontrada");
  }
  const booking = {
    room_id: roomId,
    owner: text(body, "owner"),
    title: text(body, "title"),
    starts_at: instant(body, "starts_at"),
    ends_at: instant(body, "ends_at"),
  };
  runRules("create", { db, booking, body, now });
  const { lastInsertRowid } = db
    .prepare(
      "INSERT INTO bookings (room_id, owner, title, starts_at, ends_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(booking.room_id, booking.owner, booking.title, booking.starts_at, booking.ends_at);
  const created = db
    .prepare(`SELECT ${COLUMNS} FROM bookings WHERE id = ?`)
    .get(lastInsertRowid) as Booking;
  sendJson(res, 201, { booking: created });
}

/** DELETE /api/bookings/:id: cancels a booking. */
export function cancelBooking(
  db: Db,
  _req: IncomingMessage,
  res: ServerResponse,
  id: number,
  now: Date,
) {
  const booking = db.prepare(`SELECT ${COLUMNS} FROM bookings WHERE id = ?`).get(id) as
    | Booking
    | undefined;
  if (booking === undefined) throw new HttpError(404, "reserva não encontrada");
  runRules("cancel", { db, booking, body: {}, now });
  db.prepare("DELETE FROM bookings WHERE id = ?").run(id);
  res.writeHead(204).end();
}
