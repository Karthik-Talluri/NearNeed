import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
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
  const bootstrapConfigured = Boolean((process.env.ADMIN_BOOTSTRAP_SECRET || '').trim());

  let adminExists = true;
  try {
    const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
    adminExists = adminCount > 0;
  } catch {
    adminExists = true;
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      {
        validEmail: false,
        configured,
        allowlisted: false,
        hasActiveAdminSession,
        adminExists,
        bootstrapConfigured,
      },
      { status: 200 }
    );
  }

  const allowlisted = isAuthorizedAdminEmail(email);
  let existingAccount = false;
  let alreadyAdmin = false;

  if (allowlisted || hasActiveAdminSession) {
    try {
      const existing = await prisma.user.findUnique({
        where: { email },
        select: { role: true },
      });
      existingAccount = Boolean(existing);
      alreadyAdmin = existing?.role === 'ADMIN';
    } catch {
      existingAccount = false;
    }
  }

  return NextResponse.json(
    {
      validEmail: true,
      configured,
      allowlisted,
      hasActiveAdminSession,
      adminExists,
      bootstrapConfigured,
      existingAccount,
      alreadyAdmin,
    },
    { status: 200 }
  );
}
