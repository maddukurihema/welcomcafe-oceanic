import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  cartItems,
  carts,
  deliveryAssignments,
  deliveryPartners,
  foodItems,
  orderItems,
  orders,
  payments,
  restaurantSettings,
  reviews,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { broadcastRealtimeEvent } from '../realtime.ts';
import { calculateDeliveryQuote } from '../services/distanceService.ts';
import { notifyCustomer } from '../services/emailService.ts';
import { streamOrderInvoicePdf } from '../services/pdfService.ts';
import { buildCartSummary } from './cartRoutes.ts';

const router = Router();

router.use(requireAuth);

router.get('/', async (req: AuthRequest, res) => {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.dbUser!.id))
      .orderBy(desc(orders.createdAt));

    const enriched = await Promise.all(
      userOrders.map(async (order) => {
        const items = await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, order.id));
        const paymentRows = await db
          .select()
          .from(payments)
          .where(eq(payments.orderId, order.id))
          .orderBy(desc(payments.createdAt))
          .limit(1);
        const assignmentRows = await db
          .select({
            id: deliveryAssignments.id,
            status: deliveryAssignments.status,
            partnerName: deliveryPartners.name,
            partnerPhone: deliveryPartners.phone,
            vehicleNumber: deliveryPartners.vehicleNumber,
            currentLat: deliveryPartners.currentLat,
            currentLng: deliveryPartners.currentLng,
          })
          .from(deliveryAssignments)
          .innerJoin(
            deliveryPartners,
            eq(deliveryAssignments.partnerId, deliveryPartners.id)
          )
          .where(eq(deliveryAssignments.orderId, order.id))
          .limit(1);
        const reviewRows = await db
          .select()
          .from(reviews)
          .where(eq(reviews.orderId, order.id))
          .limit(1);

        return {
          ...order,
          items,
          latestPayment: paymentRows[0] || null,
          deliveryAssignment: assignmentRows[0] || null,
          review: reviewRows[0] || null,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    console.error('Error fetching orders:', err);
    res.status(500).json({ error: 'Unable to fetch order history.' });
  }
});

