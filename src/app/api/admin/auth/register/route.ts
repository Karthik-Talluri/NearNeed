import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import {
  hashPassword,
  setSessionCookie,
  sanitizeUser,
  getSessionUser,
  isAdminAllowlistConfigured,
  isAuthorizedAdminEmail,
} from '@/lib/auth';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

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
    // 2. Email explicitly allowlisted in ADMIN_EMAILS
    const session = await getSessionUser();
    const isExistingAdmin = session?.role === 'ADMIN';
    const allowlistConfigured = isAdminAllowlistConfigured();
    const isAllowlistedEmail = isAuthorizedAdminEmail(email);

    if (!isExistingAdmin && !isAllowlistedEmail) {
      return NextResponse.json(
        {
          error: !allowlistConfigured
            ? 'ADMIN_EMAILS is not configured on this server. Add your email to ADMIN_EMAILS in .env (local) or Vercel Environment Variables and restart/redeploy, then register.'
            : `The email "${email}" is not allowlisted in ADMIN_EMAILS. Only allowlisted administrator emails or an active Admin session can register.`,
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

