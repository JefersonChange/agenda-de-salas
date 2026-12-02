import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { postJson, startApp, type Running } from "./helpers.ts";

let app: Running;
before(async () => {
  app = await startApp();
  // Aquário (room 1) booked 10:00-11:00 São Paulo (13:00-14:00 UTC) on Tuesday 01/12/2026.
  const { status } = await postJson(app.base, "/api/bookings", {
    room_id: 1,
    owner: "ana",
    title: "Planejamento",
    starts_at: "2026-12-01T13:00:00.000Z",
    ends_at: "2026-12-01T14:00:00.000Z",
  });
  assert.equal(status, 201);
});
after(() => app.close());

async function available(query: string) {
  const res = await fetch(`${app.base}/api/rooms/available${query}`);
  return { status: res.status, body: await res.json() };
}

const names = (body: { rooms: { name: string }[] }) => body.rooms.map((r) => r.name);

test("a room booked 10:00-11:00 is free from 11:00 to 12:00", async () => {
  const { status, body } = await available(
    "?starts_at=2026-12-01T14:00:00.000Z&ends_at=2026-12-01T15:00:00.000Z",
  );
  assert.equal(status, 200);
  assert.deepEqual(names(body), ["Aquário", "Auditório", "Jardim"]);
  assert.deepEqual(Object.keys(body.rooms[0]).sort(), ["capacity", "id", "name"]);
});

test("a room is not free in an interval that overlaps its booking", async () => {
  const { body } = await available(
    "?starts_at=2026-12-01T13:30:00.000Z&ends_at=2026-12-01T14:30:00.000Z",
  );
  assert.deepEqual(names(body), ["Auditório", "Jardim"]);
});

test("a room is free in the hour before its booking", async () => {
  const { body } = await available(
    "?starts_at=2026-12-01T12:00:00.000Z&ends_at=2026-12-01T13:00:00.000Z",
  );
  assert.deepEqual(names(body), ["Aquário", "Auditório", "Jardim"]);
});

test("instants with an offset are compared as instants", async () => {
  const { body } = await available(
    "?starts_at=2026-12-01T10:00:00-03:00&ends_at=2026-12-01T11:00:00-03:00",
  );
  assert.deepEqual(names(body), ["Auditório", "Jardim"]);
});

test("rejects nonexistent calendar dates while accepting leap days", async () => {
  assert.equal((await available("?starts_at=2026-02-30&ends_at=2026-03-03")).status, 400);
  assert.equal((await available("?starts_at=2028-02-29&ends_at=2028-03-01")).status, 200);
});

test("compares intervals across the year 10000 chronologically", async () => {
  const { status, body } = await available(
    "?starts_at=9999-12-31T23:00:00.000Z&ends_at=%2B010000-01-01T01:00:00.000Z",
  );
  assert.equal(status, 200);
  assert.deepEqual(names(body), ["Aquário", "Auditório", "Jardim"]);
});

test("no room free answers 200 with an empty list", async () => {
  await postJson(app.base, "/api/bookings", {
    room_id: 2, owner: "bia", title: "x",
    starts_at: "2026-12-01T13:00:00.000Z", ends_at: "2026-12-01T14:00:00.000Z",
  });
  await postJson(app.base, "/api/bookings", {
    room_id: 3, owner: "caio", title: "y",
    starts_at: "2026-12-01T13:00:00.000Z", ends_at: "2026-12-01T14:00:00.000Z",
  });
  const { status, body } = await available(
    "?starts_at=2026-12-01T13:00:00.000Z&ends_at=2026-12-01T14:00:00.000Z",
  );
  assert.equal(status, 200);
  assert.deepEqual(body, { rooms: [] });
});

for (const [label, query] of [
  ["without starts_at", "?ends_at=2026-12-01T15:00:00.000Z"],
  ["without ends_at", "?starts_at=2026-12-01T14:00:00.000Z"],
  ["without both", ""],
  ["with the end before the start", "?starts_at=2026-12-01T15:00:00.000Z&ends_at=2026-12-01T14:00:00.000Z"],
  ["with the end equal to the start", "?starts_at=2026-12-01T14:00:00.000Z&ends_at=2026-12-01T14:00:00.000Z"],
  ["with a date that is not a date", "?starts_at=ontem&ends_at=2026-12-01T14:00:00.000Z"],
] as const) {
  test(`answers 400 ${label}`, async () => {
    const { status, body } = await available(query);
    assert.equal(status, 400);
    assert.equal(typeof body.error, "string");
  });
}
