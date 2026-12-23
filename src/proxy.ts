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

const STORE_OWNER_SUBPATHS = [
  '/store/products',
  '/store/inventory',
  '/store/reservations',
  '/store/orders',
  '/store/profile',
];

function isStoreOwnerRoute(pathname: string): boolean {
  if (pathname === '/store') return true;
  if (pathname.startsWith('/store-owner')) return true;
  return STORE_OWNER_SUBPATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function getHomeForRole(role?: string): string {
  if (role === 'STORE_OWNER') return '/store';
  if (role === 'ADMIN') return '/admin';
  return '/customer';
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isCustomerProtected =
    pathname === '/customer' ||
    pathname.startsWith('/customer/') ||
    pathname === '/reservations' ||
    pathname === '/profile';
  const isStoreProtected = isStoreOwnerRoute(pathname);
  const isAdminProtected = pathname === '/admin' || pathname.startsWith('/admin/');

  if (!isCustomerProtected && !isStoreProtected && !isAdminProtected) {
    return NextResponse.next();
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = token ? await verifyJwtHS256(token) : null;

  if (!session || !session.role) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminProtected && session.role !== 'ADMIN') {
    return NextResponse.redirect(new URL(getHomeForRole(session.role), request.url));
  }

  if (isStoreProtected && session.role !== 'STORE_OWNER') {
    return NextResponse.redirect(new URL(getHomeForRole(session.role), request.url));
  }

  if (isCustomerProtected && session.role !== 'CUSTOMER') {
    return NextResponse.redirect(new URL(getHomeForRole(session.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/customer/:path*',
    '/store',
    '/store/products/:path*',
    '/store/inventory/:path*',
    '/store/reservations/:path*',
    '/store/orders/:path*',
    '/store/profile/:path*',
    '/store-owner/:path*',
    '/admin/:path*',
    '/reservations',
    '/profile',
  ],
};

