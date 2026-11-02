// Booking rules. Each file in this folder (other than this one) exports `rule`, and every
// rule is loaded here, in file-name order: a new rule is a new file, nothing else to wire.
// The handlers call runRules before they write, so a rule refuses by throwing HttpError.
import { readdirSync } from "node:fs";
import type { Db } from "../db.ts";

export type Moment = "create" | "cancel";

/** The booking a rule judges: the new one on create, the stored one on cancel. */
export type BookingView = {
  id?: number;
  room_id: number;
  owner: string;
  title: string;
  starts_at: string; // ISO 8601, UTC
  ends_at: string;
};

export type RuleContext = {
  db: Db;
  booking: BookingView;
  /** The request body on create (fields the handler does not store yet live here). */
  body: Record<string, unknown>;
  /** The app's clock (tests pass a fixed one to createApp). */
  now: Date;
};

export type Rule = {
  on: Moment;
  name: string;
  check: (ctx: RuleContext) => void;
};

const folder = new URL("./", import.meta.url);
const files = readdirSync(folder)
  .filter((f) => f.endsWith(".ts") && f !== "index.ts")
  .sort();
const rules: Rule[] = [];
for (const file of files) {
  const module = (await import(new URL(file, folder).href)) as { rule?: Rule };
  if (!module.rule) throw new Error(`src/rules/${file}: export const rule`);
  rules.push(module.rule);
}

export function runRules(on: Moment, ctx: RuleContext): void {
  for (const rule of rules) if (rule.on === on) rule.check(ctx);
}

export function ruleNames(): string[] {
  return rules.map((r) => `${r.on}:${r.name}`);
}
