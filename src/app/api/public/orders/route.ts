import { NextResponse } from "next/server";
import { generateNextOrderCode, queryOne, runStmt, withTransaction } from "@/lib/db";
import { calculateBill } from "@/lib/currency";
import { getOrderById, getStoreSettings } from "@/lib/order-helpers";
import type { MenuItem, RestaurantTable } from "@/lib/types";

interface IncomingOrderItem {
  menuItemId: number;
  quantity: number;
  notes?: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const tableSlug = String(body.tableSlug || "").trim().toLowerCase();
    const customerName = String(body.customerName || "").trim();
    const incomingItems = Array.isArray(body.items)
      ? (body.items as IncomingOrderItem[])
      : [];

    if (!tableSlug) {
      return NextResponse.json(
        { error: "Nomor meja tidak valid." },
        { status: 400 }
      );
    }

    if (!customerName || customerName.length < 1) {
      return NextResponse.json(
        { error: "Mohon isi nama pemesan terlebih dahulu." },
        { status: 400 }
      );
    }

    if (incomingItems.length === 0) {
      return NextResponse.json(
        { error: "Keranjang pesanan masih kosong." },
        { status: 400 }
      );
    }

    const orderId = withTransaction(() => {
      const table = queryOne<RestaurantTable>(
        "SELECT id, name, slug, is_active FROM tables WHERE LOWER(slug) = ? AND is_active = 1",
        tableSlug
      );
      if (!table) {
        throw new Error("TABLE_NOT_FOUND");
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
        if (!menu) {
          throw new Error("MENU_NOT_FOUND");
        }
        if (menu.is_available !== 1) {
          throw new Error(`OUT_OF_STOCK:${menu.name}`);
        }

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
      const orderCode = generateNextOrderCode();
      const nowIso = new Date().toISOString();

      const insertRes = runStmt(
        `INSERT INTO orders (
          order_code, order_type, table_id, customer_name, status,
          subtotal, tax_percent_snapshot, tax_amount, total_amount,
          created_at
        ) VALUES (?, 'QR_DINE_IN', ?, ?, 'UNPAID', ?, ?, ?, ?, ?)`,
        orderCode,
        table.id,
        customerName.slice(0, 60),
        bill.subtotal,
        bill.taxPercent,
        bill.taxAmount,
        bill.totalAmount,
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

    const createdOrder = getOrderById(orderId);
    return NextResponse.json({ order: createdOrder }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "TABLE_NOT_FOUND") {
      return NextResponse.json(
        { error: "Meja tidak ditemukan atau sedang nonaktif." },
        { status: 404 }
      );
    }
    if (msg.startsWith("OUT_OF_STOCK:")) {
      const itemName = msg.replace("OUT_OF_STOCK:", "");
      return NextResponse.json(
        {
          error: `Maaf, menu "${itemName}" baru saja habis. Mohon perbarui keranjang Anda.`,
        },
        { status: 409 }
      );
    }
    if (msg === "INVALID_ITEM" || msg === "MENU_NOT_FOUND") {
      return NextResponse.json(
        { error: "Item pesanan tidak valid." },
        { status: 400 }
      );
    }
    console.error("Create QR order error:", err);
    return NextResponse.json(
      { error: "Gagal mengirim pesanan. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
