import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import {
  comparePassword,
  setSessionCookie,
  sanitizeUser,
  isDemoAuthEnabled,
  isAuthorizedAdminEmail,
} from '@/lib/auth';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

const DEMO_DEFAULT_NAMES: Record<string, string> = {
  CUSTOMER: 'Demo Customer',
  STORE_OWNER: 'Demo Store Owner',
  ADMIN: 'Demo Admin',
};

const DEMO_USER_IDS: Record<string, string> = {
  CUSTOMER: 'demo-customer',
  STORE_OWNER: 'demo-store-owner',
  ADMIN: 'demo-admin',
};

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const demoMode = Boolean(body.demoMode);
    const demoRole = typeof body.demoRole === 'string' ? body.demoRole.toUpperCase() : '';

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

    // Development-only demo authentication (strictly disabled in production)
    if (demoMode && isDemoAuthEnabled()) {
      const resolvedRole = ['CUSTOMER', 'STORE_OWNER', 'ADMIN'].includes(demoRole)
        ? demoRole
        : 'CUSTOMER';
      const localPart = email.split('@')[0] || 'demo';
      const displayName =
        DEMO_DEFAULT_NAMES[resolvedRole] ||
        localPart.charAt(0).toUpperCase() + localPart.slice(1);
      const demoUser = {
        id: DEMO_USER_IDS[resolvedRole] || `demo-${resolvedRole.toLowerCase()}`,
        email,
        name: displayName,
        role: resolvedRole,
        city: 'Chennai, Tamil Nadu',
        isDemo: true,
      };

      await setSessionCookie({
        userId: demoUser.id,
        email: demoUser.email,
        role: demoUser.role,
        name: demoUser.name,
        isDemo: true,
      });

      return NextResponse.json({ user: demoUser, isDemo: true }, { status: 200 });
    }

    // Standard production authentication against PostgreSQL
    const user = await prisma.user.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'No account found with this email address. Please register first.' },
        { status: 404 }
      );
    }

    const isPasswordValid = await comparePassword(password, user.password);

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Incorrect password. Please try again or use Forgot Password.' },
        { status: 401 }
      );
    }

    const effectiveRole =
      user.role === 'ADMIN' || isAuthorizedAdminEmail(user.email) ? 'ADMIN' : user.role;

    // Set secure HTTP-only cookie session
    await setSessionCookie({
      userId: user.id,
      email: user.email,
      role: effectiveRole,
    });

    const safeUser = { ...sanitizeUser(user), role: effectiveRole };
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
