import { Router } from 'express';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  cartItems,
  carts,
  coupons,
  foodItems,
  restaurantSettings,
  type SelectedCustomization,
} from '../../db/schema.ts';
import { optionalAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

async function resolveOrCreateCart(req: AuthRequest) {
  const sessionKey = (req.headers['x-guest-session'] as string | undefined)?.trim();

  if (req.dbUser) {
    // Check if user already has a cart
    const userCarts = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, req.dbUser.id))
      .limit(1);

    let userCart = userCarts[0];

    if (!userCart) {
      const inserted = await db
        .insert(carts)
        .values({ userId: req.dbUser.id })
        .returning();
      userCart = inserted[0];
    }

    // Merge guest session cart items into authenticated user cart if present
    if (sessionKey) {
      const guestCarts = await db
        .select()
        .from(carts)
        .where(eq(carts.sessionKey, sessionKey))
        .limit(1);
      const guestCart = guestCarts[0];
      if (guestCart && guestCart.id !== userCart.id) {
        const guestItems = await db
          .select()
          .from(cartItems)
          .where(eq(cartItems.cartId, guestCart.id));
        for (const gi of guestItems) {
          await db.insert(cartItems).values({
            cartId: userCart.id,
            foodItemId: gi.foodItemId,
            quantity: gi.quantity,
            selectedCustomizations: gi.selectedCustomizations,
            specialInstructions: gi.specialInstructions,
          });
        }
        if (guestCart.couponCode && !userCart.couponCode) {
          await db
            .update(carts)
            .set({ couponCode: guestCart.couponCode })
            .where(eq(carts.id, userCart.id));
          userCart.couponCode = guestCart.couponCode;
        }
        await db.delete(carts).where(eq(carts.id, guestCart.id));
      }
    }

    return userCart;
  }

  if (!sessionKey) {
    return null;
  }

  const existing = await db
    .select()
    .from(carts)
    .where(eq(carts.sessionKey, sessionKey))
    .limit(1);

  if (existing.length > 0) return existing[0];

  const inserted = await db
    .insert(carts)
    .values({ sessionKey })
    .returning();
  return inserted[0];
}

export async function buildCartSummary(cartId: number, couponCode: string | null) {
  const rows = await db
    .select({
      id: cartItems.id,
      foodItemId: cartItems.foodItemId,
      quantity: cartItems.quantity,
      selectedCustomizations: cartItems.selectedCustomizations,
      specialInstructions: cartItems.specialInstructions,
      name: foodItems.name,
      priceInr: foodItems.priceInr,
      imageUrl: foodItems.imageUrl,
      isVeg: foodItems.isVeg,
      isAvailable: foodItems.isAvailable,
      prepTimeMinutes: foodItems.prepTimeMinutes,
    })
    .from(cartItems)
    .innerJoin(foodItems, eq(cartItems.foodItemId, foodItems.id))
    .where(eq(cartItems.cartId, cartId));

  let subtotalInr = 0;
  const formattedItems = rows.map((row) => {
    const custDelta = (row.selectedCustomizations || []).reduce(
      (sum, c) => sum + (Number(c.priceDeltaInr) || 0),
      0
    );
    const unitTotal = row.priceInr + custDelta;
    const lineTotalInr = unitTotal * row.quantity;
    if (row.isAvailable) {
      subtotalInr += lineTotalInr;
    }
    return {
      ...row,
      customizationDeltaInr: custDelta,
      unitTotalInr: unitTotal,
      lineTotalInr,
    };
  });

  const settingsRows = await db.select().from(restaurantSettings).limit(1);
  const taxPercent = settingsRows[0]?.taxPercent ?? 5;

  let discountInr = 0;
  let appliedCoupon: { code: string; description: string } | null = null;
  if (couponCode && subtotalInr > 0) {
    const couponRows = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, couponCode.toUpperCase()), eq(coupons.isActive, true)))
      .limit(1);
    const c = couponRows[0];
    if (c && subtotalInr >= c.minOrderInr) {
      if (c.discountType === 'percent') {
        discountInr = Math.min(
          c.maxDiscountInr,
          Math.round((subtotalInr * c.discountValue) / 100)
        );
      } else {
        discountInr = Math.min(c.maxDiscountInr, c.discountValue);
      }
      appliedCoupon = { code: c.code, description: c.description };
    }
  }

  const taxableBase = Math.max(0, subtotalInr - discountInr);
  const taxInr = Math.round((taxableBase * taxPercent) / 100);

  return {
    cartId,
    items: formattedItems,
    subtotalInr,
    discountInr,
    taxInr,
    taxPercent,
    appliedCoupon,
    hasUnavailableItems: formattedItems.some((i) => !i.isAvailable),
  };
}

