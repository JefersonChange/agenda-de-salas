// Rooms. The pattern for new routes: one exported handler per endpoint, parameterised SQL,
// a JSON answer through sendJson, and errors as HttpError (the app turns them into JSON).
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Db } from "../db.ts";
import { sendJson } from "../http.ts";

export type Room = { id: number; name: string; capacity: number };

/** GET /api/rooms: every room, by name. */
export function listRooms(db: Db, _req: IncomingMessage, res: ServerResponse): void {
  const rooms = db.prepare("SELECT id, name, capacity FROM rooms ORDER BY name").all() as Room[];
  sendJson(res, 200, { rooms });
}

/** The room with this id, or undefined. */
export function findRoom(db: Db, id: number): Room | undefined {
  return db.prepare("SELECT id, name, capacity FROM rooms WHERE id = ?").get(id) as
    | Room
    | undefined;
}
