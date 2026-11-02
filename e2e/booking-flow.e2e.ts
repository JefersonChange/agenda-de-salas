// End to end over HTTP (`npm run e2e`): the page a person opens, then the booking flow the
// page drives, against the running app. No browser in this image; the e2e checks what the
// page serves and the calls its script makes.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { postJson, startApp, type Running } from "../test/helpers.ts";

let app: Running;
before(async () => {
  app = await startApp();
});
after(() => app.close());

test("the page has its title, the form and the booking button", async () => {
  const res = await fetch(`${app.base}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<title>Agenda de salas<\/title>/);
  assert.match(html, /<button[^>]*id="book"[^>]*>Reservar<\/button>/);
  const script = await fetch(`${app.base}/app.js`);
  assert.equal(script.status, 200);
});

test("a person books a room and sees it in the list", async () => {
  const { rooms } = await (await fetch(`${app.base}/api/rooms`)).json();
  const room = rooms.find((r: { name: string }) => r.name === "Jardim");
  const created = await postJson(app.base, "/api/bookings", {
    room_id: room.id,
    owner: "bruno",
    title: "Retrospectiva",
    starts_at: "2026-12-02T14:00:00.000Z",
    ends_at: "2026-12-02T15:00:00.000Z",
  });
  assert.equal(created.status, 201);
  const { bookings } = await (await fetch(`${app.base}/api/bookings?room_id=${room.id}`)).json();
  assert.deepEqual(
    bookings.map((b: { title: string }) => b.title),
    ["Retrospectiva"],
  );
});
