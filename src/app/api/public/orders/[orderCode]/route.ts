import { NextResponse } from "next/server";
import { getOrderByCode, getStoreSettings } from "@/lib/order-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderCode: string }> }
) {
  const { orderCode } = await context.params;
  const order = getOrderByCode(orderCode);
  if (!order) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 }
    );
  }
  const settings = getStoreSettings();
  return NextResponse.json({ order, settings });
}
