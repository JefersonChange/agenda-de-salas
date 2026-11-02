// The pattern for tests: the real app on a random port (startApp), plain fetch, one
// behaviour per test, and the app closed after each file.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { startApp, type Running } from "./helpers.ts";

let app: Running;
before(async () => {
  app = await startApp();
});
after(() => app.close());

test("GET /api/rooms lists every room by name", async () => {
  const res = await fetch(`${app.base}/api/rooms`);
  assert.equal(res.status, 200);
  const { rooms } = await res.json();
  assert.deepEqual(
    rooms.map((r: { name: string }) => r.name),
    ["Aquário", "Auditório", "Jardim"],
  );
});

test("an unknown route answers 404 in JSON", async () => {
  const res = await fetch(`${app.base}/api/nothing`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: "rota não encontrada" });
});
