import { NextResponse } from 'next/server';
import { prisma, getSafeDatabaseErrorMessage } from '@/lib/prisma';
import { hashPassword, setSessionCookie, sanitizeUser } from '@/lib/auth';
import { Role } from '@prisma/client';

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const { role, phone, address, city } = body;

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Name, email, and password are required' },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address (e.g. name@example.com).' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email address already exists' },
        { status: 409 }
      );
    }

    // Hash the password securely
    const hashedPassword = await hashPassword(password);

    // Prevent public registration of ADMIN role
    let requestedRole: Role = Role.CUSTOMER;
    if (role === 'STORE_OWNER') {
      requestedRole = Role.STORE_OWNER;
    } else if (role === 'CUSTOMER') {
      requestedRole = Role.CUSTOMER;
    }

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: requestedRole,
        phone: typeof phone === 'string' && phone.trim() ? phone.trim() : null,
        address: typeof address === 'string' && address.trim() ? address.trim() : null,
        city: typeof city === 'string' && city.trim() ? city.trim() : 'Chennai, Tamil Nadu',
      },
    });

    // Create session cookie
    await setSessionCookie({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role,
    });

    const safeUser = sanitizeUser(newUser);
    return NextResponse.json({ user: safeUser }, { status: 201 });
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      {
        error: getSafeDatabaseErrorMessage(
          error,
          'Failed to create account. Please try again.'
        ),
      },
      { status: 500 }
    );
  }
}
