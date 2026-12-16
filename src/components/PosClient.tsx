"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  Clock,
  ChefHat,
  PlusCircle,
  History,
  Banknote,
  QrCode,
  CheckCircle2,
  XCircle,
  Receipt,
  Pencil,
  Plus,
  Minus,
  Trash2,
  Search,
  PackageCheck,
  PackageX,
  ShoppingBag,
  RefreshCw,
  X,
  SlidersHorizontal,
} from "lucide-react";
import type {
  Category,
  MenuItem,
  Order,
  OrderType,
  PaymentMethod,
  RestaurantTable,
  StoreSettings,
  UserPublic,
} from "@/lib/types";
import {
  calculateBill,
  formatRupiah,
  formatTaxLabel,
  formatTimeID,
} from "@/lib/currency";
import { playNewOrderChime } from "@/lib/sound";
import { StaffHeader } from "./StaffHeader";
import { MenuThumb } from "./MenuThumb";
import { ReceiptModal } from "./ReceiptModal";
import { useToast } from "./ToastProvider";

interface PosClientProps {
  user: UserPublic;
  initialSettings: StoreSettings;
  initialOrders: Order[];
  initialCategories: Category[];
  initialMenus: MenuItem[];
  initialTables: RestaurantTable[];
}

type PosTab = "UNPAID" | "PREPARING" | "NEW_ORDER" | "HISTORY" | "STOCK";

interface PosCartItem {
  menu: MenuItem;
  quantity: number;
  notes: string;
}

function formatElapsed(isoString: string | null | undefined, nowMs: number): {
  label: string;
  isUrgent: boolean;
} {
  if (!isoString) return { label: "-", isUrgent: false };
  const diffMin = Math.max(0, Math.floor((nowMs - new Date(isoString).getTime()) / 60000));
  if (diffMin < 1) return { label: "Baru saja", isUrgent: false };
  if (diffMin < 60) return { label: `${diffMin} mnt lalu`, isUrgent: diffMin >= 12 };
  const hrs = Math.floor(diffMin / 60);
  return { label: `${hrs} jam lalu`, isUrgent: true };
}

