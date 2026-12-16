export type UserRole = "OWNER" | "CASHIER";

export type OrderType = "QR_DINE_IN" | "POS_DINE_IN" | "POS_TAKEAWAY";

export type OrderStatus =
  | "UNPAID"
  | "PREPARING"
  | "COMPLETED"
  | "CANCELLED"
  | "VOIDED";

export type PaymentMethod = "CASH" | "QRIS_NON_CASH";

export interface StoreSettings {
  id: number;
  store_name: string;
  store_address: string;
  tax_percent: number;
  receipt_footer: string;
}

export interface UserPublic {
  id: number;
  name: string;
  username: string;
  role: UserRole;
  is_active: number;
  created_at?: string;
}

export interface RestaurantTable {
  id: number;
  name: string;
  slug: string;
  is_active: number;
}

export interface Category {
  id: number;
  name: string;
  sort_order: number;
}

export interface MenuItem {
  id: number;
  category_id: number;
  category_name?: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  is_available: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  menu_item_id: number | null;
  menu_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  notes: string;
  line_total: number;
}

export interface Order {
  id: number;
  order_code: string;
  order_type: OrderType;
  table_id: number | null;
  table_name?: string | null;
  table_slug?: string | null;
  customer_name: string;
  status: OrderStatus;
  subtotal: number;
  tax_percent_snapshot: number;
  tax_amount: number;
  total_amount: number;
  payment_method: PaymentMethod | null;
  cash_received: number;
  change_amount: number;
  cashier_id: number | null;
  cashier_name?: string | null;
  void_reason: string;
  created_at: string;
  paid_at: string | null;
  completed_at: string | null;
  items: OrderItem[];
}

export interface DailyReportSummary {
  from: string;
  to: string;
  grossSales: number;
  netSales: number;
  totalTax: number;
  paidOrdersCount: number;
  averageOrderValue: number;
  cashTotal: number;
  cashCount: number;
  nonCashTotal: number;
  nonCashCount: number;
  voidedCount: number;
  voidedTotal: number;
  unpaidCount: number;
  topMenus: {
    menu_name: string;
    total_qty: number;
    total_revenue: number;
  }[];
  dailyBreakdown: {
    date: string;
    gross_sales: number;
    net_sales: number;
    tax_amount: number;
    orders_count: number;
  }[];
  orders: Order[];
}
