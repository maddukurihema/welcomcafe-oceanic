import crypto from 'crypto';
import { Router } from 'express';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { orders, payments } from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { broadcastRealtimeEvent } from '../realtime.ts';
import { notifyCustomer } from '../services/emailService.ts';
import {
  createGatewayOrder,
  getRazorpayPublicConfig,
  signOrderPayload,
  verifyRazorpaySignature,
  verifyWebhookSignature,
} from '../services/razorpayService.ts';

const router = Router();

router.get('/config', (_req, res) => {
  res.json(getRazorpayPublicConfig());
});

router.post('/create-order', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { orderId } = req.body as { orderId: number };
    if (!orderId) return res.status(400).json({ error: 'Order ID is required.' });

    const orderRows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, Number(orderId)), eq(orders.userId, req.dbUser!.id)))
      .limit(1);

    const order = orderRows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (order.paymentStatus === 'paid') {
      return res.status(409).json({ error: 'Payment has already been completed for this order.' });
    }

    if (order.status === 'Cancelled') {
      return res.status(400).json({ error: 'Cannot pay for a cancelled order.' });
    }

    // Check if an unpaid gateway order already exists to prevent duplicate gateway orders
    const existingPayments = await db
      .select()
      .from(payments)
      .where(and(eq(payments.orderId, order.id), eq(payments.status, 'created')))
      .limit(1);

    if (existingPayments.length > 0) {
      const existing = existingPayments[0];
      const cfg = getRazorpayPublicConfig();
      return res.json({
        razorpayOrderId: existing.razorpayOrderId,
        amountPaise: existing.amountInr * 100,
        currency: existing.currency,
        keyId: cfg.keyId,
        mode: cfg.mode,
        orderNumber: order.orderNumber,
      });
    }

    const gatewayOrder = await createGatewayOrder({
      amountInr: order.totalInr,
      receipt: order.orderNumber,
      notes: { orderNumber: order.orderNumber, customerEmail: order.customerEmail },
    });

    const idempotencyKey = `pay_${order.id}_${order.orderNumber}_${Date.now()}`;
    await db.insert(payments).values({
      orderId: order.id,
      gateway: 'razorpay',
      razorpayOrderId: gatewayOrder.razorpayOrderId,
      amountInr: order.totalInr,
      currency: gatewayOrder.currency,
      status: 'created',
      idempotencyKey,
    });

    const cfg = getRazorpayPublicConfig();
    res.json({
      razorpayOrderId: gatewayOrder.razorpayOrderId,
      amountPaise: gatewayOrder.amountPaise,
      currency: gatewayOrder.currency,
      keyId: cfg.keyId,
      mode: cfg.mode,
      orderNumber: order.orderNumber,
    });
  } catch (err) {
    console.error('Payment order creation failed:', err);
    res.status(500).json({ error: 'Unable to initiate payment order.' });
  }
});

