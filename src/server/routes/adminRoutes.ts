import { Router } from 'express';
import { asc, desc, eq, ne } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  coupons,
  deliveryAssignments,
  deliveryPartners,
  foodCategories,
  foodCustomizations,
  foodItems,
  orderItems,
  orders,
  payments,
  restaurantSettings,
  reviews,
  users,
  type OpeningHoursRow,
} from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { broadcastRealtimeEvent } from '../realtime.ts';
import { notifyCustomer } from '../services/emailService.ts';
import { streamAdminReportPdf } from '../services/pdfService.ts';

const router = Router();

router.use(requireAuth, requireRole(['admin', 'staff']));

router.get('/analytics', async (_req, res) => {
  try {
    const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const allItems = await db.select().from(orderItems);
    const allPayments = await db.select().from(payments);

    const nonCancelled = allOrders.filter((o) => o.status !== 'Cancelled');
    const completed = allOrders.filter((o) => o.status === 'Delivered');
    const pending = allOrders.filter(
      (o) => !['Delivered', 'Cancelled'].includes(o.status)
    );

    const totalRevenueInr = nonCancelled
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + o.totalInr, 0);

    const totalOrderValue = nonCancelled.reduce((sum, o) => sum + o.totalInr, 0);
    const averageOrderValueInr =
      nonCancelled.length > 0 ? Math.round(totalOrderValue / nonCancelled.length) : 0;

    // Item popularity
    const itemStatsMap: Record<string, { name: string; quantity: number; revenueInr: number }> = {};
    for (const oi of allItems) {
      if (!itemStatsMap[oi.itemName]) {
        itemStatsMap[oi.itemName] = { name: oi.itemName, quantity: 0, revenueInr: 0 };
      }
      itemStatsMap[oi.itemName].quantity += oi.quantity;
      itemStatsMap[oi.itemName].revenueInr += oi.lineTotalInr;
    }
    const popularItems = Object.values(itemStatsMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 8);

    // Daily sales breakdown (last 14 days present in data)
    const dailyMap: Record<string, { date: string; orders: number; revenueInr: number }> = {};
    const monthlyMap: Record<string, { month: string; orders: number; revenueInr: number }> = {};
    for (const o of nonCancelled) {
      const d = new Date(o.createdAt);
      const dayKey = d.toISOString().slice(0, 10);
      const monthKey = d.toISOString().slice(0, 7);
      if (!dailyMap[dayKey]) dailyMap[dayKey] = { date: dayKey, orders: 0, revenueInr: 0 };
      dailyMap[dayKey].orders += 1;
      if (o.paymentStatus === 'paid') dailyMap[dayKey].revenueInr += o.totalInr;

      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { month: monthKey, orders: 0, revenueInr: 0 };
      }
      monthlyMap[monthKey].orders += 1;
      if (o.paymentStatus === 'paid') monthlyMap[monthKey].revenueInr += o.totalInr;
    }

    const paymentStats = {
      paid: allOrders.filter((o) => o.paymentStatus === 'paid').length,
      pending: allOrders.filter((o) => o.paymentStatus === 'pending').length,
      failed: allOrders.filter((o) => o.paymentStatus === 'failed').length,
      refunded: allOrders.filter((o) => o.paymentStatus === 'refunded').length,
      totalTransactions: allPayments.length,
    };

    res.json({
      totalRevenueInr,
      totalOrders: allOrders.length,
      pendingOrders: pending.length,
      completedOrders: completed.length,
      averageOrderValueInr,
      popularItems,
      dailySales: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)).slice(-14),
      monthlySales: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)),
      paymentStats,
    });
  } catch (err) {
    console.error('Admin analytics error:', err);
    res.status(500).json({ error: 'Unable to load analytics.' });
  }
});

