export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safe < 0;
  const formatted = Math.abs(safe).toLocaleString("id-ID");
  return `${isNegative ? "-" : ""}Rp ${formatted}`;
}

export interface BillCalculation {
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
}

/**
 * Aturan Bisnis Yuk-Pesan (Exclude Tax):
 * Subtotal = sum(harga * qty)
 * Pajak = Math.round(Subtotal * taxPercent / 100)
 * Total = Subtotal + Pajak
 */
export function calculateBill(subtotal: number, taxPercent: number): BillCalculation {
  const safeSubtotal = Math.max(0, Math.round(subtotal));
  const safeTaxPercent = Math.max(0, Number.isFinite(taxPercent) ? taxPercent : 0);
  const taxAmount = Math.round((safeSubtotal * safeTaxPercent) / 100);
  const totalAmount = safeSubtotal + taxAmount;
  return {
    subtotal: safeSubtotal,
    taxPercent: safeTaxPercent,
    taxAmount,
    totalAmount,
  };
}

export function getTodayDateString(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDateTimeID(isoString: string | null | undefined): string {
  if (!isoString) return "-";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTimeID(isoString: string | null | undefined): string {
  if (!isoString) return "-";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTaxLabel(taxPercent: number): string {
  const clean = Number.isInteger(taxPercent) ? String(taxPercent) : taxPercent.toFixed(1);
  return `Pajak (${clean}%)`;
}
