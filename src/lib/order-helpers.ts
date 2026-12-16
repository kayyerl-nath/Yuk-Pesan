import { queryAll, queryOne } from "./db";
import type { Order, OrderItem, StoreSettings } from "./types";

export function getStoreSettings(): StoreSettings {
  const row = queryOne<StoreSettings>(
    "SELECT id, store_name, store_address, tax_percent, receipt_footer FROM settings WHERE id = 1"
  );
  return (
    row ?? {
      id: 1,
      store_name: "Kopi & Dapur Senja",
      store_address: "Jl. Melati No. 18",
      tax_percent: 10,
      receipt_footer: "Terima kasih sudah memesan!",
    }
  );
}

type OrderRow = Omit<Order, "items">;

export function attachItemsToOrders(orderRows: OrderRow[]): Order[] {
  if (orderRows.length === 0) return [];
  const ids = orderRows.map((o) => o.id);
  const placeholders = ids.map(() => "?").join(",");
  const items = queryAll<OrderItem>(
    `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`,
    ...ids
  );

  const grouped = new Map<number, OrderItem[]>();
  for (const item of items) {
    const arr = grouped.get(item.order_id) ?? [];
    arr.push(item);
    grouped.set(item.order_id, arr);
  }

  return orderRows.map((row) => ({
    ...row,
    items: grouped.get(row.id) ?? [],
  }));
}

export function getOrderById(orderId: number): Order | null {
  const row = queryOne<OrderRow>(
    `SELECT o.*, t.name as table_name, t.slug as table_slug, u.name as cashier_name
     FROM orders o
     LEFT JOIN tables t ON o.table_id = t.id
     LEFT JOIN users u ON o.cashier_id = u.id
     WHERE o.id = ?`,
    orderId
  );
  if (!row) return null;
  return attachItemsToOrders([row])[0];
}

export function getOrderByCode(orderCode: string): Order | null {
  const cleanCode = orderCode.trim().toUpperCase();
  const row = queryOne<OrderRow>(
    `SELECT o.*, t.name as table_name, t.slug as table_slug, u.name as cashier_name
     FROM orders o
     LEFT JOIN tables t ON o.table_id = t.id
     LEFT JOIN users u ON o.cashier_id = u.id
     WHERE UPPER(o.order_code) = ?`,
    cleanCode
  );
  if (!row) return null;
  return attachItemsToOrders([row])[0];
}
