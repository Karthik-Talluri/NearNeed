import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const COOKIE_NAME = 'nearneed_session';
const JWT_SECRET = process.env.JWT_SECRET || 'nearneed-secret-key-change-in-prod';

interface SessionPayload {
  userId?: string;
  email?: string;
  role?: string;
  exp?: number;
}

function isDevDemoAllowed(): boolean {
  if (process.env.VERCEL_ENV === 'production') return false;
  return process.env.NODE_ENV === 'development' || process.env.ENABLE_DEMO_AUTH === 'true';
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyJwtHS256(token: string): Promise<SessionPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;
    const encoder = new TextEncoder();

    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(JWT_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const dataBytes = encoder.encode(`${headerB64}.${payloadB64}`);
    const sigBytes = base64UrlToUint8Array(signatureB64);

    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      dataBytes
    );
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson) as SessionPayload;

    if (payload.exp && Date.now() >= payload.exp * 1000) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

function getPanelForRole(role?: string): string {
  if (role === 'STORE_OWNER') return '/store';
  if (role === 'ADMIN') return '/admin';
  return '/customer';
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isStoreProtected =
    pathname === '/store' || pathname.startsWith('/store-owner');
  const isAdminProtected = pathname === '/admin' || pathname.startsWith('/admin/');

  if (!isStoreProtected && !isAdminProtected) {
    return NextResponse.next();
  }

  // In development mode, allow /admin to open directly as a mock demo view without a login prompt
  if (isAdminProtected && isDevDemoAllowed()) {
    return NextResponse.next();
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = token ? await verifyJwtHS256(token) : null;

  if (isAdminProtected) {
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.redirect(new URL(getPanelForRole(session?.role), request.url));
    }
    return NextResponse.next();
  }

  if (!session || !session.role) {
    const loginUrl = new URL('/portal-login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isStoreProtected && session.role !== 'STORE_OWNER') {
    return NextResponse.redirect(new URL(getPanelForRole(session.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/store',
    '/store-owner/:path*',
    '/admin/:path*',
  ],
};
