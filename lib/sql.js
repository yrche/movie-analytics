import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function runSqlFile(pool, relativePath) {
  const fullPath = path.resolve(__dirname, '..', relativePath);
  const sql = await fs.readFile(fullPath, 'utf8');
  const statements = sql
    .split(/;\s*(?:\n|$)/)
    .map(statement => statement.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await pool.query(statement);
  }
}
