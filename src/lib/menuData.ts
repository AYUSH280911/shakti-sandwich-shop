import type { Category, MenuItem } from '../types';

/**
 * The menu of Shakti The Sandwich Shop, Devendra Nagar, Raipur, typed from photos of its printed menu.
 * Prices are from the March 2025 photos. The lines marked "2024" were cut off in those photos,
 * so they come from an April 2024 scan and are the likeliest to be out of date.
 */

export const SHOP = {
  name: 'Shakti The Sandwich Shop',
  since: 1996,
  address:
    'Shop no 03, C-31, beside Arun Icecream, near Meenakshi Beauty Salon, Sector 4, Devendra Nagar, Raipur, Chhattisgarh 492004',
  phone: '090883 93883',
  phoneHref: 'tel:+919088393883',
  mapsUrl: 'https://maps.app.goo.gl/gvc8L7Wq3jy9BPvL6',
  opensHour: 11,
  closesHour: 23,
  googleRating: 4.8,
  googleReviews: 513,
} as const;

const photo = (name: string) => `/src/assets/images/shop-${name}.jpg`;

export const SHOP_PHOTOS = {
  grilledSandwich: photo('grilled-sandwich'),
  blackBurger: photo('black-burger'),
  cheeseBurger: photo('cheese-burger'),
  vegBurger: photo('veg-burger'),
  tawaBurger: photo('tawa-burger'),
  stuffedBun: photo('stuffed-bun'),
  stuffedBunDark: photo('stuffed-bun-dark'),
  subPeppers: photo('open-sub-peppers'),
  subTandoori: photo('open-sub-tandoori'),
  chocolateSandwich: photo('chocolate-sandwich'),
  blueMoon: photo('blue-moon'),
  roomNeon: photo('room-neon'),
  roomCounter: photo('room-counter'),
} as const;

/** Name, price, description, and a photo where the shop has one. */
type Line = [name: string, price: number, description?: string, image?: string];

