import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Load the repository-root .env before any module creates the database pool.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });
