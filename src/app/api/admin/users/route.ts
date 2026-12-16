import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { hashPin, queryAll, queryOne, runStmt } from "@/lib/db";
import type { UserPublic, UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  const users = queryAll<UserPublic>(
    "SELECT id, name, username, role, is_active, created_at FROM users ORDER BY role DESC, id ASC"
  );
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const username = String(body.username || "").trim().toLowerCase().replace(/\s+/g, "");
    const pin = String(body.pin || "").trim();
    const role: UserRole = body.role === "OWNER" ? "OWNER" : "CASHIER";

    if (!name || !username || pin.length < 4) {
      return NextResponse.json(
        { error: "Nama, username, dan PIN (minimal 4 digit) wajib diisi." },
        { status: 400 }
      );
    }

    const res = runStmt(
      "INSERT INTO users (name, username, pin_hash, role, is_active) VALUES (?, ?, ?, ?, 1)",
      name.slice(0, 60),
      username.slice(0, 40),
      hashPin(pin),
      role
    );

    const created = queryOne<UserPublic>(
      "SELECT id, name, username, role, is_active, created_at FROM users WHERE id = ?",
      res.lastInsertRowid
    );
    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json(
        { error: "Username tersebut sudah terdaftar." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Gagal menambah akun staf." }, { status: 500 });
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
      return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
    }

    if (typeof body.is_active !== "undefined") {
      if (id === auth.user.id && !body.is_active) {
        return NextResponse.json(
          { error: "Anda tidak dapat menonaktifkan akun Anda sendiri." },
          { status: 400 }
        );
      }
      runStmt("UPDATE users SET is_active = ? WHERE id = ?", body.is_active ? 1 : 0, id);
    }

    if (typeof body.name === "string" && body.name.trim()) {
      runStmt("UPDATE users SET name = ? WHERE id = ?", body.name.trim().slice(0, 60), id);
    }

    if (typeof body.pin === "string" && body.pin.trim()) {
      const nextPin = body.pin.trim();
      if (nextPin.length < 4) {
        return NextResponse.json(
          { error: "PIN baru minimal 4 digit." },
          { status: 400 }
        );
      }
      runStmt("UPDATE users SET pin_hash = ? WHERE id = ?", hashPin(nextPin), id);
    }

    const updated = queryOne<UserPublic>(
      "SELECT id, name, username, role, is_active, created_at FROM users WHERE id = ?",
      id
    );
    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui akun staf." }, { status: 500 });
  }
}
