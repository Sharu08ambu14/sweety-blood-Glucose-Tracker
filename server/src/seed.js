import './config.js';
import bcrypt from 'bcryptjs';
import { initializeDatabase, pool } from './db.js';

await initializeDatabase();
const email = process.env.DEMO_EMAIL || 'demo@sweety.local';
const password = process.env.DEMO_PASSWORD || 'Demo1234!';
const hash = await bcrypt.hash(password, 12);
const { rows } = await pool.query(`INSERT INTO users(name,email,password_hash) VALUES('Demo User',$1,$2)
  ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [email, hash]);
const userId = rows[0].id;
const today = new Date().toISOString().slice(0, 10);
const examples = [['morning', 108], ['after_breakfast', 142], ['after_lunch', 136], ['after_dinner', 124]];
for (const [slot, value] of examples) await pool.query('INSERT INTO readings(user_id,reading_date,slot,value) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,reading_date,slot) DO NOTHING', [userId, today, slot, value]);
console.log(`Demo account ready: ${email} / ${password}`);
await pool.end();
