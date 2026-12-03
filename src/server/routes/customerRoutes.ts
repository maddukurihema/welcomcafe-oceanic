import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  customerAddresses,
  foodItems,
  notifications,
  users,
  wishlists,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

router.use(requireAuth);

router.get('/', async (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

router.patch('/profile', async (req: AuthRequest, res) => {
  try {
    const { name, phone } = req.body as { name?: string; phone?: string };
    const updated = await db
      .update(users)
      .set({
        name: name?.trim() || req.dbUser!.name,
        phone: phone?.trim() ?? req.dbUser!.phone,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();
    res.json({ user: updated[0] });
  } catch (err) {
    console.error('Profile update failed:', err);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

router.get('/addresses', async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(customerAddresses)
      .where(eq(customerAddresses.userId, req.dbUser!.id))
      .orderBy(desc(customerAddresses.isDefault), desc(customerAddresses.createdAt));
    res.json(rows);
  } catch (err) {
    console.error('Error loading addresses:', err);
    res.status(500).json({ error: 'Unable to load saved addresses.' });
  }
});

router.post('/addresses', async (req: AuthRequest, res) => {
  try {
    const {
      label = 'Home',
      recipientName,
      phone,
      addressLine,
      landmark = '',
      city = 'Visakhapatnam',
      pincode = '530002',
      lat,
      lng,
      isDefault = false,
    } = req.body as {
      label?: string;
      recipientName: string;
      phone: string;
      addressLine: string;
      landmark?: string;
      city?: string;
      pincode?: string;
      lat?: number;
      lng?: number;
      isDefault?: boolean;
    };

    if (!recipientName || !phone || !addressLine) {
      return res.status(400).json({ error: 'Recipient name, phone, and address line are required.' });
    }

    if (isDefault) {
      await db
        .update(customerAddresses)
        .set({ isDefault: false })
        .where(eq(customerAddresses.userId, req.dbUser!.id));
    }

    const inserted = await db
      .insert(customerAddresses)
      .values({
        userId: req.dbUser!.id,
        label,
        recipientName,
        phone,
        addressLine,
        landmark,
        city,
        pincode,
        lat: typeof lat === 'number' ? lat : null,
        lng: typeof lng === 'number' ? lng : null,
        isDefault: Boolean(isDefault),
      })
      .returning();

    res.status(201).json(inserted[0]);
  } catch (err) {
    console.error('Error creating address:', err);
    res.status(500).json({ error: 'Unable to save address.' });
  }
});

router.delete('/addresses/:id', async (req: AuthRequest, res) => {
  try {
    await db
      .delete(customerAddresses)
      .where(
        and(
          eq(customerAddresses.id, Number(req.params.id)),
          eq(customerAddresses.userId, req.dbUser!.id)
        )
      );
    res.json({ deleted: true });
  } catch (err) {
    console.error('Error deleting address:', err);
    res.status(500).json({ error: 'Unable to delete address.' });
  }
});

router.get('/wishlist', async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        wishlistId: wishlists.id,
        foodItemId: foodItems.id,
        name: foodItems.name,
        priceInr: foodItems.priceInr,
        imageUrl: foodItems.imageUrl,
        isVeg: foodItems.isVeg,
        isAvailable: foodItems.isAvailable,
      })
      .from(wishlists)
      .innerJoin(foodItems, eq(wishlists.foodItemId, foodItems.id))
      .where(eq(wishlists.userId, req.dbUser!.id));
    res.json(rows);
  } catch (err) {
    console.error('Error fetching wishlist:', err);
    res.status(500).json({ error: 'Unable to load wishlist.' });
  }
});

router.post('/wishlist/toggle', async (req: AuthRequest, res) => {
  try {
    const foodItemId = Number(req.body.foodItemId);
    if (!foodItemId) return res.status(400).json({ error: 'Food item ID required.' });

    const existing = await db
      .select()
      .from(wishlists)
      .where(
        and(
          eq(wishlists.userId, req.dbUser!.id),
          eq(wishlists.foodItemId, foodItemId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db.delete(wishlists).where(eq(wishlists.id, existing[0].id));
      return res.json({ wishlisted: false });
    }

    await db.insert(wishlists).values({
      userId: req.dbUser!.id,
      foodItemId,
    });
    res.json({ wishlisted: true });
  } catch (err) {
    console.error('Wishlist toggle error:', err);
    res.status(500).json({ error: 'Unable to update wishlist.' });
  }
});

router.get('/notifications', async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.dbUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
    res.json(rows);
  } catch (err) {
    console.error('Error loading notifications:', err);
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

router.post('/notifications/read-all', async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.dbUser!.id));
    res.json({ success: true });
  } catch (err) {
    console.error('Error marking notifications read:', err);
    res.status(500).json({ error: 'Unable to mark notifications read.' });
  }
});

export default router;
