"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  UtensilsCrossed,
  ArrowRight,
  Delete,
  ShieldCheck,
  UserCheck,
  ArrowLeft,
  Clock,
  Keyboard,
} from "lucide-react";
import type { StoreSettings, UserPublic } from "@/lib/types";
import { useToast } from "./ToastProvider";

interface LoginClientProps {
  settings: StoreSettings;
  staffList: Pick<UserPublic, "id" | "name" | "username" | "role">[];
}

export function LoginClient({ settings, staffList }: LoginClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [selectedUsername, setSelectedUsername] = useState(
    staffList[0]?.username || ""
  );
  const [manualMode, setManualMode] = useState(staffList.length === 0);
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [nowText, setNowText] = useState({ time: "", date: "" });

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNowText({
        time: d.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        date: d.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
      });
    };
    tick();
    const t = setInterval(tick, 10000);
    return () => clearInterval(t);
  }, []);

  const submitLogin = async (u: string, p: string) => {
    if (!u.trim() || !p.trim()) {
      setErrorMsg("Pilih operator dan masukkan PIN terlebih dahulu.");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u.trim(), pin: p.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "PIN tidak sesuai.");
        setPin("");
        return;
      }

      showToast(`Sesi dimulai — ${data.user.name}`, "success");
      router.push("/pos");
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitLogin(selectedUsername, pin);
  };

  const handleKeypad = (digit: string) => {
    if (loading || pin.length >= 8) return;
    setErrorMsg("");
    setPin((prev) => prev + digit);
  };

  const selectedStaff = staffList.find((s) => s.username === selectedUsername);

  return (
    <div className="min-h-screen bg-[#FAF8F5] grid lg:grid-cols-12">
      {/* Left Ambient Hospitality Brand Panel */}
      <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden bg-[#1B1613] p-10 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/cafe-hero.jpg"
          alt={settings.store_name}
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#14100E] via-[#1B1613]/75 to-[#1B1613]/60" />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D95D24] text-white shadow-lg shadow-orange-950/30">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight text-white">
                {settings.store_name}
              </p>
              <p className="text-xs text-stone-300">Yuk-Pesan Hospitality Suite</p>
            </div>
          </Link>
        </div>

        <div className="relative z-10 space-y-6">
          {nowText.time && (
            <div>
              <p className="font-mono text-6xl font-black tracking-tight text-white tabular-nums">
                {nowText.time}
              </p>
              <p className="mt-1.5 flex items-center gap-2 text-sm font-medium text-stone-300">
                <Clock className="h-4 w-4 text-[#F5A462]" />
                {nowText.date}
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
            <p className="text-xs font-bold uppercase tracking-widest text-[#F5A462]">
              Terminal Kasir &amp; Manajemen
            </p>
            <p className="mt-1.5 text-sm text-stone-300 leading-relaxed">
              Kelola pesanan meja secara real-time, proses pembayaran cepat, cetak struk thermal, dan pantau kinerja penjualan harian outlet Anda.
            </p>
          </div>
        </div>

        <div className="relative z-10 text-xs text-stone-400">
          {settings.store_address}
        </div>
      </div>

      {/* Right Tactile POS Terminal Sign-In */}
      <div className="lg:col-span-7 flex flex-col justify-center px-4 py-5 sm:px-10">
        <div className="mx-auto w-full max-w-md space-y-4">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-500 hover:text-stone-900 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </Link>

            {staffList.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setManualMode(!manualMode);
                  setErrorMsg("");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-stone-500 hover:bg-stone-200/60 hover:text-stone-900 cursor-pointer"
              >
                <Keyboard className="h-3.5 w-3.5" />
                {manualMode ? "Pilih Profil Staf" : "Input Username"}
              </button>
            )}
          </div>

          <div className="rounded-[2rem] border border-stone-200/90 bg-white p-5 sm:p-7 shadow-xl shadow-stone-200/60">
            <div className="mb-4">
              <div className="flex items-center gap-2.5 lg:hidden mb-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D24] text-white">
                  <UtensilsCrossed className="h-4 w-4" />
                </div>
                <span className="text-base font-extrabold text-stone-900">
                  {settings.store_name}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-stone-900">
                Masuk Shift Kasir
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-stone-500">
                Pilih profil operator dan masukkan PIN keamanan Anda.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Operator Selector (Commercial POS Style) */}
              {!manualMode && staffList.length > 0 ? (
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-stone-400">
                    Operator Shift
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {staffList.map((staff) => {
                      const active = selectedUsername === staff.username;
                      const initials = staff.name
                        .split(" ")
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase();
                      return (
                        <button
                          key={staff.id}
                          type="button"
                          onClick={() => {
                            setSelectedUsername(staff.username);
                            setPin("");
                            setErrorMsg("");
                          }}
                          className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-all cursor-pointer ${
                            active
                              ? "border-[#D95D24] bg-orange-50/70 shadow-xs"
                              : "border-stone-200 bg-stone-50/50 hover:border-stone-300"
                          }`}
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                              active
                                ? "bg-[#D95D24] text-white"
                                : "bg-stone-200 text-stone-700"
                            }`}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-stone-900 truncate">
                              {staff.name}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                              {staff.role === "OWNER" ? (
                                <ShieldCheck className="h-3 w-3 text-[#D95D24]" />
                              ) : (
                                <UserCheck className="h-3 w-3 text-stone-400" />
                              )}
                              {staff.role === "OWNER" ? "Owner" : "Kasir"}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-400">
                    Username Staf
                  </label>
                  <input
                    type="text"
                    value={selectedUsername}
                    onChange={(e) => {
                      setSelectedUsername(e.target.value);
                      setErrorMsg("");
                    }}
                    placeholder="Masukkan username"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm font-bold text-stone-900 outline-none focus:border-[#D95D24] focus:bg-white focus:ring-3 focus:ring-orange-500/15"
                    autoComplete="username"
                  />
                </div>
              )}

              {/* PIN Display + Input */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-400">
                    PIN Keamanan {selectedStaff ? `— ${selectedStaff.name}` : ""}
                  </label>
                  <span className="text-[11px] font-semibold text-stone-400 tabular-nums">
                    {pin.length} digit
                  </span>
                </div>

                {/* Visual PIN Dots Box */}
                <div className="relative">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 8));
                      setErrorMsg("");
                    }}
                    placeholder="• • • •"
                    className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-3.5 px-4 text-center text-2xl font-black tracking-[0.55em] text-stone-900 placeholder:tracking-[0.4em] placeholder:text-stone-300 outline-none focus:border-[#D95D24] focus:bg-white focus:ring-3 focus:ring-orange-500/15 transition-all"
                    autoComplete="current-password"
                  />
                </div>
              </div>

              {/* Tactile Terminal Keypad */}
              <div className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleKeypad(num)}
                    className="rounded-xl border border-stone-200/90 bg-white py-2.5 text-lg font-extrabold text-stone-800 shadow-2xs hover:bg-stone-50 hover:border-stone-300 active:scale-95 transition-all cursor-pointer"
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setPin("");
                    setErrorMsg("");
                  }}
                  className="rounded-xl border border-stone-200 bg-stone-100 py-2.5 text-xs font-extrabold uppercase tracking-wider text-stone-600 hover:bg-stone-200 active:scale-95 transition-all cursor-pointer"
                >
                  Hapus
                </button>
                <button
                  type="button"
                  onClick={() => handleKeypad("0")}
                  className="rounded-xl border border-stone-200/90 bg-white py-2.5 text-lg font-extrabold text-stone-800 shadow-2xs hover:bg-stone-50 hover:border-stone-300 active:scale-95 transition-all cursor-pointer"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => setPin((p) => p.slice(0, -1))}
                  aria-label="Hapus satu digit"
                  className="flex items-center justify-center rounded-xl border border-stone-200 bg-stone-100 py-2.5 text-stone-600 hover:bg-stone-200 active:scale-95 transition-all cursor-pointer"
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-center text-xs font-semibold text-red-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !pin}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1F1A17] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-stone-900/15 hover:bg-[#D95D24] disabled:opacity-50 transition-all cursor-pointer"
              >
                <span>{loading ? "Memverifikasi..." : "Buka Terminal Kasir"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
