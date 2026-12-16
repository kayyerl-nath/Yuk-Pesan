import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryAll, queryOne, runStmt } from "@/lib/db";
import type { RestaurantTable } from "@/lib/types";

export const dynamic = "force-dynamic";

function slugifyTable(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET() {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  const tables = queryAll<RestaurantTable>(
    "SELECT id, name, slug, is_active FROM tables ORDER BY id ASC"
  );
  return NextResponse.json({ tables });
}

export async function POST(req: Request) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const rawSlug = String(body.slug || "").trim();
    const slug = slugifyTable(rawSlug || name);

    if (!name || !slug) {
      return NextResponse.json(
        { error: "Nama meja wajib diisi (misal: Meja 07)." },
        { status: 400 }
      );
    }

    const res = runStmt(
      "INSERT INTO tables (name, slug, is_active) VALUES (?, ?, 1)",
      name.slice(0, 50),
      slug.slice(0, 50)
    );
    const created = queryOne<RestaurantTable>(
      "SELECT id, name, slug, is_active FROM tables WHERE id = ?",
      res.lastInsertRowid
    );
    return NextResponse.json({ table: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json(
        { error: "Kode/URL slug meja tersebut sudah digunakan." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Gagal menambah meja." }, { status: 500 });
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
    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "ID meja tidak valid." }, { status: 400 });
    }
    if (typeof body.is_active !== "undefined") {
      runStmt(
        "UPDATE tables SET is_active = ? WHERE id = ?",
        body.is_active ? 1 : 0,
        id
      );
    }
    if (typeof body.name === "string" && body.name.trim()) {
      runStmt(
        "UPDATE tables SET name = ? WHERE id = ?",
        body.name.trim().slice(0, 50),
        id
      );
    }
    const updated = queryOne<RestaurantTable>(
      "SELECT id, name, slug, is_active FROM tables WHERE id = ?",
      id
    );
    return NextResponse.json({ table: updated });
  } catch {
    return NextResponse.json({ error: "Gagal mengubah data meja." }, { status: 500 });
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
    return NextResponse.json({ error: "ID meja tidak valid." }, { status: 400 });
  }
  runStmt("DELETE FROM tables WHERE id = ?", id);
  return NextResponse.json({ ok: true });
}