// Food & Category Management
router.get('/menu', async (_req, res) => {
  try {
    const items = await db
      .select({
        id: foodItems.id,
        categoryId: foodItems.categoryId,
        categoryName: foodCategories.name,
        name: foodItems.name,
        slug: foodItems.slug,
        description: foodItems.description,
        priceInr: foodItems.priceInr,
        isVeg: foodItems.isVeg,
        isAvailable: foodItems.isAvailable,
        isPopular: foodItems.isPopular,
        isFeatured: foodItems.isFeatured,
        isSampleData: foodItems.isSampleData,
        prepTimeMinutes: foodItems.prepTimeMinutes,
        imageUrl: foodItems.imageUrl,
        imageSourceNote: foodItems.imageSourceNote,
      })
      .from(foodItems)
      .innerJoin(foodCategories, eq(foodItems.categoryId, foodCategories.id))
      .orderBy(asc(foodItems.id));
    res.json(items);
  } catch (err) {
    console.error('Admin menu list error:', err);
    res.status(500).json({ error: 'Unable to fetch menu items.' });
  }
});

router.post('/menu', async (req, res) => {
  try {
    const {
      categoryId,
      name,
      description,
      priceInr,
      isVeg = true,
      isAvailable = true,
      isPopular = false,
      isFeatured = false,
      prepTimeMinutes = 20,
      imageUrl,
      customizations = [],
    } = req.body as {
      categoryId: number;
      name: string;
      description: string;
      priceInr: number;
      isVeg?: boolean;
      isAvailable?: boolean;
      isPopular?: boolean;
      isFeatured?: boolean;
      prepTimeMinutes?: number;
      imageUrl: string;
      customizations?: { groupName: string; optionName: string; priceDeltaInr: number }[];
    };

    if (!name?.trim() || !description?.trim() || !categoryId || !priceInr) {
      return res.status(400).json({ error: 'Name, category, description, and price are required.' });
    }

    const slug = `${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;

    const inserted = await db
      .insert(foodItems)
      .values({
        categoryId: Number(categoryId),
        name: name.trim(),
        slug,
        description: description.trim(),
        priceInr: Number(priceInr),
        isVeg: Boolean(isVeg),
        isAvailable: Boolean(isAvailable),
        isPopular: Boolean(isPopular),
        isFeatured: Boolean(isFeatured),
        isSampleData: false,
        prepTimeMinutes: Number(prepTimeMinutes) || 20,
        imageUrl:
          imageUrl?.trim() ||
          'https://lh3.googleusercontent.com/grass-cs/AABkmLdQ-WixU3nzDWkTLdwnIAd6Z69JDb6P4awPm1pU94bS0v1miwb5SWEynB1oSVYaf2GEU5Hfc3H4KXYfImk6PfjEwh8EBRVG5Ziz168gXOSWmejoeOr2KaIvyq2NnitONi3KwM0S=w344-h448-p-k-no',
        imageSourceNote: 'Admin Managed Dish',
      })
      .returning();

    const item = inserted[0];
    if (Array.isArray(customizations) && customizations.length > 0) {
      await db.insert(foodCustomizations).values(
        customizations.map((c) => ({
          foodItemId: item.id,
          groupName: c.groupName,
          optionName: c.optionName,
          priceDeltaInr: Number(c.priceDeltaInr) || 0,
        }))
      );
    }

    broadcastRealtimeEvent('menu:updated', { itemId: item.id });
    res.status(201).json(item);
  } catch (err) {
    console.error('Error creating food item:', err);
    res.status(500).json({ error: 'Unable to add food item.' });
  }
});

router.patch('/menu/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const {
      categoryId,
      name,
      description,
      priceInr,
      isVeg,
      isAvailable,
      isPopular,
      isFeatured,
      isSampleData,
      prepTimeMinutes,
      imageUrl,
    } = req.body as Record<string, unknown>;

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (categoryId !== undefined) updates.categoryId = Number(categoryId);
    if (typeof name === 'string') updates.name = name.trim();
    if (typeof description === 'string') updates.description = description.trim();
    if (priceInr !== undefined) updates.priceInr = Number(priceInr);
    if (typeof isVeg === 'boolean') updates.isVeg = isVeg;
    if (typeof isAvailable === 'boolean') updates.isAvailable = isAvailable;
    if (typeof isPopular === 'boolean') updates.isPopular = isPopular;
    if (typeof isFeatured === 'boolean') updates.isFeatured = isFeatured;
    if (typeof isSampleData === 'boolean') updates.isSampleData = isSampleData;
    if (prepTimeMinutes !== undefined) updates.prepTimeMinutes = Number(prepTimeMinutes);
    if (typeof imageUrl === 'string' && imageUrl.trim()) updates.imageUrl = imageUrl.trim();

    const updated = await db
      .update(foodItems)
      .set(updates)
      .where(eq(foodItems.id, id))
      .returning();

    if (updated.length === 0) return res.status(404).json({ error: 'Dish not found.' });
    broadcastRealtimeEvent('menu:updated', { itemId: id });
    res.json(updated[0]);
  } catch (err) {
    console.error('Error updating dish:', err);
    res.status(500).json({ error: 'Unable to update dish.' });
  }
});

router.delete('/menu/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(foodItems).where(eq(foodItems.id, id));
    broadcastRealtimeEvent('menu:updated', { itemId: id, deleted: true });
    res.json({ deleted: true });
  } catch (err) {
    console.error('Error deleting dish:', err);
    res.status(500).json({ error: 'Unable to delete dish. It may be referenced by existing records.' });
  }
});

router.post('/menu/verify-all', async (_req, res) => {
  try {
    await db.update(foodItems).set({ isSampleData: false, updatedAt: new Date() });
    await db
      .update(restaurantSettings)
      .set({ menuVerifiedByAdmin: true, updatedAt: new Date() });
    broadcastRealtimeEvent('menu:updated', { verifiedAll: true });
    res.json({ verified: true });
  } catch (err) {
    console.error('Error verifying menu:', err);
    res.status(500).json({ error: 'Unable to verify menu.' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const { name, description = '', sortOrder = 99 } = req.body as {
      name: string;
      description?: string;
      sortOrder?: number;
    };
    if (!name?.trim()) return res.status(400).json({ error: 'Category name required.' });
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const inserted = await db
      .insert(foodCategories)
      .values({ name: name.trim(), slug, description, sortOrder: Number(sortOrder) || 99 })
      .returning();
    res.status(201).json(inserted[0]);
  } catch (err) {
    console.error('Error adding category:', err);
    res.status(500).json({ error: 'Unable to create category.' });
  }
});

// Order Management
router.get('/orders', async (_req, res) => {
  try {
    const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const enriched = await Promise.all(
      allOrders.map(async (order) => {
        const items = await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, order.id));
        const assignmentRows = await db
          .select({
            id: deliveryAssignments.id,
            partnerId: deliveryAssignments.partnerId,
            status: deliveryAssignments.status,
            partnerName: deliveryPartners.name,
            partnerPhone: deliveryPartners.phone,
          })
          .from(deliveryAssignments)
          .innerJoin(deliveryPartners, eq(deliveryAssignments.partnerId, deliveryPartners.id))
          .where(eq(deliveryAssignments.orderId, order.id))
          .limit(1);

        return {
          ...order,
          items,
          deliveryAssignment: assignmentRows[0] || null,
        };
      })
    );
    res.json(enriched);
  } catch (err) {
    console.error('Admin orders fetch failed:', err);
    res.status(500).json({ error: 'Unable to load orders.' });
  }
});

router.patch('/orders/:id/status', async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status, cancellationReason } = req.body as {
      status: string;
      cancellationReason?: string;
    };

    const existingRows = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Order not found.' });

    const updates: Record<string, unknown> = { status, updatedAt: new Date() };
    if (status === 'Cancelled') {
      updates.cancellationReason = cancellationReason || 'Cancelled by restaurant';
      if (existing.paymentStatus === 'paid') {
        updates.paymentStatus = 'refunded';
        await db
          .update(payments)
          .set({ status: 'refunded', updatedAt: new Date() })
          .where(eq(payments.orderId, existing.id));
      }
    }

    const updated = await db
      .update(orders)
      .set(updates)
      .where(eq(orders.id, orderId))
      .returning();

    broadcastRealtimeEvent('order:updated', { order: updated[0] });
    await notifyCustomer({
      userId: existing.userId,
      email: existing.customerEmail,
      orderId: existing.id,
      title: `Order Update: ${status} — ${existing.orderNumber}`,
      message: `Your order status is now "${status}".`,
    });

    res.json(updated[0]);
  } catch (err) {
    console.error('Admin order status error:', err);
    res.status(500).json({ error: 'Unable to update order status.' });
  }
});

router.post('/orders/:id/assign-partner', async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { partnerId } = req.body as { partnerId: number };
    if (!partnerId) return res.status(400).json({ error: 'Delivery partner ID required.' });

    const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    const order = orderRows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const existing = await db
      .select()
      .from(deliveryAssignments)
      .where(eq(deliveryAssignments.orderId, orderId))
      .limit(1);

    let assignment;
    if (existing.length > 0) {
      const updated = await db
        .update(deliveryAssignments)
        .set({
          partnerId: Number(partnerId),
          status: 'assigned',
          assignedAt: new Date(),
          rejectionReason: null,
        })
        .where(eq(deliveryAssignments.id, existing[0].id))
        .returning();
      assignment = updated[0];
    } else {
      const inserted = await db
        .insert(deliveryAssignments)
        .values({
          orderId,
          partnerId: Number(partnerId),
          status: 'assigned',
        })
        .returning();
      assignment = inserted[0];
    }

    broadcastRealtimeEvent('delivery:updated', { assignment });
    res.json(assignment);
  } catch (err) {
    console.error('Assign delivery partner error:', err);
    res.status(500).json({ error: 'Unable to assign delivery partner.' });
  }
});

// Customers & Roles
router.get('/customers', async (_req, res) => {
  try {
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    const allOrders = await db.select().from(orders);

    const enriched = allUsers.map((u) => {
      const uOrders = allOrders.filter((o) => o.userId === u.id);
      const totalSpentInr = uOrders
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((sum, o) => sum + o.totalInr, 0);
      return {
        ...u,
        orderCount: uOrders.length,
        totalSpentInr,
      };
    });
    res.json(enriched);
  } catch (err) {
    console.error('Admin customers fetch error:', err);
    res.status(500).json({ error: 'Unable to load customers.' });
  }
});

router.patch('/customers/:id', requireRole(['admin']), async (req: AuthRequest, res) => {
  try {
    const targetId = Number(req.params.id);
    const { role, isActive } = req.body as { role?: string; isActive?: boolean };
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (role && ['customer', 'staff', 'delivery_partner', 'admin'].includes(role)) {
      updates.role = role;
    }
    if (typeof isActive === 'boolean') updates.isActive = isActive;

    const updated = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, targetId))
      .returning();
    res.json(updated[0]);
  } catch (err) {
    console.error('Customer update error:', err);
    res.status(500).json({ error: 'Unable to update user account.' });
  }
});

// Coupons & Promotions
router.get('/coupons', async (_req, res) => {
  try {
    const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
    res.json(rows);
  } catch (err) {
    console.error('Coupons list error:', err);
    res.status(500).json({ error: 'Unable to fetch coupons.' });
  }
});

router.post('/coupons', async (req, res) => {
  try {
    const {
      code,
      description,
      discountType = 'percent',
      discountValue,
      minOrderInr = 0,
      maxDiscountInr = 500,
    } = req.body as {
      code: string;
      description: string;
      discountType?: 'percent' | 'flat';
      discountValue: number;
      minOrderInr?: number;
      maxDiscountInr?: number;
    };
    if (!code?.trim() || !description?.trim() || !discountValue) {
      return res.status(400).json({ error: 'Coupon code, description, and value are required.' });
    }
    const inserted = await db
      .insert(coupons)
      .values({
        code: code.trim().toUpperCase(),
        description: description.trim(),
        discountType,
        discountValue: Number(discountValue),
        minOrderInr: Number(minOrderInr) || 0,
        maxDiscountInr: Number(maxDiscountInr) || 500,
        isActive: true,
      })
      .returning();
    res.status(201).json(inserted[0]);
  } catch (err) {
    console.error('Create coupon error:', err);
    res.status(500).json({ error: 'Unable to create coupon.' });
  }
});

router.patch('/coupons/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { isActive } = req.body as { isActive: boolean };
    const updated = await db
      .update(coupons)
      .set({ isActive: Boolean(isActive) })
      .where(eq(coupons.id, id))
      .returning();
    res.json(updated[0]);
  } catch (err) {
    console.error('Toggle coupon error:', err);
    res.status(500).json({ error: 'Unable to update coupon.' });
  }
});

// Delivery Partners Management
router.get('/delivery-partners', async (_req, res) => {
  try {
    const partners = await db
      .select()
      .from(deliveryPartners)
      .orderBy(asc(deliveryPartners.id));
    res.json(partners);
  } catch (err) {
    console.error('Delivery partners list error:', err);
    res.status(500).json({ error: 'Unable to load delivery partners.' });
  }
});

router.post('/delivery-partners', async (req, res) => {
  try {
    const { name, phone, vehicleType = 'Two-Wheeler', vehicleNumber, userId } =
      req.body as {
        name: string;
        phone: string;
        vehicleType?: string;
        vehicleNumber: string;
        userId?: number;
      };
    if (!name?.trim() || !phone?.trim() || !vehicleNumber?.trim()) {
      return res.status(400).json({ error: 'Name, phone, and vehicle number are required.' });
    }
    const inserted = await db
      .insert(deliveryPartners)
      .values({
        name: name.trim(),
        phone: phone.trim(),
        vehicleType,
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        userId: userId ? Number(userId) : null,
        isAvailable: true,
      })
      .returning();
    res.status(201).json(inserted[0]);
  } catch (err) {
    console.error('Create delivery partner error:', err);
    res.status(500).json({ error: 'Unable to add delivery partner.' });
  }
});

router.patch('/delivery-partners/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { isAvailable } = req.body as { isAvailable: boolean };
    const updated = await db
      .update(deliveryPartners)
      .set({ isAvailable: Boolean(isAvailable) })
      .where(eq(deliveryPartners.id, id))
      .returning();
    res.json(updated[0]);
  } catch (err) {
    console.error('Update delivery partner error:', err);
    res.status(500).json({ error: 'Unable to update partner.' });
  }
});

// Reviews Moderation
router.get('/reviews', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: reviews.id,
        orderId: reviews.orderId,
        rating: reviews.rating,
        comment: reviews.comment,
        tags: reviews.tags,
        status: reviews.status,
        adminNotes: reviews.adminNotes,
        createdAt: reviews.createdAt,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .orderBy(desc(reviews.createdAt));
    res.json(rows);
  } catch (err) {
    console.error('Admin reviews list error:', err);
    res.status(500).json({ error: 'Unable to fetch reviews.' });
  }
});

router.patch('/reviews/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, adminNotes } = req.body as { status: string; adminNotes?: string };
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid review status.' });
    }
    const updated = await db
      .update(reviews)
      .set({ status, adminNotes: adminNotes ?? null })
      .where(eq(reviews.id, id))
      .returning();
    res.json(updated[0]);
  } catch (err) {
    console.error('Review moderation error:', err);
    res.status(500).json({ error: 'Unable to update review.' });
  }
});

// Restaurant Settings & Opening Hours
router.patch('/settings', requireRole(['admin']), async (req, res) => {
  try {
    const {
      phone,
      description,
      openingHoursJson,
      taxPercent,
      baseDeliveryFeeInr,
      freeDeliveryAboveInr,
      acceptingOnlineOrders,
      menuVerifiedByAdmin,
    } = req.body as {
      phone?: string;
      description?: string;
      openingHoursJson?: OpeningHoursRow[];
      taxPercent?: number;
      baseDeliveryFeeInr?: number;
      freeDeliveryAboveInr?: number;
      acceptingOnlineOrders?: boolean;
      menuVerifiedByAdmin?: boolean;
    };

    const rows = await db.select().from(restaurantSettings).limit(1);
    const current = rows[0];
    if (!current) return res.status(404).json({ error: 'Settings not initialized.' });

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (typeof phone === 'string') updates.phone = phone.trim();
    if (typeof description === 'string') updates.description = description.trim();
    if (Array.isArray(openingHoursJson)) updates.openingHoursJson = openingHoursJson;
    if (taxPercent !== undefined) updates.taxPercent = Number(taxPercent);
    if (baseDeliveryFeeInr !== undefined)
      updates.baseDeliveryFeeInr = Number(baseDeliveryFeeInr);
    if (freeDeliveryAboveInr !== undefined)
      updates.freeDeliveryAboveInr = Number(freeDeliveryAboveInr);
    if (typeof acceptingOnlineOrders === 'boolean')
      updates.acceptingOnlineOrders = acceptingOnlineOrders;
    if (typeof menuVerifiedByAdmin === 'boolean')
      updates.menuVerifiedByAdmin = menuVerifiedByAdmin;

    const updated = await db
      .update(restaurantSettings)
      .set(updates)
      .where(eq(restaurantSettings.id, current.id))
      .returning();
    res.json(updated[0]);
  } catch (err) {
    console.error('Settings update error:', err);
    res.status(500).json({ error: 'Unable to update restaurant settings.' });
  }
});

// Reports Export (CSV & PDF)
router.get('/reports/export', async (req, res) => {
  try {
    const format = (req.query.format as string) || 'csv';
    const allOrders = await db
      .select()
      .from(orders)
      .where(ne(orders.status, 'Cancelled'))
      .orderBy(desc(orders.createdAt));
    const allItems = await db.select().from(orderItems);

    if (format === 'pdf') {
      const totalRevenueInr = allOrders
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((s, o) => s + o.totalInr, 0);
      const completedOrders = allOrders.filter((o) => o.status === 'Delivered').length;
      const averageOrderValueInr =
        allOrders.length > 0
          ? allOrders.reduce((s, o) => s + o.totalInr, 0) / allOrders.length
          : 0;

      const itemMap: Record<string, { name: string; quantity: number; revenueInr: number }> = {};
      for (const oi of allItems) {
        if (!itemMap[oi.itemName]) {
          itemMap[oi.itemName] = { name: oi.itemName, quantity: 0, revenueInr: 0 };
        }
        itemMap[oi.itemName].quantity += oi.quantity;
        itemMap[oi.itemName].revenueInr += oi.lineTotalInr;
      }

      return streamAdminReportPdf(res, {
        generatedAt: new Date().toLocaleString('en-IN'),
        totalRevenueInr,
        totalOrders: allOrders.length,
        completedOrders,
        averageOrderValueInr,
        topItems: Object.values(itemMap).sort((a, b) => b.quantity - a.quantity),
        recentOrders: allOrders,
      });
    }

    // CSV format
    const header = [
      'Order Number',
      'Date',
      'Customer',
      'Phone',
      'Service Type',
      'Status',
      'Payment Status',
      'Subtotal INR',
      'Tax INR',
      'Delivery INR',
      'Discount INR',
      'Total INR',
    ].join(',');
    const csvRows = allOrders.map((o) =>
      [
        o.orderNumber,
        new Date(o.createdAt).toISOString(),
        `"${o.customerName.replace(/"/g, '""')}"`,
        `"${o.customerPhone}"`,
        o.orderType,
        o.status,
        o.paymentStatus,
        o.subtotalInr,
        o.taxInr,
        o.deliveryFeeInr,
        o.discountInr,
        o.totalInr,
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="WelcomCafe-Oceanic-Orders-Report.csv"'
    );
    res.send([header, ...csvRows].join('\n'));
  } catch (err) {
    console.error('Report export error:', err);
    res.status(500).json({ error: 'Unable to export report.' });
  }
});

export default router;
