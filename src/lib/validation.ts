import { z } from 'zod';

/**
 * Verbatim schema constraints mirrored from firebase-blueprint.json and firestore.rules
 */
export const SCHEMA_LIMITS = {
  categoryNameMin: 1,
  categoryNameMax: 40,
  categorySlugPattern: /^[a-z0-9-]+$/,
  itemNameMin: 2,
  itemNameMax: 80,
  itemDescMax: 280,
  categoryIdPattern: /^[a-zA-Z0-9_-]+$/,
  imageUrlMax: 500,
  priceMin: 1,
  priceMax: 25000,
  prepMinutesMin: 1,
  prepMinutesMax: 180,
  tableCodeMin: 2,
  tableCodeMax: 12,
  tableCodePattern: /^[A-Z0-9-]+$/,
  tableLabelMin: 2,
  tableLabelMax: 40,
  tableZoneMin: 2,
  tableZoneMax: 30,
  seatsMin: 1,
  seatsMax: 30,
  orderCodePattern: /^SHK-[A-Z0-9]+$/,
  customerNameMax: 40,
  specialInstructionsMax: 240,
  maxOrderItems: 25,
  maxItemQty: 50,
} as const;

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.categoryNameMin, 'Category name is required')
    .max(SCHEMA_LIMITS.categoryNameMax, 'Keep category name under 40 characters'),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(SCHEMA_LIMITS.categoryNameMax)
    .regex(SCHEMA_LIMITS.categorySlugPattern, 'Use lowercase letters, numbers, or hyphens'),
  sortOrder: z.number().int().min(0).max(999),
  isActive: z.boolean(),
});

export const menuItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.itemNameMin, 'Name must be at least 2 characters')
    .max(SCHEMA_LIMITS.itemNameMax, 'Keep name under 80 characters'),
  description: z
    .string()
    .trim()
    .max(SCHEMA_LIMITS.itemDescMax, 'Description must be under 280 characters'),
  categoryId: z
    .string()
    .trim()
    .min(1, 'Select a category')
    .max(64)
    .regex(SCHEMA_LIMITS.categoryIdPattern),
  categoryName: z.string().trim().min(1).max(SCHEMA_LIMITS.categoryNameMax),
  price: z
    .number()
    .finite()
    .min(SCHEMA_LIMITS.priceMin, 'Price must be at least ₹1')
    .max(SCHEMA_LIMITS.priceMax, 'Price cannot exceed ₹25,000'),
  imageUrl: z
    .string()
    .trim()
    .max(SCHEMA_LIMITS.imageUrlMax, 'Image URL is too long'),
  isVeg: z.boolean(),
  isPopular: z.boolean(),
  availability: z.enum(['available', 'unavailable', 'sold_out']),
  prepMinutes: z
    .number()
    .int()
    .min(SCHEMA_LIMITS.prepMinutesMin, 'Prep time must be at least 1 min')
    .max(SCHEMA_LIMITS.prepMinutesMax, 'Prep time cannot exceed 180 mins'),
  isDemo: z.boolean(),
});

export const diningTableSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(SCHEMA_LIMITS.tableCodeMin, 'Table code must be 2–12 characters')
    .max(SCHEMA_LIMITS.tableCodeMax)
    .regex(SCHEMA_LIMITS.tableCodePattern, 'Use uppercase letters, numbers, or hyphens'),
  label: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.tableLabelMin, 'Label is required')
    .max(SCHEMA_LIMITS.tableLabelMax),
  seats: z.number().int().min(SCHEMA_LIMITS.seatsMin).max(SCHEMA_LIMITS.seatsMax),
  zone: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.tableZoneMin, 'Zone is required')
    .max(SCHEMA_LIMITS.tableZoneMax),
  isActive: z.boolean(),
});

export const orderSubmissionSchema = z.object({
  tableId: z.string().trim().min(2).max(20).regex(SCHEMA_LIMITS.categoryIdPattern),
  tableLabel: z.string().trim().min(2).max(40),
  customerName: z.string().trim().max(SCHEMA_LIMITS.customerNameMax),
  specialInstructions: z.string().trim().max(SCHEMA_LIMITS.specialInstructionsMax),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1).max(128),
        name: z.string().min(1).max(80),
        price: z.number().min(1).max(25000),
        quantity: z.number().int().min(1).max(SCHEMA_LIMITS.maxItemQty),
        categoryName: z.string().min(1).max(40),
      }),
    )
    .min(1, 'Add at least one item to place an order')
    .max(SCHEMA_LIMITS.maxOrderItems, 'Maximum 25 distinct items per order'),
});

export function slugifyCategory(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, SCHEMA_LIMITS.categoryNameMax);
}
