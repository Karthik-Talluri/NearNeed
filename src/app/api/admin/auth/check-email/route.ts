import { NextResponse } from 'next/server';
import {
  getSessionUser,
  isAdminAllowlistConfigured,
  isAuthorizedAdminEmail,
} from '@/lib/auth';

export const dynamic = 'force-dynamic';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = (searchParams.get('email') || '').trim().toLowerCase();

  const session = await getSessionUser();
  const hasActiveAdminSession = session?.role === 'ADMIN';
  const configured = isAdminAllowlistConfigured();

  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      {
        validEmail: false,
        configured,
        allowlisted: false,
        hasActiveAdminSession,
      },
      { status: 200 }
    );
  }

  return NextResponse.json(
    {
      validEmail: true,
      configured,
      allowlisted: isAuthorizedAdminEmail(email),
      hasActiveAdminSession,
    },
    { status: 200 }
  );
}

