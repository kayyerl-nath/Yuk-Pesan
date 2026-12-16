import { queryAll } from "@/lib/db";
import { getStoreSettings } from "@/lib/order-helpers";
import type { Category, MenuItem } from "@/lib/types";
import { AdminMenusClient } from "@/components/AdminMenusClient";

export const dynamic = "force-dynamic";

export default function AdminMenusPage() {
  const settings = getStoreSettings();
  const categories = queryAll<Category>(
    "SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC, id ASC"
  );
  const items = queryAll<MenuItem>(
    `SELECT m.id, m.category_id, c.name as category_name, m.name, m.description, m.price, m.image_url, m.is_available
     FROM menu_items m
     JOIN categories c ON m.category_id = c.id
     ORDER BY c.sort_order ASC, m.id ASC`
  );

  return (
    <AdminMenusClient
      initialCategories={categories}
      initialItems={items}
      settings={settings}
    />
  );
}
