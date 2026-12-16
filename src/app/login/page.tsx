import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { getStoreSettings } from "@/lib/order-helpers";
import { LoginClient } from "@/components/LoginClient";
import type { UserPublic } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/pos");
  }
  const settings = getStoreSettings();
  const staff = queryAll<Pick<UserPublic, "id" | "name" | "username" | "role">>(
    "SELECT id, name, username, role FROM users WHERE is_active = 1 ORDER BY role DESC, id ASC"
  );

  return <LoginClient settings={settings} staffList={staff} />;
}
