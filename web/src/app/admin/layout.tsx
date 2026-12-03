import type { Metadata } from "next";
import { count, eq } from "drizzle-orm";
import AdminShell from "@/components/admin/AdminShell";
import { getDb } from "@/db";
import { studentVerifications } from "@/db/schema";
import { requireAdminContext } from "@/lib/auth/admin";
import "@/styles/admin.css";

export const metadata: Metadata = {
  title: { default: "Admin · UniMe", template: "%s · UniMe Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdminContext();
  const [{ pending }] = await getDb().select({ pending: count() }).from(studentVerifications)
    .where(eq(studentVerifications.status, "pending"));
  const { role, handle, displayName, avatarUrl, avatarSeed } = profile;
  return <AdminShell profile={{ role, handle, displayName, avatarUrl, avatarSeed }} pending={pending}>{children}</AdminShell>;
}
