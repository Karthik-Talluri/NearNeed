import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  const newPassword = process.argv[3] || process.env.NEW_PASSWORD || '';

  if (!email || !newPassword || newPassword.length < 8) {
    console.error(
      'Usage: NEW_PASSWORD="YourNewPassword8+" node scripts/reset-password.mjs <email>'
    );
    process.exit(1);
  }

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

    if (existing.rows.length === 0) {
      console.error(`No user found with email "${email}".`);
      process.exit(1);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await pool.query(
      'UPDATE "User" SET password = $1, "updatedAt" = NOW() WHERE id = $2',
      [passwordHash, existing.rows[0].id]
    );

    console.log(`Password updated for ${existing.rows[0].email} (role: ${existing.rows[0].role}).`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Reset password script failed:', err);
  process.exit(1);
});

