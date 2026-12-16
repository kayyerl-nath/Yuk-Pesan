import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import {
  generateNextOrderCode,
  queryAll,
  queryOne,
  runStmt,
  withTransaction,
} from "@/lib/db";
import { calculateBill } from "@/lib/currency";
import {
  attachItemsToOrders,
  getOrderById,
  getStoreSettings,
} from "@/lib/order-helpers";
import type {
  Category,
  MenuItem,
  Order,
  OrderType,
  PaymentMethod,
  RestaurantTable,
} from "@/lib/types";

export const dynamic = "force-dynamic";

type OrderRow = Omit<Order, "items">;

export async function GET() {
  const auth = await requireStaffUser();
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  // Start of today in local server time
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startIso = startOfToday.toISOString();

  // Fetch all active orders (UNPAID / PREPARING) regardless of age, plus today's orders
  const rows = queryAll<OrderRow>(
    `SELECT o.*, t.name as table_name, t.slug as table_slug, u.name as cashier_name
     FROM orders o
     LEFT JOIN tables t ON o.table_id = t.id
     LEFT JOIN users u ON o.cashier_id = u.id
     WHERE o.status IN ('UNPAID', 'PREPARING') OR o.created_at >= ?
     ORDER BY o.created_at DESC`,
    startIso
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

  return NextResponse.json({
    orders,
    settings,
    categories,
    menus,
    tables,
  });
}

interface IncomingPosItem {
  menuItemId: number;
  quantity: number;
  notes?: string;
}

export async function POST(req: Request) {
  const auth = await requireStaffUser();
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  try {
    const body = await req.json();
    const orderType: OrderType =
      body.orderType === "POS_DINE_IN" ? "POS_DINE_IN" : "POS_TAKEAWAY";
    const tableId = body.tableId ? Number(body.tableId) : null;
    const customerName =
      String(body.customerName || "").trim() ||
      (orderType === "POS_TAKEAWAY" ? "Pelanggan Takeaway" : "Pelanggan Walk-in");
    const paymentMethod: PaymentMethod =
      body.paymentMethod === "QRIS_NON_CASH" ? "QRIS_NON_CASH" : "CASH";
    const cashReceivedRaw = Number(body.cashReceived ?? 0);
    const incomingItems = Array.isArray(body.items)
      ? (body.items as IncomingPosItem[])
      : [];

    if (incomingItems.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal 1 item menu untuk membuat transaksi." },
        { status: 400 }
      );
    }

    if (orderType === "POS_DINE_IN" && !tableId) {
      return NextResponse.json(
        { error: "Silakan pilih nomor meja untuk pesanan Dine-in." },
        { status: 400 }
      );
    }

    const orderId = withTransaction(() => {
      if (orderType === "POS_DINE_IN" && tableId) {
        const t = queryOne<RestaurantTable>(
          "SELECT id FROM tables WHERE id = ? AND is_active = 1",
          tableId
        );
        if (!t) throw new Error("TABLE_NOT_FOUND");
      }

      const settings = getStoreSettings();
      let subtotal = 0;
      const resolvedItems: {
        menuItemId: number;
        name: string;
        price: number;
        quantity: number;
        notes: string;
        lineTotal: number;
      }[] = [];

      for (const entry of incomingItems) {
        const qty = Math.floor(Number(entry.quantity));
        const itemId = Number(entry.menuItemId);
        if (!Number.isInteger(itemId) || !Number.isInteger(qty) || qty <= 0) {
          throw new Error("INVALID_ITEM");
        }
        const menu = queryOne<MenuItem>(
          "SELECT id, name, price, is_available FROM menu_items WHERE id = ?",
          itemId
        );
        if (!menu) throw new Error("MENU_NOT_FOUND");
        if (menu.is_available !== 1) throw new Error(`OUT_OF_STOCK:${menu.name}`);

        const lineTotal = menu.price * qty;
        subtotal += lineTotal;
        resolvedItems.push({
          menuItemId: menu.id,
          name: menu.name,
          price: menu.price,
          quantity: qty,
          notes: String(entry.notes || "").trim().slice(0, 140),
          lineTotal,
        });
      }

      const bill = calculateBill(subtotal, settings.tax_percent);
      const cashReceived =
        paymentMethod === "CASH"
          ? Math.round(cashReceivedRaw)
          : bill.totalAmount;

      if (paymentMethod === "CASH" && cashReceived < bill.totalAmount) {
        throw new Error("INSUFFICIENT_CASH");
      }

      const changeAmount =
        paymentMethod === "CASH" ? cashReceived - bill.totalAmount : 0;

      const orderCode = generateNextOrderCode();
      const nowIso = new Date().toISOString();

      const insertRes = runStmt(
        `INSERT INTO orders (
          order_code, order_type, table_id, customer_name, status,
          subtotal, tax_percent_snapshot, tax_amount, total_amount,
          payment_method, cash_received, change_amount, cashier_id,
          created_at, paid_at
        ) VALUES (?, ?, ?, ?, 'PREPARING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        orderCode,
        orderType,
        orderType === "POS_DINE_IN" ? tableId : null,
        customerName.slice(0, 60),
        bill.subtotal,
        bill.taxPercent,
        bill.taxAmount,
        bill.totalAmount,
        paymentMethod,
        cashReceived,
        changeAmount,
        auth.user.id,
        nowIso,
        nowIso
      );

      for (const item of resolvedItems) {
        runStmt(
          `INSERT INTO order_items (
            order_id, menu_item_id, menu_name_snapshot, unit_price_snapshot,
            quantity, notes, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          insertRes.lastInsertRowid,
          item.menuItemId,
          item.name,
          item.price,
          item.quantity,
          item.notes,
          item.lineTotal
        );
      }

      return insertRes.lastInsertRowid;
    });

    const created = getOrderById(orderId);
    return NextResponse.json({ order: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "INSUFFICIENT_CASH") {
      return NextResponse.json(
        { error: "Nominal uang tunai kurang dari total tagihan." },
        { status: 400 }
      );
    }
    if (msg === "TABLE_NOT_FOUND") {
      return NextResponse.json({ error: "Meja tidak valid." }, { status: 400 });
    }
    if (msg.startsWith("OUT_OF_STOCK:")) {
      return NextResponse.json(
        { error: `Menu "${msg.replace("OUT_OF_STOCK:", "")}" sedang habis.` },
        { status: 409 }
      );
    }
    console.error("Create POS order error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan transaksi POS." },
      { status: 500 }
    );
  }
}
