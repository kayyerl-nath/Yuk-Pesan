import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryOne, runStmt } from "@/lib/db";
import { getOrderById } from "@/lib/order-helpers";
import type { Order } from "@/lib/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) {
    return NextResponse.json({ error: "ID transaksi tidak valid." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const reason = String(body.reason || "").trim();
    if (reason.length < 3) {
      return NextResponse.json(
        { error: "Alasan pembatalan (void) wajib diisi minimal 3 karakter." },
        { status: 400 }
      );
    }

    const order = queryOne<Pick<Order, "id" | "status">>(
      "SELECT id, status FROM orders WHERE id = ?",
      orderId
    );
    if (!order) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }
    if (order.status !== "PREPARING" && order.status !== "COMPLETED") {
      return NextResponse.json(
        { error: "Hanya transaksi yang sudah lunas yang dapat di-Void." },
        { status: 409 }
      );
    }

    runStmt(
      "UPDATE orders SET status = 'VOIDED', void_reason = ? WHERE id = ?",
      `${reason.slice(0, 180)} (oleh ${auth.user.name})`,
      orderId
    );

    return NextResponse.json({ order: getOrderById(orderId) });
  } catch (err) {
    console.error("Void order error:", err);
    return NextResponse.json(
      { error: "Gagal melakukan void transaksi." },
      { status: 500 }
    );
  }
}
