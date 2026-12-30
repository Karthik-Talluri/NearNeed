import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import {
  comparePassword,
  setSessionCookie,
  sanitizeUser,
  isAuthorizedAdminEmail,
} from '@/lib/auth';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email address and password are required.' },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'No administrator account found for this email. Please register an authorized administrator account first.' },
        { status: 404 }
      );
    }

    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Incorrect password. Please try again.' },
        { status: 401 }
      );
    }

    const isAllowlistedAdmin = isAuthorizedAdminEmail(user.email);
    const effectiveRole =
      user.role === 'ADMIN' || isAllowlistedAdmin ? 'ADMIN' : user.role;

    if (effectiveRole !== 'ADMIN') {
      return NextResponse.json(
        {
          error:
            'Access denied. This account does not have administrator privileges. Customer and Store Owner accounts cannot access the Admin Portal.',
        },
        { status: 403 }
      );
    }

    // Persist ADMIN role in PostgreSQL if allowlisted user was previously CUSTOMER/STORE_OWNER
    const persistedUser =
      user.role === 'ADMIN'
        ? user
        : await prisma.user.update({
            where: { id: user.id },
            data: { role: 'ADMIN' },
          });

    await setSessionCookie({
      userId: persistedUser.id,
      email: persistedUser.email,
      role: 'ADMIN',
      name: persistedUser.name,
    });

    return NextResponse.json(
      { user: sanitizeUser(persistedUser) },
      { status: 200 }
    );
  } catch (error) {
    console.error('Admin login error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          'An unexpected error occurred during administrator sign in.'
        ),
      },
      { status: 500 }
    );
  }
}

