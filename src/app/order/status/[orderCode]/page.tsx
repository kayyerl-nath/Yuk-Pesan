import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { getOrderByCode, getStoreSettings } from "@/lib/order-helpers";
import { OrderStatusClient } from "@/components/OrderStatusClient";

export const dynamic = "force-dynamic";

export default async function OrderStatusPage(context: {
  params: Promise<{ orderCode: string }>;
}) {
  const { orderCode } = await context.params;
  const decoded = decodeURIComponent(orderCode);
  const order = getOrderByCode(decoded);

  if (!order) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-extrabold text-stone-900">
            Pesanan Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            Kode pesanan <strong className="font-mono">{decoded}</strong> tidak tercatat di sistem kami.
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
  return <OrderStatusClient initialOrder={order} settings={settings} />;
}
