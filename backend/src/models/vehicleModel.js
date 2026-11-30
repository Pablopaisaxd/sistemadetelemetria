export function createVehicleModel(db) {
  const statements = {
    findAll: db.prepare('SELECT * FROM vehicles ORDER BY vehicle_id'),
    findById: db.prepare('SELECT * FROM vehicles WHERE vehicle_id = ?'),
    insertVehicle: db.prepare(`
      INSERT INTO vehicles (vehicle_id, last_lat, last_lng, last_seen, last_moved_at)
      VALUES (@vehicle_id, @lat, @lng, @timestamp, @timestamp)
    `),
    updatePosition: db.prepare(`
      UPDATE vehicles
      SET last_lat = @lat, last_lng = @lng, last_seen = @timestamp, last_moved_at = @timestamp
      WHERE vehicle_id = @vehicle_id
    `),
    updateLastSeen: db.prepare('UPDATE vehicles SET last_seen = @timestamp WHERE vehicle_id = @vehicle_id'),
    insertPoint: db.prepare(`
      INSERT INTO gps_points (vehicle_id, lat, lng, timestamp, received_at)
      VALUES (@vehicle_id, @lat, @lng, @timestamp, @received_at)
    `),
    deleteById: db.prepare('DELETE FROM vehicles WHERE vehicle_id = ?'),
  };

  return {
    findAll: () => statements.findAll.all(),
    findById: (id) => statements.findById.get(id),
    insertVehicle: (data) => statements.insertVehicle.run(data),
    updatePosition: (data) => statements.updatePosition.run(data),
    updateLastSeen: (data) => statements.updateLastSeen.run(data),
    insertPoint: (data) => statements.insertPoint.run(data).lastInsertRowid,
    deleteById: (id) => statements.deleteById.run(id).changes > 0,
    transaction: (fn) => db.transaction(fn),
  };
}
