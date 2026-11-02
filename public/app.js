// The page: fills the room list, books and shows the next bookings.
const form = document.getElementById("booking-form");
const message = document.getElementById("message");

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers ?? {}) },
  });
  if (res.status === 204) return null;
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `erro ${res.status}`);
  return body;
}

function when(iso) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

async function load() {
  const { rooms } = await api("/api/rooms");
  const names = new Map(rooms.map((r) => [r.id, r.name]));
  document.getElementById("room").replaceChildren(
    ...rooms.map((r) => new Option(`${r.name} (${r.capacity} lugares)`, r.id)),
  );
  const { bookings } = await api("/api/bookings");
  document.getElementById("bookings").replaceChildren(
    ...bookings.map((b) => {
      const li = document.createElement("li");
      li.textContent = `${names.get(b.room_id)} · ${when(b.starts_at)}–${when(b.ends_at)} · ${b.title} (${b.owner})`;
      return li;
    }),
  );
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.room_id = Number(data.room_id);
  data.starts_at = new Date(data.starts_at).toISOString();
  data.ends_at = new Date(data.ends_at).toISOString();
  try {
    await api("/api/bookings", { method: "POST", body: JSON.stringify(data) });
    message.className = "message message-ok";
    message.textContent = "Reserva feita.";
    form.reset();
    await load();
  } catch (error) {
    message.className = "message message-error";
    message.textContent = `Não deu certo: ${error.message}.`;
  }
});

load();
