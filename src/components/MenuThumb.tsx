"use client";

import React, { useState } from "react";
import { Coffee, UtensilsCrossed, Cookie, CupSoda, Flame } from "lucide-react";

interface MenuThumbProps {
  name: string;
  categoryName?: string;
  imageUrl?: string;
  className?: string;
  unavailable?: boolean;
}

const PALETTES = [
  { bg: "from-amber-100 to-orange-100", text: "text-amber-700" },
  { bg: "from-orange-100 to-rose-100", text: "text-orange-700" },
  { bg: "from-emerald-100 to-teal-100", text: "text-emerald-700" },
  { bg: "from-yellow-100 to-amber-100", text: "text-yellow-800" },
  { bg: "from-stone-200 to-amber-100", text: "text-stone-700" },
];

export function MenuThumb({
  name,
  categoryName = "",
  imageUrl,
  className = "h-24 w-24",
  unavailable = false,
}: MenuThumbProps) {
  const [imgError, setImgError] = useState(false);

  const key = `${categoryName} ${name}`.toLowerCase();
  const paletteIdx =
    Math.abs(
      name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % PALETTES.length;
  const palette = PALETTES[paletteIdx];

  const renderIcon = () => {
    if (key.includes("kopi") || key.includes("latte") || key.includes("espresso") || key.includes("americano") || key.includes("matcha")) {
      return <Coffee className={`h-8 w-8 ${palette.text}`} strokeWidth={1.75} />;
    }
    if (key.includes("teh") || key.includes("jus") || key.includes("minum") || key.includes("es ") || key.includes("soda") || key.includes("chocolate")) {
      return <CupSoda className={`h-8 w-8 ${palette.text}`} strokeWidth={1.75} />;
    }
    if (key.includes("cemilan") || key.includes("snack") || key.includes("kentang") || key.includes("roti") || key.includes("pisang") || key.includes("croissant") || key.includes("toast")) {
      return <Cookie className={`h-8 w-8 ${palette.text}`} strokeWidth={1.75} />;
    }
    if (key.includes("pedas") || key.includes("geprek") || key.includes("goreng")) {
      return <Flame className={`h-8 w-8 ${palette.text}`} strokeWidth={1.75} />;
    }
    return <UtensilsCrossed className={`h-8 w-8 ${palette.text}`} strokeWidth={1.75} />;
  };

  if (imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-stone-100 shrink-0 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={name}
          onError={() => setImgError(true)}
          className={`h-full w-full object-cover transition-transform duration-300 ${
            unavailable ? "grayscale opacity-60" : ""
          }`}
        />
        {unavailable && (
          <div className="absolute inset-0 bg-stone-900/45 flex items-center justify-center">
            <span className="rounded-full bg-stone-900/90 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              Habis
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${palette.bg} flex items-center justify-center shrink-0 ${className} ${
        unavailable ? "grayscale opacity-65" : ""
      }`}
    >
      <div className="rounded-2xl bg-white/65 p-3 shadow-xs backdrop-blur-xs">
        {renderIcon()}
      </div>
      {unavailable && (
        <div className="absolute inset-0 bg-stone-900/40 flex items-center justify-center">
          <span className="rounded-full bg-stone-900/90 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
            Habis
          </span>
        </div>
      )}
    </div>
  );
}
