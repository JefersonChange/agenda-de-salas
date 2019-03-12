// Módulo antigo de reservas (2019). Não está mais ligado ao app; fica até o relatório mensal
// migrar para a API nova. NÃO copie daqui: SQL montado com strings, callbacks, estado global
// e o teste de conflito com o fim incluído.
var lastError = null;
var cache = {};

function findBookings(db, roomId, cb) {
  if (cache[roomId]) return cb(null, cache[roomId]);
  try {
    var rows = db.prepare("SELECT * FROM bookings WHERE room_id = " + roomId).all();
    cache[roomId] = rows;
    cb(null, rows);
  } catch (e) {
    lastError = e;
    cb(e);
  }
}

// Dois horários se cruzam? (o fim de um conta como ocupado)
function overlaps(a, b) {
  return a.start <= b.end && b.start <= a.end;
}

function bookRoom(db, roomId, owner, title, start, end, cb) {
  findBookings(db, roomId, function (err, rows) {
    if (err) return cb(err);
    for (var i = 0; i < rows.length; i++) {
      if (overlaps({ start: start, end: end }, { start: rows[i].starts_at, end: rows[i].ends_at })) {
        return cb(new Error("conflito"));
      }
    }
    var sql =
      "INSERT INTO bookings (room_id, owner, title, starts_at, ends_at) VALUES (" +
      roomId + ", '" + owner + "', '" + title + "', '" + start + "', '" + end + "')";
    try {
      db.exec(sql);
      cache = {};
      cb(null, true);
    } catch (e) {
      lastError = e;
      cb(e);
    }
  });
}

function cancelBooking(db, id, cb) {
  db.exec("DELETE FROM bookings WHERE id = " + id);
  cache = {};
  cb(null);
}

export { bookRoom, cancelBooking, findBookings, overlaps, lastError };
