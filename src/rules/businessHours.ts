import { HttpError } from "../http.ts";
import type { Rule } from "./index.ts";

// Rooms are booked only in business hours: Monday to Friday, 08:00 to 18:00 in São Paulo,
// for at most 4 hours. Instants arrive in UTC and are converted to America/Sao_Paulo here.
// The edges are inclusive: a booking may end exactly at 18:00 and last exactly 4 hours.
// Start and end must fall on the same local day, so one that crosses midnight is refused.
// (This file sorts before ends-after-start, so an inverted interval is left to that rule.)
const ZONE = "America/Sao_Paulo";
const OPENS = 8 * 60 * 60 * 1000;
const CLOSES = 18 * 60 * 60 * 1000;
const MAX_DURATION = 4 * 60 * 60 * 1000;

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** The instant as São Paulo wall-clock: the local day, its weekday and the ms since 00:00. */
function local(iso: string) {
  const date = new Date(iso);
  const parts: Record<string, string> = {};
  for (const { type, value } of formatter.formatToParts(date)) parts[type] = value;
  const msOfDay =
    ((Number(parts.hour) * 60 + Number(parts.minute)) * 60 + Number(parts.second)) * 1000 +
    (((date.getTime() % 1000) + 1000) % 1000);
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    weekend: parts.weekday === "Sat" || parts.weekday === "Sun",
    msOfDay,
  };
}

export const rule: Rule = {
  on: "create",
  name: "business-hours",
  check({ booking }) {
    const duration = Date.parse(booking.ends_at) - Date.parse(booking.starts_at);
    if (duration <= 0) return;
    const start = local(booking.starts_at);
    const end = local(booking.ends_at);
    if (start.day !== end.day) {
      throw new HttpError(422, "a reserva deve começar e terminar no mesmo dia");
    }
    if (start.weekend) {
      throw new HttpError(422, "as salas só podem ser reservadas de segunda a sexta");
    }
    if (start.msOfDay < OPENS || end.msOfDay > CLOSES) {
      throw new HttpError(422, "as salas só podem ser reservadas das 08:00 às 18:00 (horário de São Paulo)");
    }
    if (duration > MAX_DURATION) {
      throw new HttpError(422, "a reserva pode durar no máximo 4 horas");
    }
  },
};
