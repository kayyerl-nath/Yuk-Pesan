"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  UtensilsCrossed,
  Calculator,
  BarChart3,
  BookOpen,
  QrCode,
  Users,
  Settings,
  LogOut,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import type { StoreSettings, UserPublic } from "@/lib/types";
import { useToast } from "./ToastProvider";

interface StaffHeaderProps {
  user: UserPublic;
  settings: StoreSettings;
  mode: "POS" | "ADMIN";
  rightSlot?: React.ReactNode;
}

const ADMIN_TABS = [
  { href: "/admin", label: "Ringkasan Penjualan", icon: BarChart3 },
  { href: "/admin/menus", label: "Menu & Harga", icon: BookOpen },
  { href: "/admin/tables", label: "Meja & QR", icon: QrCode },
  { href: "/admin/users", label: "Tim & Kasir", icon: Users },
  { href: "/admin/settings", label: "Pengaturan Toko", icon: Settings },
];

export function StaffHeader({ user, settings, mode, rightSlot }: StaffHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();
  const [clock, setClock] = useState("");

  useEffect(() => {
    const update = () => {
      setClock(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    };
    update();
    const t = setInterval(update, 15000);
    return () => clearInterval(t);
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    showToast("Sesi shift telah diakhiri.", "info");
    router.push("/login");
    router.refresh();
  };

  const initials = user.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="no-print sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href={mode === "POS" ? "/pos" : "/admin"}
            className="flex items-center gap-3 group"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1F1A17] text-[#F5A462] shadow-xs group-hover:bg-[#D95D24] group-hover:text-white transition-colors">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-stone-900">
                  {settings.store_name}
                </span>
                {clock && (
                  <span className="hidden lg:inline-flex items-center rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-bold text-stone-500 tabular-nums">
                    {clock}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-stone-500">
                {mode === "POS" ? "Terminal Kasir & Dapur" : "Dasbor Manajemen Outlet"}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {rightSlot}

          {user.role === "OWNER" && (
            <Link
              href={mode === "POS" ? "/admin" : "/pos"}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold shadow-xs transition-all ${
                mode === "POS"
                  ? "bg-[#1F1A17] text-white hover:bg-stone-800"
                  : "bg-[#D95D24] text-white hover:bg-[#BF4D1A]"
              }`}
            >
              {mode === "POS" ? (
                <>
                  <BarChart3 className="h-4 w-4" />
                  <span>Dasbor Bos</span>
                </>
              ) : (
                <>
                  <Calculator className="h-4 w-4" />
                  <span>Layar Kasir</span>
                </>
              )}
            </Link>
          )}

          {/* Operator Profile Chip */}
          <div className="hidden md:flex items-center gap-2.5 rounded-xl border border-stone-200/90 bg-stone-50/80 pl-1.5 pr-3 py-1">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1F1A17] text-[11px] font-extrabold text-white">
              {initials}
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold text-stone-800">{user.name}</p>
              <p className="flex items-center gap-1 text-[10px] font-semibold text-stone-500">
                {user.role === "OWNER" ? (
                  <ShieldCheck className="h-3 w-3 text-[#D95D24]" />
                ) : (
                  <UserCheck className="h-3 w-3 text-stone-400" />
                )}
                {user.role === "OWNER" ? "Owner" : "Kasir"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title="Akhiri Shift / Keluar"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>

      {/* Executive Admin Sub-Navigation */}
      {mode === "ADMIN" && (
        <div className="border-t border-stone-100 bg-[#FAF8F5]/90">
          <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 py-1.5 sm:px-6">
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive =
                tab.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all ${
                    isActive
                      ? "bg-white text-[#D95D24] shadow-xs ring-1 ring-stone-200/90"
                      : "text-stone-600 hover:bg-white/70 hover:text-stone-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
