import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import {
  hashPassword,
  setSessionCookie,
  sanitizeUser,
  getSessionUser,
  isAuthorizedAdminEmail,
} from '@/lib/auth';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

function safeCompareSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
    const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Full name, email address, and password are required.' },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    if (confirmPassword && password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match.' },
        { status: 400 }
      );
    }

    // Never trust role from request body; require server-side admin authorization:
    // 1. Authenticated existing ADMIN session, OR
    // 2. Email explicitly allowlisted in ADMIN_EMAILS, OR
    // 3. Valid ADMIN_INVITE_CODE configured on the server
    const session = await getSessionUser();
    const isExistingAdmin = session?.role === 'ADMIN';
    const isAllowlistedEmail = isAuthorizedAdminEmail(email);
    const configuredInviteCode = (process.env.ADMIN_INVITE_CODE || '').trim();
    const isValidInviteCode =
      Boolean(configuredInviteCode) &&
      Boolean(inviteCode) &&
      safeCompareSecret(inviteCode, configuredInviteCode);

    if (!isExistingAdmin && !isAllowlistedEmail && !isValidInviteCode) {
      return NextResponse.json(
        {
          error: configuredInviteCode
            ? 'Invalid administrator invitation code or unauthorized email.'
            : 'Administrator registration requires a server-configured ADMIN_INVITE_CODE, an allowlisted ADMIN_EMAILS address, or an active Admin session.',
        },
        { status: 403 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email address already exists.' },
        { status: 409 }
      );
    }

    const hashedPassword = await hashPassword(password);

    const newAdmin = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: 'ADMIN',
        city: 'Chennai, Tamil Nadu',
      },
    });

    await setSessionCookie({
      userId: newAdmin.id,
      email: newAdmin.email,
      role: 'ADMIN',
      name: newAdmin.name,
    });

    return NextResponse.json(
      { user: sanitizeUser(newAdmin) },
      { status: 201 }
    );
  } catch (error) {
    console.error('Admin registration error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          'An unexpected error occurred during administrator registration.'
        ),
      },
      { status: 500 }
    );
  }
}