router.post('/verify', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      method = 'upi',
      isTestModeSimulation = false,
    } = req.body as {
      orderId: number;
      razorpayOrderId: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
      method?: string;
      isTestModeSimulation?: boolean;
    };

    const orderRows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, Number(orderId)), eq(orders.userId, req.dbUser!.id)))
      .limit(1);
    const order = orderRows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    // Prevent duplicate payment processing
    if (order.paymentStatus === 'paid') {
      return res.json({ verified: true, alreadyPaid: true, order });
    }

    const payRows = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.orderId, order.id),
          eq(payments.razorpayOrderId, razorpayOrderId)
        )
      )
      .limit(1);
    const paymentRecord = payRows[0];
    if (!paymentRecord) {
      return res.status(404).json({ error: 'Payment record not found for this order.' });
    }
    if (paymentRecord.status === 'captured') {
      return res.json({ verified: true, alreadyPaid: true, order });
    }

    const cfg = getRazorpayPublicConfig();
    let finalPaymentId = razorpayPaymentId || '';
    let finalSignature = razorpaySignature || '';

    if (cfg.mode === 'test_mode' && isTestModeSimulation && razorpayOrderId.startsWith('order_test_')) {
      finalPaymentId = `pay_test_${crypto.randomBytes(8).toString('hex')}`;
      finalSignature = signOrderPayload(razorpayOrderId, finalPaymentId);
    }

    const valid = verifyRazorpaySignature(
      razorpayOrderId,
      finalPaymentId,
      finalSignature
    );

    if (!valid) {
      await db
        .update(payments)
        .set({
          status: 'failed',
          rawResponse: { reason: 'Invalid HMAC signature' },
          updatedAt: new Date(),
        })
        .where(eq(payments.id, paymentRecord.id));

      await db
        .update(orders)
        .set({ paymentStatus: 'failed', updatedAt: new Date() })
        .where(eq(orders.id, order.id));

      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    await db
      .update(payments)
      .set({
        razorpayPaymentId: finalPaymentId,
        razorpaySignature: finalSignature,
        method,
        status: 'captured',
        updatedAt: new Date(),
      })
      .where(eq(payments.id, paymentRecord.id));

    const updatedOrders = await db
      .update(orders)
      .set({
        paymentStatus: 'paid',
        paymentMethod: method,
        status: order.status === 'Order Placed' ? 'Payment Confirmed' : order.status,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();

    const updatedOrder = updatedOrders[0];
    broadcastRealtimeEvent('order:updated', { order: updatedOrder });
    await notifyCustomer({
      userId: order.userId,
      email: order.customerEmail,
      orderId: order.id,
      title: `Payment Confirmed — ${order.orderNumber}`,
      message: `Your payment of ₹${order.totalInr} via ${method.toUpperCase()} has been verified.`,
    });

    res.json({ verified: true, order: updatedOrder, paymentId: finalPaymentId });
  } catch (err) {
    console.error('Payment verification error:', err);
    res.status(500).json({ error: 'Payment verification failed.' });
  }
});

router.post('/fail', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { orderId, razorpayOrderId, reason = 'Cancelled by user' } = req.body as {
      orderId: number;
      razorpayOrderId?: string;
      reason?: string;
    };

    const orderRows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, Number(orderId)), eq(orders.userId, req.dbUser!.id)))
      .limit(1);
    const order = orderRows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.paymentStatus === 'paid') {
      return res.status(409).json({ error: 'Order is already paid.' });
    }

    if (razorpayOrderId) {
      await db
        .update(payments)
        .set({
          status: 'failed',
          rawResponse: { reason },
          updatedAt: new Date(),
        })
        .where(eq(payments.razorpayOrderId, razorpayOrderId));
    }

    const updated = await db
      .update(orders)
      .set({ paymentStatus: 'failed', updatedAt: new Date() })
      .where(eq(orders.id, order.id))
      .returning();

    broadcastRealtimeEvent('order:updated', { order: updated[0] });
    res.json({ recordedFailure: true, order: updated[0] });
  } catch (err) {
    console.error('Error recording payment failure:', err);
    res.status(500).json({ error: 'Unable to record payment failure.' });
  }
});

router.post('/webhook', async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    const rawBody = JSON.stringify(req.body);
    if (!signature || !verifyWebhookSignature(rawBody, signature)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const event = req.body?.event;
    const entity = req.body?.payload?.payment?.entity;
    if (event === 'payment.captured' && entity?.order_id) {
      const payRows = await db
        .select()
        .from(payments)
        .where(eq(payments.razorpayOrderId, entity.order_id))
        .limit(1);
      if (payRows.length > 0 && payRows[0].status !== 'captured') {
        await db
          .update(payments)
          .set({
            status: 'captured',
            razorpayPaymentId: entity.id,
            method: entity.method || 'razorpay',
            rawResponse: req.body,
            updatedAt: new Date(),
          })
          .where(eq(payments.id, payRows[0].id));

        const updatedOrders = await db
          .update(orders)
          .set({
            paymentStatus: 'paid',
            status: 'Payment Confirmed',
            updatedAt: new Date(),
          })
          .where(eq(orders.id, payRows[0].orderId))
          .returning();
        if (updatedOrders[0]) {
          broadcastRealtimeEvent('order:updated', { order: updatedOrders[0] });
        }
      }
    }

    res.json({ received: true });
  } catch (err) {
    console.error('Webhook processing error:', err);
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

export default router;
