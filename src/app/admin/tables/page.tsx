import { queryAll } from "@/lib/db";
import { getStoreSettings } from "@/lib/order-helpers";
import type { RestaurantTable } from "@/lib/types";
import { AdminTablesClient } from "@/components/AdminTablesClient";

export const dynamic = "force-dynamic";

export default function AdminTablesPage() {
  const settings = getStoreSettings();
  const tables = queryAll<RestaurantTable>(
    "SELECT id, name, slug, is_active FROM tables ORDER BY id ASC"
  );

  return <AdminTablesClient initialTables={tables} settings={settings} />;
}
