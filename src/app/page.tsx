import Link from "next/link";
import {
  ArrowRight,
  Clock,
  MapPin,
  UtensilsCrossed,
  QrCode,
  Sparkles,
  Lock,
  LayoutDashboard,
  Calculator,
} from "lucide-react";
import { queryAll } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/order-helpers";
import { formatRupiah } from "@/lib/currency";
import type { MenuItem, RestaurantTable } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = getStoreSettings();
  const user = await getCurrentUser();
  const tables = queryAll<RestaurantTable>(
    "SELECT id, name, slug, is_active FROM tables WHERE is_active = 1 ORDER BY id ASC"
  );
  const featuredMenus = queryAll<MenuItem>(
    `SELECT m.id, m.category_id, c.name as category_name, m.name, m.description, m.price, m.image_url, m.is_available
     FROM menu_items m
     JOIN categories c ON m.category_id = c.id
     WHERE m.is_available = 1
     ORDER BY m.id ASC
     LIMIT 4`
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      {/* Editorial Top Header */}
      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1F1A17] text-[#F5A462] shadow-xs">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-extrabold tracking-tight text-stone-900 leading-none">
                {settings.store_name}
              </p>
              <p className="mt-1 text-[11px] font-medium text-stone-500">
                Artisan Coffee &amp; Kitchen
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <a
              href="#pilih-meja"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-200/60 hover:text-stone-900 transition-colors"
            >
              <QrCode className="h-4 w-4 text-[#D95D24]" />
              Pesan di Meja
            </a>

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/pos"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D95D24] px-4 py-2 text-sm font-bold text-white shadow-xs hover:bg-[#BF4D1A] transition-colors"
                >
                  <Calculator className="h-4 w-4" />
                  <span>Kasir</span>
                </Link>
                {user.role === "OWNER" && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#1F1A17] px-4 py-2 text-sm font-bold text-white hover:bg-stone-800 transition-colors"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span className="hidden sm:inline">Manajemen</span>
                  </Link>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-[#1F1A17] px-4 py-2 text-sm font-bold text-white shadow-xs hover:bg-stone-800 transition-colors"
              >
                <Lock className="h-3.5 w-3.5 text-orange-300" />
                <span>Portal Staf</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 space-y-12">
        {/* Full-bleed Hospitality Hero */}
        <section className="relative overflow-hidden rounded-[2rem] bg-[#1F1A17] shadow-2xl shadow-stone-900/15">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/cafe-hero.jpg"
            alt={settings.store_name}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#17120F]/95 via-[#1F1A17]/75 to-transparent" />

          <div className="relative z-10 px-6 py-12 sm:px-12 sm:py-16 lg:py-20 max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-orange-100 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Buka Hari Ini • Layanan Pemesanan Digital</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
              Nikmati Kopi &amp; Sajian Hangat, Pesan Langsung dari Meja Anda.
            </h1>

            <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl">
              Telusuri kurasi kopi spesialti dan hidangan dapur segar kami tanpa antre. Pilih menu favorit langsung dari ponsel, lakukan pembayaran di kasir, dan pesanan segera kami sajikan ke meja Anda.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#pilih-meja"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#D95D24] px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-950/30 hover:bg-[#BF4D1A] transition-all"
              >
                <span>Buka Menu Meja</span>
                <ArrowRight className="h-4 w-4" />
              </a>

              <Link
                href={user ? "/pos" : "/login"}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-md hover:bg-white/20 transition-all"
              >
                <span>{user ? "Masuk ke Layar Kasir" : "Masuk Staf & Manajemen"}</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-stone-300/90">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-orange-300" />
                {settings.store_address}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-orange-300" />
                08.00 – 22.00 WIB
              </span>
            </div>
          </div>
        </section>

        {/* Signature Menu Editorial Preview */}
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#D95D24] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Pilihan Favorit
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900">
                Kurasi Andalan Hari Ini
              </h2>
            </div>
            <a
              href="#pilih-meja"
              className="text-xs font-bold text-[#D95D24] hover:underline inline-flex items-center gap-1"
            >
              Lihat semua menu
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredMenus.map((item) => (
              <Link
                key={item.id}
                href={tables[0] ? `/order/${tables[0].slug}` : "#pilih-meja"}
                className="group overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-xs hover:shadow-xl hover:shadow-stone-200/70 transition-all duration-300"
              >
                <div className="aspect-square w-full overflow-hidden bg-stone-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url || "/images/menu/kopi-aren.jpg"}
                    alt={item.name}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    {item.category_name}
                  </p>
                  <h3 className="mt-0.5 text-sm font-extrabold text-stone-900 group-hover:text-[#D95D24] transition-colors line-clamp-1">
                    {item.name}
                  </h3>
                  <p className="mt-1 text-xs text-stone-500 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                  <p className="mt-3 text-sm font-black text-stone-900 tabular-nums">
                    {formatRupiah(item.price)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Clean Table Selection for Direct Dining */}
        <section
          id="pilih-meja"
          className="scroll-mt-24 rounded-[2rem] border border-stone-200/90 bg-white p-6 sm:p-8 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#D95D24]">
                Layanan Meja Digital
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900">
                Pilih Nomor Meja Anda
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Pindai QR di meja Anda atau pilih nomor meja di bawah untuk mulai memesan.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3.5 py-1.5 text-xs font-bold text-stone-600 self-start sm:self-auto">
              <QrCode className="h-3.5 w-3.5 text-[#D95D24]" />
              {tables.length} Meja Aktif
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tables.map((t) => (
              <Link
                key={t.id}
                href={`/order/${t.slug}`}
                className="group flex items-center justify-between rounded-2xl border border-stone-200/90 bg-[#FAF8F5] px-4 py-4 hover:border-[#D95D24] hover:bg-orange-50/70 hover:shadow-md hover:shadow-orange-900/5 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-stone-200 text-stone-700 font-extrabold text-xs group-hover:border-orange-200 group-hover:bg-[#D95D24] group-hover:text-white transition-colors">
                    {t.name.replace(/\D/g, "") || "M"}
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-stone-900 group-hover:text-[#D95D24] transition-colors">
                      {t.name}
                    </p>
                    <p className="text-[11px] font-medium text-stone-400">
                      Buka Menu
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-stone-300 group-hover:text-[#D95D24] group-hover:translate-x-0.5 transition-all" />
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* Clean Brand Footer */}
      <footer className="border-t border-stone-200/80 bg-white mt-12">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 py-6 sm:px-6 text-xs text-stone-500">
          <p className="font-semibold text-stone-700">
            &copy; {new Date().getFullYear()} {settings.store_name}. Seluruh hak cipta dilindungi.
          </p>
          <div className="flex items-center gap-4">
            <span>{settings.store_address}</span>
            <Link href="/login" className="font-bold text-stone-700 hover:text-[#D95D24]">
              Akses Staf
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
