import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

function getDatabaseUrl(): string {
  // Always prefer runtime environment variables (e.g. Vercel Production/Preview)
  let url = process.env.DATABASE_URL || '';

  try {
    const envPath = path.join(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const match = content.match(/^DATABASE_URL=["']?([^"'\n\r]+)["']?/m);
      if (match && match[1]) {
        const fileUrl = match[1].trim().replace(/^["']|["']$/g, '');
        // Next.js @next/env runs dotenv-expand, which corrupts passwords containing '$'
        if (!url || (fileUrl.includes('$') && !url.includes('$'))) {
          url = fileUrl;
        }
      }
    }
  } catch {
    // ignore fs errors in edge/serverless environments
  }

  return url.trim().replace(/^["']|["']$/g, '');
}

const connectionString = getDatabaseUrl();
const isLocalhost =
  connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

if (!connectionString) {
  console.error('DATABASE_URL is not configured in environment variables.');
}

const pool = new Pool({
  connectionString: connectionString || undefined,
  ssl: isLocalhost ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 8000,
});

const adapter = new PrismaPg(pool);

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: ['error'],
  });

globalForPrisma.prisma = prisma;

/**
 * Maps database/Prisma errors to safe, actionable user-facing error messages
 * without exposing connection strings, credentials, or internal stack traces.
 */
export function getSafeDatabaseErrorMessage(error: unknown, fallbackMessage: string): string {
  if (!connectionString) {
    return 'Database is not configured. Please set DATABASE_URL in environment variables.';
  }

  const msg = error instanceof Error ? error.message : String(error ?? '');
  const lower = msg.toLowerCase();

  if (
    lower.includes('tenant/user') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('p1001') ||
    lower.includes('p1002') ||
    lower.includes('connection terminated')
  ) {
    return 'Unable to connect to the PostgreSQL database. Please verify DATABASE_URL and ensure the Supabase database is active.';
  }

  if (lower.includes('p2021') || lower.includes('does not exist')) {
    return 'Database schema is out of sync. Please run Prisma migrations against the database.';
  }

  return fallbackMessage;
}
