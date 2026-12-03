import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  deliveryAssignments,
  deliveryPartners,
  orderItems,
  orders,
} from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { broadcastRealtimeEvent } from '../realtime.ts';
import { notifyCustomer } from '../services/emailService.ts';

const router = Router();

router.use(requireAuth, requireRole(['delivery_partner', 'admin']));

router.get('/dashboard', async (req: AuthRequest, res) => {
  try {
    // If admin is inspecting, allow selecting partnerId via query or list all assignments
    const partnerRows = await db
      .select()
      .from(deliveryPartners)
      .where(eq(deliveryPartners.userId, req.dbUser!.id))
      .limit(1);

    let partner = partnerRows[0];
    if (!partner && req.dbUser!.role === 'admin') {
      const allPartners = await db.select().from(deliveryPartners).limit(1);
      partner = allPartners[0];
    }

    const assignmentsQuery = partner && req.dbUser!.role !== 'admin'
      ? await db
          .select({
            assignment: deliveryAssignments,
            order: orders,
            partner: deliveryPartners,
          })
          .from(deliveryAssignments)
          .innerJoin(orders, eq(deliveryAssignments.orderId, orders.id))
          .innerJoin(deliveryPartners, eq(deliveryAssignments.partnerId, deliveryPartners.id))
          .where(eq(deliveryAssignments.partnerId, partner.id))
          .orderBy(desc(deliveryAssignments.assignedAt))
      : await db
          .select({
            assignment: deliveryAssignments,
            order: orders,
            partner: deliveryPartners,
          })
          .from(deliveryAssignments)
          .innerJoin(orders, eq(deliveryAssignments.orderId, orders.id))
          .innerJoin(deliveryPartners, eq(deliveryAssignments.partnerId, deliveryPartners.id))
          .orderBy(desc(deliveryAssignments.assignedAt));

    const enriched = await Promise.all(
      assignmentsQuery.map(async (row) => {
        const items = await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, row.order.id));
        return {
          ...row.assignment,
          partner: row.partner,
          order: {
            ...row.order,
            items,
          },
        };
      })
    );

    res.json({
      partner: partner || null,
      assignments: enriched,
    });
  } catch (err) {
    console.error('Delivery dashboard error:', err);
    res.status(500).json({ error: 'Unable to load delivery assignments.' });
  }
});

router.post('/assignments/:id/respond', async (req: AuthRequest, res) => {
  try {
    const assignmentId = Number(req.params.id);
    const { action, reason } = req.body as {
      action: 'accept' | 'reject';
      reason?: string;
    };

    const rows = await db
      .select()
      .from(deliveryAssignments)
      .where(eq(deliveryAssignments.id, assignmentId))
      .limit(1);
    const assignment = rows[0];
    if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });

    if (action === 'accept') {
      const updated = await db
        .update(deliveryAssignments)
        .set({ status: 'accepted', acceptedAt: new Date() })
        .where(eq(deliveryAssignments.id, assignment.id))
        .returning();
      broadcastRealtimeEvent('delivery:updated', { assignment: updated[0] });
      return res.json(updated[0]);
    }

    const updated = await db
      .update(deliveryAssignments)
      .set({
        status: 'rejected',
        rejectionReason: reason || 'Partner unavailable',
      })
      .where(eq(deliveryAssignments.id, assignment.id))
      .returning();
    broadcastRealtimeEvent('delivery:updated', { assignment: updated[0] });
    res.json(updated[0]);
  } catch (err) {
    console.error('Assignment response error:', err);
    res.status(500).json({ error: 'Unable to update assignment response.' });
  }
});

router.post('/assignments/:id/status', async (req: AuthRequest, res) => {
  try {
    const assignmentId = Number(req.params.id);
    const { status } = req.body as { status: 'picked_up' | 'delivered' };

    const rows = await db
      .select()
      .from(deliveryAssignments)
      .where(eq(deliveryAssignments.id, assignmentId))
      .limit(1);
    const assignment = rows[0];
    if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });

    const now = new Date();
    const updatedAssign = await db
      .update(deliveryAssignments)
      .set({
        status,
        pickedUpAt: status === 'picked_up' ? now : assignment.pickedUpAt,
        deliveredAt: status === 'delivered' ? now : assignment.deliveredAt,
      })
      .where(eq(deliveryAssignments.id, assignment.id))
      .returning();

    const nextOrderStatus = status === 'picked_up' ? 'Out for Delivery' : 'Delivered';
    const updatedOrders = await db
      .update(orders)
      .set({ status: nextOrderStatus, updatedAt: now })
      .where(eq(orders.id, assignment.orderId))
      .returning();

    const updatedOrder = updatedOrders[0];
    broadcastRealtimeEvent('order:updated', { order: updatedOrder });
    broadcastRealtimeEvent('delivery:updated', { assignment: updatedAssign[0] });

    if (updatedOrder) {
      await notifyCustomer({
        userId: updatedOrder.userId,
        email: updatedOrder.customerEmail,
        orderId: updatedOrder.id,
        title: `Order ${nextOrderStatus} — ${updatedOrder.orderNumber}`,
        message:
          status === 'picked_up'
            ? 'Your order has been picked up and is on its way from WelcomCafe Oceanic.'
            : 'Your order has been delivered. Enjoy your meal!',
      });
    }

    res.json({ assignment: updatedAssign[0], order: updatedOrder });
  } catch (err) {
    console.error('Delivery status update error:', err);
    res.status(500).json({ error: 'Unable to update delivery status.' });
  }
});

router.post('/location', async (req: AuthRequest, res) => {
  try {
    const { lat, lng, partnerId } = req.body as {
      lat: number;
      lng: number;
      partnerId?: number;
    };
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    }

    let targetId = partnerId;
    if (!targetId) {
      const own = await db
        .select()
        .from(deliveryPartners)
        .where(eq(deliveryPartners.userId, req.dbUser!.id))
        .limit(1);
      targetId = own[0]?.id;
    }

    if (!targetId) {
      return res.status(404).json({ error: 'Delivery partner profile not found.' });
    }

    const updated = await db
      .update(deliveryPartners)
      .set({ currentLat: lat, currentLng: lng })
      .where(eq(deliveryPartners.id, targetId))
      .returning();

    broadcastRealtimeEvent('delivery:updated', { partner: updated[0] });
    res.json(updated[0]);
  } catch (err) {
    console.error('Location update error:', err);
    res.status(500).json({ error: 'Unable to update location.' });
  }
});

export default router;