export function PosClient({
  user,
  initialSettings,
  initialOrders,
  initialCategories,
  initialMenus,
  initialTables,
}: PosClientProps) {
  const { showToast } = useToast();

  const [settings, setSettings] = useState<StoreSettings>(initialSettings);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [menus, setMenus] = useState<MenuItem[]>(initialMenus);
  const [tables, setTables] = useState<RestaurantTable[]>(initialTables);

  const [activeTab, setActiveTab] = useState<PosTab>("UNPAID");
  const [ticketQuery, setTicketQuery] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const knownUnpaidIdsRef = useRef<Set<number>>(
    new Set(initialOrders.filter((o) => o.status === "UNPAID").map((o) => o.id))
  );

  // Payment modal state
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);
  const [payingNewPos, setPayingNewPos] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [cashReceivedInput, setCashReceivedInput] = useState("");
  const [processingPayment, setProcessingPayment] = useState(false);

  // Edit UNPAID order modal state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editItems, setEditItems] = useState<
    { menuItemId: number; name: string; price: number; quantity: number; notes: string }[]
  >([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Receipt modal state
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Manual POS state
  const [posCategory, setPosCategory] = useState<number | "ALL">("ALL");
  const [posSearch, setPosSearch] = useState("");
  const [posOrderType, setPosOrderType] = useState<OrderType>("POS_TAKEAWAY");
  const [posTableId, setPosTableId] = useState<number>(initialTables[0]?.id ?? 0);
  const [posCustomerName, setPosCustomerName] = useState("");
  const [posCart, setPosCart] = useState<Record<number, PosCartItem>>({});

  // Tick elapsed timer every 30s
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const fetchPosData = useCallback(
    async (silent = true) => {
      try {
        if (!silent) setSyncing(true);
        const res = await fetch("/api/pos/orders", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();

        const nextOrders: Order[] = data.orders || [];
        const nextUnpaid = nextOrders.filter((o) => o.status === "UNPAID");

        let hasBrandNew = false;
        for (const o of nextUnpaid) {
          if (!knownUnpaidIdsRef.current.has(o.id)) {
            hasBrandNew = true;
          }
        }
        knownUnpaidIdsRef.current = new Set(nextUnpaid.map((o) => o.id));

        if (hasBrandNew) {
          if (soundEnabled) playNewOrderChime();
          showToast("Pesanan meja baru masuk ke Antrean Bayar.", "info");
        }

        setOrders(nextOrders);
        if (data.settings) setSettings(data.settings);
        if (data.categories) setCategories(data.categories);
        if (data.menus) setMenus(data.menus);
        if (data.tables) setTables(data.tables);
      } catch {
        // silent retry
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [soundEnabled, showToast]
  );

  useEffect(() => {
    const timer = setInterval(() => fetchPosData(true), 4000);
    return () => clearInterval(timer);
  }, [fetchPosData]);

  const matchTicketQuery = useCallback(
    (o: Order) => {
      const q = ticketQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        (o.table_name || "").toLowerCase().includes(q)
      );
    },
    [ticketQuery]
  );

  const unpaidOrders = useMemo(
    () => orders.filter((o) => o.status === "UNPAID"),
    [orders]
  );
  const preparingOrders = useMemo(
    () => orders.filter((o) => o.status === "PREPARING"),
    [orders]
  );
  const historyOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "COMPLETED" ||
          o.status === "CANCELLED" ||
          o.status === "VOIDED"
      ),
    [orders]
  );

  const filteredUnpaid = useMemo(
    () => unpaidOrders.filter(matchTicketQuery),
    [unpaidOrders, matchTicketQuery]
  );
  const filteredPreparing = useMemo(
    () => preparingOrders.filter(matchTicketQuery),
    [preparingOrders, matchTicketQuery]
  );
  const filteredHistory = useMemo(
    () => historyOrders.filter(matchTicketQuery),
    [historyOrders, matchTicketQuery]
  );

  const todayPaidTotal = useMemo(
    () =>
      orders
        .filter((o) => o.status === "PREPARING" || o.status === "COMPLETED")
        .reduce((sum, o) => sum + o.total_amount, 0),
    [orders]
  );

  // Manual POS calculations
  const posCartList = useMemo(() => Object.values(posCart), [posCart]);
  const posSubtotal = useMemo(
    () =>
      posCartList.reduce((acc, row) => acc + row.menu.price * row.quantity, 0),
    [posCartList]
  );
  const posBill = useMemo(
    () => calculateBill(posSubtotal, settings.tax_percent),
    [posSubtotal, settings.tax_percent]
  );

  const filteredPosMenus = useMemo(() => {
    return menus.filter((m) => {
      const catOk = posCategory === "ALL" || m.category_id === posCategory;
      const q = posSearch.trim().toLowerCase();
      const searchOk = !q || m.name.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [menus, posCategory, posSearch]);

  const addPosItem = (menu: MenuItem) => {
    if (menu.is_available !== 1) return;
    setPosCart((prev) => {
      const cur = prev[menu.id];
      return {
        ...prev,
        [menu.id]: {
          menu,
          quantity: cur ? cur.quantity + 1 : 1,
          notes: cur ? cur.notes : "",
        },
      };
    });
  };

  const updatePosQty = (menuId: number, delta: number) => {
    setPosCart((prev) => {
      const cur = prev[menuId];
      if (!cur) return prev;
      const next = cur.quantity + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[menuId];
        return copy;
      }
      return { ...prev, [menuId]: { ...cur, quantity: next } };
    });
  };

  const updatePosNotes = (menuId: number, notes: string) => {
    setPosCart((prev) => {
      const cur = prev[menuId];
      if (!cur) return prev;
      return { ...prev, [menuId]: { ...cur, notes } };
    });
  };

  const openPayExisting = (order: Order) => {
    setPayingNewPos(false);
    setPayingOrder(order);
    setPaymentMethod("CASH");
    setCashReceivedInput(String(order.total_amount));
  };

  const openPayManualPos = () => {
    if (posCartList.length === 0) {
      showToast("Pilih minimal 1 menu terlebih dahulu.", "error");
      return;
    }
    if (posOrderType === "POS_DINE_IN" && !posTableId) {
      showToast("Pilih meja terlebih dahulu.", "error");
      return;
    }
    setPayingOrder(null);
    setPayingNewPos(true);
    setPaymentMethod("CASH");
    setCashReceivedInput(String(posBill.totalAmount));
  };

  const modalTotalAmount = payingNewPos
    ? posBill.totalAmount
    : payingOrder?.total_amount ?? 0;

  const cashReceivedNum = Math.max(0, Number(cashReceivedInput) || 0);
  const cashChange = cashReceivedNum - modalTotalAmount;
  const canConfirmPayment =
    paymentMethod === "QRIS_NON_CASH" || cashReceivedNum >= modalTotalAmount;

  const quickCashOptions = useMemo(() => {
    const base = modalTotalAmount;
    if (base <= 0) return [];
    const set = new Set<number>([base]);
    for (const r of [20000, 50000, 100000, 150000, 200000]) {
      if (r >= base) set.add(r);
    }
    set.add(Math.ceil(base / 10000) * 10000);
    set.add(Math.ceil(base / 50000) * 50000);
    return Array.from(set)
      .sort((a, b) => a - b)
      .slice(0, 5);
  }, [modalTotalAmount]);

  const handleConfirmPayment = async () => {
    if (!canConfirmPayment) return;
    setProcessingPayment(true);
    try {
      if (payingNewPos) {
        const res = await fetch("/api/pos/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderType: posOrderType,
            tableId: posOrderType === "POS_DINE_IN" ? posTableId : null,
            customerName: posCustomerName.trim(),
            paymentMethod,
            cashReceived:
              paymentMethod === "CASH" ? cashReceivedNum : posBill.totalAmount,
            items: posCartList.map((row) => ({
              menuItemId: row.menu.id,
              quantity: row.quantity,
              notes: row.notes.trim(),
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Gagal membuat transaksi.", "error");
          return;
        }
        showToast(
          `Transaksi #${data.order.order_code} lunas & masuk antrean dapur.`,
          "success"
        );
        setPosCart({});
        setPosCustomerName("");
        setPayingNewPos(false);
        setReceiptOrder(data.order);
        setActiveTab("PREPARING");
        await fetchPosData(true);
      } else if (payingOrder) {
        const res = await fetch(`/api/pos/orders/${payingOrder.id}/pay`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentMethod,
            cashReceived:
              paymentMethod === "CASH"
                ? cashReceivedNum
                : payingOrder.total_amount,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Gagal memproses pembayaran.", "error");
          return;
        }
        showToast(
          `Pembayaran #${data.order.order_code} diterima. Pesanan diteruskan ke dapur.`,
          "success"
        );
        setPayingOrder(null);
        setReceiptOrder(data.order);
        await fetchPosData(true);
      }
    } catch {
      showToast("Terjadi kesalahan jaringan.", "error");
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleMarkCompleted = async (order: Order) => {
    try {
      const res = await fetch(`/api/pos/orders/${order.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "COMPLETE" }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menyelesaikan pesanan.", "error");
        return;
      }
      showToast(`Pesanan #${order.order_code} selesai disajikan.`, "success");
      await fetchPosData(true);
    } catch {
      showToast("Gagal memperbarui status.", "error");
    }
  };

  const handleCancelUnpaid = async (order: Order) => {
    if (
      !window.confirm(
        `Batalkan tiket #${order.order_code} atas nama ${order.customer_name}?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/pos/orders/${order.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCEL_UNPAID" }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal membatalkan pesanan.", "error");
        return;
      }
      showToast(`Tiket #${order.order_code} dibatalkan.`, "info");
      await fetchPosData(true);
    } catch {
      showToast("Gagal menghubungi server.", "error");
    }
  };

  const openEditUnpaid = (order: Order) => {
    setEditingOrder(order);
    setEditItems(
      order.items
        .filter((it) => it.menu_item_id !== null)
        .map((it) => ({
          menuItemId: it.menu_item_id as number,
          name: it.menu_name_snapshot,
          price: it.unit_price_snapshot,
          quantity: it.quantity,
          notes: it.notes,
        }))
    );
  };

  const handleSaveEditUnpaid = async () => {
    if (!editingOrder || editItems.length === 0) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/pos/orders/${editingOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: editItems.map((it) => ({
            menuItemId: it.menuItemId,
            quantity: it.quantity,
            notes: it.notes,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal memperbarui pesanan.", "error");
        return;
      }
      showToast(`Pesanan #${editingOrder.order_code} diperbarui.`, "success");
      setEditingOrder(null);
      await fetchPosData(true);
    } catch {
      showToast("Gagal menyimpan perubahan.", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStock = async (item: MenuItem) => {
    const nextVal = item.is_available === 1 ? false : true;
    try {
      const res = await fetch("/api/pos/stock", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuItemId: item.id, isAvailable: nextVal }),
      });
      if (!res.ok) {
        showToast("Gagal mengubah ketersediaan.", "error");
        return;
      }
      setMenus((prev) =>
        prev.map((m) =>
          m.id === item.id ? { ...m, is_available: nextVal ? 1 : 0 } : m
        )
      );
      showToast(
        `${item.name}: ${nextVal ? "Tersedia kembali" : "Ditandai Habis"}`,
        "info"
      );
    } catch {
      showToast("Gagal memperbarui stok.", "error");
    }
  };

  const outOfStockCount = menus.filter((m) => m.is_available === 0).length;

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <StaffHeader
        user={user}
        settings={settings}
        mode="POS"
        rightSlot={
          <div className="flex items-center gap-1.5">
            <div className="hidden xl:flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs">
              <span className="text-stone-400 font-semibold">Kas Hari Ini</span>
              <span className="font-black text-stone-900 tabular-nums">
                {formatRupiah(todayPaidTotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => fetchPosData(false)}
              title="Sinkronkan pesanan"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs font-bold text-stone-600 hover:bg-stone-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span className="hidden lg:inline">Sinkron</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playNewOrderChime();
              }}
              title={soundEnabled ? "Matikan bel notifikasi" : "Aktifkan bel notifikasi"}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                soundEnabled
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-stone-200 bg-white text-stone-400"
              }`}
            >
              {soundEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
            </button>
          </div>
        }
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 space-y-5">
        {/* Commercial POS Workspace Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              {
                id: "UNPAID" as PosTab,
                label: "Antrean Bayar",
                icon: Clock,
                badge: unpaidOrders.length,
                activeCls: "bg-amber-500 text-white shadow-sm shadow-amber-500/20",
                badgeCls: "bg-amber-100 text-amber-900",
              },
              {
                id: "PREPARING" as PosTab,
                label: "Dapur & Bar",
                icon: ChefHat,
                badge: preparingOrders.length,
                activeCls: "bg-blue-600 text-white shadow-sm shadow-blue-600/20",
                badgeCls: "bg-blue-100 text-blue-900",
              },
              {
                id: "NEW_ORDER" as PosTab,
                label: "Kasir Cepat",
                icon: PlusCircle,
                badge: posCartList.reduce((s, x) => s + x.quantity, 0),
                activeCls: "bg-[#D95D24] text-white shadow-sm shadow-orange-600/20",
                badgeCls: "bg-orange-100 text-orange-900",
              },
              {
                id: "HISTORY" as PosTab,
                label: "Riwayat",
                icon: History,
                badge: historyOrders.length,
                activeCls: "bg-[#1F1A17] text-white shadow-sm",
                badgeCls: "bg-stone-100 text-stone-700",
              },
              {
                id: "STOCK" as PosTab,
                label: "Stok Menu",
                icon: SlidersHorizontal,
                badge: outOfStockCount,
                activeCls: "bg-[#1F1A17] text-white shadow-sm",
                badgeCls: "bg-red-100 text-red-700",
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-[13px] font-extrabold transition-all cursor-pointer ${
                    isActive
                      ? tab.activeCls
                      : "border border-stone-200/90 bg-white text-stone-700 hover:border-stone-300"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                        isActive ? "bg-white/25 text-white" : tab.badgeCls
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Ticket Search (on Queue & History tabs) */}
          {(activeTab === "UNPAID" ||
            activeTab === "PREPARING" ||
            activeTab === "HISTORY") && (
            <div className="relative w-full lg:w-64 shrink-0">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={ticketQuery}
                onChange={(e) => setTicketQuery(e.target.value)}
                placeholder="Cari kode #YP, nama, meja..."
                className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-8 text-xs font-semibold text-stone-900 placeholder:text-stone-400 outline-none focus:border-[#D95D24]"
              />
              {ticketQuery && (
                <button
                  type="button"
                  onClick={() => setTicketQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: ANTREAN BAYAR (UNPAID TICKETS) */}
        {activeTab === "UNPAID" && (
          <section>
            {filteredUnpaid.length === 0 ? (
              <div className="rounded-3xl border border-stone-200/80 bg-white py-20 text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
                  <Clock className="h-7 w-7" />
                </div>
                <p className="text-base font-extrabold text-stone-800">
                  Antrean Pembayaran Kosong
                </p>
                <p className="mt-1 text-sm text-stone-400">
                  Pesanan meja yang menunggu konfirmasi kasir akan muncul secara otomatis.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredUnpaid.map((order) => {
                  const elapsed = formatElapsed(order.created_at, nowMs);
                  return (
                    <div
                      key={order.id}
                      className="flex flex-col rounded-3xl border border-stone-200 bg-white shadow-sm hover:shadow-md transition-shadow overflow-hidden"
                    >
                      <div className="flex items-center justify-between bg-gradient-to-r from-amber-50 to-orange-50/70 px-5 py-4 border-b border-amber-100">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xl font-black text-stone-900">
                              #{order.order_code}
                            </span>
                            <span className="rounded-lg bg-[#D95D24] px-2.5 py-0.5 text-xs font-extrabold text-white">
                              {order.table_name || "Dine-in"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-bold text-stone-700">
                            {order.customer_name}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950">
                            <Clock className="h-3 w-3" />
                            {elapsed.label}
                          </span>
                          <p className="mt-1 text-[11px] text-stone-400 tabular-nums">
                            {formatTimeID(order.created_at)}
                          </p>
                        </div>
                      </div>

                      <div className="flex-1 p-5 space-y-3">
                        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                          {order.items.map((it) => (
                            <div key={it.id} className="flex justify-between gap-2 text-sm">
                              <div>
                                <span className="font-black text-[#D95D24] tabular-nums mr-1.5">
                                  {it.quantity}×
                                </span>
                                <span className="font-semibold text-stone-800">
                                  {it.menu_name_snapshot}
                                </span>
                                {it.notes && (
                                  <p className="mt-0.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                                    {it.notes}
                                  </p>
                                )}
                              </div>
                              <span className="font-bold text-stone-700 tabular-nums shrink-0">
                                {formatRupiah(it.line_total)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200/70 p-3.5 space-y-1 text-xs">
                          <div className="flex justify-between text-stone-500">
                            <span>Subtotal</span>
                            <span className="tabular-nums font-semibold">
                              {formatRupiah(order.subtotal)}
                            </span>
                          </div>
                          <div className="flex justify-between text-stone-500">
                            <span>{formatTaxLabel(order.tax_percent_snapshot)}</span>
                            <span className="tabular-nums font-semibold">
                              {formatRupiah(order.tax_amount)}
                            </span>
                          </div>
                          <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-black text-stone-900">
                            <span>Total Tagihan</span>
                            <span className="text-[#D95D24] tabular-nums">
                              {formatRupiah(order.total_amount)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-stone-100 bg-stone-50/70 p-4 space-y-2">
                        <button
                          type="button"
                          onClick={() => openPayExisting(order)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D95D24] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#BF4D1A] transition-colors cursor-pointer"
                        >
                          <Banknote className="h-4 w-4" />
                          Proses Pembayaran
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => openEditUnpaid(order)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Ubah Item
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelUnpaid(order)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white py-2 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Batalkan
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: DAPUR & BAR (KDS STYLE PAID ORDERS) */}
        {activeTab === "PREPARING" && (
          <section>
            {filteredPreparing.length === 0 ? (
              <div className="rounded-3xl border border-stone-200/80 bg-white py-20 text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-500">
                  <ChefHat className="h-7 w-7" />
                </div>
                <p className="text-base font-extrabold text-stone-800">
                  Semua Pesanan Sudah Disajikan
                </p>
                <p className="mt-1 text-sm text-stone-400">
                  Pesanan lunas yang perlu disiapkan dapur &amp; bar akan tampil di sini.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredPreparing.map((order) => {
                  const elapsed = formatElapsed(order.paid_at || order.created_at, nowMs);
                  return (
                    <div
                      key={order.id}
                      className="flex flex-col rounded-3xl border border-stone-200 bg-white shadow-sm overflow-hidden"
                    >
                      <div
                        className={`flex items-center justify-between px-5 py-4 border-b ${
                          elapsed.isUrgent
                            ? "bg-amber-50 border-amber-200"
                            : "bg-blue-50/80 border-blue-100"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xl font-black text-stone-900">
                              #{order.order_code}
                            </span>
                            <span className="rounded-lg bg-blue-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                              {order.order_type === "POS_TAKEAWAY"
                                ? "Takeaway"
                                : order.table_name || "Dine-in"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-bold text-stone-700">
                            {order.customer_name} •{" "}
                            <span className="text-emerald-700">
                              Lunas ({order.payment_method === "CASH" ? "Tunai" : "QRIS"})
                            </span>
                          </p>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                            elapsed.isUrgent
                              ? "bg-amber-500 text-white"
                              : "bg-white text-blue-800 border border-blue-200"
                          }`}
                        >
                          {elapsed.label}
                        </span>
                      </div>

                      <div className="flex-1 p-5 space-y-2.5">
                        {order.items.map((it) => (
                          <div
                            key={it.id}
                            className="rounded-2xl bg-[#FAF8F5] border border-stone-200/70 px-3.5 py-2.5"
                          >
                            <p className="text-sm font-extrabold text-stone-900">
                              <span className="text-blue-600 font-black tabular-nums mr-2">
                                {it.quantity}×
                              </span>
                              {it.menu_name_snapshot}
                            </p>
                            {it.notes && (
                              <p className="mt-1 inline-block rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                                {it.notes}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="border-t border-stone-100 bg-stone-50/70 p-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(order)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                        >
                          <Receipt className="h-4 w-4" />
                          Struk
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarkCompleted(order)}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Selesai &amp; Sajikan
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: KASIR CEPAT (MANUAL POS WALK-IN / TAKEAWAY) */}
        {activeTab === "NEW_ORDER" && (
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 xl:col-span-8 space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                    placeholder="Cari menu cepat..."
                    className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 outline-none focus:border-[#D95D24]"
                  />
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setPosCategory("ALL")}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                      posCategory === "ALL"
                        ? "bg-[#1F1A17] text-white"
                        : "bg-white border border-stone-200 text-stone-600"
                    }`}
                  >
                    Semua
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setPosCategory(cat.id)}
                      className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                        posCategory === cat.id
                          ? "bg-[#D95D24] text-white"
                          : "bg-white border border-stone-200 text-stone-600"
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
                {filteredPosMenus.map((menu) => {
                  const inCart = posCart[menu.id];
                  const isHabis = menu.is_available !== 1;
                  return (
                    <button
                      key={menu.id}
                      type="button"
                      disabled={isHabis}
                      onClick={() => addPosItem(menu)}
                      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition-all ${
                        isHabis
                          ? "opacity-55 cursor-not-allowed border-stone-200"
                          : inCart
                          ? "border-[#D95D24] ring-2 ring-orange-200 shadow-md cursor-pointer"
                          : "border-stone-200/90 hover:border-orange-300 hover:shadow-md cursor-pointer active:scale-[0.98]"
                      }`}
                    >
                      <MenuThumb
                        name={menu.name}
                        categoryName={menu.category_name}
                        imageUrl={menu.image_url}
                        unavailable={isHabis}
                        className="h-32 w-full"
                      />
                      {inCart && (
                        <span className="absolute top-2.5 right-2.5 flex h-7 min-w-[1.75rem] items-center justify-center rounded-full bg-[#D95D24] px-1.5 text-xs font-black text-white shadow-md">
                          {inCart.quantity}
                        </span>
                      )}
                      <div className="p-3 flex-1 flex flex-col justify-between">
                        <p className="text-xs font-extrabold text-stone-900 line-clamp-2 leading-snug">
                          {menu.name}
                        </p>
                        <p className="mt-2 text-sm font-black text-[#D95D24] tabular-nums">
                          {formatRupiah(menu.price)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active POS Order Ticket Panel */}
            <div className="lg:col-span-5 xl:col-span-4 rounded-3xl border border-stone-200 bg-white shadow-sm overflow-hidden sticky top-24">
              <div className="border-b border-stone-100 bg-[#FAF8F5] px-5 py-4">
                <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-[#D95D24]" />
                  Pesanan Baru
                </h2>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPosOrderType("POS_TAKEAWAY")}
                    className={`rounded-xl py-2 text-xs font-extrabold transition-all cursor-pointer ${
                      posOrderType === "POS_TAKEAWAY"
                        ? "bg-[#1F1A17] text-white shadow-xs"
                        : "bg-white border border-stone-200 text-stone-600"
                    }`}
                  >
                    Takeaway
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosOrderType("POS_DINE_IN")}
                    className={`rounded-xl py-2 text-xs font-extrabold transition-all cursor-pointer ${
                      posOrderType === "POS_DINE_IN"
                        ? "bg-[#1F1A17] text-white shadow-xs"
                        : "bg-white border border-stone-200 text-stone-600"
                    }`}
                  >
                    Dine-in
                  </button>
                </div>

                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={posCustomerName}
                    onChange={(e) => setPosCustomerName(e.target.value)}
                    placeholder="Nama tamu (opsional)"
                    className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-900 outline-none focus:border-[#D95D24]"
                  />
                  {posOrderType === "POS_DINE_IN" && (
                    <select
                      value={posTableId}
                      onChange={(e) => setPosTableId(Number(e.target.value))}
                      className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-900 outline-none focus:border-[#D95D24]"
                    >
                      {tables.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="p-4 max-h-80 overflow-y-auto space-y-2.5">
                {posCartList.length === 0 ? (
                  <p className="py-12 text-center text-xs font-medium text-stone-400">
                    Pilih menu di kiri untuk mulai mencatat pesanan.
                  </p>
                ) : (
                  posCartList.map(({ menu, quantity, notes }) => (
                    <div
                      key={menu.id}
                      className="rounded-2xl border border-stone-100 bg-[#FAF8F5] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-stone-900 truncate">
                            {menu.name}
                          </p>
                          <p className="text-[11px] font-bold text-[#D95D24] tabular-nums">
                            {formatRupiah(menu.price * quantity)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updatePosQty(menu.id, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-stone-200 bg-white text-stone-700 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[1.25rem] text-center text-xs font-extrabold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updatePosQty(menu.id, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded-md bg-[#D95D24] text-white cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => updatePosNotes(menu.id, e.target.value)}
                        placeholder="Catatan item (opsional)"
                        className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] text-stone-700 outline-none focus:border-[#D95D24]"
                      />
                    </div>
                  ))
                )}
              </div>

              <div className="border-t border-stone-100 bg-stone-50/50 p-4 space-y-3">
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span className="font-bold tabular-nums">
                      {formatRupiah(posBill.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>{formatTaxLabel(posBill.taxPercent)}</span>
                    <span className="font-bold tabular-nums">
                      {formatRupiah(posBill.taxAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-black text-stone-900">
                    <span>Total Bayar</span>
                    <span className="text-[#D95D24] tabular-nums">
                      {formatRupiah(posBill.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  {posCartList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPosCart({})}
                      title="Kosongkan"
                      className="flex items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-stone-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={posCartList.length === 0}
                    onClick={openPayManualPos}
                    className="flex-1 rounded-xl bg-[#D95D24] py-3.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#BF4D1A] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Bayar &amp; Proses
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: RIWAYAT HARI INI */}
        {activeTab === "HISTORY" && (
          <div className="rounded-3xl border border-stone-200 bg-white overflow-hidden shadow-2xs">
            {filteredHistory.length === 0 ? (
              <p className="p-14 text-center text-sm text-stone-400">
                Belum ada riwayat transaksi selesai hari ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-stone-100 bg-[#FAF8F5] text-xs uppercase text-stone-500">
                    <tr>
                      <th className="px-5 py-3.5 font-bold">Tiket</th>
                      <th className="px-5 py-3.5 font-bold">Tamu / Meja</th>
                      <th className="px-5 py-3.5 font-bold">Status</th>
                      <th className="px-5 py-3.5 font-bold">Pembayaran</th>
                      <th className="px-5 py-3.5 font-bold text-right">Total</th>
                      <th className="px-5 py-3.5 font-bold text-right">Struk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredHistory.map((o) => (
                      <tr key={o.id} className="hover:bg-stone-50/70">
                        <td className="px-5 py-3.5 font-mono font-extrabold text-stone-900">
                          #{o.order_code}
                          <span className="block font-sans text-[11px] font-medium text-stone-400">
                            {formatTimeID(o.paid_at || o.created_at)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-stone-800">{o.customer_name}</p>
                          <p className="text-xs text-stone-500">
                            {o.order_type === "POS_TAKEAWAY"
                              ? "Takeaway"
                              : o.table_name || "Dine-in"}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              o.status === "COMPLETED"
                                ? "bg-emerald-100 text-emerald-800"
                                : o.status === "VOIDED"
                                ? "bg-red-100 text-red-700"
                                : "bg-stone-100 text-stone-600"
                            }`}
                          >
                            {o.status === "COMPLETED"
                              ? "Selesai"
                              : o.status === "VOIDED"
                              ? "Void"
                              : "Batal"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs font-semibold text-stone-600">
                          {o.payment_method === "CASH"
                            ? "Tunai"
                            : o.payment_method === "QRIS_NON_CASH"
                            ? "QRIS / Non-Tunai"
                            : "-"}
                        </td>
                        <td className="px-5 py-3.5 text-right font-extrabold text-stone-900 tabular-nums">
                          {formatRupiah(o.total_amount)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(o)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Cetak
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: KETERSEDIAAN MENU (PHOTO CARDS) */}
        {activeTab === "STOCK" && (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {menus.map((item) => {
              const available = item.is_available === 1;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 bg-white transition-all ${
                    available ? "border-stone-200" : "border-red-200 bg-red-50/40"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MenuThumb
                      name={item.name}
                      categoryName={item.category_name}
                      imageUrl={item.image_url}
                      unavailable={!available}
                      className="h-14 w-14 rounded-xl"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-stone-400">
                        {item.category_name}
                      </p>
                      <p className="text-sm font-extrabold text-stone-900 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs font-bold text-stone-600 tabular-nums">
                        {formatRupiah(item.price)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleStock(item)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                      available
                        ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                        : "bg-red-600 text-white hover:bg-red-700"
                    }`}
                  >
                    {available ? (
                      <>
                        <PackageCheck className="h-4 w-4" />
                        Tersedia
                      </>
                    ) : (
                      <>
                        <PackageX className="h-4 w-4" />
                        Habis
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* PAYMENT TERMINAL MODAL */}
      {(payingOrder || payingNewPos) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-[2rem] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4 bg-[#FAF8F5]">
              <div>
                <h3 className="text-base font-extrabold text-stone-900">
                  Pembayaran Kasir
                </h3>
                <p className="text-xs font-medium text-stone-500">
                  {payingNewPos
                    ? `Pesanan Baru (${
                        posOrderType === "POS_TAKEAWAY" ? "Takeaway" : "Dine-in"
                      })`
                    : `Tiket #${payingOrder?.order_code} • ${payingOrder?.customer_name}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPayingOrder(null);
                  setPayingNewPos(false);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 hover:bg-stone-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="rounded-2xl bg-[#1F1A17] p-5 text-center text-white">
                <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                  Total Tagihan (Termasuk Pajak)
                </p>
                <p className="mt-1 text-3xl font-black text-[#F5A462] tabular-nums">
                  {formatRupiah(modalTotalAmount)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CASH")}
                  className={`flex items-center justify-center gap-2 rounded-2xl border-2 py-3 text-sm font-extrabold transition-all cursor-pointer ${
                    paymentMethod === "CASH"
                      ? "border-[#D95D24] bg-orange-50 text-[#D95D24]"
                      : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  }`}
                >
                  <Banknote className="h-5 w-5" />
                  Tunai
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("QRIS_NON_CASH")}
                  className={`flex items-center justify-center gap-2 rounded-2xl border-2 py-3 text-sm font-extrabold transition-all cursor-pointer ${
                    paymentMethod === "QRIS_NON_CASH"
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                  }`}
                >
                  <QrCode className="h-5 w-5" />
                  QRIS / Non-Tunai
                </button>
              </div>

              {paymentMethod === "CASH" ? (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-400">
                      Uang Diterima (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={cashReceivedInput}
                      onChange={(e) => setCashReceivedInput(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-4 py-3 text-xl font-black text-stone-900 tabular-nums outline-none focus:border-[#D95D24] focus:bg-white"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {quickCashOptions.map((amt, idx) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCashReceivedInput(String(amt))}
                        className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-700 hover:border-[#D95D24] hover:bg-orange-50 hover:text-[#D95D24] tabular-nums cursor-pointer"
                      >
                        {idx === 0 ? "Uang Pas" : formatRupiah(amt)}
                      </button>
                    ))}
                  </div>

                  <div
                    className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-extrabold ${
                      cashChange >= 0
                        ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
                        : "bg-red-50 text-red-700 border border-red-200"
                    }`}
                  >
                    <span>{cashChange >= 0 ? "Kembalian" : "Kurang Bayar"}</span>
                    <span className="text-lg tabular-nums">
                      {formatRupiah(Math.abs(cashChange))}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950 leading-relaxed">
                  Pastikan bukti pembayaran <strong>QRIS / Transfer / Kartu</strong> sebesar{" "}
                  <strong className="tabular-nums">{formatRupiah(modalTotalAmount)}</strong>{" "}
                  telah diterima sebelum mengonfirmasi.
                </div>
              )}

              <button
                type="button"
                disabled={!canConfirmPayment || processingPayment}
                onClick={handleConfirmPayment}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50 transition-all cursor-pointer"
              >
                <CheckCircle2 className="h-5 w-5" />
                <span>
                  {processingPayment ? "Memproses..." : "Konfirmasi Lunas & Cetak Struk"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT UNPAID ORDER MODAL */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-[2rem] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 bg-[#FAF8F5]">
              <div>
                <h3 className="text-base font-extrabold text-stone-900">
                  Ubah Tiket #{editingOrder.order_code}
                </h3>
                <p className="text-xs text-stone-500">
                  Penyesuaian pesanan sebelum pembayaran
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 hover:bg-stone-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="space-y-2.5">
                {editItems.map((it, idx) => (
                  <div
                    key={`${it.menuItemId}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {it.name}
                      </p>
                      <p className="text-xs text-stone-500 tabular-nums">
                        {formatRupiah(it.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditItems((prev) =>
                            prev
                              .map((row, i) =>
                                i === idx ? { ...row, quantity: row.quantity - 1 } : row
                              )
                              .filter((row) => row.quantity > 0)
                          );
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[1.5rem] text-center text-sm font-bold tabular-nums">
                        {it.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, quantity: row.quantity + 1 } : row
                            )
                          );
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D95D24] text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-stone-100 pt-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-400">
                  Tambah Item Lain
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {menus
                    .filter((m) => m.is_available === 1)
                    .map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setEditItems((prev) => {
                            const found = prev.findIndex((x) => x.menuItemId === m.id);
                            if (found >= 0) {
                              return prev.map((x, i) =>
                                i === found ? { ...x, quantity: x.quantity + 1 } : x
                              );
                            }
                            return [
                              ...prev,
                              {
                                menuItemId: m.id,
                                name: m.name,
                                price: m.price,
                                quantity: 1,
                                notes: "",
                              },
                            ];
                          });
                        }}
                        className="rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:border-[#D95D24] hover:text-[#D95D24] cursor-pointer"
                      >
                        + {m.name}
                      </button>
                    ))}
                </div>
              </div>
            </div>

            <div className="border-t border-stone-100 bg-stone-50 p-4 flex gap-2">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="flex-1 rounded-xl border border-stone-200 bg-white py-2.5 text-sm font-bold text-stone-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingEdit || editItems.length === 0}
                onClick={handleSaveEditUnpaid}
                className="flex-1 rounded-xl bg-[#D95D24] py-2.5 text-sm font-extrabold text-white hover:bg-[#BF4D1A] disabled:opacity-50 cursor-pointer"
              >
                {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* THERMAL RECEIPT MODAL */}
      <ReceiptModal
        order={receiptOrder}
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
