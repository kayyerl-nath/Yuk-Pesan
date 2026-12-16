import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryOne, runStmt } from "@/lib/db";
import { getOrderById } from "@/lib/order-helpers";
import type { Order } from "@/lib/types";

/**
 * Status transitions allowed for Cashier:
 * - COMPLETE: strictly PREPARING -> COMPLETED (already paid!)
 * - CANCEL_UNPAID: strictly UNPAID -> CANCELLED (before payment)
 */
export async function POST(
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
    const action = String(body.action || "");

    const order = queryOne<Pick<Order, "id" | "status">>(
      "SELECT id, status FROM orders WHERE id = ?",
      orderId
    );
    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    if (action === "COMPLETE") {
      if (order.status !== "PREPARING") {
        return NextResponse.json(
          {
            error:
              "Hanya pesanan yang sudah LUNAS & Sedang Disiapkan yang dapat ditandai selesai.",
          },
          { status: 409 }
        );
      }
      runStmt(
        "UPDATE orders SET status = 'COMPLETED', completed_at = ? WHERE id = ?",
        new Date().toISOString(),
        orderId
      );
      return NextResponse.json({ order: getOrderById(orderId) });
    }

    if (action === "CANCEL_UNPAID") {
      if (order.status !== "UNPAID") {
        return NextResponse.json(
          {
            error:
              "Transaksi yang sudah lunas tidak bisa dibatalkan dari kasir. Gunakan fitur Void di Dashboard Bos.",
          },
          { status: 409 }
        );
      }
      runStmt(
        "UPDATE orders SET status = 'CANCELLED', void_reason = 'Dibatalkan sebelum pembayaran' WHERE id = ?",
        orderId
      );
      return NextResponse.json({ order: getOrderById(orderId) });
    }

    return NextResponse.json({ error: "Aksi status tidak dikenal." }, { status: 400 });
  } catch (err) {
    console.error("Update order status error:", err);
    return NextResponse.json(
      { error: "Gagal mengubah status pesanan." },
      { status: 500 }
    );
  }
}
