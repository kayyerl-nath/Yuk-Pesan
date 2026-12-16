"use client";

import React, { useRef, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Tag,
  CheckCircle2,
  XCircle,
  Upload,
} from "lucide-react";
import type { Category, MenuItem, StoreSettings } from "@/lib/types";
import { calculateBill, formatRupiah } from "@/lib/currency";
import { MenuThumb } from "./MenuThumb";
import { useToast } from "./ToastProvider";

interface AdminMenusClientProps {
  initialCategories: Category[];
  initialItems: MenuItem[];
  settings: StoreSettings;
}

export function AdminMenusClient({
  initialCategories,
  initialItems,
  settings,
}: AdminMenusClientProps) {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [filterCat, setFilterCat] = useState<number | "ALL">("ALL");

  const [newCatName, setNewCatName] = useState("");

  // Add / Edit Menu Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [formCategoryId, setFormCategoryId] = useState<number>(
    initialCategories[0]?.id ?? 0
  );
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formAvailable, setFormAvailable] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reloadAll = async () => {
    const res = await fetch("/api/admin/menus", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCategories(data.categories || []);
      setItems(data.items || []);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newCatName.trim(),
        sort_order: categories.length + 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Gagal menambah kategori.", "error");
      return;
    }
    setNewCatName("");
    showToast(`Kategori "${data.category.name}" ditambahkan.`, "success");
    await reloadAll();
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Hapus kategori "${cat.name}"?`)) return;
    const res = await fetch(`/api/admin/categories?id=${cat.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Gagal menghapus kategori.", "error");
      return;
    }
    showToast(`Kategori "${cat.name}" dihapus.`, "info");
    if (filterCat === cat.id) setFilterCat("ALL");
    await reloadAll();
  };

  const openAddMenu = () => {
    setEditingItem(null);
    setFormCategoryId(categories[0]?.id ?? 0);
    setFormName("");
    setFormDesc("");
    setFormPrice("");
    setFormImageUrl("");
    setFormAvailable(true);
    setModalOpen(true);
  };

  const openEditMenu = (item: MenuItem) => {
    setEditingItem(item);
    setFormCategoryId(item.category_id);
    setFormName(item.name);
    setFormDesc(item.description);
    setFormPrice(String(item.price));
    setFormImageUrl(item.image_url);
    setFormAvailable(item.is_available === 1);
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal mengunggah foto.", "error");
        return;
      }
      setFormImageUrl(data.url);
      showToast("Foto menu berhasil diunggah.", "success");
    } catch {
      showToast("Gagal mengunggah foto.", "error");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        id: editingItem?.id,
        category_id: formCategoryId,
        name: formName.trim(),
        description: formDesc.trim(),
        price: Number(formPrice),
        image_url: formImageUrl.trim(),
        is_available: formAvailable,
      };
      const res = await fetch("/api/admin/menus", {
        method: editingItem ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menyimpan menu.", "error");
        return;
      }
      showToast(
        editingItem ? "Menu berhasil diperbarui." : "Menu baru ditambahkan.",
        "success"
      );
      setModalOpen(false);
      await reloadAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMenu = async (item: MenuItem) => {
    if (!window.confirm(`Hapus menu "${item.name}"?`)) return;
    const res = await fetch(`/api/admin/menus?id=${item.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      showToast("Gagal menghapus menu.", "error");
      return;
    }
    showToast(`Menu "${item.name}" dihapus.`, "info");
    await reloadAll();
  };

  const visibleItems =
    filterCat === "ALL"
      ? items
      : items.filter((i) => i.category_id === filterCat);

  const previewTaxCalc = calculateBill(Number(formPrice) || 0, settings.tax_percent);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Katalog Menu &amp; Harga
          </h1>
          <p className="text-sm text-stone-500">
            Kelola hidangan, foto sajian, dan harga dasar (sebelum pajak PB1 {settings.tax_percent}%).
          </p>
        </div>

        <button
          type="button"
          onClick={openAddMenu}
          className="inline-flex items-center gap-2 rounded-xl bg-[#D95D24] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#BF4D1A] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Tambah Menu
        </button>
      </div>

      {/* Category Manager */}
      <div className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-extrabold text-stone-900 flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#D95D24]" />
            Kategori Menu
          </h2>
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Tambah kategori..."
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-[#D95D24] focus:bg-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#1F1A17] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-stone-800 cursor-pointer"
            >
              Simpan
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterCat("ALL")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
              filterCat === "ALL"
                ? "bg-[#1F1A17] text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            Semua ({items.length})
          </button>
          {categories.map((cat) => {
            const count = items.filter((i) => i.category_id === cat.id).length;
            return (
              <div
                key={cat.id}
                className={`inline-flex items-center gap-1 rounded-full pl-3.5 pr-1.5 py-1 text-xs font-bold ${
                  filterCat === cat.id
                    ? "bg-[#D95D24] text-white"
                    : "bg-stone-100 text-stone-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setFilterCat(cat.id)}
                  className="cursor-pointer"
                >
                  {cat.name} ({count})
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat)}
                  title="Hapus kategori"
                  className="rounded-full p-1 hover:bg-black/10 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Menu Photo Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((item) => {
          const withTax = calculateBill(item.price, settings.tax_percent);
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-3xl border border-stone-200/90 bg-white p-4 shadow-2xs hover:shadow-md transition-shadow"
            >
              <div className="flex gap-3.5">
                <MenuThumb
                  name={item.name}
                  categoryName={item.category_name}
                  imageUrl={item.image_url}
                  unavailable={item.is_available !== 1}
                  className="h-24 w-24 rounded-2xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                      {item.category_name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                        item.is_available === 1 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {item.is_available === 1 ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Tersedia
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" /> Habis
                        </>
                      )}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-extrabold text-stone-900 line-clamp-1">
                    {item.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-stone-500 line-clamp-2 leading-relaxed">
                    {item.description || "-"}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                <div>
                  <p className="text-base font-black text-stone-900 tabular-nums">
                    {formatRupiah(item.price)}
                  </p>
                  <p className="text-[11px] text-stone-400 tabular-nums">
                    Incl. PB1 {settings.tax_percent}%: {formatRupiah(withTax.totalAmount)}
                  </p>
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditMenu(item)}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMenu(item)}
                    className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                    aria-label="Hapus menu"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ADD / EDIT MENU MODAL WITH DIRECT PHOTO UPLOAD */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90vh] flex flex-col rounded-[2rem] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-100 bg-[#FAF8F5] px-5 py-4">
              <h3 className="text-base font-extrabold text-stone-900">
                {editingItem ? "Edit Item Menu" : "Tambah Menu Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 hover:bg-stone-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveMenu}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              {/* Photo Upload Preview Row */}
              <div className="flex items-center gap-4 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-3">
                <MenuThumb
                  name={formName || "Menu"}
                  imageUrl={formImageUrl}
                  className="h-20 w-20 rounded-xl"
                />
                <div className="flex-1 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F1A17] px-3 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? "Mengunggah..." : "Unggah Foto"}
                  </button>
                  <p className="text-[11px] text-stone-400">
                    JPG, PNG, atau WEBP (maks. 5 MB)
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
                  Kategori *
                </label>
                <select
                  required
                  value={formCategoryId}
                  onChange={(e) => setFormCategoryId(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-semibold outline-none focus:border-[#D95D24]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
                  Nama Menu *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Kopi Susu Karamel"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-semibold outline-none focus:border-[#D95D24] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
                  Harga Dasar Sebelum Pajak (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step={500}
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  placeholder="25000"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-bold tabular-nums outline-none focus:border-[#D95D24] focus:bg-white"
                />
                {Number(formPrice) > 0 && (
                  <p className="mt-1 text-xs text-stone-500 tabular-nums">
                    Total incl. PB1 {settings.tax_percent}%:{" "}
                    <strong className="text-[#D95D24]">
                      {formatRupiah(previewTaxCalc.totalAmount)}
                    </strong>
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
                  Deskripsi Sajian
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Jelaskan rasa dan komposisi menu secara singkat..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-[#D95D24] focus:bg-white"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm font-bold text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formAvailable}
                  onChange={(e) => setFormAvailable(e.target.checked)}
                  className="h-4 w-4 accent-[#D95D24]"
                />
                Tersedia untuk dipesan
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 rounded-xl border border-stone-200 bg-white py-2.5 text-sm font-bold text-stone-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="flex-1 rounded-xl bg-[#D95D24] py-2.5 text-sm font-extrabold text-white hover:bg-[#BF4D1A] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Menu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
