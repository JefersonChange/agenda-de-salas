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

/** A query parameter as a normalized UTC instant (as stored); a 400 when missing or not a date. */
function instantParam(url: URL, field: string): string {
  const value = url.searchParams.get(field);
  if (value === null || value.trim() === "") {
    throw new HttpError(400, `parâmetro obrigatório: ${field}`);
  }
  const time = Date.parse(value.trim());
  if (Number.isNaN(time)) throw new HttpError(400, `data inválida em ${field}`);
  return new Date(time).toISOString();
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
  const rooms = db
    .prepare(
      `SELECT id, name, capacity FROM rooms
       WHERE NOT EXISTS (
         SELECT 1 FROM bookings
         WHERE bookings.room_id = rooms.id AND bookings.starts_at < ? AND bookings.ends_at > ?
       )
       ORDER BY name`,
    )
    .all(endsAt, startsAt) as Room[];
  sendJson(res, 200, { rooms });
}

/** The room with this id, or undefined. */
export function findRoom(db: Db, id: number): Room | undefined {
  return db.prepare("SELECT id, name, capacity FROM rooms WHERE id = ?").get(id) as
    | Room
    | undefined;
}
