import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { queryAll, queryOne } from "@/lib/db";
import { getStoreSettings } from "@/lib/order-helpers";
import type { Category, MenuItem, RestaurantTable } from "@/lib/types";
import { CustomerOrderClient } from "@/components/CustomerOrderClient";

export const dynamic = "force-dynamic";

export default async function CustomerTableOrderPage(context: {
  params: Promise<{ tableSlug: string }>;
}) {
  const { tableSlug } = await context.params;
  const cleanSlug = decodeURIComponent(tableSlug).trim().toLowerCase();

  const table = queryOne<RestaurantTable>(
    "SELECT id, name, slug, is_active FROM tables WHERE LOWER(slug) = ? AND is_active = 1",
    cleanSlug
  );

  if (!table) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-extrabold text-stone-900">
            Meja Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            QR meja yang Anda scan tidak valid atau sedang tidak aktif. Silakan hubungi kasir kami.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-stone-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const settings = getStoreSettings();
  const categories = queryAll<Category>(
    "SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC, id ASC"
  );
  const items = queryAll<MenuItem>(
    `SELECT m.id, m.category_id, c.name as category_name, m.name, m.description, m.price, m.image_url, m.is_available
     FROM menu_items m
     JOIN categories c ON m.category_id = c.id
     ORDER BY c.sort_order ASC, m.is_available DESC, m.id ASC`
  );

  return (
    <CustomerOrderClient
      settings={settings}
      table={table}
      categories={categories}
      initialItems={items}
    />
  );
}
