import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryAll, queryOne, runStmt } from "@/lib/db";
import type { Category, MenuItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const categories = queryAll<Category>(
    "SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC, id ASC"
  );
  const items = queryAll<MenuItem>(
    `SELECT m.id, m.category_id, c.name as category_name, m.name, m.description, m.price, m.image_url, m.is_available
     FROM menu_items m
     JOIN categories c ON m.category_id = c.id
     ORDER BY c.sort_order ASC, m.id ASC`
  );
  return NextResponse.json({ categories, items });
}

export async function POST(req: Request) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  try {
    const body = await req.json();
    const categoryId = Number(body.category_id);
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const price = Math.round(Number(body.price));
    const imageUrl = String(body.image_url || "").trim();
    const isAvailable = body.is_available === false || body.is_available === 0 ? 0 : 1;

    if (!Number.isInteger(categoryId) || !name || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "Kategori, nama menu, dan harga (sebelum pajak) wajib diisi valid." },
        { status: 400 }
      );
    }

    const res = runStmt(
      `INSERT INTO menu_items (category_id, name, description, price, image_url, is_available)
       VALUES (?, ?, ?, ?, ?, ?)`,
      categoryId,
      name.slice(0, 100),
      description.slice(0, 240),
      price,
      imageUrl.slice(0, 500),
      isAvailable
    );

    const created = queryOne<MenuItem>(
      `SELECT m.id, m.category_id, c.name as category_name, m.name, m.description, m.price, m.image_url, m.is_available
       FROM menu_items m JOIN categories c ON m.category_id = c.id WHERE m.id = ?`,
      res.lastInsertRowid
    );
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    console.error("Create menu error:", err);
    return NextResponse.json({ error: "Gagal menambahkan menu." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  try {
    const body = await req.json();
    const id = Number(body.id);
    const categoryId = Number(body.category_id);
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const price = Math.round(Number(body.price));
    const imageUrl = String(body.image_url || "").trim();
    const isAvailable = body.is_available === false || body.is_available === 0 ? 0 : 1;

    if (!Number.isInteger(id) || !Number.isInteger(categoryId) || !name || price < 0) {
      return NextResponse.json({ error: "Data menu tidak valid." }, { status: 400 });
    }

    runStmt(
      `UPDATE menu_items
       SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, is_available = ?
       WHERE id = ?`,
      categoryId,
      name.slice(0, 100),
      description.slice(0, 240),
      price,
      imageUrl.slice(0, 500),
      isAvailable,
      id
    );

    const updated = queryOne<MenuItem>(
      `SELECT m.id, m.category_id, c.name as category_name, m.name, m.description, m.price, m.image_url, m.is_available
       FROM menu_items m JOIN categories c ON m.category_id = c.id WHERE m.id = ?`,
      id
    );
    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("Update menu error:", err);
    return NextResponse.json({ error: "Gagal memperbarui menu." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isInteger(id)) {
    return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
  }
  runStmt("DELETE FROM menu_items WHERE id = ?", id);
  return NextResponse.json({ ok: true });
}
