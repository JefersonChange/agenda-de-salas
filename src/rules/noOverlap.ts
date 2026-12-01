import { HttpError } from "../http.ts";
import type { Rule } from "./index.ts";

// Two bookings of the same room conflict when their intervals overlap. Intervals are
// half-open: one that ends exactly when another starts is not a conflict. The stored
// instants are normalized ISO strings (UTC), so comparing them as text is comparing time.
export const rule: Rule = {
  on: "create",
  name: "no-overlap",
  check({ db, booking }) {
    const clash = db
      .prepare(
        "SELECT 1 FROM bookings WHERE room_id = ? AND starts_at < ? AND ends_at > ? LIMIT 1",
      )
      .get(booking.room_id, booking.ends_at, booking.starts_at);
    if (clash !== undefined) {
      throw new HttpError(409, "a sala já está reservada nesse horário");
    }
  },
};
