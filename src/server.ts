// Entry point: `npm start` (PORT, default 3000; DB_PATH, default agenda.db).
import { openDb } from "./db.ts";
import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 3000);
const db = openDb(process.env.DB_PATH ?? "agenda.db");
createApp(db).listen(port, () => {
  console.log(`agenda de salas em http://localhost:${port}`);
});