router.get('/', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await resolveOrCreateCart(req);
    if (!cart) {
      return res.json({
        cartId: null,
        items: [],
        subtotalInr: 0,
        discountInr: 0,
        taxInr: 0,
        taxPercent: 5,
        appliedCoupon: null,
        hasUnavailableItems: false,
      });
    }
    const summary = await buildCartSummary(cart.id, cart.couponCode);
    res.json(summary);
  } catch (err) {
    console.error('Error loading cart:', err);
    res.status(500).json({ error: 'Unable to load shopping cart.' });
  }
});

router.post('/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { foodItemId, quantity = 1, selectedCustomizations = [], specialInstructions = '' } =
      req.body as {
        foodItemId: number;
        quantity?: number;
        selectedCustomizations?: SelectedCustomization[];
        specialInstructions?: string;
      };

    if (!foodItemId || Number(quantity) < 1) {
      return res.status(400).json({ error: 'Valid food item and quantity are required.' });
    }

    const itemRows = await db
      .select()
      .from(foodItems)
      .where(eq(foodItems.id, Number(foodItemId)))
      .limit(1);

    const item = itemRows[0];
    if (!item) {
      return res.status(404).json({ error: 'Dish not found.' });
    }
    if (!item.isAvailable) {
      return res.status(400).json({ error: `${item.name} is currently unavailable.` });
    }

    const cart = await resolveOrCreateCart(req);
    if (!cart) {
      return res.status(400).json({ error: 'Session key missing for cart.' });
    }

    const existingItems = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.foodItemId, item.id)));

    const custSig = JSON.stringify(selectedCustomizations || []);
    const matching = existingItems.find(
      (ci) =>
        JSON.stringify(ci.selectedCustomizations || []) === custSig &&
        (ci.specialInstructions || '') === (specialInstructions || '')
    );

    if (matching) {
      await db
        .update(cartItems)
        .set({ quantity: matching.quantity + Number(quantity) })
        .where(eq(cartItems.id, matching.id));
    } else {
      await db.insert(cartItems).values({
        cartId: cart.id,
        foodItemId: item.id,
        quantity: Number(quantity),
        selectedCustomizations: selectedCustomizations || [],
        specialInstructions: specialInstructions || '',
      });
    }

    const summary = await buildCartSummary(cart.id, cart.couponCode);
    res.json(summary);
  } catch (err) {
    console.error('Error adding cart item:', err);
    res.status(500).json({ error: 'Failed to add item to cart.' });
  }
});

router.patch('/items/:itemId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await resolveOrCreateCart(req);
    if (!cart) return res.status(404).json({ error: 'Cart not found.' });

    const itemId = Number(req.params.itemId);
    const { quantity } = req.body as { quantity: number };

    if (Number(quantity) <= 0) {
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
    } else {
      await db
        .update(cartItems)
        .set({ quantity: Number(quantity) })
        .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
    }

    const summary = await buildCartSummary(cart.id, cart.couponCode);
    res.json(summary);
  } catch (err) {
    console.error('Error updating cart item:', err);
    res.status(500).json({ error: 'Failed to update item quantity.' });
  }
});

router.delete('/items/:itemId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await resolveOrCreateCart(req);
    if (!cart) return res.status(404).json({ error: 'Cart not found.' });

    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, Number(req.params.itemId)), eq(cartItems.cartId, cart.id)));

    const summary = await buildCartSummary(cart.id, cart.couponCode);
    res.json(summary);
  } catch (err) {
    console.error('Error deleting cart item:', err);
    res.status(500).json({ error: 'Failed to remove item from cart.' });
  }
});

router.post('/coupon', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await resolveOrCreateCart(req);
    if (!cart) return res.status(404).json({ error: 'Cart not found.' });

    const code = String(req.body.code || '').trim().toUpperCase();
    if (!code) {
      await db.update(carts).set({ couponCode: null }).where(eq(carts.id, cart.id));
      const summary = await buildCartSummary(cart.id, null);
      return res.json(summary);
    }

    const couponRows = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, code), eq(coupons.isActive, true)))
      .limit(1);

    if (couponRows.length === 0) {
      return res.status(400).json({ error: 'Invalid or inactive coupon code.' });
    }

    const summaryBefore = await buildCartSummary(cart.id, null);
    if (summaryBefore.subtotalInr < couponRows[0].minOrderInr) {
      return res.status(400).json({
        error: `Minimum order of ₹${couponRows[0].minOrderInr} required for ${code}.`,
      });
    }

    await db.update(carts).set({ couponCode: code }).where(eq(carts.id, cart.id));
    const summary = await buildCartSummary(cart.id, code);
    res.json(summary);
  } catch (err) {
    console.error('Error applying coupon:', err);
    res.status(500).json({ error: 'Failed to apply coupon.' });
  }
});

export default router;
