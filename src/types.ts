export type OrderStatus = 'New' | 'Accepted' | 'Preparing' | 'Ready' | 'Completed';

export type ItemAvailability = 'available' | 'unavailable' | 'sold_out';

export type StaffRole = 'owner' | 'kitchen';

export type AppView = 'customer' | 'kitchen' | 'owner';

export type OwnerSection = 'analytics' | 'menu' | 'tables' | 'orders';

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'this_month'
  | 'previous_month'
  | 'custom';

export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  price: number;
  imageUrl: string;
  isVeg: boolean;
  isPopular: boolean;
  availability: ItemAvailability;
  prepMinutes: number;
  isDemo: boolean;
  updatedAt?: string;
}

export interface DiningTable {
  id: string;
  code: string;
  label: string;
  seats: number;
  zone: string;
  isActive: boolean;
}

export interface OrderItem {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
  categoryName: string;
}

export interface Order {
  id: string;
  orderCode: string;
  tableId: string;
  tableLabel: string;
  customerName: string;
  specialInstructions: string;
  items: OrderItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  status: OrderStatus;
  dateKeyIST: string;
  hourIST: number;
  isDemo: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

export interface Review {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  dishOrdered: string;
  dateLabel: string;
  isDemo: boolean;
}

export interface StaffMember {
  uid: string;
  email: string;
  role: StaffRole;
  displayName: string;
  active: boolean;
}

export interface DateRangeSelection {
  preset: DateRangePreset;
  startDateKey: string;
  endDateKey: string;
}
