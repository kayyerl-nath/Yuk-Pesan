import { getStoreSettings } from "@/lib/order-helpers";
import { AdminSettingsClient } from "@/components/AdminSettingsClient";

export const dynamic = "force-dynamic";

export default function AdminSettingsPage() {
  const settings = getStoreSettings();
  return <AdminSettingsClient initialSettings={settings} />;
}
