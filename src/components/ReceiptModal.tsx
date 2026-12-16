"use client";

import React, { useEffect } from "react";
import { Printer, X } from "lucide-react";
import type { Order, StoreSettings } from "@/lib/types";
import { formatDateTimeID, formatRupiah, formatTaxLabel } from "@/lib/currency";

interface ReceiptModalProps {
  order: Order | null;
  settings: StoreSettings;
  onClose: () => void;
}

export function ReceiptModal({ order, settings, onClose }: ReceiptModalProps) {
  useEffect(() => {
    const cleanup = () => {
      document.body.classList.remove("printing-receipt");
    };
    window.addEventListener("afterprint", cleanup);
    return () => {
      cleanup();
      window.removeEventListener("afterprint", cleanup);
    };
  }, []);

  if (!order) return null;

  const handlePrint = () => {
    document.body.classList.add("printing-receipt");
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove("printing-receipt");
      }, 300);
    }, 50);
  };

  return (
    <div
      id="thermal-receipt-root"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white shadow-2xl overflow-hidden print:rounded-none print:shadow-none print:max-w-none">
        {/* Modal Header (hidden on print) */}
        <div className="no-print flex items-center justify-between border-b border-stone-100 px-5 py-3.5 bg-stone-50">
          <h3 className="text-sm font-extrabold text-stone-900">
            Struk Pembayaran #{order.order_code}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 hover:bg-stone-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Thermal Receipt Printable Body */}
        <div className="p-6 font-mono text-xs text-stone-900 leading-relaxed max-h-[70vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0">
          <div className="text-center border-b border-dashed border-stone-400 pb-3 mb-3">
            <p className="text-base font-black tracking-tight uppercase">
              {settings.store_name}
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5">
              {settings.store_address}
            </p>
          </div>

          <div className="space-y-1 border-b border-dashed border-stone-400 pb-3 mb-3 text-[11px]">
            <div className="flex justify-between">
              <span>No. Order</span>
              <span className="font-bold">#{order.order_code}</span>
            </div>
            <div className="flex justify-between">
              <span>Waktu</span>
              <span>{formatDateTimeID(order.paid_at || order.created_at)}</span>
            </div>
            <div className="flex justify-between">
              <span>Tipe / Meja</span>
              <span className="font-bold">
                {order.order_type === "POS_TAKEAWAY"
                  ? "Takeaway (Bungkus)"
                  : order.table_name || "Dine-in"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Pemesan</span>
              <span>{order.customer_name}</span>
            </div>
            <div className="flex justify-between">
              <span>Kasir</span>
              <span>{order.cashier_name || "-"}</span>
            </div>
          </div>

          {/* Items */}
          <div className="space-y-2 border-b border-dashed border-stone-400 pb-3 mb-3">
            {order.items.map((item) => (
              <div key={item.id}>
                <div className="flex justify-between gap-2 font-bold">
                  <span>{item.menu_name_snapshot}</span>
                  <span className="tabular-nums shrink-0">
                    {formatRupiah(item.line_total)}
                  </span>
                </div>
                <div className="text-[11px] text-stone-600">
                  {item.quantity} x {formatRupiah(item.unit_price_snapshot)}
                  {item.notes ? ` (${item.notes})` : ""}
                </div>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="space-y-1 border-b border-dashed border-stone-400 pb-3 mb-3">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatRupiah(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>{formatTaxLabel(order.tax_percent_snapshot)}</span>
              <span className="tabular-nums">{formatRupiah(order.tax_amount)}</span>
            </div>
            <div className="flex justify-between text-sm font-black pt-1">
              <span>TOTAL</span>
              <span className="tabular-nums">{formatRupiah(order.total_amount)}</span>
            </div>
          </div>

          {/* Payment info */}
          <div className="space-y-1 border-b border-dashed border-stone-400 pb-3 mb-3 text-[11px]">
            <div className="flex justify-between">
              <span>Metode Bayar</span>
              <span className="font-bold">
                {order.payment_method === "CASH"
                  ? "TUNAI"
                  : order.payment_method === "QRIS_NON_CASH"
                  ? "QRIS / NON-TUNAI"
                  : "-"}
              </span>
            </div>
            {order.payment_method === "CASH" && (
              <>
                <div className="flex justify-between">
                  <span>Tunai Diterima</span>
                  <span className="tabular-nums">
                    {formatRupiah(order.cash_received)}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Kembalian</span>
                  <span className="tabular-nums">
                    {formatRupiah(order.change_amount)}
                  </span>
                </div>
              </>
            )}
            {order.status === "VOIDED" && (
              <div className="mt-2 rounded border border-red-400 p-1.5 text-center font-bold text-red-700 uppercase">
                *** TRANSAKSI DI-VOID ***
                {order.void_reason ? ` (${order.void_reason})` : ""}
              </div>
            )}
          </div>

          <p className="text-center text-[11px] text-stone-600">
            {settings.receipt_footer}
          </p>
        </div>

        {/* Footer actions (hidden on print) */}
        <div className="no-print flex gap-2 border-t border-stone-100 bg-stone-50 p-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-stone-200 bg-white py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-sm font-bold text-white hover:bg-stone-800 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Cetak Struk
          </button>
        </div>
      </div>
    </div>
  );
}
