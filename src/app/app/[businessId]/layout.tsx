import type { Metadata } from "next";
import { cache } from "react";
import { AccessShell } from "@/components/auth/shell";
import { StaffTabbar, type StaffTab } from "@/components/auth/staff-tabbar";
import { can } from "@/modules/auth/permissions";
import { requireBusinessPage } from "@/modules/auth/page-session";
import {
  businessBrandForSlug,
  usesPilotExperience,
} from "@/modules/businesses/branding";

// React discards this memoized authorization result after each server request.
const readBusinessContext = cache(requireBusinessPage);

type Props = {
  children: React.ReactNode;
  params: Promise<{ businessId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { businessId } = await params;
  const { member } = await readBusinessContext(businessId);
  const brand = businessBrandForSlug(member.slug);
  return brand ? { title: `${brand.name} | Turnos` } : {};
}

export default async function BusinessLayout({ children, params }: Props) {
  const { businessId } = await params;
  // Resolve presentation only after the existing membership/MFA checks.
  const { me, member, aal } = await readBusinessContext(businessId);
  // Same rule the business home uses to show administrative tiles; each page
  // still enforces its own authorization.
  const manage = can(
    { userId: me.id, businessId, role: member.role, aal, active: true },
    "members:read",
    { businessId },
  );
  const root = `/app/${member.business_id}`;
  const tabs: StaffTab[] = [
    { href: root, label: "Inicio", icon: "home" },
    ...(manage
      ? [{ href: `${root}/agenda`, label: "Agenda", icon: "agenda" }]
      : []),
    { href: `${root}/asistencia`, label: "Asistencia", icon: "attendance" },
    { href: `${root}/horarios`, label: "Horarios", icon: "schedule" },
    { href: `${root}/avisos`, label: "Avisos", icon: "notices" },
    ...(manage
      ? [{ href: `${root}/reportes`, label: "Reportes", icon: "reports" }]
      : []),
  ];
  return (
    <AccessShell
      signedIn
      brand={businessBrandForSlug(member.slug)}
      homeHref={root}
      sectionNav={
        usesPilotExperience(member.slug) ? (
          <StaffTabbar
            tabs={tabs}
            noticesUrl={`/api/v1/businesses/${member.business_id}/notices`}
          />
        ) : undefined
      }
    >
      {children}
    </AccessShell>
  );
}
