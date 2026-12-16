"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  X,
  MessageSquare,
  ArrowRight,
  Clock,
  MapPin,
  Sparkles,
  Check,
  UtensilsCrossed,
} from "lucide-react";
import type { Category, MenuItem, RestaurantTable, StoreSettings } from "@/lib/types";
import { calculateBill, formatRupiah, formatTaxLabel } from "@/lib/currency";
import { MenuThumb } from "./MenuThumb";
import { useToast } from "./ToastProvider";

interface CustomerOrderClientProps {
  settings: StoreSettings;
  table: RestaurantTable;
  categories: Category[];
  initialItems: MenuItem[];
}

interface CartEntry {
  item: MenuItem;
  quantity: number;
  notes: string;
}

const DRINK_QUICK_NOTES = ["Less Ice", "Less Sugar", "Normal Ice", "No Sugar"];
const FOOD_QUICK_NOTES = ["Tidak Pedas", "Pedas Sedang", "Ekstra Pedas", "Saus Pisah"];

export function CustomerOrderClient({
  settings,
  table,
  categories,
  initialItems,
}: CustomerOrderClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [selectedCategory, setSelectedCategory] = useState<number | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<number, CartEntry>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [recentOrderCode, setRecentOrderCode] = useState<string | null>(null);

  // Item Detail Bottom Sheet
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [detailNotes, setDetailNotes] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`yukpesan_last_order_${table.slug}`);
      if (saved) setRecentOrderCode(saved);
    } catch {
      // ignore
    }
  }, [table.slug]);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/public/menu?table=${encodeURIComponent(table.slug)}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items)) setItems(data.items);
        }
      } catch {
        // silent
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [table.slug]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchCat =
        selectedCategory === "ALL" || item.category_id === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [items, selectedCategory, search]);

  const groupedSections = useMemo(() => {
    if (selectedCategory !== "ALL" || search.trim()) {
      return [
        {
          id: "filtered",
          title:
            selectedCategory === "ALL"
              ? `Hasil Pencarian (${filteredItems.length})`
              : categories.find((c) => c.id === selectedCategory)?.name || "Menu",
          items: filteredItems,
        },
      ];
    }
    return categories
      .map((cat) => ({
        id: String(cat.id),
        title: cat.name,
        items: filteredItems.filter((i) => i.category_id === cat.id),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [categories, filteredItems, selectedCategory, search]);

  const featuredItems = useMemo(
    () => items.filter((i) => i.is_available === 1).slice(0, 5),
    [items]
  );

  const cartEntries = useMemo(() => Object.values(cart), [cart]);
  const totalQty = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartEntries]
  );
  const subtotal = useMemo(
    () =>
      cartEntries.reduce(
        (sum, entry) => sum + entry.item.price * entry.quantity,
        0
      ),
    [cartEntries]
  );
  const bill = useMemo(
    () => calculateBill(subtotal, settings.tax_percent),
    [subtotal, settings.tax_percent]
  );

  const quickAdd = (item: MenuItem) => {
    if (item.is_available !== 1) return;
    setCart((prev) => {
      const existing = prev[item.id];
      return {
        ...prev,
        [item.id]: {
          item,
          quantity: existing ? existing.quantity + 1 : 1,
          notes: existing ? existing.notes : "",
        },
      };
    });
  };

  const openDetail = (item: MenuItem) => {
    if (item.is_available !== 1) return;
    const existing = cart[item.id];
    setDetailItem(item);
    setDetailQty(existing ? existing.quantity : 1);
    setDetailNotes(existing ? existing.notes : "");
  };

  const saveDetailToCart = () => {
    if (!detailItem) return;
    setCart((prev) => ({
      ...prev,
      [detailItem.id]: {
        item: detailItem,
        quantity: detailQty,
        notes: detailNotes.trim(),
      },
    }));
    showToast(`${detailItem.name} ditambahkan ke keranjang.`, "success");
    setDetailItem(null);
  };

  const toggleQuickChip = (chip: string) => {
    const parts = detailNotes
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.includes(chip)) {
      setDetailNotes(parts.filter((p) => p !== chip).join(", "));
    } else {
      setDetailNotes([...parts, chip].join(", "));
    }
  };

  const updateQty = (itemId: number, delta: number) => {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return {
        ...prev,
        [itemId]: { ...existing, quantity: nextQty },
      };
    });
  };

  const updateNotes = (itemId: number, notes: string) => {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      return {
        ...prev,
        [itemId]: { ...existing, notes },
      };
    });
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartEntries.length === 0) return;
    if (!customerName.trim()) {
      showToast("Mohon masukkan nama Anda terlebih dahulu.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableSlug: table.slug,
          customerName: customerName.trim(),
          items: cartEntries.map((entry) => ({
            menuItemId: entry.item.id,
            quantity: entry.quantity,
            notes: entry.notes.trim(),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengirim pesanan.", "error");
        const menuRes = await fetch(
          `/api/public/menu?table=${encodeURIComponent(table.slug)}`
        );
        if (menuRes.ok) {
          const menuData = await menuRes.json();
          if (Array.isArray(menuData.items)) setItems(menuData.items);
        }
        return;
      }

      const code: string = data.order.order_code;
      try {
        localStorage.setItem(`yukpesan_last_order_${table.slug}`, code);
      } catch {
        // ignore
      }
      router.push(`/order/status/${encodeURIComponent(code)}`);
    } catch {
      showToast("Koneksi bermasalah. Mohon coba kembali.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const detailChips = useMemo(() => {
    if (!detailItem) return FOOD_QUICK_NOTES;
    const cat = (detailItem.category_name || "").toLowerCase();
    return cat.includes("kopi") || cat.includes("minum")
      ? DRINK_QUICK_NOTES
      : FOOD_QUICK_NOTES;
  }, [detailItem]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-32">
      {/* Full-bleed Boutique Cafe Hero */}
      <div className="relative h-44 sm:h-52 w-full overflow-hidden bg-[#1F1A17]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/cafe-hero.jpg"
          alt={settings.store_name}
          className="h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#17120F] via-[#17120F]/55 to-transparent" />

        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-xl px-4 pb-5">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 text-white">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-orange-200 backdrop-blur-md mb-1.5">
                <UtensilsCrossed className="h-3 w-3" />
                <span>Dine-in Menu</span>
              </div>
              <h1 className="truncate text-2xl font-extrabold tracking-tight">
                {settings.store_name}
              </h1>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-stone-300">
                <MapPin className="h-3 w-3 shrink-0 text-orange-300" />
                {settings.store_address}
              </p>
            </div>

            <div className="shrink-0 rounded-2xl bg-[#D95D24] px-3.5 py-2 text-center text-white shadow-lg shadow-black/25">
              <p className="text-[10px] font-bold uppercase tracking-widest text-orange-100 leading-none">
                Lokasi
              </p>
              <p className="mt-0.5 text-sm font-black leading-tight">{table.name}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Search & Category Filter Bar */}
      <div className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="mx-auto max-w-xl px-4 py-3 space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kopi, nasi goreng, pastry..."
              className="w-full rounded-2xl border border-stone-200/90 bg-white py-2.5 pl-10 pr-9 text-sm text-stone-900 placeholder:text-stone-400 shadow-2xs outline-none focus:border-[#D95D24] focus:ring-2 focus:ring-orange-500/15 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                selectedCategory === "ALL"
                  ? "bg-[#1F1A17] text-white shadow-xs"
                  : "bg-white border border-stone-200 text-stone-600 hover:border-stone-300"
              }`}
            >
              Semua
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ? "bg-[#D95D24] text-white shadow-xs"
                    : "bg-white border border-stone-200 text-stone-600 hover:border-stone-300"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-xl px-4 pt-5 space-y-6">
        {/* Recent Order Ticket Shortcut */}
        {recentOrderCode && (
          <Link
            href={`/order/status/${encodeURIComponent(recentOrderCode)}`}
            className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-2xs hover:border-[#D95D24] transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-stone-900">
                  Pantau Pesanan Aktif Anda
                </p>
                <p className="text-[11px] text-stone-500">
                  Tiket <span className="font-mono font-bold text-[#D95D24]">#{recentOrderCode}</span>
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-stone-400" />
          </Link>
        )}

        {/* Signature Picks Horizontal Strip (when browsing All) */}
        {selectedCategory === "ALL" && !search.trim() && featuredItems.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#D95D24]" />
                Rekomendasi Barista &amp; Chef
              </h2>
              <span className="text-[11px] text-stone-400">
                Harga belum termasuk PB1 {settings.tax_percent}%
              </span>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4">
              {featuredItems.map((item) => {
                const inCart = cart[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openDetail(item)}
                    className="group w-40 shrink-0 overflow-hidden rounded-2xl border border-stone-200/80 bg-white text-left shadow-2xs hover:border-orange-300 hover:shadow-md transition-all cursor-pointer"
                  >
                    <div className="relative h-32 w-full overflow-hidden">
                      <MenuThumb
                        name={item.name}
                        categoryName={item.category_name}
                        imageUrl={item.image_url}
                        className="h-full w-full"
                      />
                      {inCart && (
                        <span className="absolute top-2 right-2 flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-[#D95D24] px-1.5 text-[11px] font-black text-white shadow">
                          {inCart.quantity}
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="text-xs font-extrabold text-stone-900 line-clamp-1 group-hover:text-[#D95D24]">
                        {item.name}
                      </p>
                      <p className="mt-1 text-xs font-black text-[#D95D24] tabular-nums">
                        {formatRupiah(item.price)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Grouped Menu Sections */}
        {groupedSections.length === 0 ||
        groupedSections.every((s) => s.items.length === 0) ? (
          <div className="rounded-3xl border border-stone-200 bg-white p-10 text-center">
            <p className="text-sm font-bold text-stone-700">Menu tidak ditemukan</p>
            <p className="mt-1 text-xs text-stone-500">
              Coba kata kunci lain atau pilih kategori &ldquo;Semua&rdquo;.
            </p>
          </div>
        ) : (
          groupedSections.map((section) => (
            <section key={section.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold tracking-tight text-stone-900">
                  {section.title}
                </h2>
                <span className="text-xs font-semibold text-stone-400">
                  {section.items.length} menu
                </span>
              </div>

              <div className="space-y-3">
                {section.items.map((item) => {
                  const inCart = cart[item.id];
                  const isUnavailable = item.is_available !== 1;
                  return (
                    <div
                      key={item.id}
                      onClick={() => openDetail(item)}
                      className={`group flex gap-3.5 rounded-2xl border bg-white p-3 shadow-2xs transition-all ${
                        isUnavailable
                          ? "opacity-70 border-stone-200 cursor-not-allowed"
                          : inCart
                          ? "border-orange-300 ring-1 ring-orange-200/80 cursor-pointer"
                          : "border-stone-200/80 hover:border-stone-300 hover:shadow-sm cursor-pointer"
                      }`}
                    >
                      <MenuThumb
                        name={item.name}
                        categoryName={item.category_name}
                        imageUrl={item.image_url}
                        unavailable={isUnavailable}
                        className="h-24 w-24 rounded-xl"
                      />

                      <div className="flex flex-1 flex-col justify-between min-w-0 py-0.5">
                        <div>
                          <h3 className="text-sm font-extrabold text-stone-900 leading-snug group-hover:text-[#D95D24] transition-colors">
                            {item.name}
                          </h3>
                          {item.description && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-stone-500 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                          {inCart?.notes && (
                            <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-800">
                              <MessageSquare className="h-2.5 w-2.5" />
                              {inCart.notes}
                            </p>
                          )}
                        </div>

                        <div
                          className="mt-2 flex items-center justify-between gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <p className="text-sm font-black text-stone-900 tabular-nums">
                            {formatRupiah(item.price)}
                          </p>

                          {isUnavailable ? (
                            <span className="rounded-xl bg-stone-100 px-3 py-1.5 text-[11px] font-bold text-stone-400">
                              Habis
                            </span>
                          ) : inCart ? (
                            <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-1.5 py-1">
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, -1)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-stone-800 shadow-2xs hover:bg-stone-100 cursor-pointer"
                                aria-label="Kurangi"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-[1.25rem] text-center text-sm font-extrabold text-stone-900 tabular-nums">
                                {inCart.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, 1)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D95D24] text-white shadow-2xs hover:bg-[#BF4D1A] cursor-pointer"
                                aria-label="Tambah"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => quickAdd(item)}
                              className="inline-flex items-center gap-1 rounded-xl bg-[#1F1A17] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#D95D24] active:scale-95 transition-all cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Tambah
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}

        <p className="pt-2 text-center text-[11px] text-stone-400">
          Seluruh harga menu belum termasuk pajak PB1 sebesar {settings.tax_percent}%.
        </p>
      </main>

      {/* Floating Pill Cart Bar */}
      {totalQty > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 p-4 bg-gradient-to-t from-[#FAF8F5] via-[#FAF8F5]/95 to-transparent">
          <div className="mx-auto max-w-xl">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl bg-[#1F1A17] px-4 py-3.5 text-white shadow-2xl shadow-stone-900/30 hover:bg-[#D95D24] active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D24] text-sm font-black tabular-nums">
                  {totalQty}
                </div>
                <div className="text-left">
                  <p className="text-[11px] font-semibold text-stone-300">
                    {table.name} • Termasuk PB1 {settings.tax_percent}%
                  </p>
                  <p className="text-base font-black tabular-nums leading-tight">
                    {formatRupiah(bill.totalAmount)}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-extrabold">
                <ShoppingBag className="h-4 w-4" />
                <span>Lihat Pesanan</span>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* ITEM DETAIL SHEET (Photo + Quick Note Chips) */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/65 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setDetailItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-md flex-col rounded-t-[2rem] sm:rounded-[2rem] bg-white shadow-2xl overflow-hidden"
          >
            <div className="relative h-60 w-full shrink-0 bg-stone-100">
              <MenuThumb
                name={detailItem.name}
                categoryName={detailItem.category_name}
                imageUrl={detailItem.image_url}
                className="h-full w-full"
              />
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/70 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D95D24]">
                  {detailItem.category_name}
                </p>
                <div className="mt-1 flex items-start justify-between gap-3">
                  <h3 className="text-xl font-extrabold text-stone-900 leading-snug">
                    {detailItem.name}
                  </h3>
                  <p className="text-lg font-black text-stone-900 tabular-nums shrink-0">
                    {formatRupiah(detailItem.price)}
                  </p>
                </div>
                {detailItem.description && (
                  <p className="mt-1.5 text-sm text-stone-500 leading-relaxed">
                    {detailItem.description}
                  </p>
                )}
              </div>

              {/* Quick Note Chips */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Preferensi &amp; Catatan
                </p>
                <div className="flex flex-wrap gap-2">
                  {detailChips.map((chip) => {
                    const selected = detailNotes
                      .split(",")
                      .map((s) => s.trim())
                      .includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => toggleQuickChip(chip)}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                          selected
                            ? "bg-orange-100 text-orange-900 border border-orange-300"
                            : "bg-stone-100 text-stone-600 border border-transparent hover:bg-stone-200"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3 text-[#D95D24]" />}
                        {chip}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={detailNotes}
                  onChange={(e) => setDetailNotes(e.target.value)}
                  placeholder="Tambah catatan khusus lainnya (opsional)..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#D95D24] focus:bg-white"
                />
              </div>
            </div>

            <div className="border-t border-stone-100 bg-white p-4 flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 p-1">
                <button
                  type="button"
                  onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-stone-800 shadow-2xs cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-[1.75rem] text-center text-base font-black tabular-nums">
                  {detailQty}
                </span>
                <button
                  type="button"
                  onClick={() => setDetailQty((q) => q + 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-stone-800 shadow-2xs cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={saveDetailToCart}
                className="flex-1 rounded-xl bg-[#D95D24] py-3 text-sm font-extrabold text-white shadow-md shadow-orange-600/20 hover:bg-[#BF4D1A] cursor-pointer tabular-nums"
              >
                Simpan • {formatRupiah(detailItem.price * detailQty)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHECKOUT DRAWER MODAL */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/65 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setCartOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-[2rem] sm:rounded-[2rem] bg-white shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  Ringkasan Pesanan
                </h2>
                <p className="text-xs text-stone-500">
                  {settings.store_name} • <strong className="text-stone-800">{table.name}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-stone-600 hover:bg-stone-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleCheckout}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500">
                    Nama Pemesan *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Masukkan nama Anda"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm font-bold text-stone-900 outline-none focus:border-[#D95D24] focus:bg-white focus:ring-2 focus:ring-orange-500/15"
                  />
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                    Pesanan Anda ({totalQty} item)
                  </p>
                  {cartEntries.map(({ item, quantity, notes }) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <MenuThumb
                          name={item.name}
                          categoryName={item.category_name}
                          imageUrl={item.image_url}
                          className="h-12 w-12 rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-stone-900 truncate">
                            {item.name}
                          </p>
                          <p className="text-xs font-bold text-[#D95D24] tabular-nums">
                            {formatRupiah(item.price * quantity)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[1.5rem] text-center text-sm font-extrabold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D95D24] text-white cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => updateNotes(item.id, e.target.value)}
                        placeholder="Catatan pesanan (opsional)"
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-800 placeholder:text-stone-400 outline-none focus:border-[#D95D24]"
                      />
                    </div>
                  ))}
                </div>

                {/* Clean Bill Summary */}
                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-2 text-sm">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span className="font-semibold tabular-nums">
                      {formatRupiah(bill.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>{formatTaxLabel(bill.taxPercent)}</span>
                    <span className="font-semibold tabular-nums">
                      {formatRupiah(bill.taxAmount)}
                    </span>
                  </div>
                  <div className="border-t border-stone-200 pt-2.5 flex justify-between text-base font-black text-stone-900">
                    <span>Total Pembayaran</span>
                    <span className="text-[#D95D24] tabular-nums">
                      {formatRupiah(bill.totalAmount)}
                    </span>
                  </div>
                </div>

                <p className="text-center text-xs text-stone-500 px-2">
                  Pembayaran dilakukan di kasir (Tunai atau QRIS) agar pesanan segera disiapkan oleh tim dapur &amp; barista kami.
                </p>
              </div>

              <div className="border-t border-stone-100 bg-white p-4">
                <button
                  type="submit"
                  disabled={submitting || cartEntries.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#D95D24] py-4 text-sm font-extrabold text-white shadow-lg shadow-orange-600/20 hover:bg-[#BF4D1A] disabled:opacity-60 transition-all cursor-pointer tabular-nums"
                >
                  <span>
                    {submitting
                      ? "Mengirim Pesanan..."
                      : `Kirim Pesanan • ${formatRupiah(bill.totalAmount)}`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
