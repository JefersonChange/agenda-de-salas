import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { postJson, startApp, type Running } from "./helpers.ts";

let app: Running;
before(async () => {
  app = await startApp();
});
after(() => app.close());

const meeting = {
  room_id: 1,
  owner: "ana",
  title: "Planejamento",
  starts_at: "2026-12-01T13:00:00.000Z",
  ends_at: "2026-12-01T14:00:00.000Z",
};

test("POST /api/bookings creates a booking", async () => {
  const { status, body } = await postJson(app.base, "/api/bookings", meeting);
  assert.equal(status, 201);
  assert.equal(body.booking.title, "Planejamento");
  assert.equal(body.booking.starts_at, "2026-12-01T13:00:00.000Z");
});

test("a booking that ends before it starts is refused", async () => {
  const { status } = await postJson(app.base, "/api/bookings", {
    ...meeting,
    ends_at: "2026-12-01T12:00:00.000Z",
  });
  assert.equal(status, 400);
});

test("a booking in an unknown room is refused", async () => {
  const { status } = await postJson(app.base, "/api/bookings", { ...meeting, room_id: 99 });
  assert.equal(status, 404);
});

test("DELETE /api/bookings/:id cancels it", async () => {
  const { body } = await postJson(app.base, "/api/bookings", meeting);
  const res = await fetch(`${app.base}/api/bookings/${body.booking.id}`, { method: "DELETE" });
  assert.equal(res.status, 204);
  const again = await fetch(`${app.base}/api/bookings/${body.booking.id}`, { method: "DELETE" });
  assert.equal(again.status, 404);
});
