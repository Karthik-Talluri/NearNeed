import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { comparePassword, setSessionCookie, sanitizeUser } from '@/lib/auth';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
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
        { error: 'Invalid email address or password' },
        { status: 401 }
      );
    }

    const isPasswordValid = await comparePassword(password, user.password);

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Invalid email address or password' },
        { status: 401 }
      );
    }

    // Set secure HTTP-only cookie session
    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const safeUser = sanitizeUser(user);
    return NextResponse.json({ user: safeUser }, { status: 200 });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          'An unexpected error occurred. Please try again.'
        ),
      },
      { status: 500 }
    );
  }
}
