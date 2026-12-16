import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryOne, runStmt } from "@/lib/db";
import type { MenuItem } from "@/lib/types";

export async function PATCH(req: Request) {
  const auth = await requireStaffUser();
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  try {
    const body = await req.json();
    const menuItemId = Number(body.menuItemId);
    const isAvailable = body.isAvailable ? 1 : 0;

    if (!Number.isInteger(menuItemId)) {
      return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
    }

    const res = runStmt(
      "UPDATE menu_items SET is_available = ? WHERE id = ?",
      isAvailable,
      menuItemId
    );
    if (res.changes === 0) {
      return NextResponse.json({ error: "Menu tidak ditemukan." }, { status: 404 });
    }

    const updated = queryOne<MenuItem>(
      "SELECT id, category_id, name, description, price, image_url, is_available FROM menu_items WHERE id = ?",
      menuItemId
    );
    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("Toggle stock error:", err);
    return NextResponse.json(
      { error: "Gagal mengubah status ketersediaan menu." },
      { status: 500 }
    );
  }
}