const MENU: Array<{ id: string; name: string; image?: string; lines: Line[] }> = [
  {
    id: 'classic',
    name: 'Classic Sandwich',
    image: SHOP_PHOTOS.grilledSandwich,
    lines: [
      ['Schezwan', 170, 'House schezwan sauce, veggies and cheese'],
      ['Cheese Masala', 170, 'Mozzarella, onion, tomato and capsicum'],
      ['Cheese Garlic', 160, 'Mozzarella, cheese garlic and chilli flakes'],
      ['Cheese Chilly', 160, 'Mozzarella, chilli, coriander and capsicum'],
      ['Veg Cheese', 160, 'Assorted vegetables and cheese'],
    ],
  },
  {
    id: 'signature',
    name: 'TSS Signature Sandwich',
    lines: [
      ['Punjabi Touch', 160, 'Capsicum, cheese and paneer in kadhai sauce'],
      ['Russian', 150, 'House Russian salad between three layers'],
      ['Peppy Perry', 160, 'Vegetables and cheese in peri peri sauce'],
      ['Mexican', 160, 'Mustard and cheese'],
      ['4 Cheese Chilly', 170, 'For cheese lovers'],
      ['Pizza Sandwich', 180, 'Italian sauce and vegetables, baked under cheese'], // 2024
      ['Italy Touch', 170, 'Mozzarella, olives and paprika'],
      ['Ahmedabad Touch', 180, 'Cucumber, capsicum and onion with spicy house mint chutney'],
    ],
  },
  {
    id: 'exotic',
    name: 'Exotic Delight Sandwich',
    lines: [
      ['American Exotica', 160, 'Exotica stuffing with cheese, corn and olives'],
      ['Indian Exotica', 160, 'Exotica stuffing with coriander, green chillies and olives'], // 2024
      ['Paneer Tandoori', 170, 'Paneer in tandoori dressing, with vegetables'], // 2024
      ['Paneer Schezwan', 180, 'Vegetables, house schezwan sauce and cheese'], // 2024
    ],
  },
  {
    id: 'special-sandwich',
    name: 'Special Sandwich',
    lines: [
      ['Bombay Masala, Grilled', 149],
      ['Bombay Masala, Non Grilled', 49],
      ['4 Cheese Corn Sandwich', 160],
    ],
  },
  {
    id: 'non-grill',
    name: 'Non Grill Sandwich',
    lines: [
      ['Schezwan, Non Grill', 110],
      ['Mexican, Non Grill', 110],
      ['Russian, Non Grill', 110],
      ['Bread Butter', 60],
      ['Cheese Chutney', 100],
      ['Cheese Jam', 100],
    ],
  },
  {
    id: 'sub',
    name: 'Sub Sandwich',
    image: SHOP_PHOTOS.subTandoori,
    lines: [
      ['Tarpido', 170, 'Vegetables and seasoned paneer'],
      ['Classic Tandoori Open Sub', 170, 'Spicy tandoori, paneer and capsicum'],
      ['Boss Peri', 160, 'Open sub with peri peri, yellow cheese and tomato'],
    ],
  },
  {
    id: 'dessert-sandwich',
    name: 'Dessert Sandwich',
    lines: [
      ['Cheese Pineapple', 150, 'Sweet and tangy pineapple with cheese'],
      ['Chocolate', 160, 'Chocolate sauce and chocolate chunks', SHOP_PHOTOS.chocolateSandwich],
      ['Cheese Chocolate Pineapple', 170, 'Chocolate spread, tangy pineapple and cheese'],
      ['Ice Cream Sandwich', 180, 'Ice cream, pineapple and cheese'],
    ],
  },
  {
    id: 'burger',
    name: 'Burger',
    image: SHOP_PHOTOS.cheeseBurger,
    lines: [
      ['Veg Classic Burger', 99, 'Veg tikki, cheese, lettuce and chipotle'],
      ['Indian Touch Burger', 109, 'Desi style, with vegetables, tikki and mayonnaise'],
      ['4 Cheese Burger', 119, 'For cheese lovers'],
      ['Bunny Cho', 129, 'Stuffed burger with crispy tikki and mozzarella'],
      ['Melting Cheese Burger', 139, 'Split bun, smoky American sauce and melting cheese'],
      ['Maharaja Burger', 169, 'Jumbo double layer with sauces, cheese and vegetables'],
      ['Heritage Burger', 189, 'Indian tawa style, with lots of cheese and seasoning'],
    ],
  },
  {
    id: 'black-devil',
    name: 'Black Devil Burger',
    image: SHOP_PHOTOS.blackBurger,
    lines: [
      ['Yama', 79],
      ['Anubiz', 99],
      ['Omega', 119],
      ['Lucifier', 139],
    ],
  },
  {
    id: 'pizza',
    name: 'Pizza',
    lines: [
      ['Margarita', 190, 'Basil, cheese and sauce'],
      ['Pepper Besillia', 200, 'Hot pizza sauce, bell pepper and basil leaves'],
      ['Corn Capsicana', 200, 'Soft sweet corn and green capsicum'],
      ['Sundried Tomatina', 200, 'Garlic and sundried tomatoes'],
      ['Creamy Pesto Paneer', 210, 'Marinated cottage cheese in house pesto'],
      ['Olive Delight', 210, 'Pickled black olives and house seasoning'],
      ['Paneer Blossom', 220, 'Makhni paneer and vegetables'],
      ['Italian Garden', 230, 'Zucchini, broccoli and Italian seasoning'],
    ],
  },
  {
    id: 'kharizza',
    name: 'Kharizza',
    lines: [
      ['Signature Kharizza', 179],
      ['Veg Garden Kharizza', 179],
      ['Peppy Paneer Kharizza', 179],
      ['Makhni Paneer Kharizza', 179],
    ],
  },
  {
    id: 'pasta',
    name: 'Pasta',
    lines: [
      ['Penne Arrabiata', 159, 'Tangy arrabiata and exotic vegetables'], // 2024
      ['Penne Alfredo', 169, 'Cream, cheese and exotic vegetables'], // 2024
      ['Pink Pasta', 179, 'Penne in pink sauce with vegetables'], // 2024
    ],
  },
  {
    id: 'bread',
    name: 'Bread',
    lines: [
      ['Garlic Bread', 100, 'Shakti special bread with garlic'],
      ['Cheese Garlic Bread', 130, 'Garlic bread with mozzarella'],
      ['Boss', 160, 'Loaded with vegetables, cheese and house dressing'],
    ],
  },
  {
    id: 'wraps',
    name: 'Wraps',
    lines: [
      ['Indian Delicacy Wrap', 90, 'Veg paneer and house sauce'],
      ['Tangy Vegetable Wrap', 90, 'Vegetables, herb tikki, mayo and schezwan'],
      ['Cheesy Paneer Wrap', 120, 'Loaded cheesy spread, paneer and house spices'],
    ],
  },
  {
    id: 'bhel',
    name: 'Bhel',
    lines: [
      ['Cheese Kela Wafer Bhel', 130, 'Traditional bhel with raw banana wafers'], // 2024
      ['Cheese Potato Wafer Bhel', 130, 'Potato wafers, chutneys and vegetables'], // 2024
      ['Shakti Special Bhel', 140, 'Made with both potato and banana wafers'], // 2024
    ],
  },
  {
    id: 'fries',
    name: 'French Fries',
    lines: [
      ['Classic Salted Fries', 90],
      ['Pepper N Salt Fries', 90],
      ['Chataka Pataka Fries', 100],
      ['Peri Peri Fries', 100],
    ],
  },
  {
    id: 'dessert',
    name: 'Dessert',
    lines: [['Choco Lava Cake', 99]],
  },
  {
    id: 'add-ons',
    name: 'Add Ons',
    lines: [
      ['Extra Cheese Slice', 15],
      ['Any Dip', 20],
      ['Extra Pizza Topping', 20],
      ['Cheesy Fries Add On', 40],
    ],
  },
  {
    id: 'mocktails',
    name: 'Mocktails',
    lines: [
      ['Classic Mojito', 100, 'Fresh lemon, mint and soda'],
      ['Green Apple Mojito', 110, 'Green apple with lemon and ice'],
      ['Blue Moon', 120, 'Curacao with ice and blue syrup', SHOP_PHOTOS.blueMoon],
      ['Spicy Mango Cooler', 130, 'Raw mango with a tickle'],
      ['Chilli Margaritta', 140, 'Sparkling guava with chillies'],
    ],
  },
  {
    id: 'shakes',
    name: 'Shakes',
    lines: [
      ['Cold Coffee', 100],
      ['Vanilla Milkshake', 120],
      ['Strawberry Milkshake', 140],
      ['Wild Berry Milkshake', 140], // 2024
      ['Special Coffee', 150], // 2024
      ['Choco Berry Shake', 150], // 2024
      ['Choco Oreo', 150], // 2024
      ['Double Chocolate Milkshake', 160], // 2024
    ],
  },
];

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const SHOP_CATEGORIES: Category[] = MENU.map((c, i) => ({
  id: c.id,
  name: c.name,
  slug: c.id,
  sortOrder: i + 1,
  isActive: true,
}));

