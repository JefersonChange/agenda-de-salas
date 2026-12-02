import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { postJson, startApp, type Running } from "./helpers.ts";

let app: Running;
before(async () => {
  app = await startApp();
});
after(() => app.close());

// São Paulo is UTC-3 all year, so 08:00 local is 11:00Z. 2026-12-01 is a Tuesday,
// 2026-12-05 a Saturday and 2026-12-06 a Sunday.
let room = 0;
async function book(starts_at: string, ends_at: string) {
  room = (room % 3) + 1;
  return postJson(app.base, "/api/bookings", {
    room_id: room,
    owner: "ana",
    title: "Reunião",
    starts_at,
    ends_at,
  });
}

test("a booking inside business hours is accepted", async () => {
  const { status } = await book("2026-12-01T13:00:00.000Z", "2026-12-01T14:00:00.000Z");
  assert.equal(status, 201);
});

test("the edges are accepted: from 08:00, until 18:00, exactly 4 hours", async () => {
  assert.equal((await book("2026-12-02T11:00:00.000Z", "2026-12-02T15:00:00.000Z")).status, 201); // 08:00-12:00
  assert.equal((await book("2026-12-03T18:00:00.000Z", "2026-12-03T21:00:00.000Z")).status, 201); // 15:00-18:00
  assert.equal((await book("2026-12-04T14:00:00.000Z", "2026-12-04T18:00:00.000Z")).status, 201); // 11:00-15:00
});

test("starting before 08:00 or ending after 18:00 (São Paulo) is refused with 422", async () => {
  for (const [s, e] of [
    ["2026-12-01T10:59:00.000Z", "2026-12-01T12:00:00.000Z"], // 07:59
    ["2026-12-01T20:00:00.000Z", "2026-12-01T21:01:00.000Z"], // ends 18:01
    ["2026-12-01T21:30:00.000Z", "2026-12-01T22:30:00.000Z"], // 18:30
    ["2026-12-01T06:00:00.000Z", "2026-12-01T07:00:00.000Z"], // 03:00
  ] as const) {
    const { status, body } = await book(s, e);
    assert.equal(status, 422, `${s} - ${e}`);
    assert.match(body.error, /08:00 às 18:00/);
  }
});

test("the UTC hour is not the local hour: 20:00Z is 17:00 in São Paulo and fits", async () => {
  assert.equal((await book("2026-12-01T20:00:00.000Z", "2026-12-01T21:00:00.000Z")).status, 201);
});

test("weekends are refused with 422", async () => {
  for (const day of ["2026-12-05", "2026-12-06"]) {
    const { status, body } = await book(`${day}T14:00:00.000Z`, `${day}T15:00:00.000Z`);
    assert.equal(status, 422, day);
    assert.match(body.error, /segunda a sexta/);
  }
});

test("more than 4 hours is refused with 422, even by one minute", async () => {
  const { status, body } = await book("2026-12-07T11:00:00.000Z", "2026-12-07T15:01:00.000Z");
  assert.equal(status, 422);
  assert.match(body.error, /no máximo 4 horas/);
  assert.equal((await book("2026-12-07T11:00:00.000Z", "2026-12-07T18:00:00.000Z")).status, 422);
});

test("a booking that crosses local midnight is refused with 422", async () => {
  // Fri 22:00 to Sat 01:00 in São Paulo (01:00Z to 04:00Z on the 5th).
  const { status, body } = await book("2026-12-05T01:00:00.000Z", "2026-12-05T04:00:00.000Z");
  assert.equal(status, 422);
  assert.match(body.error, /mesmo dia/);
});

test("a refused booking is not stored", async () => {
  const before = (app.db.prepare("SELECT COUNT(*) AS n FROM bookings").get() as { n: number }).n;
  await book("2026-12-05T14:00:00.000Z", "2026-12-05T15:00:00.000Z");
  const after = (app.db.prepare("SELECT COUNT(*) AS n FROM bookings").get() as { n: number }).n;
  assert.equal(after, before);
});

test("an inverted interval still gets 400 from ends-after-start", async () => {
  const { status } = await book("2026-12-01T14:00:00.000Z", "2026-12-01T13:00:00.000Z");
  assert.equal(status, 400);
});