router.post('/', async (req: AuthRequest, res) => {
  try {
    const {
      orderType = 'delivery',
      customerName,
      customerPhone,
      customerEmail,
      deliveryAddress,
      deliveryLat,
      deliveryLng,
      deliveryInstructions = '',
      preferredTime = 'ASAP',
    } = req.body as {
      orderType?: 'delivery' | 'takeaway';
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      deliveryAddress?: string;
      deliveryLat?: number;
      deliveryLng?: number;
      deliveryInstructions?: string;
      preferredTime?: string;
    };

    if (!customerName?.trim() || !customerPhone?.trim()) {
      return res.status(400).json({ error: 'Customer name and contact phone are required.' });
    }
    if (orderType === 'delivery' && !deliveryAddress?.trim()) {
      return res.status(400).json({ error: 'Delivery address is required for home delivery.' });
    }

    const settingsRows = await db.select().from(restaurantSettings).limit(1);
    const settings = settingsRows[0];
    if (settings && !settings.acceptingOnlineOrders) {
      return res.status(400).json({
        error: 'Online ordering is temporarily paused by restaurant administration.',
      });
    }

    const userCarts = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, req.dbUser!.id))
      .limit(1);
    const cart = userCarts[0];
    if (!cart) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    const summary = await buildCartSummary(cart.id, cart.couponCode);
    if (summary.items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }
    if (summary.hasUnavailableItems) {
      return res.status(400).json({
        error: 'Please remove unavailable items from your cart before placing the order.',
      });
    }

    let deliveryFeeInr = 0;
    let deliveryDistanceKm: number | null = null;
    if (orderType === 'delivery') {
      const quote = calculateDeliveryQuote({
        lat: typeof deliveryLat === 'number' ? deliveryLat : null,
        lng: typeof deliveryLng === 'number' ? deliveryLng : null,
        subtotalInr: summary.subtotalInr,
        baseFeeInr: settings?.baseDeliveryFeeInr ?? 45,
        freeAboveInr: settings?.freeDeliveryAboveInr ?? 999,
      });
      if (!quote.withinServiceArea) {
        return res.status(400).json({
          error: 'Delivery address is outside our 25 km service radius from Beach Road, Visakhapatnam.',
        });
      }
      deliveryFeeInr = quote.deliveryFeeInr;
      deliveryDistanceKm = quote.distanceKm;
    }

    const totalInr = Math.max(
      1,
      summary.subtotalInr - summary.discountInr + summary.taxInr + deliveryFeeInr
    );
    const orderNumber = `WCO-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const insertedOrders = await db
      .insert(orders)
      .values({
        orderNumber,
        userId: req.dbUser!.id,
        orderType,
        status: 'Order Placed',
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: (customerEmail || req.dbUser!.email).trim(),
        deliveryAddress:
          orderType === 'takeaway'
            ? 'Takeaway Pickup — WelcomCafe Oceanic, WelcomHotel Devee Grand Bay'
            : deliveryAddress!.trim(),
        deliveryLat: typeof deliveryLat === 'number' ? deliveryLat : null,
        deliveryLng: typeof deliveryLng === 'number' ? deliveryLng : null,
        deliveryDistanceKm,
        deliveryInstructions: deliveryInstructions.trim(),
        preferredTime,
        subtotalInr: summary.subtotalInr,
        taxInr: summary.taxInr,
        deliveryFeeInr,
        discountInr: summary.discountInr,
        totalInr,
        couponCode: summary.appliedCoupon?.code || null,
        paymentMethod: 'razorpay',
        paymentStatus: 'pending',
      })
      .returning();

    const createdOrder = insertedOrders[0];

    await db.insert(orderItems).values(
      summary.items.map((item) => ({
        orderId: createdOrder.id,
        foodItemId: item.foodItemId,
        itemName: item.name,
        unitPriceInr: item.priceInr,
        quantity: item.quantity,
        customizationsText: (item.selectedCustomizations || [])
          .map((c) => `${c.groupName}: ${c.optionName}`)
          .join(', '),
        customizationDeltaInr: item.customizationDeltaInr,
        lineTotalInr: item.lineTotalInr,
        isVeg: item.isVeg,
      }))
    );

    // Clear cart after creating order
    await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await db.update(carts).set({ couponCode: null }).where(eq(carts.id, cart.id));

    broadcastRealtimeEvent('order:created', { order: createdOrder });
    await notifyCustomer({
      userId: req.dbUser!.id,
      email: createdOrder.customerEmail,
      orderId: createdOrder.id,
      title: `Order Placed — ${createdOrder.orderNumber}`,
      message: `We received your ${orderType} order totaling ₹${totalInr}. Complete payment to confirm kitchen preparation.`,
    });

    res.status(201).json(createdOrder);
  } catch (err) {
    console.error('Order creation failed:', err);
    res.status(500).json({ error: 'Unable to create order.' });
  }
});

router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const orderId = Number(req.params.id);
    const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    const order = rows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const isPrivileged = ['admin', 'staff', 'delivery_partner'].includes(req.dbUser!.role);
    if (order.userId !== req.dbUser!.id && !isPrivileged) {
      return res.status(403).json({ error: 'Access denied to this order.' });
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));
    const paymentRows = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id));
    const assignmentRows = await db
      .select({
        id: deliveryAssignments.id,
        status: deliveryAssignments.status,
        partnerName: deliveryPartners.name,
        partnerPhone: deliveryPartners.phone,
        vehicleNumber: deliveryPartners.vehicleNumber,
        currentLat: deliveryPartners.currentLat,
        currentLng: deliveryPartners.currentLng,
      })
      .from(deliveryAssignments)
      .innerJoin(deliveryPartners, eq(deliveryAssignments.partnerId, deliveryPartners.id))
      .where(eq(deliveryAssignments.orderId, order.id))
      .limit(1);

    res.json({
      ...order,
      items,
      payments: paymentRows,
      deliveryAssignment: assignmentRows[0] || null,
    });
  } catch (err) {
    console.error('Error fetching order detail:', err);
    res.status(500).json({ error: 'Unable to load order details.' });
  }
});

router.post('/:id/cancel', async (req: AuthRequest, res) => {
  try {
    const orderId = Number(req.params.id);
    const { reason = 'Cancelled by customer' } = req.body as { reason?: string };

    const rows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, req.dbUser!.id)))
      .limit(1);
    const order = rows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const cancellableStatuses = ['Order Placed', 'Payment Confirmed', 'Restaurant Accepted'];
    if (!cancellableStatuses.includes(order.status)) {
      return res.status(400).json({
        error: `Orders in "${order.status}" status cannot be cancelled online. Please call 0891 660 0101.`,
      });
    }

    const nextPaymentStatus = order.paymentStatus === 'paid' ? 'refunded' : order.paymentStatus;
    if (order.paymentStatus === 'paid') {
      await db
        .update(payments)
        .set({ status: 'refunded', updatedAt: new Date() })
        .where(eq(payments.orderId, order.id));
    }

    const updated = await db
      .update(orders)
      .set({
        status: 'Cancelled',
        paymentStatus: nextPaymentStatus,
        cancellationReason: reason,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();

    broadcastRealtimeEvent('order:updated', { order: updated[0] });
    await notifyCustomer({
      userId: order.userId,
      email: order.customerEmail,
      orderId: order.id,
      title: `Order Cancelled — ${order.orderNumber}`,
      message:
        nextPaymentStatus === 'refunded'
          ? 'Your order has been cancelled and your payment refund has been initiated.'
          : 'Your order has been cancelled.',
    });

    res.json(updated[0]);
  } catch (err) {
    console.error('Error cancelling order:', err);
    res.status(500).json({ error: 'Unable to cancel order.' });
  }
});

router.post('/:id/reorder', async (req: AuthRequest, res) => {
  try {
    const orderId = Number(req.params.id);
    const rows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, req.dbUser!.id)))
      .limit(1);
    const order = rows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const pastItems = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    const userCarts = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, req.dbUser!.id))
      .limit(1);
    let cart = userCarts[0];
    if (!cart) {
      const inserted = await db
        .insert(carts)
        .values({ userId: req.dbUser!.id })
        .returning();
      cart = inserted[0];
    }

    let addedCount = 0;
    for (const pi of pastItems) {
      if (!pi.foodItemId) continue;
      const dishRows = await db
        .select()
        .from(foodItems)
        .where(eq(foodItems.id, pi.foodItemId))
        .limit(1);
      if (dishRows[0]?.isAvailable) {
        await db.insert(cartItems).values({
          cartId: cart.id,
          foodItemId: pi.foodItemId,
          quantity: pi.quantity,
          selectedCustomizations: [],
          specialInstructions: pi.customizationsText ? `Previous: ${pi.customizationsText}` : '',
        });
        addedCount++;
      }
    }

    const summary = await buildCartSummary(cart.id, cart.couponCode);
    res.json({ addedCount, cart: summary });
  } catch (err) {
    console.error('Reorder failed:', err);
    res.status(500).json({ error: 'Unable to reorder items.' });
  }
});

router.post('/:id/review', async (req: AuthRequest, res) => {
  try {
    const orderId = Number(req.params.id);
    const { rating, comment, tags = [] } = req.body as {
      rating: number;
      comment: string;
      tags?: string[];
    };

    if (!rating || rating < 1 || rating > 5 || !comment?.trim()) {
      return res.status(400).json({ error: 'Rating (1-5) and feedback comment are required.' });
    }

    const rows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, req.dbUser!.id)))
      .limit(1);
    const order = rows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (order.status !== 'Delivered') {
      return res.status(400).json({
        error: 'Reviews can only be submitted after your order has been delivered.',
      });
    }

    const existing = await db
      .select()
      .from(reviews)
      .where(eq(reviews.orderId, order.id))
      .limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'You have already reviewed this order.' });
    }

    const inserted = await db
      .insert(reviews)
      .values({
        orderId: order.id,
        userId: req.dbUser!.id,
        rating: Math.round(rating),
        comment: comment.trim(),
        tags: Array.isArray(tags) ? tags : [],
        status: 'pending',
      })
      .returning();

    res.status(201).json(inserted[0]);
  } catch (err) {
    console.error('Review submission failed:', err);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});

router.get('/:id/invoice.pdf', async (req: AuthRequest, res) => {
  try {
    const orderId = Number(req.params.id);
    const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    const order = rows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const isPrivileged = ['admin', 'staff'].includes(req.dbUser!.role);
    if (order.userId !== req.dbUser!.id && !isPrivileged) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));
    const paymentRows = await db
      .select()
      .from(payments)
      .where(eq(payments.orderId, order.id))
      .orderBy(desc(payments.createdAt))
      .limit(1);
    const settingsRows = await db.select().from(restaurantSettings).limit(1);
    const rest = settingsRows[0];

    streamOrderInvoicePdf(res, {
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      orderType: order.orderType,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.customerEmail,
      deliveryAddress: order.deliveryAddress,
      subtotalInr: order.subtotalInr,
      taxInr: order.taxInr,
      deliveryFeeInr: order.deliveryFeeInr,
      discountInr: order.discountInr,
      totalInr: order.totalInr,
      couponCode: order.couponCode,
      razorpayPaymentId: paymentRows[0]?.razorpayPaymentId,
      items,
      restaurant: {
        name: rest?.name || 'WelcomCafe Oceanic Restaurant',
        hotelName: rest?.hotelName || 'WelcomHotel Devee Grand Bay',
        address:
          rest?.address ||
          'Beach Road, Krishna Nagar, Maharani Peta, Visakhapatnam, Andhra Pradesh 530002',
        phone: rest?.phone || '0891 660 0101',
      },
    });
  } catch (err) {
    console.error('Invoice generation error:', err);
    res.status(500).json({ error: 'Unable to generate PDF invoice.' });
  }
});

export default router;
