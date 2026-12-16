import { NextResponse } from "next/server";
import { queryAll } from "@/lib/db";
import type { UserPublic } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Returns active staff names/usernames/roles (no sensitive PIN data)
 * for commercial POS terminal operator selection.
 */
export async function GET() {
  const staff = queryAll<Pick<UserPublic, "id" | "name" | "username" | "role">>(
    "SELECT id, name, username, role FROM users WHERE is_active = 1 ORDER BY role DESC, id ASC"
  );
  return NextResponse.json({ staff });
}
