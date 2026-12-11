import { requirePageSession } from "@/modules/auth/page-session";
export const dynamic = "force-dynamic";
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageSession();
  return <>{children}</>;
}
