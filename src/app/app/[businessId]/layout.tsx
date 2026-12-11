import type { Metadata } from "next";
import { cache } from "react";
import { AccessShell } from "@/components/auth/shell";
import { requireBusinessPage } from "@/modules/auth/page-session";
import { businessBrandForSlug } from "@/modules/businesses/branding";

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
  const { member } = await readBusinessContext(businessId);
  return (
    <AccessShell
      signedIn
      brand={businessBrandForSlug(member.slug)}
      homeHref={`/app/${member.business_id}`}
    >
      {children}
    </AccessShell>
  );
}
