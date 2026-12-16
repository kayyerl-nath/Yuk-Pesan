"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  TrendingUp,
  Wallet,
  Percent,
  ShoppingBag,
  Banknote,
  QrCode,
  Download,
  Receipt,
  Ban,
  Award,
  RefreshCw,
  AlertTriangle,
  Search,
  BarChart3,
  X,
} from "lucide-react";
import type { DailyReportSummary, Order, StoreSettings } from "@/lib/types";
import {
  formatDateTimeID,
  formatRupiah,
  getTodayDateString,
} from "@/lib/currency";
import { ReceiptModal } from "./ReceiptModal";
import { useToast } from "./ToastProvider";

interface AdminDashboardClientProps {
  settings: StoreSettings;
}

type DatePreset = "TODAY" | "YESTERDAY" | "7D" | "MONTH" | "CUSTOM";

function formatShortDateID(ymd: string): string {
  const parts = ymd.split("-").map(Number);
  if (parts.length !== 3) return ymd;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function AdminDashboardClient({ settings }: AdminDashboardClientProps) {
  const { showToast } = useToast();
  const [preset, setPreset] = useState<DatePreset>("7D");
  const [fromDate, setFromDate] = useState(getTodayDateString(-6));
  const [toDate, setToDate] = useState(getTodayDateString(0));
  const [report, setReport] = useState<DailyReportSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  // Void Modal state
  const [voidTarget, setVoidTarget] = useState<Order | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);

  const fetchReport = useCallback(
    async (from: string, to: string) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data: DailyReportSummary = await res.json();
          setReport(data);
        }
      } catch {
        showToast("Gagal memuat laporan penjualan.", "error");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchReport(fromDate, toDate);
  }, [fromDate, toDate, fetchReport]);

  const applyPreset = (p: DatePreset) => {
    setPreset(p);
    setHoveredBarIdx(null);
    if (p === "TODAY") {
      const t = getTodayDateString(0);
      setFromDate(t);
      setToDate(t);
    } else if (p === "YESTERDAY") {
      const y = getTodayDateString(-1);
      setFromDate(y);
      setToDate(y);
    } else if (p === "7D") {
      setFromDate(getTodayDateString(-6));
      setToDate(getTodayDateString(0));
    } else if (p === "MONTH") {
      const now = new Date();
      const firstOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
        2,
        "0"
      )}-01`;
      setFromDate(firstOfMonth);
      setToDate(getTodayDateString(0));
    }
  };

  // Build chart series: hourly breakdown for single-day view, daily breakdown for multi-day view
  const chartSeries = useMemo(() => {
    if (!report) return [];
    const isSingleDay = fromDate === toDate;

    if (!isSingleDay) {
      return report.dailyBreakdown.map((d) => ({
        label: formatShortDateID(d.date),
        sublabel: d.date,
        gross: d.gross_sales,
        net: d.net_sales,
        tax: d.tax_amount,
        count: d.orders_count,
      }));
    }

    // Group paid orders by hour for single-day view
    const hourMap = new Map<
      number,
      { gross: number; net: number; tax: number; count: number }
    >();
    for (const o of report.orders) {
      if (o.status !== "PREPARING" && o.status !== "COMPLETED") continue;
      const h = new Date(o.paid_at || o.created_at).getHours();
      const cur = hourMap.get(h) || { gross: 0, net: 0, tax: 0, count: 0 };
      cur.gross += o.total_amount;
      cur.net += o.subtotal;
      cur.tax += o.tax_amount;
      cur.count += 1;
      hourMap.set(h, cur);
    }
    return Array.from(hourMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([h, stats]) => ({
        label: `${String(h).padStart(2, "0")}:00`,
        sublabel: `Pukul ${String(h).padStart(2, "0")}.00`,
        ...stats,
      }));
  }, [report, fromDate, toDate]);

  const maxChartGross = useMemo(
    () => Math.max(1, ...chartSeries.map((c) => c.gross)),
    [chartSeries]
  );

  const filteredOrders = useMemo(() => {
    if (!report) return [];
    return report.orders.filter((o) => {
      const statusOk =
        statusFilter === "ALL"
          ? true
          : statusFilter === "PAID"
          ? o.status === "PREPARING" || o.status === "COMPLETED"
          : o.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const qOk =
        !q ||
        o.order_code.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        (o.cashier_name || "").toLowerCase().includes(q) ||
        (o.table_name || "").toLowerCase().includes(q);
      return statusOk && qOk;
    });
  }, [report, statusFilter, searchQuery]);

  const handleExportCsv = () => {
    if (!report || report.orders.length === 0) {
      showToast("Tidak ada data transaksi pada periode ini.", "info");
      return;
    }

    const headers = [
      "Kode Order",
      "Waktu",
      "Lokasi",
      "Tamu",
      "Kasir",
      "Status",
      "Metode Bayar",
      "Subtotal (Rp)",
      "Pajak (%)",
      "Pajak (Rp)",
      "Total (Rp)",
      "Keterangan",
    ];

    const escapeCsv = (val: string | number) => {
      const s = String(val ?? "");
      if (s.includes(",") || s.includes('"') || s.includes("\n")) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const rows = report.orders.map((o) => [
      o.order_code,
      formatDateTimeID(o.paid_at || o.created_at),
      o.order_type === "POS_TAKEAWAY" ? "Takeaway" : o.table_name || "Dine-in",
      o.customer_name,
      o.cashier_name || "-",
      o.status,
      o.payment_method || "-",
      o.subtotal,
      o.tax_percent_snapshot,
      o.tax_amount,
      o.total_amount,
      o.void_reason || "",
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows].map((r) => r.map(escapeCsv).join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-penjualan-${fromDate}-sd-${toDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Laporan CSV berhasil diunduh.", "success");
  };

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    if (voidReason.trim().length < 3) {
      showToast("Alasan void wajib diisi minimal 3 karakter.", "error");
      return;
    }

    setVoiding(true);
    try {
      const res = await fetch(`/api/admin/orders/${voidTarget.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: voidReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memproses void.", "error");
        return;
      }
      showToast(`Transaksi #${voidTarget.order_code} telah di-void.`, "info");
      setVoidTarget(null);
      setVoidReason("");
      fetchReport(fromDate, toDate);
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setVoiding(false);
    }
  };

  const cashSharePct =
    report && report.grossSales > 0
      ? Math.round((report.cashTotal / report.grossSales) * 100)
      : 0;
  const nonCashSharePct = report && report.grossSales > 0 ? 100 - cashSharePct : 0;

  // SVG Donut Math
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const cashArc = (cashSharePct / 100) * circumference;

  const activeTooltipBar =
    hoveredBarIdx !== null ? chartSeries[hoveredBarIdx] : null;

  return (
    <div className="space-y-6">
      {/* Header & Period Selector */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Ringkasan Penjualan
          </h1>
          <p className="text-sm text-stone-500">
            Performa omzet, pajak PB1, dan rekap pembayaran {settings.store_name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 shadow-2xs">
            {[
              { id: "TODAY", label: "Hari Ini" },
              { id: "YESTERDAY", label: "Kemarin" },
              { id: "7D", label: "7 Hari" },
              { id: "MONTH", label: "Bulan Ini" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPreset(item.id as DatePreset)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  preset === item.id
                    ? "bg-[#1F1A17] text-white"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPreset("CUSTOM");
                setFromDate(e.target.value);
              }}
              className="font-semibold text-stone-700 outline-none"
            />
            <span className="text-stone-400">–</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setPreset("CUSTOM");
                setToDate(e.target.value);
              }}
              className="font-semibold text-stone-700 outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => fetchReport(fromDate, toDate)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 4 Executive Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl bg-gradient-to-br from-[#1F1A17] to-[#322822] p-5 text-white shadow-lg shadow-stone-900/15">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Total Omzet Kotor
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D95D24]/25 text-[#F5A462]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-black tracking-tight tabular-nums">
            {formatRupiah(report?.grossSales ?? 0)}
          </p>
          <p className="mt-1.5 text-xs text-stone-400">
            Total penerimaan lunas termasuk pajak
          </p>
        </div>

        <div className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Penjualan Bersih
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-black text-stone-900 tracking-tight tabular-nums">
            {formatRupiah(report?.netSales ?? 0)}
          </p>
          <p className="mt-1.5 text-xs text-stone-500">
            Pendapatan murni menu sebelum pajak
          </p>
        </div>

        <div className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Pajak Terkumpul (PB1)
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-black text-amber-700 tracking-tight tabular-nums">
            {formatRupiah(report?.totalTax ?? 0)}
          </p>
          <p className="mt-1.5 text-xs text-stone-500">
            Tarif aktif {settings.tax_percent}%
          </p>
        </div>

        <div className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Transaksi Lunas
            </p>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-black text-stone-900 tracking-tight tabular-nums">
            {report?.paidOrdersCount ?? 0}
          </p>
          <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
            Rata-rata <strong className="text-stone-800">{formatRupiah(report?.averageOrderValue ?? 0)}</strong> / transaksi
          </p>
        </div>
      </div>

      {/* Interactive Revenue Chart + Payment Donut */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Revenue Bar Chart */}
        <div className="lg:col-span-8 rounded-3xl border border-stone-200/90 bg-white p-6 shadow-2xs flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#D95D24]" />
                {fromDate === toDate ? "Distribusi Omzet Per Jam" : "Tren Omzet Harian"}
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Arahkan kursor ke grafik untuk melihat rincian penjualan bersih &amp; pajak.
              </p>
            </div>

            {activeTooltipBar && (
              <div className="rounded-xl bg-[#1F1A17] px-3.5 py-2 text-xs text-white shadow-sm">
                <p className="font-bold text-orange-300">{activeTooltipBar.label}</p>
                <p className="font-black tabular-nums">
                  {formatRupiah(activeTooltipBar.gross)}{" "}
                  <span className="font-normal text-stone-400">
                    ({activeTooltipBar.count} order)
                  </span>
                </p>
                <p className="text-[10px] text-stone-400 tabular-nums">
                  Bersih {formatRupiah(activeTooltipBar.net)} • Pajak{" "}
                  {formatRupiah(activeTooltipBar.tax)}
                </p>
              </div>
            )}
          </div>

          {chartSeries.length === 0 ? (
            <div className="py-16 text-center text-sm text-stone-400">
              Belum ada data grafik untuk periode terpilih.
            </div>
          ) : (
            <div className="flex items-end gap-2 sm:gap-3 h-52 pt-4">
              {chartSeries.map((pt, idx) => {
                const heightPct = Math.max(10, Math.round((pt.gross / maxChartGross) * 100));
                const isHovered = hoveredBarIdx === idx;
                return (
                  <div
                    key={pt.sublabel}
                    onMouseEnter={() => setHoveredBarIdx(idx)}
                    onMouseLeave={() => setHoveredBarIdx(null)}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end group cursor-pointer"
                  >
                    <span
                      className={`text-[10px] font-extrabold tabular-nums transition-opacity ${
                        isHovered ? "opacity-100 text-[#D95D24]" : "opacity-0 sm:opacity-70 text-stone-400"
                      }`}
                    >
                      {pt.gross >= 1000000
                        ? `${(pt.gross / 1000000).toFixed(1)}jt`
                        : `${Math.round(pt.gross / 1000)}rb`}
                    </span>
                    <div className="w-full max-w-[54px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-xl transition-all duration-300 ${
                          isHovered
                            ? "bg-[#D95D24] shadow-md shadow-orange-500/25"
                            : "bg-gradient-to-t from-[#D95D24]/85 to-orange-400/80"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-stone-500 truncate max-w-full">
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Payment Method Donut & Cash Drawer Reconciliation */}
        <div className="lg:col-span-4 rounded-3xl border border-stone-200/90 bg-white p-6 shadow-2xs flex flex-col justify-between space-y-5">
          <div>
            <h2 className="text-base font-extrabold text-stone-900">
              Komposisi Pembayaran
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Perbandingan kas tunai dan QRIS / non-tunai
            </p>
          </div>

          <div className="flex items-center justify-center py-1">
            <div className="relative h-36 w-36">
              <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="#EFF6FF"
                  strokeWidth="16"
                />
                {(report?.grossSales ?? 0) > 0 && (
                  <>
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="16"
                      strokeDasharray={`${circumference} ${circumference}`}
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="16"
                      strokeDasharray={`${cashArc} ${circumference}`}
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  QRIS
                </span>
                <span className="text-xl font-black text-stone-900 tabular-nums">
                  {nonCashSharePct}%
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-emerald-50/60 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                <Banknote className="h-4 w-4 text-emerald-600" />
                <span>Tunai ({report?.cashCount ?? 0}x)</span>
              </div>
              <span className="text-sm font-black text-emerald-950 tabular-nums">
                {formatRupiah(report?.cashTotal ?? 0)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                <QrCode className="h-4 w-4 text-blue-600" />
                <span>QRIS / Non-Tunai ({report?.nonCashCount ?? 0}x)</span>
              </div>
              <span className="text-sm font-black text-blue-950 tabular-nums">
                {formatRupiah(report?.nonCashTotal ?? 0)}
              </span>
            </div>

            {(report?.voidedCount ?? 0) > 0 && (
              <div className="flex items-center justify-between rounded-xl bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700">
                <span>Transaksi Void ({report?.voidedCount}x)</span>
                <span className="tabular-nums">{formatRupiah(report?.voidedTotal ?? 0)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Selling Menus & Transaction Ledger */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Top Menus */}
        <div className="lg:col-span-4 rounded-3xl border border-stone-200/90 bg-white p-6 shadow-2xs space-y-4">
          <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-[#D95D24]" />
            Menu Terlaris
          </h2>

          {!report || report.topMenus.length === 0 ? (
            <p className="py-10 text-center text-sm text-stone-400">
              Belum ada data penjualan menu.
            </p>
          ) : (
            <div className="space-y-3.5">
              {report.topMenus.slice(0, 7).map((m, idx) => {
                const maxQty = report.topMenus[0]?.total_qty || 1;
                const widthPct = Math.max(10, Math.round((m.total_qty / maxQty) * 100));
                return (
                  <div key={m.menu_name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-stone-800 truncate">
                        <span className="inline-block w-5 font-black text-stone-400">
                          {idx + 1}.
                        </span>
                        {m.menu_name}
                      </span>
                      <span className="shrink-0 font-extrabold text-stone-700 tabular-nums">
                        <span className="text-[#D95D24]">{m.total_qty}×</span> •{" "}
                        {formatRupiah(m.total_revenue)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#D95D24]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Transaction Ledger */}
        <div className="lg:col-span-8 rounded-3xl border border-stone-200/90 bg-white shadow-2xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-6 py-4">
            <h2 className="text-base font-extrabold text-stone-900">
              Riwayat Transaksi ({filteredOrders.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode / tamu..."
                  className="w-40 rounded-xl border border-stone-200 bg-stone-50 py-1.5 pl-8 pr-3 text-xs font-semibold outline-none focus:border-[#D95D24] focus:bg-white"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-700 outline-none focus:border-[#D95D24]"
              >
                <option value="ALL">Semua Status</option>
                <option value="PAID">Lunas</option>
                <option value="UNPAID">Belum Bayar</option>
                <option value="VOIDED">Void</option>
                <option value="CANCELLED">Batal</option>
              </select>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F1A17] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-stone-800 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Ekspor CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            {filteredOrders.length === 0 ? (
              <p className="p-12 text-center text-sm text-stone-400">
                Tidak ada transaksi yang sesuai filter.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-stone-100 bg-[#FAF8F5] text-[11px] uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Tiket</th>
                    <th className="px-4 py-3 font-bold">Tamu &amp; Lokasi</th>
                    <th className="px-4 py-3 font-bold">Kasir</th>
                    <th className="px-4 py-3 font-bold">Status</th>
                    <th className="px-4 py-3 font-bold text-right">Total</th>
                    <th className="px-4 py-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredOrders.map((o) => {
                    const canVoid = o.status === "PREPARING" || o.status === "COMPLETED";
                    return (
                      <tr key={o.id} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3">
                          <span className="font-mono font-extrabold text-stone-900">
                            #{o.order_code}
                          </span>
                          <span className="block text-[11px] text-stone-400">
                            {formatDateTimeID(o.paid_at || o.created_at)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-stone-800">{o.customer_name}</p>
                          <p className="text-xs text-stone-500">
                            {o.order_type === "POS_TAKEAWAY"
                              ? "Takeaway"
                              : o.table_name || "Dine-in"}{" "}
                            •{" "}
                            {o.payment_method === "CASH"
                              ? "Tunai"
                              : o.payment_method === "QRIS_NON_CASH"
                              ? "QRIS"
                              : "Belum bayar"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-stone-600">
                          {o.cashier_name || "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              o.status === "COMPLETED"
                                ? "bg-emerald-100 text-emerald-800"
                                : o.status === "PREPARING"
                                ? "bg-blue-100 text-blue-800"
                                : o.status === "UNPAID"
                                ? "bg-amber-100 text-amber-800"
                                : o.status === "VOIDED"
                                ? "bg-red-100 text-red-700"
                                : "bg-stone-100 text-stone-600"
                            }`}
                          >
                            {o.status === "COMPLETED"
                              ? "Selesai"
                              : o.status === "PREPARING"
                              ? "Disiapkan"
                              : o.status === "UNPAID"
                              ? "Belum Bayar"
                              : o.status === "VOIDED"
                              ? "Void"
                              : "Batal"}
                          </span>
                          {o.void_reason && (
                            <p
                              className="mt-0.5 text-[10px] text-red-600 max-w-[140px] truncate"
                              title={o.void_reason}
                            >
                              {o.void_reason}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <p className="font-extrabold text-stone-900 tabular-nums">
                            {formatRupiah(o.total_amount)}
                          </p>
                          <p className="text-[10px] text-stone-400 tabular-nums">
                            PB1 {formatRupiah(o.tax_amount)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(o)}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                            </button>
                            {canVoid && (
                              <button
                                type="button"
                                onClick={() => {
                                  setVoidTarget(o);
                                  setVoidReason("");
                                }}
                                title="Void transaksi"
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* VOID MODAL */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[2rem] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-red-100 bg-red-50 px-5 py-4">
              <div className="flex items-center gap-2 text-red-800">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-base font-extrabold">
                  Void Transaksi #{voidTarget.order_code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 hover:bg-stone-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmVoid} className="p-5 space-y-4">
              <p className="text-sm text-stone-600 leading-relaxed">
                Transaksi sebesar{" "}
                <strong className="text-stone-900 tabular-nums">
                  {formatRupiah(voidTarget.total_amount)}
                </strong>{" "}
                akan dibatalkan dan dikeluarkan dari laporan omzet.
              </p>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500">
                  Alasan Pembatalan *
                </label>
                <input
                  type="text"
                  required
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="Contoh: Salah input metode bayar / refund"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-red-500"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setVoidTarget(null)}
                  className="flex-1 rounded-xl border border-stone-200 bg-white py-2.5 text-sm font-bold text-stone-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={voiding}
                  className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-extrabold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                >
                  {voiding ? "Memproses..." : "Konfirmasi Void"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReceiptModal
        order={receiptOrder}
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
