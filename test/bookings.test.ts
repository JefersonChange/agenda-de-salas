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
  const { body } = await postJson(app.base, "/api/bookings", {
    ...meeting,
    starts_at: "2026-12-02T13:00:00.000Z",
    ends_at: "2026-12-02T14:00:00.000Z",
  });
  const res = await fetch(`${app.base}/api/bookings/${body.booking.id}`, { method: "DELETE" });
  assert.equal(res.status, 204);
  const again = await fetch(`${app.base}/api/bookings/${body.booking.id}`, { method: "DELETE" });
  assert.equal(again.status, 404);
});

// Conflicts: the base booking is Aquário (room 1) on 03/12, 13:00-14:00 UTC.
const base = {
  ...meeting,
  title: "Base",
  starts_at: "2026-12-03T13:00:00.000Z",
  ends_at: "2026-12-03T14:00:00.000Z",
};

function count(room_id: number): number {
  const row = app.db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE room_id = ?").get(room_id);
  return (row as { n: number }).n;
}

test("overlapping bookings in the same room are refused with 409 and not stored", async () => {
  const room = 2;
  const first = await postJson(app.base, "/api/bookings", { ...base, room_id: room });
  assert.equal(first.status, 201);
  const cases: Record<string, [string, string]> = {
    "same interval": [base.starts_at, base.ends_at],
    "starts inside": ["2026-12-03T13:30:00.000Z", "2026-12-03T14:30:00.000Z"],
    "ends inside": ["2026-12-03T12:30:00.000Z", "2026-12-03T13:30:00.000Z"],
    "contains it": ["2026-12-03T12:00:00.000Z", "2026-12-03T15:00:00.000Z"],
    "inside it": ["2026-12-03T13:15:00.000Z", "2026-12-03T13:45:00.000Z"],
  };
  for (const [name, [starts_at, ends_at]] of Object.entries(cases)) {
    const { status, body } = await postJson(app.base, "/api/bookings", {
      ...base,
      room_id: room,
      title: name,
      starts_at,
      ends_at,
    });
    assert.equal(status, 409, name);
    assert.match(body.error, /reservada/, name);
  }
  assert.equal(count(room), 1);
});

test("back-to-back bookings in the same room are accepted", async () => {
  const room = 3;
  await postJson(app.base, "/api/bookings", { ...base, room_id: room });
  const after = await postJson(app.base, "/api/bookings", {
    ...base,
    room_id: room,
    starts_at: base.ends_at,
    ends_at: "2026-12-03T15:00:00.000Z",
  });
  const before = await postJson(app.base, "/api/bookings", {
    ...base,
    room_id: room,
    starts_at: "2026-12-03T12:00:00.000Z",
    ends_at: base.starts_at,
  });
  assert.equal(after.status, 201);
  assert.equal(before.status, 201);
});

test("the same interval in another room is accepted", async () => {
  const day = { starts_at: "2026-12-05T13:00:00.000Z", ends_at: "2026-12-05T14:00:00.000Z" };
  const a = await postJson(app.base, "/api/bookings", { ...base, ...day, room_id: 1 });
  const b = await postJson(app.base, "/api/bookings", { ...base, ...day, room_id: 2 });
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);
});
