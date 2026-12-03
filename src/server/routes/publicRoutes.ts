import { Router } from 'express';
import { and, asc, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  coupons,
  foodCategories,
  foodCustomizations,
  foodItems,
  restaurantSettings,
  reviews,
  users,
} from '../../db/schema.ts';
import { seedIfEmpty } from '../../db/seed.ts';
import { calculateDeliveryQuote } from '../services/distanceService.ts';

const router = Router();

router.get('/restaurant', async (_req, res) => {
  try {
    await seedIfEmpty();
    const rows = await db.select().from(restaurantSettings).limit(1);
    res.json(rows[0] || null);
  } catch (err) {
    console.error('Error fetching restaurant settings:', err);
    res.status(500).json({ error: 'Unable to fetch restaurant information.' });
  }
});

router.get('/categories', async (_req, res) => {
  try {
    await seedIfEmpty();
    const cats = await db
      .select()
      .from(foodCategories)
      .where(eq(foodCategories.isActive, true))
      .orderBy(asc(foodCategories.sortOrder));
    res.json(cats);
  } catch (err) {
    console.error('Error fetching categories:', err);
    res.status(500).json({ error: 'Unable to load menu categories.' });
  }
});

router.get('/menu', async (req, res) => {
  try {
    await seedIfEmpty();
    const {
      category,
      search,
      vegOnly,
      featuredOnly,
      popularOnly,
      minPrice,
      maxPrice,
      sort = 'popular',
      page = '1',
      limit = '24',
    } = req.query as Record<string, string | undefined>;

    const conditions = [];

    if (category && category !== 'all') {
      const catRows = await db
        .select()
        .from(foodCategories)
        .where(eq(foodCategories.slug, category))
        .limit(1);
      if (catRows.length > 0) {
        conditions.push(eq(foodItems.categoryId, catRows[0].id));
      }
    }

    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push(or(ilike(foodItems.name, q), ilike(foodItems.description, q)));
    }

    if (vegOnly === 'true') {
      conditions.push(eq(foodItems.isVeg, true));
    } else if (vegOnly === 'false') {
      conditions.push(eq(foodItems.isVeg, false));
    }

    if (featuredOnly === 'true') {
      conditions.push(eq(foodItems.isFeatured, true));
    }

    if (popularOnly === 'true') {
      conditions.push(eq(foodItems.isPopular, true));
    }

    if (minPrice && !Number.isNaN(Number(minPrice))) {
      conditions.push(gte(foodItems.priceInr, Number(minPrice)));
    }
    if (maxPrice && !Number.isNaN(Number(maxPrice))) {
      conditions.push(lte(foodItems.priceInr, Number(maxPrice)));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let orderClause = desc(foodItems.isPopular);
    if (sort === 'price_asc') orderClause = asc(foodItems.priceInr);
    else if (sort === 'price_desc') orderClause = desc(foodItems.priceInr);
    else if (sort === 'prep_time') orderClause = asc(foodItems.prepTimeMinutes);
    else if (sort === 'name') orderClause = asc(foodItems.name);

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 24));
    const offset = (pageNum - 1) * limitNum;

    const totalResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(foodItems)
      .where(whereClause);

    const items = await db
      .select({
        id: foodItems.id,
        categoryId: foodItems.categoryId,
        categoryName: foodCategories.name,
        categorySlug: foodCategories.slug,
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
      .where(whereClause)
      .orderBy(orderClause, asc(foodItems.id))
      .limit(limitNum)
      .offset(offset);

    const allCustomizations = await db.select().from(foodCustomizations);
    const custByItem: Record<number, typeof allCustomizations> = {};
    for (const c of allCustomizations) {
      if (!custByItem[c.foodItemId]) custByItem[c.foodItemId] = [];
      custByItem[c.foodItemId].push(c);
    }

    const enriched = items.map((item) => ({
      ...item,
      customizations: custByItem[item.id] || [],
    }));

    const total = totalResult[0]?.count || 0;
    res.json({
      items: enriched,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    console.error('Error loading menu:', err);
    res.status(500).json({ error: 'Unable to load menu items.' });
  }
});

router.get('/coupons/active', async (_req, res) => {
  try {
    await seedIfEmpty();
    const active = await db
      .select()
      .from(coupons)
      .where(eq(coupons.isActive, true))
      .orderBy(asc(coupons.minOrderInr));
    res.json(active);
  } catch (err) {
    console.error('Error fetching coupons:', err);
    res.status(500).json({ error: 'Unable to fetch active offers.' });
  }
});

router.get('/reviews', async (_req, res) => {
  try {
    await seedIfEmpty();
    const settingsRows = await db.select().from(restaurantSettings).limit(1);
    const settings = settingsRows[0];

    const approvedReviews = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        tags: reviews.tags,
        createdAt: reviews.createdAt,
        customerName: users.name,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(eq(reviews.status, 'approved'))
      .orderBy(desc(reviews.createdAt))
      .limit(20);

    res.json({
      suppliedReference: {
        rating: settings?.rating ?? 4.7,
        reviewCount: settings?.reviewCount ?? 1617,
        sourceLabel: 'Supplied Google Maps reference summary',
        themes: [
          'Fresh and delicious food',
          'Variety of cuisines',
          'Flavorful biryani and dosa',
          'Pleasant restaurant ambience',
          'Warm hospitality',
          'Attentive staff',
        ],
        reviewSearchTags: [
          'Moromi',
          'Polite staff',
          'Buffet',
          'Dosa',
          'Mutton biryani',
          'Butter naan with chicken curry',
          'South Indian thali',
          'Akali',
          'Kali',
        ],
      },
      platformReviews: approvedReviews,
    });
  } catch (err) {
    console.error('Error fetching reviews:', err);
    res.status(500).json({ error: 'Unable to load reviews.' });
  }
});

router.post('/delivery/estimate', async (req, res) => {
  try {
    await seedIfEmpty();
    const { lat, lng, subtotalInr = 0 } = req.body as {
      lat?: number;
      lng?: number;
      subtotalInr?: number;
    };
    const settingsRows = await db.select().from(restaurantSettings).limit(1);
    const settings = settingsRows[0];

    const quote = calculateDeliveryQuote({
      lat: typeof lat === 'number' ? lat : null,
      lng: typeof lng === 'number' ? lng : null,
      subtotalInr: Number(subtotalInr) || 0,
      baseFeeInr: settings?.baseDeliveryFeeInr ?? 45,
      freeAboveInr: settings?.freeDeliveryAboveInr ?? 999,
    });

    res.json(quote);
  } catch (err) {
    console.error('Error estimating delivery:', err);
    res.status(500).json({ error: 'Unable to compute delivery quote.' });
  }
});

export default router;
