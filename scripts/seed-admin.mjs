import 'dotenv/config';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';

const email = (process.argv[2] || process.env.ADMIN_EMAIL || 'admin@nearneed.com')
  .trim()
  .toLowerCase();
const name = (process.argv[3] || process.env.ADMIN_NAME || 'NearNeed Admin').trim();
const password = process.env.ADMIN_PASSWORD || 'NearNeedAdmin@2026';

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL is not configured.');
    process.exit(1);
  }

  const isLocal =
    process.env.DATABASE_URL.includes('localhost') ||
    process.env.DATABASE_URL.includes('127.0.0.1');

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  try {
    const existing = await pool.query(
      'SELECT id, email, role FROM "User" WHERE lower(email) = $1 LIMIT 1',
      [email]
    );

    if (existing.rows.length > 0) {
      const user = existing.rows[0];
      if (user.role === 'ADMIN') {
        console.log(`Admin account already exists: ${user.email} (${user.id})`);
        return;
      }
      await pool.query(
        'UPDATE "User" SET role = $1, "updatedAt" = NOW() WHERE id = $2',
        ['ADMIN', user.id]
      );
      console.log(`Promoted existing user ${user.email} (${user.id}) to ADMIN.`);
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const id = `usr-admin-${crypto.randomUUID().slice(0, 8)}`;

    await pool.query(
      `INSERT INTO "User" (id, name, email, password, role, city, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, 'ADMIN', 'Chennai, Tamil Nadu', NOW(), NOW())`,
      [id, name, email, passwordHash]
    );

    console.log(`Created ADMIN account: ${email} (id: ${id})`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Failed to seed admin account:', err);
  process.exit(1);
});
