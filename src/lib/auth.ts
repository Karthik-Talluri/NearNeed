import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';

const JWT_SECRET = process.env.JWT_SECRET || 'nearneed-secret-key-change-in-prod';
export const COOKIE_NAME = 'nearneed_session';

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  isDemo?: boolean;
  name?: string;
}

/**
 * Demo authentication is strictly restricted to non-production environments
 * (NODE_ENV === 'development' or explicit ENABLE_DEMO_AUTH === 'true' outside Vercel production).
 */
export function isDemoAuthEnabled(): boolean {
  if (process.env.VERCEL_ENV === 'production') {
    return false;
  }
  return process.env.NODE_ENV === 'development' || process.env.ENABLE_DEMO_AUTH === 'true';
}

export function getAuthorizedAdminEmails(): string[] {
  const combined = [process.env.ADMIN_EMAIL || '', process.env.ADMIN_EMAILS || '']
    .filter(Boolean)
    .join(',');
  if (!combined.trim()) return [];
  return Array.from(
    new Set(
      combined
        .split(',')
        .map((e) => e.trim().replace(/^["']|["']$/g, '').toLowerCase())
        .filter(Boolean)
    )
  );
}

export function isAdminAllowlistConfigured(): boolean {
  return getAuthorizedAdminEmails().length > 0;
}

/**
 * Checks whether an authenticated user's email is explicitly listed in ADMIN_EMAILS.
 */
export function isAuthorizedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowed = getAuthorizedAdminEmails();
  if (allowed.length === 0) return false;
  return allowed.includes(email.trim().toLowerCase());
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (error) {
    return null;
  }
}

export async function setSessionCookie(payload: TokenPayload) {
  const token = signToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export function sanitizeUser<T extends { password?: string }>(user: T): Omit<T, 'password'> {
  const { password, ...safeUser } = user;
  return safeUser;
}
