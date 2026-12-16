import { getStoreSettings } from "@/lib/order-helpers";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default function AdminDashboardPage() {
  const settings = getStoreSettings();
  return <AdminDashboardClient settings={settings} />;
}
