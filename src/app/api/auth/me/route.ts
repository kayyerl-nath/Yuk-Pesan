import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/order-helpers";

export async function GET() {
  const user = await getCurrentUser();
  const settings = getStoreSettings();
  return NextResponse.json({ user, settings });
}
