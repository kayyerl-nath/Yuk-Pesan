"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Store, Percent, Save, Receipt } from "lucide-react";
import type { StoreSettings } from "@/lib/types";
import { calculateBill, formatRupiah } from "@/lib/currency";
import { useToast } from "./ToastProvider";

interface AdminSettingsClientProps {
  initialSettings: StoreSettings;
}

export function AdminSettingsClient({ initialSettings }: AdminSettingsClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [storeName, setStoreName] = useState(initialSettings.store_name);
  const [storeAddress, setStoreAddress] = useState(initialSettings.store_address);
  const [taxPercent, setTaxPercent] = useState(String(initialSettings.tax_percent));
  const [receiptFooter, setReceiptFooter] = useState(initialSettings.receipt_footer);
  const [saving, setSaving] = useState(false);

  const parsedTax = Math.max(0, Number(taxPercent) || 0);
  const sampleBill = calculateBill(50000, parsedTax);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          store_name: storeName.trim(),
          store_address: storeAddress.trim(),
          tax_percent: Number(taxPercent),
          receipt_footer: receiptFooter.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan pengaturan.", "error");
        return;
      }
      showToast("Pengaturan outlet berhasil diperbarui.", "success");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
          Pengaturan Toko &amp; Pajak
        </h1>
        <p className="text-sm text-stone-500">
          Sesuaikan profil outlet, catatan struk, serta persentase pajak PB1.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-3xl border border-stone-200/90 bg-white p-6 shadow-2xs space-y-5"
      >
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
            <Store className="h-3.5 w-3.5" />
            Nama Outlet *
          </label>
          <input
            type="text"
            required
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm font-bold text-stone-900 outline-none focus:border-[#D95D24] focus:bg-white"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500">
            Alamat &amp; Kontak
          </label>
          <input
            type="text"
            value={storeAddress}
            onChange={(e) => setStoreAddress(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-900 outline-none focus:border-[#D95D24] focus:bg-white"
          />
        </div>

        <div className="rounded-2xl border border-orange-200/90 bg-orange-50/60 p-4 space-y-3">
          <label className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-950">
            <Percent className="h-4 w-4 text-[#D95D24]" />
            Pajak Restoran / PB1 (%)
          </label>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              required
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              className="w-32 rounded-xl border border-orange-300 bg-white px-4 py-2.5 text-lg font-black text-stone-900 tabular-nums outline-none focus:border-[#D95D24]"
            />
            <span className="text-sm font-bold text-stone-600">%</span>
          </div>

          <div className="rounded-xl bg-white/90 border border-orange-100 p-3 text-xs text-stone-700">
            <span className="tabular-nums">
              Ilustrasi: Subtotal {formatRupiah(sampleBill.subtotal)} + PB1 ({sampleBill.taxPercent}%){" "}
              <strong>{formatRupiah(sampleBill.taxAmount)}</strong> ={" "}
              <strong className="text-[#D95D24]">
                {formatRupiah(sampleBill.totalAmount)}
              </strong>
            </span>
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
            <Receipt className="h-3.5 w-3.5" />
            Catatan Kaki Struk
          </label>
          <textarea
            rows={2}
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm text-stone-900 outline-none focus:border-[#D95D24] focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D24] px-6 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#BF4D1A] disabled:opacity-60 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </form>
    </div>
  );
}
