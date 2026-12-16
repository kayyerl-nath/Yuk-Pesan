import { getCurrentUser } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import type { UserPublic } from "@/lib/types";
import { AdminUsersClient } from "@/components/AdminUsersClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const me = await getCurrentUser();
  const users = queryAll<UserPublic>(
    "SELECT id, name, username, role, is_active, created_at FROM users ORDER BY role DESC, id ASC"
  );
  return <AdminUsersClient initialUsers={users} currentUserId={me?.id ?? 0} />;
}
