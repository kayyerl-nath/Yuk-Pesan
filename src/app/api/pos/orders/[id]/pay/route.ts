import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryOne, runStmt, withTransaction } from "@/lib/db";
import { getOrderById } from "@/lib/order-helpers";
import type { Order, PaymentMethod } from "@/lib/types";

/**
 * Pay-First Payment Confirmation:
 * UNPAID -> PREPARING (Lunas)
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
    const paymentMethod: PaymentMethod =
      body.paymentMethod === "QRIS_NON_CASH" ? "QRIS_NON_CASH" : "CASH";
    const cashReceivedRaw = Number(body.cashReceived ?? 0);

    withTransaction(() => {
      const order = queryOne<Pick<Order, "id" | "status" | "total_amount">>(
        "SELECT id, status, total_amount FROM orders WHERE id = ?",
        orderId
      );
      if (!order) throw new Error("NOT_FOUND");
      if (order.status !== "UNPAID") throw new Error("ALREADY_PROCESSED");

      const cashReceived =
        paymentMethod === "CASH"
          ? Math.round(cashReceivedRaw)
          : order.total_amount;

      if (paymentMethod === "CASH" && cashReceived < order.total_amount) {
        throw new Error("INSUFFICIENT_CASH");
      }

      const changeAmount =
        paymentMethod === "CASH" ? cashReceived - order.total_amount : 0;
      const nowIso = new Date().toISOString();

      runStmt(
        `UPDATE orders
         SET status = 'PREPARING',
             payment_method = ?,
             cash_received = ?,
             change_amount = ?,
             cashier_id = ?,
             paid_at = ?
         WHERE id = ? AND status = 'UNPAID'`,
        paymentMethod,
        cashReceived,
        changeAmount,
        auth.user.id,
        nowIso,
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
    if (msg === "ALREADY_PROCESSED") {
      return NextResponse.json(
        { error: "Pesanan ini sudah diproses atau dibatalkan sebelumnya." },
        { status: 409 }
      );
    }
    if (msg === "INSUFFICIENT_CASH") {
      return NextResponse.json(
        { error: "Uang tunai yang diterima kurang dari total tagihan." },
        { status: 400 }
      );
    }
    console.error("Pay order error:", err);
    return NextResponse.json(
      { error: "Gagal memproses pembayaran." },
      { status: 500 }
    );
  }
}