export const SHOP_MENU_ITEMS: MenuItem[] = MENU.flatMap((c) =>
  c.lines.map(([name, price, description = '', image]) => ({
    id: `${c.id}-${slug(name)}`,
    name,
    description,
    categoryId: c.id,
    categoryName: c.name,
    price,
    imageUrl: image ?? c.image ?? '',
    isVeg: true,
    isPopular: false,
    availability: 'available' as const,
    // Not on the printed menu. The database needs a number; customers are not shown it.
    prepMinutes: 10,
    isDemo: true,
  })),
);

export type SignId = 'sandwich' | 'burger' | 'fries' | 'cup';

/** The four neon signs on the shop's wall, each standing for a part of the menu. */
export const SIGNS: Array<{ id: SignId; label: string }> = [
  { id: 'sandwich', label: 'Sandwiches' },
  { id: 'burger', label: 'Burgers' },
  { id: 'fries', label: 'Pizza & sides' },
  { id: 'cup', label: 'Drinks' },
];

/** Goes by the name, so categories the owner adds later land under a sign too. */
export function signForCategory(name: string): SignId {
  if (/burger/i.test(name)) return 'burger';
  if (/sandwich|\bsubs?\b|grill/i.test(name)) return 'sandwich';
  if (/drink|beverage|mocktail|shake|coffee|tea|juice|soda|cooler/i.test(name)) return 'cup';
  return 'fries';
}
