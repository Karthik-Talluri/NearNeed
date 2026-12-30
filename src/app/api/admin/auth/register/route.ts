import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import {
  hashPassword,
  comparePassword,
  setSessionCookie,
  sanitizeUser,
  getSessionUser,
  isAdminAllowlistConfigured,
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
    const bootstrapSecret = typeof body.bootstrapSecret === 'string' ? body.bootstrapSecret.trim() : '';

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
    // 3. One-time first-admin bootstrap via ADMIN_BOOTSTRAP_SECRET (disabled once an ADMIN exists)
    const session = await getSessionUser();
    const isExistingAdmin = session?.role === 'ADMIN';
    const allowlistConfigured = isAdminAllowlistConfigured();
    const isAllowlistedEmail = isAuthorizedAdminEmail(email);

    const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
    const configuredBootstrap = (process.env.ADMIN_BOOTSTRAP_SECRET || '').trim();
    const isValidBootstrap =
      adminCount === 0 &&
      Boolean(configuredBootstrap) &&
      Boolean(bootstrapSecret) &&
      safeCompareSecret(bootstrapSecret, configuredBootstrap);

    if (!isExistingAdmin && !isAllowlistedEmail && !isValidBootstrap) {
      if (adminCount > 0 && bootstrapSecret) {
        return NextResponse.json(
          {
            error:
              'First-admin bootstrap is disabled because an administrator account already exists. Use an ADMIN_EMAILS allowlisted email or sign in as an existing Admin.',
          },
          { status: 403 }
        );
      }

      return NextResponse.json(
        {
          error: !allowlistConfigured && !(adminCount === 0 && configuredBootstrap)
            ? 'ADMIN_EMAILS is not configured on this server. Add your email to ADMIN_EMAILS in .env (local) or Vercel Environment Variables and restart/redeploy, then register.'
            : `The email "${email}" is not allowlisted in ADMIN_EMAILS. Only allowlisted administrator emails or an active Admin session can register.`,
        },
        { status: 403 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      // Verify account ownership before upgrading an allowlisted existing account to ADMIN
      const ownsExistingAccount = await comparePassword(password, existingUser.password);
      if (!ownsExistingAccount) {
        return NextResponse.json(
          {
            error:
              'This allowlisted email already has a NearNeed account, and the password you entered did not match. Enter your existing account password to upgrade it to Admin, or reset your password first.',
            existingAccount: true,
            canUpgradeExisting: true,
          },
          { status: 409 }
        );
      }

      const upgradedUser =
        existingUser.role === 'ADMIN'
          ? existingUser
          : await prisma.user.update({
              where: { id: existingUser.id },
              data: { role: 'ADMIN' },
            });

      await setSessionCookie({
        userId: upgradedUser.id,
        email: upgradedUser.email,
        role: 'ADMIN',
        name: upgradedUser.name,
      });

      return NextResponse.json(
        {
          user: sanitizeUser(upgradedUser),
          upgraded: existingUser.role !== 'ADMIN',
        },
        { status: 200 }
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

