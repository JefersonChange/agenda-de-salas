import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { postJson, startApp, type Running } from "./helpers.ts";

let app: Running;
before(async () => {
  app = await startApp();
  for (let i = 0; i < 20; i++) {
    const hour = String(8 + (i % 10)).padStart(2, "0");
    const day = 10 + Math.floor(i / 10);
    await postJson(app.base, "/api/bookings", {
      room_id: 1,
      owner: "ana",
      title: `Reunião ${i + 1}`,
      starts_at: `2026-12-${day}T${hour}:00:00.000Z`,
      ends_at: `2026-12-${day}T${hour}:30:00.000Z`,
    });
  }
});
after(() => app.close());

test("the first page has per_page bookings and the totals", async () => {
  const body = await (await fetch(`${app.base}/api/bookings?page=1&per_page=10`)).json();
  assert.equal(body.bookings.length, 10);
  assert.equal(body.total, 20);
  assert.equal(body.total_pages, 2);
  assert.equal(body.bookings[0].title, "Reunião 1");
});

test("the second page continues where the first stopped", async () => {
  const body = await (await fetch(`${app.base}/api/bookings?page=2&per_page=10`)).json();
  assert.equal(body.bookings.length, 10);
  assert.equal(body.bookings[0].title, "Reunião 11");
});

test("a page past the end is empty", async () => {
  const body = await (await fetch(`${app.base}/api/bookings?page=3&per_page=10`)).json();
  assert.deepEqual(body.bookings, []);
});

test("per_page is capped at 50", async () => {
  const body = await (await fetch(`${app.base}/api/bookings?per_page=500`)).json();
  assert.equal(body.per_page, 50);
});
