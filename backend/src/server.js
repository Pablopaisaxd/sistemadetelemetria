import { config } from './config/index.js';
import { openDatabase } from './config/database.js';
import { createApp } from './app.js';

const db = openDatabase(config.dbPath);
const app = createApp(db);

const server = app.listen(config.port, () => {
  console.log(`API de telemetría escuchando en http://localhost:${config.port}`);
  console.log(`Base de datos SQLite: ${config.dbPath}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  // Las conexiones SSE nunca terminan solas; sin esto server.close() esperaría para siempre.
  server.closeAllConnections();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
