import nodemailer from 'nodemailer';
import { db } from '../../db/index.ts';
import { notifications } from '../../db/schema.ts';
import { broadcastRealtimeEvent } from '../realtime.ts';

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;

  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: { user, pass },
  });
}

export async function notifyCustomer(params: {
  userId: number;
  email?: string;
  title: string;
  message: string;
  type?: string;
  orderId?: number;
}) {
  try {
    const inserted = await db
      .insert(notifications)
      .values({
        userId: params.userId,
        title: params.title,
        message: params.message,
        type: params.type || 'order',
        orderId: params.orderId || null,
      })
      .returning();

    broadcastRealtimeEvent('notification:created', {
      userId: params.userId,
      notification: inserted[0],
    });

    const transporter = getTransporter();
    if (transporter && params.email) {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'WelcomCafe Oceanic <noreply@welcomcafeoceanic.local>',
        to: params.email,
        subject: params.title,
        text: params.message,
      });
    }
  } catch (err) {
    console.error('Notification dispatch failed (non-blocking):', err);
  }
}
