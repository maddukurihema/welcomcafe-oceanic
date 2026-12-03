import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  coupons,
  deliveryPartners,
  foodCategories,
  foodCustomizations,
  foodItems,
  restaurantSettings,
} from './schema.ts';

const CATEGORIES_SEED = [
  { name: 'Starters', slug: 'starters', description: 'Appetizers, soups, and tandoor grills', sortOrder: 1 },
  { name: 'Vegetarian', slug: 'vegetarian', description: 'Classic Indian & Continental vegetarian mains', sortOrder: 2 },
  { name: 'Non-Vegetarian', slug: 'non-vegetarian', description: 'Signature coastal seafood, poultry, and lamb', sortOrder: 3 },
  { name: 'Biryani', slug: 'biryani', description: 'Slow-cooked dum biryanis with aromatic spices', sortOrder: 4 },
  { name: 'Rice and Noodles', slug: 'rice-and-noodles', description: 'Wok-tossed rice and noodle specialties', sortOrder: 5 },
  { name: 'Indian Bread', slug: 'indian-bread', description: 'Clay-oven naans, rotis, and parathas', sortOrder: 6 },
  { name: 'South Indian', slug: 'south-indian', description: 'Traditional coastal Andhra & South Indian classics', sortOrder: 7 },
  { name: 'Desserts', slug: 'desserts', description: 'Artisanal pastries, cakes, and Indian sweets', sortOrder: 8 },
  { name: 'Beverages', slug: 'beverages', description: 'Refreshing coastal coolers and brewed coffees', sortOrder: 9 },
  { name: 'Special Combos', slug: 'special-combos', description: 'Curated thalis and multicuisine platters', sortOrder: 10 },
];

interface DishSeed {
  name: string;
  slug: string;
  categorySlug: string;
  description: string;
  priceInr: number;
  isVeg: boolean;
  isPopular: boolean;
  isFeatured: boolean;
  prepTimeMinutes: number;
  imageUrl: string;
  imageSourceNote: string;
  customizations: { groupName: string; optionName: string; priceDeltaInr: number; isDefault?: boolean }[];
}

