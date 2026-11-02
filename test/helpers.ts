// Test helpers: the app on a random port with an in-memory database.
import type { AddressInfo } from "node:net";
import { createApp, type AppOptions } from "../src/app.ts";
import { openDb, type Db } from "../src/db.ts";

export type Running = { base: string; db: Db; close: () => Promise<void> };

/** The tests' clock unless a test passes its own: Monday 30/11/2026, 09:00 in São Paulo. */
export const NOW = new Date("2026-11-30T12:00:00.000Z");

/** The app on a random port; `options.now` fixes the clock the rules see. */
export async function startApp(options: AppOptions = {}): Promise<Running> {
  const db = openDb(":memory:");
  const server = createApp(db, { now: () => NOW, ...options });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    base: `http://127.0.0.1:${port}`,
    db,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

export async function postJson(base: string, path: string, body: unknown) {
  const res = await fetch(base + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
