import { NextResponse } from "next/server";
import { queryAll, queryOne } from "@/lib/db";
import { getStoreSettings } from "@/lib/order-helpers";
import type { Category, MenuItem, RestaurantTable } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const tableSlug = (searchParams.get("table") || "").trim().toLowerCase();

  if (!tableSlug) {
    return NextResponse.json(
      { error: "Parameter meja tidak ditemukan." },
      { status: 400 }
    );
  }

  const table = queryOne<RestaurantTable>(
    "SELECT id, name, slug, is_active FROM tables WHERE LOWER(slug) = ? AND is_active = 1",
    tableSlug
  );

  if (!table) {
    return NextResponse.json(
      { error: "Meja tidak ditemukan atau sedang nonaktif. Silakan hubungi kasir." },
      { status: 404 }
    );
  }

  const settings = getStoreSettings();
  const categories = queryAll<Category>(
    "SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC, id ASC"
  );
  const items = queryAll<MenuItem>(
    `SELECT m.id, m.category_id, c.name as category_name, m.name, m.description, m.price, m.image_url, m.is_available
     FROM menu_items m
     JOIN categories c ON m.category_id = c.id
     ORDER BY c.sort_order ASC, m.is_available DESC, m.id ASC`
  );

  return NextResponse.json({
    settings,
    table,
    categories,
    items,
  });
}