const DISHES_SEED: DishSeed[] = [
  {
    name: 'Non-Veg Thali',
    slug: 'non-veg-thali',
    categorySlug: 'special-combos',
    description: 'Generous multicuisine non-vegetarian platter served with aromatic rice, assorted curries, bread, accompaniments, and dessert.',
    priceInr: 549,
    isVeg: false,
    isPopular: true,
    isFeatured: true,
    prepTimeMinutes: 25,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLdQ-WixU3nzDWkTLdwnIAd6Z69JDb6P4awPm1pU94bS0v1miwb5SWEynB1oSVYaf2GEU5Hfc3H4KXYfImk6PfjEwh8EBRVG5Ziz168gXOSWmejoeOr2KaIvyq2NnitONi3KwM0S=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Spice Level', optionName: 'Medium', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Spice Level', optionName: 'Coastal Spicy', priceDeltaInr: 0 },
      { groupName: 'Add-ons', optionName: 'Extra Butter Naan', priceDeltaInr: 75 },
    ],
  },
  {
    name: 'Mutton Biryani',
    slug: 'mutton-biryani',
    categorySlug: 'biryani',
    description: 'Slow-cooked dum mutton biryani layered with fragrant basmati rice, saffron, and signature spice blend.',
    priceInr: 499,
    isVeg: false,
    isPopular: true,
    isFeatured: true,
    prepTimeMinutes: 30,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLfxTHQoPwY1dK2jAxK_wsOKG7GrEHWgN61cE635DDaJcd7frPr4GHVI8Z43SsXs95Q4WoWlMl6GbCbW84kkxYlpLfrO9sRPvP_mct81alSbAxhnwowQc0wdUSGMBC7w_hhHs5E8=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Spice Level', optionName: 'Medium', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Spice Level', optionName: 'Spicy Andhra', priceDeltaInr: 0 },
      { groupName: 'Portion Size', optionName: 'Single Serve', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Portion Size', optionName: 'Family Handi', priceDeltaInr: 380 },
      { groupName: 'Add-ons', optionName: 'Extra Mirchi Ka Salan & Raita', priceDeltaInr: 45 },
    ],
  },
  {
    name: 'Fried Rice',
    slug: 'fried-rice',
    categorySlug: 'rice-and-noodles',
    description: 'Wok-tossed aromatic fried rice prepared with crisp seasonal vegetables and balanced Asian seasonings.',
    priceInr: 289,
    isVeg: true,
    isPopular: true,
    isFeatured: true,
    prepTimeMinutes: 18,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLdMriJ3aObjMD3Kq4ZCTkAEw5jjCpR2WSxuFYO_G7R1Xc7KlHNgSN3Xod79mv0niTuLTIFgUiQ_QgD8otq5H_u6XxT_YKrLypzLgEeHb7aKp1WHFosPoTZ-tu7qPGkNnWeOBCb9Zg=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Style', optionName: 'Classic Veg', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Style', optionName: 'Burnt Garlic', priceDeltaInr: 30 },
      { groupName: 'Spice Level', optionName: 'Mild', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Spice Level', optionName: 'Schezwan Spicy', priceDeltaInr: 25 },
    ],
  },
  {
    name: 'Herb Grilled Fish',
    slug: 'herb-grilled-fish',
    categorySlug: 'non-vegetarian',
    description: 'Fresh coastal fillet marinated in aromatic Mediterranean herbs, olive oil, and lemon butter, grilled to perfection.',
    priceInr: 529,
    isVeg: false,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 22,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLch121pxq5SBfdGfBXAZHUX5PeV9FCFMj1ASdf_KRVmRW4s1CPVpKnbfpidNurl8S8iMnDqKhXBarcIiEJBHqN-w-qEJDEzy27zH0VaUD9F_2UINq7VjTYhz093OhhP2VfnQqOavg=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Side Sauce', optionName: 'Lemon Butter', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Side Sauce', optionName: 'Garlic Parsley Jus', priceDeltaInr: 0 },
      { groupName: 'Add-ons', optionName: 'Herbed Mashed Potatoes', priceDeltaInr: 90 },
    ],
  },
  {
    name: 'Watalappan',
    slug: 'watalappan',
    categorySlug: 'desserts',
    description: 'Silky spiced coconut custard pudding sweetened with palm jaggery and garnished with roasted cashews.',
    priceInr: 219,
    isVeg: true,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 10,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLe6CRUWxtTSzD-j_AuHNd9zDcFUOuCs2Ch9dNxl88tskSS9YpmRcG9RTjNxsBm7y6mOJTWumub7tqN8ctSH0EJCoTS_XGUXS9_r6pjqDQJABG1wWnKzcEwCoDeQyrcZRV92AuW87w=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Serving', optionName: 'Chilled', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Add-ons', optionName: 'Vanilla Ice Cream Scoop', priceDeltaInr: 65 },
    ],
  },
  {
    name: 'Chicken Yakitori',
    slug: 'chicken-yakitori',
    categorySlug: 'starters',
    description: 'Char-grilled Japanese-style skewered chicken glazed with a savory-sweet soy tare reduction.',
    priceInr: 369,
    isVeg: false,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 18,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLezjVV7sC6Gl2k9yeYuocaWOeXDthRGsJUROwkKwXoSmVMV8ENYdCBWu2hspPJPbDNB93lrIlpjyv9VcWDNblj60SMeHl8p7shz9wL-aF2LY2twfuiC0LLl1uPi_P1MxHgdUMtu=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Glaze', optionName: 'Classic Tare', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Glaze', optionName: 'Spicy Sesame', priceDeltaInr: 20 },
    ],
  },
  {
    name: 'Spicy Pepperoni Pizza',
    slug: 'spicy-pepperoni-pizza',
    categorySlug: 'non-vegetarian',
    description: 'Artisanal stone-baked crust topped with tangy San Marzano tomato sauce, mozzarella, and spicy pepperoni.',
    priceInr: 479,
    isVeg: false,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 22,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLeMsZgNapA8YOGak4ifbUoPlNeDKBn10lpv_XfjHhla_YnGy_vmBhFNVutqwHpd8Id8KlF6XcV-oXULmT7WNZw9SpcoVmivoqEbM6TgjKyZkSY9QKlVmovfLJUHt3qzE2aJS6tP=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Size', optionName: '10-inch Regular', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Size', optionName: '12-inch Large', priceDeltaInr: 140 },
      { groupName: 'Add-ons', optionName: 'Extra Mozzarella', priceDeltaInr: 70 },
    ],
  },
  {
    name: 'Garlic Chicken',
    slug: 'garlic-chicken',
    categorySlug: 'starters',
    description: 'Tender chicken bites tossed in a rich roasted garlic, crushed black pepper, and spring onion reduction.',
    priceInr: 359,
    isVeg: false,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 18,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLd5JlY9-mG1kh99hslYL4TLAIUTjt4HkLcgS8mJlnp2D6D5POh6QZtoHq6zn6dY16kn9fkA3wyiWGSDJcAUQBlu_vXkHJaoae-jYWaBFCCg44cQb17GH48hgcWhj2GMWo6ScTT0=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Style', optionName: 'Dry Starter', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Style', optionName: 'Semi-Gravy', priceDeltaInr: 20 },
    ],
  },
  {
    name: 'Pomfret Tandoori',
    slug: 'pomfret-tandoori',
    categorySlug: 'starters',
    description: 'Whole coastal pomfret marinated in yogurt, Kashmiri chilli, carom seeds, and roasted in a traditional clay tandoor.',
    priceInr: 649,
    isVeg: false,
    isPopular: true,
    isFeatured: true,
    prepTimeMinutes: 25,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLdNJZJQrODFGGUzTpiRFZduPsEjcitvVJasj5s6fz-lz8m7JT5dQLxEjpXwICoIlWPMrwrgvm2FBHPVNCjDvtJbABlrqLC9blhDOFXFH1OOVsmUUps9oO4VBz-hQHGC2ZtCQz39=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Spice Level', optionName: 'Medium Tandoori', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Spice Level', optionName: 'Coastal Masala Rub', priceDeltaInr: 0 },
    ],
  },
  {
    name: 'Chicken Corn Soup',
    slug: 'chicken-corn-soup',
    categorySlug: 'starters',
    description: 'Comforting slow-simmered chicken broth enriched with sweet corn kernels, shredded chicken, and white pepper.',
    priceInr: 199,
    isVeg: false,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 12,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLeWmw-cKLbHKw1csBHohSH1hNwridCxl9rxOcewNP0BOvNrfwM-MfuCf7BP2kQFoq33bqevFDb6O1SSeCHI85afg6A7E5D5TeJYFSUfUF3UMZuTK3P7NQj6WK-R6DejTdCgF9P7=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Accompaniment', optionName: 'Crispy Noodles', priceDeltaInr: 0, isDefault: true },
    ],
  },
  {
    name: 'Veg Thin Crust Cheese Pizza',
    slug: 'veg-thin-crust-cheese-pizza',
    categorySlug: 'vegetarian',
    description: 'Crisp oven-fired thin crust layered with herb tomato sauce, aged mozzarella, bell peppers, and olives.',
    priceInr: 399,
    isVeg: true,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 20,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLeLeghr3HAyW6ZlNYYAXWPyjFGSwmTi9y4n_o3Yr0ow2V8ySgcm3xHdsCfNGtj3nbzd2gd2XAoNwKrhJF-lC5EKIhdq9wc9aAscEnlNnXJZpFQLlxfFzpc7EHLyJhBVCsTUzfHADA=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Size', optionName: '10-inch Regular', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Size', optionName: '12-inch Large', priceDeltaInr: 120 },
      { groupName: 'Add-ons', optionName: 'Jalapenos & Extra Cheese', priceDeltaInr: 60 },
    ],
  },
  {
    name: 'Paneer Kadai Paneer',
    slug: 'paneer-kadai-paneer',
    categorySlug: 'vegetarian',
    description: 'Cottage cheese cubes simmered in a freshly pounded coriander-pepper kadai masala with bell peppers and onions.',
    priceInr: 349,
    isVeg: true,
    isPopular: true,
    isFeatured: true,
    prepTimeMinutes: 20,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLcgdk0aOvAEwUhNI63m8GCoDbmn9TTF7YXMjcOzAaNuR_Ih4EzEYkkrQruwpOtD3vnJkd8R-D8u-75FOLuQ--S2JBi5DtWiZQhcI3-0J11r4dy6KswHdEPNc7YwQopfzatNJbP8=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Spice Level', optionName: 'Medium', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Spice Level', optionName: 'Mild Creamy', priceDeltaInr: 0 },
      { groupName: 'Add-ons', optionName: 'Pair with 2 Butter Naans', priceDeltaInr: 120 },
    ],
  },
  {
    name: 'Pastry and Indian Sweets Counter',
    slug: 'pastry-and-indian-sweets-counter',
    categorySlug: 'desserts',
    description: 'Curated dessert box showcasing hotel patisserie slices paired with traditional Indian mithai.',
    priceInr: 299,
    isVeg: true,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 10,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLeqmMNXc87T6JS5RJ1pH_vj6VWs3NOPhWL9CPAJ7judJ-FCjgCebx5mbfkZuhWXGcMV6Hdi08A0GF2AuCdRr8Cd3l08djDGoR3Dqqwu2T2w4wvo_0DGV5wZKLgPC7iS_nGh1ISt=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Assortment', optionName: 'Chef Choice Mix (4 pcs)', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Assortment', optionName: 'Celebration Box (8 pcs)', priceDeltaInr: 240 },
    ],
  },
  {
    name: 'Strawberry Cake',
    slug: 'strawberry-cake',
    categorySlug: 'desserts',
    description: 'Delicate sponge layered with whipped chantilly cream and fresh strawberry compote.',
    priceInr: 249,
    isVeg: true,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 10,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLeMGS4OFJSNFtRS-_1uIXnNkE3Z201xyahu_Vu4gZi1REwdEIibUNGCNVY4Iqb0wlMHP1Mn-7NO3A2msKZXtCc1eEvrox1gpvC9Gy5GAsqjaRZC_b0yZtEhSCAwP3TQ1v2lbG5tHg=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Portion', optionName: 'Single Pastry Slice', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Portion', optionName: '500g Celebration Cake', priceDeltaInr: 550 },
    ],
  },
  {
    name: 'Chicken Paneer Tikka Masala',
    slug: 'chicken-paneer-tikka-masala',
    categorySlug: 'non-vegetarian',
    description: 'Rich tandoor-roasted tikka simmered in a velvety spiced tomato-fenugreek gravy.',
    priceInr: 419,
    isVeg: false,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 22,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLdRUHaeVdnZZDBxD-uvxwb6IDJtI7GTs6_8wQAZ4VlvgcdBBv22cqfLgoQvPgDRFQBeOsfpY6wsVmLeq98uWo9gUjt3B0GjmDleLjB0JL-ClQoUPmQCq7xF0BURhw4TIVb4ld61=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Spice Level', optionName: 'Rich Medium', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Spice Level', optionName: 'Extra Spiced', priceDeltaInr: 0 },
    ],
  },
  {
    name: 'Mumbai Veg Sandwich',
    slug: 'mumbai-veg-sandwich',
    categorySlug: 'vegetarian',
    description: 'Toasted multi-layer street-style club sandwich with green chutney, crisp cucumber, potato, tomato, and melted cheese.',
    priceInr: 229,
    isVeg: true,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 15,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLdgdmLUJBseF-5CDL5tdJVQSNEfu97GNjyVORMzfJinmnWEisKQDLMX9m8J43NYSeU5tc2pIsGEhoBdrEeYr1q_7SwDGxawVoPjgZZbFQEUb0xtPfWFOVuzbj_X6cFlozv1sQgUhQ=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Preparation', optionName: 'Grilled with Cheese', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Add-ons', optionName: 'Salted Fries Side', priceDeltaInr: 80 },
    ],
  },
  {
    name: 'Ravioli',
    slug: 'ravioli',
    categorySlug: 'vegetarian',
    description: 'Hand-folded artisanal pasta pillows filled with herb ricotta and spinach, finished in a creamy tomato basil sauce.',
    priceInr: 429,
    isVeg: true,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 20,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLc6sODHraGlLNXDnJppGmPG0ZTudIXq0XnbERDBb4ms6jam9NxRLuEcb6h2O-b2sloTV5tMKoyhIs6s015WSgl3vczjhJPi9kaeWN36rTw-dVjUFDbiHan7SDSxi43rGMbKvgM=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Sauce', optionName: 'Rosé Tomato Cream', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Sauce', optionName: 'Sage Butter Parmesan', priceDeltaInr: 30 },
    ],
  },
  {
    name: 'Medu Vada',
    slug: 'medu-vada',
    categorySlug: 'south-indian',
    description: 'Crisp golden urad dal lentil doughnuts served warm with fresh coconut chutney and aromatic sambar.',
    priceInr: 179,
    isVeg: true,
    isPopular: true,
    isFeatured: true,
    prepTimeMinutes: 15,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLfiSkd_GD_dk4j-t8iQlXaIyeYSRT5CLPfDAp_5vTSnY8DYQc4HIG6FqSISGbAQLgA-ONDdTgGspxA4GDfQP9KsO6svOPiE5AJB0Te3EZteoH_FUSIhWZAFnHkjewKorGThR5P-=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Serving', optionName: '3 Pieces with Sambar & Chutneys', priceDeltaInr: 0, isDefault: true },
    ],
  },
  {
    name: 'Roasted Lamb Chops',
    slug: 'roasted-lamb-chops',
    categorySlug: 'non-vegetarian',
    description: 'Succulent herb-crusted lamb chops seared and oven-roasted with rosemary jus and charred seasonal vegetables.',
    priceInr: 689,
    isVeg: false,
    isPopular: false,
    isFeatured: true,
    prepTimeMinutes: 28,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLd7FSbiBAqNIv6G87KJbN1eV8QodEXDi6ebWv8mMR58Cfc4mbQCZqArRsqoeM_563J8scQXr87nBt-3GECr0481qfoZfmNv4MDkwFNvIU4aT54AN1Bhj7-0Mhg6IbAyv1SGIHa_=w344-h448-p-k-no',
    imageSourceNote: 'Supplied Google Maps Reference Photo',
    customizations: [
      { groupName: 'Doneness', optionName: 'Medium Well', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Doneness', optionName: 'Well Done', priceDeltaInr: 0 },
    ],
  },
  // Additional sample entries so Indian Bread & Beverages categories are populated for filtering
  {
    name: 'Butter Naan',
    slug: 'butter-naan',
    categorySlug: 'indian-bread',
    description: 'Soft tandoor-baked leavened flatbread brushed with melted cultured butter (Sample entry pending admin menu verification).',
    priceInr: 79,
    isVeg: true,
    isPopular: false,
    isFeatured: false,
    prepTimeMinutes: 10,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLdRUHaeVdnZZDBxD-uvxwb6IDJtI7GTs6_8wQAZ4VlvgcdBBv22cqfLgoQvPgDRFQBeOsfpY6wsVmLeq98uWo9gUjt3B0GjmDleLjB0JL-ClQoUPmQCq7xF0BURhw4TIVb4ld61=w344-h448-p-k-no',
    imageSourceNote: 'Sample Category Entry (Admin Editable)',
    customizations: [
      { groupName: 'Topping', optionName: 'Classic Butter', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Topping', optionName: 'Roasted Garlic & Coriander', priceDeltaInr: 20 },
    ],
  },
  {
    name: 'South Indian Filter Coffee',
    slug: 'south-indian-filter-coffee',
    categorySlug: 'beverages',
    description: 'Traditional decoction coffee brewed with frothy steamed milk (Sample entry pending admin menu verification).',
    priceInr: 129,
    isVeg: true,
    isPopular: false,
    isFeatured: false,
    prepTimeMinutes: 8,
    imageUrl: 'https://lh3.googleusercontent.com/grass-cs/AABkmLe6CRUWxtTSzD-j_AuHNd9zDcFUOuCs2Ch9dNxl88tskSS9YpmRcG9RTjNxsBm7y6mOJTWumub7tqN8ctSH0EJCoTS_XGUXS9_r6pjqDQJABG1wWnKzcEwCoDeQyrcZRV92AuW87w=w344-h448-p-k-no',
    imageSourceNote: 'Sample Category Entry (Admin Editable)',
    customizations: [
      { groupName: 'Sugar', optionName: 'Regular', priceDeltaInr: 0, isDefault: true },
      { groupName: 'Sugar', optionName: 'Low Sugar', priceDeltaInr: 0 },
    ],
  },
];

let seededOnce = false;

export async function seedIfEmpty() {
  if (seededOnce) return;

  const settingsCount = await db.select({ value: count() }).from(restaurantSettings);
  if (settingsCount[0].value === 0) {
    await db.insert(restaurantSettings).values({
      name: 'WelcomCafe Oceanic Restaurant',
      hotelName: 'WelcomHotel Devee Grand Bay',
      address:
        'Beach Road, Krishna Nagar, Maharani Peta, Visakhapatnam, Andhra Pradesh 530002, India',
      phone: '0891 660 0101',
      rating: 4.7,
      reviewCount: 1617,
      description:
        'A premium multicuisine family restaurant located inside WelcomHotel Devee Grand Bay, featuring an ocean-view ambience, diverse food varieties, buffet dining, and attentive hospitality.',
      openingHoursJson: [
        { day: 'Monday', open: '07:00', close: '23:00', isClosed: false },
        { day: 'Tuesday', open: '07:00', close: '23:00', isClosed: false },
        { day: 'Wednesday', open: '07:00', close: '23:00', isClosed: false },
        { day: 'Thursday', open: '07:00', close: '23:00', isClosed: false },
        { day: 'Friday', open: '07:00', close: '23:30', isClosed: false },
        { day: 'Saturday', open: '07:00', close: '23:30', isClosed: false },
        { day: 'Sunday', open: '07:00', close: '23:30', isClosed: false },
      ],
      taxPercent: 5,
      baseDeliveryFeeInr: 45,
      freeDeliveryAboveInr: 999,
      acceptingOnlineOrders: true,
      menuVerifiedByAdmin: false,
    });
  }

  const catCount = await db.select({ value: count() }).from(foodCategories);
  if (catCount[0].value === 0) {
    await db.insert(foodCategories).values(CATEGORIES_SEED);
  }

  const itemCount = await db.select({ value: count() }).from(foodItems);
  if (itemCount[0].value === 0) {
    const allCats = await db.select().from(foodCategories);
    const catBySlug: Record<string, number> = {};
    for (const c of allCats) {
      catBySlug[c.slug] = c.id;
    }

    for (const dish of DISHES_SEED) {
      const categoryId = catBySlug[dish.categorySlug] || allCats[0].id;
      const insertedItems = await db
        .insert(foodItems)
        .values({
          categoryId,
          name: dish.name,
          slug: dish.slug,
          description: dish.description,
          priceInr: dish.priceInr,
          isVeg: dish.isVeg,
          isAvailable: true,
          isPopular: dish.isPopular,
          isFeatured: dish.isFeatured,
          isSampleData: true,
          prepTimeMinutes: dish.prepTimeMinutes,
          imageUrl: dish.imageUrl,
          imageSourceNote: dish.imageSourceNote,
        })
        .returning();

      const item = insertedItems[0];
      if (dish.customizations.length > 0) {
        await db.insert(foodCustomizations).values(
          dish.customizations.map((cust) => ({
            foodItemId: item.id,
            groupName: cust.groupName,
            optionName: cust.optionName,
            priceDeltaInr: cust.priceDeltaInr,
            isDefault: Boolean(cust.isDefault),
          }))
        );
      }
    }
  }

  const couponCount = await db.select({ value: count() }).from(coupons);
  if (couponCount[0].value === 0) {
    await db.insert(coupons).values([
      {
        code: 'OCEAN10',
        description: '10% off up to ₹200 on orders above ₹500 (Sample Dev Offer)',
        discountType: 'percent',
        discountValue: 10,
        minOrderInr: 500,
        maxDiscountInr: 200,
        isActive: true,
      },
      {
        code: 'BAYVIEW100',
        description: 'Flat ₹100 off on orders above ₹799 (Sample Dev Offer)',
        discountType: 'flat',
        discountValue: 100,
        minOrderInr: 799,
        maxDiscountInr: 100,
        isActive: true,
      },
    ]);
  }

  const partnerCount = await db.select({ value: count() }).from(deliveryPartners);
  if (partnerCount[0].value === 0) {
    await db.insert(deliveryPartners).values([
      {
        name: 'Ramesh Rao (Sample Partner)',
        phone: '+91 98480 11223',
        vehicleType: 'Two-Wheeler',
        vehicleNumber: 'AP 39 BZ 4102',
        isAvailable: true,
        currentLat: 17.7135,
        currentLng: 83.3172,
      },
      {
        name: 'Kiran Kumar (Sample Partner)',
        phone: '+91 98480 44556',
        vehicleType: 'Two-Wheeler',
        vehicleNumber: 'AP 39 CD 8821',
        isAvailable: true,
        currentLat: 17.7104,
        currentLng: 83.3141,
      },
    ]);
  }

  seededOnce = true;
}
