import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser, sanitizeUser, isDemoAuthEnabled, isAuthorizedAdminEmail } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const demoModeEnabled = isDemoAuthEnabled();

  try {
    const session = await getSessionUser();

    if (!session) {
      return NextResponse.json({ user: null, demoModeEnabled }, { status: 200 });
    }

    // Handle development-only demo session without requiring a DB user record
    if (session.isDemo) {
      if (!demoModeEnabled) {
        return NextResponse.json({ user: null, demoModeEnabled: false }, { status: 200 });
      }
      return NextResponse.json(
        {
          user: {
            id: session.userId,
            email: session.email,
            name: session.name || 'Demo User',
            role: session.role,
            city: 'Chennai, Tamil Nadu',
            isDemo: true,
          },
          demoModeEnabled,
        },
        { status: 200 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
    });

    if (!user) {
      return NextResponse.json({ user: null, demoModeEnabled }, { status: 200 });
    }

    const effectiveRole =
      user.role === 'ADMIN' || isAuthorizedAdminEmail(user.email) ? 'ADMIN' : user.role;

    const safeUser = { ...sanitizeUser(user), role: effectiveRole };
    return NextResponse.json({ user: safeUser, demoModeEnabled }, { status: 200 });
  } catch (error) {
    console.error('Auth me error:', error);
    return NextResponse.json({ user: null, demoModeEnabled }, { status: 200 });
  }
}
