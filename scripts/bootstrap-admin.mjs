import 'dotenv/config';
import { Pool } from 'pg';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

async function main() {
  const rawEmail = (process.argv[2] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();

  if (!rawEmail) {
    console.error(
      'ERROR: ADMIN_EMAIL is not set. Set ADMIN_EMAIL in .env or pass it as an argument:\n' +
        '  ADMIN_EMAIL="your-email@example.com" npm run admin:bootstrap'
    );
    process.exit(1);
  }

  if (!EMAIL_REGEX.test(rawEmail)) {
    console.error(`ERROR: "${rawEmail}" is not a valid email address.`);
    process.exit(1);
  }

  if (!process.env.DATABASE_URL) {
    console.error('ERROR: DATABASE_URL is not configured in environment variables.');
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
      'SELECT id, name, email, role FROM "User" WHERE lower(email) = $1 LIMIT 1',
      [rawEmail]
    );

    if (existing.rows.length === 0) {
      console.log(
        `No existing account found for "${rawEmail}".\n` +
          `Next step:\n` +
          `  1. Register an account with "${rawEmail}" on /admin/register (with ADMIN_EMAIL set) or /register.\n` +
          `  2. Re-run: ADMIN_EMAIL="${rawEmail}" npm run admin:bootstrap`
      );
      process.exit(1);
    }

    const user = existing.rows[0];

    if (user.role === 'ADMIN') {
      console.log(`Already configured: ${user.email} (${user.id}) already has role ADMIN.`);
      return;
    }

    await pool.query(
      'UPDATE "User" SET role = $1, "updatedAt" = NOW() WHERE id = $2',
      ['ADMIN', user.id]
    );

    console.log(`Success: Promoted ${user.email} (${user.id}) from ${user.role} to ADMIN.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});

