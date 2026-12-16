import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryOne, runStmt, withTransaction } from "@/lib/db";
import { calculateBill } from "@/lib/currency";
import { getOrderById } from "@/lib/order-helpers";
import type { MenuItem, Order } from "@/lib/types";

interface EditOrderItemInput {
  menuItemId: number;
  quantity: number;
  notes?: string;
}

/**
 * Edit items of an UNPAID order before payment (F-POS-02)
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffUser();
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) {
    return NextResponse.json({ error: "ID pesanan tidak valid." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const incomingItems = Array.isArray(body.items)
      ? (body.items as EditOrderItemInput[])
      : [];

    if (incomingItems.length === 0) {
      return NextResponse.json(
        { error: "Pesanan minimal harus memiliki 1 item. Gunakan Batalkan jika kosong." },
        { status: 400 }
      );
    }

    withTransaction(() => {
      const existing = queryOne<Pick<Order, "id" | "status" | "tax_percent_snapshot">>(
        "SELECT id, status, tax_percent_snapshot FROM orders WHERE id = ?",
        orderId
      );
      if (!existing) throw new Error("NOT_FOUND");
      if (existing.status !== "UNPAID") throw new Error("NOT_UNPAID");

      let subtotal = 0;
      const resolved: {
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
          "SELECT id, name, price FROM menu_items WHERE id = ?",
          itemId
        );
        if (!menu) throw new Error("MENU_NOT_FOUND");
        const lineTotal = menu.price * qty;
        subtotal += lineTotal;
        resolved.push({
          menuItemId: menu.id,
          name: menu.name,
          price: menu.price,
          quantity: qty,
          notes: String(entry.notes || "").trim().slice(0, 140),
          lineTotal,
        });
      }

      const bill = calculateBill(subtotal, existing.tax_percent_snapshot);

      runStmt("DELETE FROM order_items WHERE order_id = ?", orderId);
      for (const item of resolved) {
        runStmt(
          `INSERT INTO order_items (
            order_id, menu_item_id, menu_name_snapshot, unit_price_snapshot,
            quantity, notes, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          orderId,
          item.menuItemId,
          item.name,
          item.price,
          item.quantity,
          item.notes,
          item.lineTotal
        );
      }

      runStmt(
        "UPDATE orders SET subtotal = ?, tax_amount = ?, total_amount = ? WHERE id = ?",
        bill.subtotal,
        bill.taxAmount,
        bill.totalAmount,
        orderId
      );
    });

    const updated = getOrderById(orderId);
    return NextResponse.json({ order: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }
    if (msg === "NOT_UNPAID") {
      return NextResponse.json(
        { error: "Hanya pesanan yang belum dibayar yang dapat diubah." },
        { status: 409 }
      );
    }
    console.error("Edit UNPAID order error:", err);
    return NextResponse.json(
      { error: "Gagal mengubah item pesanan." },
      { status: 500 }
    );
  }
}
