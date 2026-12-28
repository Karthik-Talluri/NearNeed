import 'dotenv/config';
import pg from 'pg';

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error('Usage: node scripts/set-admin.mjs <user-email>');
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL?.trim().replace(/^["']|["']$/g, '');
if (!connectionString) {
  console.error('DATABASE_URL is not set in environment.');
  process.exit(1);
}

const isLocalhost =
  connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

const pool = new pg.Pool({
  connectionString,
  ssl: isLocalhost ? false : { rejectUnauthorized: false },
});

try {
  const res = await pool.query(
    'UPDATE "User" SET role = \'ADMIN\', "updatedAt" = NOW() WHERE LOWER(email) = $1 RETURNING id, email, name, role',
    [email]
  );

  if (res.rowCount === 0) {
    console.error(`No user found with email: ${email}`);
    process.exitCode = 1;
  } else {
    console.log('Successfully promoted user to ADMIN:', res.rows[0]);
  }
} finally {
  await pool.end();
}

