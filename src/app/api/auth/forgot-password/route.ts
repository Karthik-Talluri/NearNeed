import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const redirectAfter =
      typeof body.redirect === 'string' && body.redirect.startsWith('/')
        ? body.redirect
        : '/admin/login';

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true },
    });

    // Never reveal whether an arbitrary email is unregistered unless needed;
    // return generic success when user is missing.
    if (!user) {
      return NextResponse.json(
        {
          ok: true,
          delivery: 'none',
          message:
            'If an account exists for this email address, password reset instructions have been prepared.',
        },
        { status: 200 }
      );
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const origin = new URL(request.url).origin;
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}&redirect=${encodeURIComponent(redirectAfter)}`;

    const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
    const fromEmail = (process.env.EMAIL_FROM || 'NearNeed <onboarding@resend.dev>').trim();

    if (resendApiKey) {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [user.email],
          subject: 'NearNeed Password Reset',
          html: `<p>Hello ${user.name},</p><p>Use the link below to reset your NearNeed password (expires in 15 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
        }),
      });

      if (!emailRes.ok) {
        console.error('Resend email delivery failed:', emailRes.status);
        return NextResponse.json(
          { error: 'Unable to send password reset email. Please check your email provider configuration.' },
          { status: 502 }
        );
      }

      return NextResponse.json(
        {
          ok: true,
          delivery: 'email',
          message: 'Password reset link sent to your email address.',
        },
        { status: 200 }
      );
    }

    if (process.env.NODE_ENV === 'development') {
      console.info(`[NearNeed Dev] Password reset link for ${user.email}: ${resetUrl}`);
      return NextResponse.json(
        {
          ok: true,
          delivery: 'dev_preview',
          resetUrl,
          message: 'Development mode: use the generated reset link below to set a new password.',
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        error:
          'Email delivery is not configured on this server (RESEND_API_KEY is missing). Project owners can reset an account password securely via: npm run auth:reset-password <email>',
      },
      { status: 503 }
    );
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          'An unexpected error occurred while creating a password reset request.'
        ),
      },
      { status: 500 }
    );
  }
}

