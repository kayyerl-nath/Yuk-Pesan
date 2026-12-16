"use client";

import React, { useState } from "react";
import {
  UserPlus,
  ShieldCheck,
  UserCheck,
  KeyRound,
  Power,
  X,
} from "lucide-react";
import type { UserPublic, UserRole } from "@/lib/types";
import { useToast } from "./ToastProvider";

interface AdminUsersClientProps {
  initialUsers: UserPublic[];
  currentUserId: number;
}

export function AdminUsersClient({
  initialUsers,
  currentUserId,
}: AdminUsersClientProps) {
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserPublic[]>(initialUsers);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [role, setRole] = useState<UserRole>("CASHIER");
  const [creating, setCreating] = useState(false);

  // Reset PIN modal
  const [resetTarget, setResetTarget] = useState<UserPublic | null>(null);
  const [newPin, setNewPin] = useState("");

  const reloadUsers = async () => {
    const res = await fetch("/api/admin/users", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, pin, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Gagal menambah akun.", "error");
        return;
      }
      setName("");
      setUsername("");
      setPin("");
      setRole("CASHIER");
      showToast(`Akun "${data.user.name}" berhasil dibuat!`, "success");
      await reloadUsers();
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (u: UserPublic) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, is_active: u.is_active !== 1 }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Gagal mengubah status akun.", "error");
      return;
    }
    showToast(`Status akun ${u.name} diperbarui.`, "info");
    await reloadUsers();
  };

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: resetTarget.id, pin: newPin.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Gagal mengubah PIN.", "error");
      return;
    }
    showToast(`PIN untuk ${resetTarget.name} berhasil diubah.`, "success");
    setResetTarget(null);
    setNewPin("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
          Manajemen Akun Karyawan &amp; Owner
        </h1>
        <p className="text-sm text-stone-500">
          Akun <strong>Kasir</strong> hanya bisa mencatat pesanan &amp; pembayaran tanpa akses ubah harga, pajak, atau laporan Bos.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Create Staff Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4"
        >
          <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#D95D24]" />
            Tambah Akun Staf
          </h2>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
              Nama Lengkap *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Andi (Kasir Malam)"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#D95D24] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
              Username Login *
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: andi"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#D95D24] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
              PIN Login (Min. 4 Digit) *
            </label>
            <input
              type="password"
              inputMode="numeric"
              required
              minLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Contoh: 4321"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#D95D24] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
              Peran (Role)
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#D95D24]"
            >
              <option value="CASHIER">Karyawan / Kasir (Hanya Layar POS)</option>
              <option value="OWNER">Owner / Bos (Akses Penuh)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-xl bg-[#D95D24] py-3 text-sm font-extrabold text-white hover:bg-[#BF4D1A] disabled:opacity-60 cursor-pointer"
          >
            {creating ? "Menyimpan..." : "Simpan Akun Baru"}
          </button>
        </form>

        {/* Staff List */}
        <div className="lg:col-span-8 rounded-3xl border border-stone-200 bg-white shadow-2xs overflow-hidden">
          <div className="divide-y divide-stone-100">
            {users.map((u) => {
              const isMe = u.id === currentUserId;
              return (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                        u.role === "OWNER"
                          ? "bg-orange-100 text-[#D95D24]"
                          : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      {u.role === "OWNER" ? (
                        <ShieldCheck className="h-5 w-5" />
                      ) : (
                        <UserCheck className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-extrabold text-stone-900">
                          {u.name}
                        </p>
                        {isMe && (
                          <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                            Anda
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            u.is_active === 1
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {u.is_active === 1 ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 font-mono">
                        @{u.username} • {u.role === "OWNER" ? "Owner / Admin" : "Karyawan Kasir"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(u);
                        setNewPin("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Ganti PIN
                    </button>
                    {!isMe && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                          u.is_active === 1
                            ? "border-red-200 bg-white text-red-600 hover:bg-red-50"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {u.is_active === 1 ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Reset PIN Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50 px-5 py-4">
              <h3 className="text-sm font-extrabold text-stone-900">
                Ganti PIN — {resetTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-500 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleResetPin} className="p-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-stone-500">
                  PIN Baru (Min. 4 Digit)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#D95D24]"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="flex-1 rounded-xl border border-stone-200 py-2.5 text-sm font-bold text-stone-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#D95D24] py-2.5 text-sm font-extrabold text-white hover:bg-[#BF4D1A] cursor-pointer"
                >
                  Simpan PIN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
