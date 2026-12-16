import { NextResponse } from "next/server";
import { queryOne, verifyPin } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

interface UserAuthRow {
  id: number;
  name: string;
  username: string;
  pin_hash: string;
  role: UserRole;
  is_active: number;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim().toLowerCase();
    const pin = String(body.pin || "").trim();

    if (!username || !pin) {
      return NextResponse.json(
        { error: "Username dan PIN wajib diisi." },
        { status: 400 }
      );
    }

    const user = queryOne<UserAuthRow>(
      "SELECT id, name, username, pin_hash, role, is_active FROM users WHERE LOWER(username) = ?",
      username
    );

    if (!user || !verifyPin(pin, user.pin_hash)) {
      return NextResponse.json(
        { error: "Username atau PIN tidak valid." },
        { status: 401 }
      );
    }

    if (user.is_active !== 1) {
      return NextResponse.json(
        { error: "Akun ini telah dinonaktifkan oleh Owner." },
        { status: 403 }
      );
    }

    await setSessionCookie(user.id, user.role);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        is_active: user.is_active,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat login." },
      { status: 500 }
    );
  }
}
