import type { Metadata } from "next";
import { cache } from "react";
import { AccessShell } from "@/components/auth/shell";
import { StaffTabbar, type StaffTab } from "@/components/auth/staff-tabbar";
import { requireBusinessPage } from "@/modules/auth/page-session";
import { businessBrandForSlug } from "@/modules/businesses/branding";
import { pendingHours } from "@/modules/hours/service";

// React discards this memoized authorization result after each server request.
const readBusinessContext = cache(requireBusinessPage);

type Props = {
  children: React.ReactNode;
  params: Promise<{ businessId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { businessId } = await params;
  const { member } = await readBusinessContext(businessId);
  return { title: `${member.name} | Turnos` };
}

export default async function BusinessLayout({ children, params }: Props) {
  const { businessId } = await params;
  // Navigation only: every page and database call authorizes on its own.
  const { me, member } = await readBusinessContext(businessId);
  const root = `/app/${member.business_id}`;
  const barber = member.role === "barber";
  const waiting = barber
    ? 0
    : await pendingHours(member.business_id).catch(() => 0);
  const tabs: StaffTab[] = [
    { href: root, label: barber ? "Mi agenda" : "Calendario", icon: "agenda" },
    {
      href: `${root}/horarios`,
      label: barber ? "Mis horarios" : "Horarios",
      icon: "schedule",
      waiting,
    },
    ...(barber
      ? []
      : [{ href: `${root}/clientes`, label: "Clientes", icon: "customers" }]),
    { href: `${root}/avisos`, label: "Avisos", icon: "notices" },
    ...(barber
      ? []
      : [{ href: `${root}/negocio`, label: "Negocio", icon: "business" }]),
  ];
  return (
    <AccessShell
      signedIn
      platformOwner={me.platform_admin}
      brand={businessBrandForSlug(member.slug)}
      homeHref={root}
      sectionNav={
        <StaffTabbar
          tabs={tabs}
          noticesUrl={`/api/v1/businesses/${member.business_id}/notices`}
        />
      }
    >
      {children}
    </AccessShell>
  );
}
