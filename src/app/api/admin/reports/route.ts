import { NextResponse } from "next/server";
import { requireStaffUser } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { attachItemsToOrders } from "@/lib/order-helpers";
import { getTodayDateString } from "@/lib/currency";
import type { DailyReportSummary, Order } from "@/lib/types";

export const dynamic = "force-dynamic";

type OrderRow = Omit<Order, "items">;

function parseLocalDateStart(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

function parseLocalDateEnd(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 23, 59, 59, 999);
}

function toLocalYmd(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function GET(req: Request) {
  const auth = await requireStaffUser("OWNER");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const { searchParams } = new URL(req.url);
  const today = getTodayDateString();
  const from = searchParams.get("from") || today;
  const to = searchParams.get("to") || from;

  const startIso = parseLocalDateStart(from).toISOString();
  const endIso = parseLocalDateEnd(to).toISOString();

  const rows = queryAll<OrderRow>(
    `SELECT o.*, t.name as table_name, t.slug as table_slug, u.name as cashier_name
     FROM orders o
     LEFT JOIN tables t ON o.table_id = t.id
     LEFT JOIN users u ON o.cashier_id = u.id
     WHERE COALESCE(o.paid_at, o.created_at) >= ?
       AND COALESCE(o.paid_at, o.created_at) <= ?
     ORDER BY o.created_at DESC`,
    startIso,
    endIso
  );

  const orders = attachItemsToOrders(rows);

  let grossSales = 0;
  let netSales = 0;
  let totalTax = 0;
  let paidOrdersCount = 0;
  let cashTotal = 0;
  let cashCount = 0;
  let nonCashTotal = 0;
  let nonCashCount = 0;
  let voidedCount = 0;
  let voidedTotal = 0;
  let unpaidCount = 0;

  const menuAgg = new Map<string, { total_qty: number; total_revenue: number }>();
  const dayAgg = new Map<
    string,
    { gross_sales: number; net_sales: number; tax_amount: number; orders_count: number }
  >();

  for (const order of orders) {
    if (order.status === "PREPARING" || order.status === "COMPLETED") {
      paidOrdersCount += 1;
      grossSales += order.total_amount;
      netSales += order.subtotal;
      totalTax += order.tax_amount;

      if (order.payment_method === "CASH") {
        cashTotal += order.total_amount;
        cashCount += 1;
      } else if (order.payment_method === "QRIS_NON_CASH") {
        nonCashTotal += order.total_amount;
        nonCashCount += 1;
      }

      const dayKey = toLocalYmd(order.paid_at || order.created_at);
      const curDay = dayAgg.get(dayKey) || {
        gross_sales: 0,
        net_sales: 0,
        tax_amount: 0,
        orders_count: 0,
      };
      curDay.gross_sales += order.total_amount;
      curDay.net_sales += order.subtotal;
      curDay.tax_amount += order.tax_amount;
      curDay.orders_count += 1;
      dayAgg.set(dayKey, curDay);

      for (const item of order.items) {
        const curMenu = menuAgg.get(item.menu_name_snapshot) || {
          total_qty: 0,
          total_revenue: 0,
        };
        curMenu.total_qty += item.quantity;
        curMenu.total_revenue += item.line_total;
        menuAgg.set(item.menu_name_snapshot, curMenu);
      }
    } else if (order.status === "VOIDED") {
      voidedCount += 1;
      voidedTotal += order.total_amount;
    } else if (order.status === "UNPAID") {
      unpaidCount += 1;
    }
  }

  const topMenus = Array.from(menuAgg.entries())
    .map(([menu_name, stats]) => ({
      menu_name,
      total_qty: stats.total_qty,
      total_revenue: stats.total_revenue,
    }))
    .sort((a, b) => b.total_qty - a.total_qty || b.total_revenue - a.total_revenue)
    .slice(0, 10);

  const dailyBreakdown = Array.from(dayAgg.entries())
    .map(([date, stats]) => ({ date, ...stats }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const report: DailyReportSummary = {
    from,
    to,
    grossSales,
    netSales,
    totalTax,
    paidOrdersCount,
    averageOrderValue:
      paidOrdersCount > 0 ? Math.round(grossSales / paidOrdersCount) : 0,
    cashTotal,
    cashCount,
    nonCashTotal,
    nonCashCount,
    voidedCount,
    voidedTotal,
    unpaidCount,
    topMenus,
    dailyBreakdown,
    orders,
  };

  return NextResponse.json(report);
}
