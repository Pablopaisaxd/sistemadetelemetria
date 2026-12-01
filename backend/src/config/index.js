import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const config = {
  port: Number(process.env.PORT) || 3000,
  dbPath: process.env.DB_PATH || path.join(rootDir, 'data', 'telemetry.db'),
  status: {
    movingWindowMs: 60 * 1000,
    offlineAfterMs: 2 * 60 * 1000,
  },
  stream: {
    refreshMs: 5000,
  },
};
