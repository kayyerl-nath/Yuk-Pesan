import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { runStmt } from "@/lib/db";
import { getStoreSettings } from "@/lib/order-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  return NextResponse.json({ settings: getStoreSettings() });
}

export async function PATCH(req: Request) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  try {
    const body = await req.json();
    const storeName = String(body.store_name || "").trim();
    const storeAddress = String(body.store_address || "").trim();
    const receiptFooter = String(body.receipt_footer || "").trim();
    const taxPercent = Number(body.tax_percent);

    if (!storeName) {
      return NextResponse.json(
        { error: "Nama restoran/kafe wajib diisi." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 50) {
      return NextResponse.json(
        { error: "Persentase pajak harus antara 0% sampai 50%." },
        { status: 400 }
      );
    }

    runStmt(
      `UPDATE settings
       SET store_name = ?, store_address = ?, tax_percent = ?, receipt_footer = ?
       WHERE id = 1`,
      storeName.slice(0, 80),
      storeAddress.slice(0, 160),
      Math.round(taxPercent * 10) / 10,
      receiptFooter.slice(0, 200)
    );

    return NextResponse.json({ settings: getStoreSettings() });
  } catch (err) {
    console.error("Update settings error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan toko." },
      { status: 500 }
    );
  }
}
