import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { attachItemsToOrders, getStoreSettings } from "@/lib/order-helpers";
import type { Category, MenuItem, Order, RestaurantTable } from "@/lib/types";
import { PosClient } from "@/components/PosClient";

export const dynamic = "force-dynamic";

type OrderRow = Omit<Order, "items">;

export default async function PosPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const rows = queryAll<OrderRow>(
    `SELECT o.*, t.name as table_name, t.slug as table_slug, u.name as cashier_name
     FROM orders o
     LEFT JOIN tables t ON o.table_id = t.id
     LEFT JOIN users u ON o.cashier_id = u.id
     WHERE o.status IN ('UNPAID', 'PREPARING') OR o.created_at >= ?
     ORDER BY o.created_at DESC`,
    startOfToday.toISOString()
  );

  const orders = attachItemsToOrders(rows);
  const settings = getStoreSettings();
  const categories = queryAll<Category>(
    "SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC, id ASC"
  );
  const menus = queryAll<MenuItem>(
    `SELECT m.id, m.category_id, c.name as category_name, m.name, m.description, m.price, m.image_url, m.is_available
     FROM menu_items m
     JOIN categories c ON m.category_id = c.id
     ORDER BY c.sort_order ASC, m.id ASC`
  );
  const tables = queryAll<RestaurantTable>(
    "SELECT id, name, slug, is_active FROM tables WHERE is_active = 1 ORDER BY id ASC"
  );

  return (
    <PosClient
      user={user}
      initialSettings={settings}
      initialOrders={orders}
      initialCategories={categories}
      initialMenus={menus}
      initialTables={tables}
    />
  );
}
