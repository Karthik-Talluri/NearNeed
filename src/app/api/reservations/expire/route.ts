import { NextResponse } from 'next/server';
import { expireOverdueReservations } from '@/lib/reservationExpiry';

export async function POST() {
  try {
    const expiredCount = await expireOverdueReservations();
    return NextResponse.json({ expiredCount }, { status: 200 });
  } catch (error) {
    console.error('Expire reservations job error:', error);
    return NextResponse.json({ error: 'Failed to process reservation expiries.' }, { status: 500 });
  }
}

