import './config.js';
import { app } from './app.js';
import { initializeDatabase, pool } from './db.js';

const port = process.env.PORT || 4000;
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required. Copy .env.example to .env and set a secret.');
await initializeDatabase();
const server = app.listen(port, () => console.log(`Sweety API listening on http://localhost:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(async () => { await pool.end(); process.exit(0); }));
