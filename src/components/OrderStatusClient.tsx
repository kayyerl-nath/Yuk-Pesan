"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  Clock,
  ChefHat,
  CheckCircle2,
  XCircle,
  RefreshCw,
  PlusCircle,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import type { Order, StoreSettings } from "@/lib/types";
import { formatDateTimeID, formatRupiah, formatTaxLabel } from "@/lib/currency";

interface OrderStatusClientProps {
  initialOrder: Order;
  settings: StoreSettings;
}

export function OrderStatusClient({
  initialOrder,
  settings,
}: OrderStatusClientProps) {
  const [order, setOrder] = useState<Order>(initialOrder);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLatest = useCallback(async () => {
    try {
      setRefreshing(true);
      const res = await fetch(
        `/api/public/orders/${encodeURIComponent(order.order_code)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.order) setOrder(data.order);
      }
    } catch {
      // ignore transient error
    } finally {
      setRefreshing(false);
    }
  }, [order.order_code]);

  useEffect(() => {
    if (
      order.status === "COMPLETED" ||
      order.status === "CANCELLED" ||
      order.status === "VOIDED"
    ) {
      return;
    }
    const timer = setInterval(fetchLatest, 3500);
    return () => clearInterval(timer);
  }, [order.status, fetchLatest]);

  const stepIndex =
    order.status === "UNPAID"
      ? 1
      : order.status === "PREPARING"
      ? 2
      : order.status === "COMPLETED"
      ? 3
      : 0;

  return (
    <div className="min-h-screen bg-[#FAF8F5] px-4 py-6 pb-12">
      <div className="mx-auto max-w-md space-y-5">
        {/* Clean Store Top Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1F1A17] text-[#F5A462]">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-stone-900 leading-none">
                {settings.store_name}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-stone-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Status Pesanan Otomatis
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchLatest}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Segarkan
          </button>
        </div>

        {/* Boarding-Pass Style Digital Order Ticket */}
        <div className="overflow-hidden rounded-[2rem] border border-stone-200/90 bg-white shadow-xl shadow-stone-200/70">
          {/* Dynamic Status Header */}
          {order.status === "UNPAID" && (
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-5 text-white">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-100">
                <Clock className="h-4 w-4" />
                Menunggu Pembayaran di Kasir
              </div>
              <p className="mt-1.5 text-sm font-medium leading-snug text-white/95">
                Tunjukkan tiket pesanan ini di meja kasir untuk menyelesaikan pembayaran agar pesanan segera dibuat.
              </p>
            </div>
          )}

          {order.status === "PREPARING" && (
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-5 text-white">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-blue-100">
                <ChefHat className="h-4 w-4" />
                Pembayaran Diterima • Sedang Disiapkan
              </div>
              <p className="mt-1.5 text-sm font-medium leading-snug text-white/95">
                Terima kasih! Barista &amp; tim dapur sedang menyiapkan pesanan Anda.
              </p>
            </div>
          )}

          {order.status === "COMPLETED" && (
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-5 text-white">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-100">
                <CheckCircle2 className="h-4 w-4" />
                Pesanan Siap Disajikan
              </div>
              <p className="mt-1.5 text-sm font-medium leading-snug text-white/95">
                Selamat menikmati hidangan Anda di {settings.store_name}!
              </p>
            </div>
          )}

          {(order.status === "CANCELLED" || order.status === "VOIDED") && (
            <div className="bg-red-600 px-6 py-5 text-white">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-red-100">
                <XCircle className="h-4 w-4" />
                {order.status === "VOIDED" ? "Transaksi Dibatalkan" : "Pesanan Dibatalkan"}
              </div>
              <p className="mt-1.5 text-sm font-medium leading-snug text-white/95">
                {order.void_reason || "Pesanan ini telah dibatalkan."}
              </p>
            </div>
          )}

          {/* Ticket Number + Compact QR Code */}
          <div className="relative px-6 py-6 border-b border-dashed border-stone-300">
            {/* Ticket Notch Cutouts */}
            <div className="absolute -bottom-3 -left-3 h-6 w-6 rounded-full bg-[#FAF8F5] border-r border-stone-200" />
            <div className="absolute -bottom-3 -right-3 h-6 w-6 rounded-full bg-[#FAF8F5] border-l border-stone-200" />

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                  Nomor Tiket
                </p>
                <p className="mt-0.5 font-mono text-4xl font-black tracking-tight text-stone-900">
                  #{order.order_code}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-bold">
                  <span className="rounded-lg bg-orange-100 px-2.5 py-1 text-orange-900">
                    {order.table_name || "Takeaway"}
                  </span>
                  <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-stone-700">
                    {order.customer_name}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-2.5 shadow-2xs shrink-0">
                <QRCodeSVG value={order.order_code} size={76} level="M" />
              </div>
            </div>

            {order.status === "UNPAID" && (
              <div className="mt-4 flex items-center justify-between rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-extrabold text-amber-950">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-amber-800">
                  <Wallet className="h-4 w-4 text-amber-600" />
                  Total Bayar di Kasir
                </span>
                <span className="text-base font-black tabular-nums text-[#D95D24]">
                  {formatRupiah(order.total_amount)}
                </span>
              </div>
            )}
          </div>

          {/* 3-Step Visual Stepper */}
          {stepIndex > 0 && (
            <div className="px-6 py-4 bg-stone-50/70 border-b border-stone-100">
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { num: 1, label: "Bayar Kasir" },
                  { num: 2, label: "Disiapkan" },
                  { num: 3, label: "Disajikan" },
                ].map((s) => {
                  const done = stepIndex > s.num;
                  const active = stepIndex === s.num;
                  return (
                    <div key={s.num} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold transition-all ${
                          done
                            ? "bg-emerald-600 text-white"
                            : active
                            ? s.num === 1
                              ? "bg-amber-500 text-white ring-4 ring-amber-100"
                              : s.num === 2
                              ? "bg-blue-600 text-white ring-4 ring-blue-100"
                              : "bg-emerald-600 text-white ring-4 ring-emerald-100"
                            : "bg-stone-200 text-stone-500"
                        }`}
                      >
                        {done ? "✓" : s.num}
                      </div>
                      <span
                        className={`text-[11px] font-bold ${
                          active || done ? "text-stone-900" : "text-stone-400"
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Itemized Bill */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between text-xs text-stone-500">
              <span className="font-bold text-stone-700">Rincian Pesanan</span>
              <span>{formatDateTimeID(order.created_at)}</span>
            </div>

            <div className="divide-y divide-stone-100">
              {order.items.map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-stone-900">
                      <span className="text-[#D95D24] font-black tabular-nums mr-1.5">
                        {item.quantity}×
                      </span>
                      {item.menu_name_snapshot}
                    </p>
                    {item.notes && (
                      <p className="text-xs italic text-stone-500 mt-0.5">
                        {item.notes}
                      </p>
                    )}
                  </div>
                  <p className="text-sm font-bold text-stone-800 tabular-nums shrink-0">
                    {formatRupiah(item.line_total)}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200/70 p-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(order.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>{formatTaxLabel(order.tax_percent_snapshot)}</span>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(order.tax_amount)}
                </span>
              </div>
              <div className="border-t border-stone-200 pt-2 flex justify-between text-base font-black text-stone-900">
                <span>Total</span>
                <span className="text-[#D95D24] tabular-nums">
                  {formatRupiah(order.total_amount)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <Link
          href={order.table_slug ? `/order/${order.table_slug}` : "/"}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white py-3.5 text-sm font-extrabold text-stone-800 shadow-2xs hover:border-[#D95D24] hover:text-[#D95D24] transition-colors"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Tambah Pesanan Lainnya</span>
        </Link>
      </div>
    </div>
  );
}
