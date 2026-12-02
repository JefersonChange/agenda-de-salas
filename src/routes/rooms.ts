// Rooms. The pattern for new routes: one exported handler per endpoint, parameterised SQL,
// a JSON answer through sendJson, and errors as HttpError (the app turns them into JSON).
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Db } from "../db.ts";
import { HttpError, sendJson } from "../http.ts";

export type Room = { id: number; name: string; capacity: number };

/** GET /api/rooms: every room, by name. */
export function listRooms(db: Db, _req: IncomingMessage, res: ServerResponse): void {
  const rooms = db.prepare("SELECT id, name, capacity FROM rooms ORDER BY name").all() as Room[];
  sendJson(res, 200, { rooms });
}

/** A query parameter as epoch milliseconds; a 400 when missing or not a date. */
function instantParam(url: URL, field: string): number {
  const value = url.searchParams.get(field);
  if (value === null || value.trim() === "") {
    throw new HttpError(400, `parâmetro obrigatório: ${field}`);
  }
  const input = value.trim();
  const date = /^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})(?:T|$)/.exec(input);
  if (date) {
    const year = Number(date[1]);
    const month = Number(date[2]);
    const day = Number(date[3]);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (month < 1 || month > 12 || day < 1 || day > days[month - 1]!) {
      throw new HttpError(400, `data inválida em ${field}`);
    }
  }
  const time = Date.parse(input);
  if (Number.isNaN(time)) throw new HttpError(400, `data inválida em ${field}`);
  return time;
}

/**
 * GET /api/rooms/available?starts_at=&ends_at=: the rooms with no booking in that interval,
 * by name, in the shape of GET /api/rooms. Same half-open overlap test as the no-overlap
 * rule: a booking that ends exactly when the interval starts does not occupy the room.
 */
export function listAvailableRooms(db: Db, req: IncomingMessage, res: ServerResponse): void {
  const url = new URL(req.url ?? "/", "http://localhost");
  const startsAt = instantParam(url, "starts_at");
  const endsAt = instantParam(url, "ends_at");
  if (endsAt <= startsAt) throw new HttpError(400, "o fim deve ser depois do início");
  const bookings = db.prepare("SELECT room_id, starts_at, ends_at FROM bookings").all() as
    { room_id: number; starts_at: string; ends_at: string }[];
  const occupied = new Set(bookings.filter((booking) =>
    Date.parse(booking.starts_at) < endsAt && Date.parse(booking.ends_at) > startsAt,
  ).map((booking) => booking.room_id));
  const rooms = (db.prepare("SELECT id, name, capacity FROM rooms ORDER BY name").all() as Room[])
    .filter((room) => !occupied.has(room.id));
  sendJson(res, 200, { rooms });
}

/** The room with this id, or undefined. */
export function findRoom(db: Db, id: number): Room | undefined {
  return db.prepare("SELECT id, name, capacity FROM rooms WHERE id = ?").get(id) as
    | Room
    | undefined;
}
