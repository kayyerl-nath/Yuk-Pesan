"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  Plus,
  Printer,
  ExternalLink,
  Trash2,
  Power,
  UtensilsCrossed,
  Copy,
} from "lucide-react";
import type { RestaurantTable, StoreSettings } from "@/lib/types";
import { useToast } from "./ToastProvider";

interface AdminTablesClientProps {
  initialTables: RestaurantTable[];
  settings: StoreSettings;
}

export function AdminTablesClient({
  initialTables,
  settings,
}: AdminTablesClientProps) {
  const { showToast } = useToast();
  const [tables, setTables] = useState<RestaurantTable[]>(initialTables);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [origin, setOrigin] = useState("http://localhost:3000");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const reloadTables = async () => {
    const res = await fetch("/api/admin/tables", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setTables(data.tables || []);
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      const res = await fetch("/api/admin/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menambah meja.", "error");
        return;
      }
      setNewName("");
      showToast(`${data.table.name} dan kartu QR siap digunakan.`, "success");
      await reloadTables();
    } finally {
      setAdding(false);
    }
  };

  const handleToggleActive = async (table: RestaurantTable) => {
    const next = table.is_active === 1 ? false : true;
    const res = await fetch("/api/admin/tables", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: table.id, is_active: next }),
    });
    if (res.ok) {
      showToast(`${table.name} kini ${next ? "Aktif" : "Nonaktif"}.`, "info");
      await reloadTables();
    }
  };

  const handleDeleteTable = async (table: RestaurantTable) => {
    if (!window.confirm(`Hapus "${table.name}"?`)) return;
    const res = await fetch(`/api/admin/tables?id=${table.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast(`${table.name} dihapus.`, "info");
      await reloadTables();
    }
  };

  const handleCopyLink = async (url: string, name: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Tautan pemesanan ${name} disalin.`, "success");
    } catch {
      showToast("Gagal menyalin tautan.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Meja &amp; Kartu QR
          </h1>
          <p className="text-sm text-stone-500">
            Kelola daftar meja dan cetak kartu QR siap pasang untuk setiap meja outlet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1F1A17] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-stone-800 cursor-pointer"
        >
          <Printer className="h-4 w-4" />
          Cetak Kartu QR
        </button>
      </div>

      {/* Add Table Form */}
      <form
        onSubmit={handleAddTable}
        className="no-print flex flex-col sm:flex-row gap-3 rounded-3xl border border-stone-200/90 bg-white p-5 shadow-2xs"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nama meja baru (mis. Meja 09, Teras 01, VIP)..."
          className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm font-semibold outline-none focus:border-[#D95D24] focus:bg-white"
        />
        <button
          type="submit"
          disabled={adding || !newName.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D24] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#BF4D1A] disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Tambah Meja
        </button>
      </form>

      {/* Luxury Table Tent QR Cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 print:grid-cols-2 print:gap-6">
        {tables.map((t) => {
          const orderUrl = `${origin}/order/${t.slug}`;
          const active = t.is_active === 1;
          return (
            <div
              key={t.id}
              className={`qr-print-card flex flex-col overflow-hidden rounded-[1.75rem] border bg-white shadow-sm transition-opacity ${
                active
                  ? "border-stone-200/90"
                  : "border-dashed border-stone-300 opacity-55 no-print"
              }`}
            >
              {/* Designer Espresso Header */}
              <div className="bg-[#1F1A17] px-5 py-4 text-center text-white">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#F5A462]">
                  <UtensilsCrossed className="h-3 w-3" />
                  <span>{settings.store_name}</span>
                </div>
                <h2 className="mt-1 text-2xl font-black tracking-tight">
                  {t.name}
                </h2>
              </div>

              {/* Clean QR Face */}
              <div className="flex flex-1 flex-col items-center px-6 py-5 text-center">
                <div className="rounded-2xl border-2 border-[#1F1A17] bg-white p-3.5 shadow-2xs">
                  <QRCodeSVG
                    value={orderUrl}
                    size={164}
                    level="M"
                    includeMargin={false}
                  />
                </div>

                <p className="mt-4 text-xs font-extrabold uppercase tracking-wider text-stone-900">
                  Pindai untuk Memesan
                </p>
                <p className="mt-1 text-[11px] text-stone-500 leading-relaxed">
                  Arahkan kamera ponsel ke QR ini untuk melihat menu &amp; memesan dari meja Anda.
                </p>

                {/* Non-printable action buttons */}
                <div className="no-print mt-5 flex w-full gap-1.5 border-t border-stone-100 pt-4">
                  <Link
                    href={`/order/${t.slug}`}
                    target="_blank"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-orange-50 border border-orange-200 py-2 text-xs font-bold text-orange-900 hover:bg-orange-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Buka
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(orderUrl, t.name)}
                    title="Salin tautan meja"
                    className="inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-stone-600 hover:bg-stone-100 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(t)}
                    title={active ? "Nonaktifkan" : "Aktifkan"}
                    className={`inline-flex items-center justify-center rounded-xl border px-2.5 py-2 cursor-pointer ${
                      active
                        ? "border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
                        : "border-emerald-200 bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTable(t)}
                    title="Hapus meja"
                    className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-white px-2.5 py-2 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
