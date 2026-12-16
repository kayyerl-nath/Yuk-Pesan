import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryAll, queryOne, runStmt } from "@/lib/db";
import type { Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  const categories = queryAll<Category>(
    "SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC, id ASC"
  );
  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const sortOrder = Number(body.sort_order ?? 10);
    if (!name) {
      return NextResponse.json({ error: "Nama kategori wajib diisi." }, { status: 400 });
    }
    const res = runStmt(
      "INSERT INTO categories (name, sort_order) VALUES (?, ?)",
      name.slice(0, 60),
      Number.isFinite(sortOrder) ? sortOrder : 10
    );
    const created = queryOne<Category>(
      "SELECT id, name, sort_order FROM categories WHERE id = ?",
      res.lastInsertRowid
    );
    return NextResponse.json({ category: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json({ error: "Nama kategori sudah ada." }, { status: 409 });
    }
    return NextResponse.json({ error: "Gagal menambah kategori." }, { status: 500 });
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
    const name = String(body.name || "").trim();
    const sortOrder = Number(body.sort_order ?? 0);
    if (!Number.isInteger(id) || !name) {
      return NextResponse.json({ error: "Data kategori tidak valid." }, { status: 400 });
    }
    runStmt(
      "UPDATE categories SET name = ?, sort_order = ? WHERE id = ?",
      name.slice(0, 60),
      Number.isFinite(sortOrder) ? sortOrder : 0,
      id
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal mengubah kategori." }, { status: 500 });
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
    return NextResponse.json({ error: "ID kategori tidak valid." }, { status: 400 });
  }
  const countRow = queryOne<{ count: number }>(
    "SELECT COUNT(*) as count FROM menu_items WHERE category_id = ?",
    id
  );
  if ((countRow?.count ?? 0) > 0) {
    return NextResponse.json(
      { error: "Kategori masih memiliki item menu. Pindahkan atau hapus menunya dulu." },
      { status: 409 }
    );
  }
  runStmt("DELETE FROM categories WHERE id = ?", id);
  return NextResponse.json({ ok: true });
}
