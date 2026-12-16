import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getStoreSettings } from "@/lib/order-helpers";
import { StaffHeader } from "@/components/StaffHeader";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "OWNER") {
    redirect("/pos");
  }

  const settings = getStoreSettings();

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <StaffHeader user={user} settings={settings} mode="ADMIN" />
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
