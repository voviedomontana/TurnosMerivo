"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ServicePricing } from "@/modules/services/promotions";

export function PricingBoundary({
  prices,
}: {
  prices: (ServicePricing | undefined)[];
}) {
  const router = useRouter();
  const next = prices
    .filter((p): p is ServicePricing => Boolean(p?.valid_until))
    .sort((a, b) => Date.parse(a.valid_until!) - Date.parse(b.valid_until!))[0];
  const boundary = next?.valid_until,
    evaluated = next?.evaluated_at;
  useEffect(() => {
    if (!boundary || !evaluated) return;
    // One refresh per page, based on server elapsed time rather than browser zone.
    const delay = Math.max(0, Date.parse(boundary) - Date.parse(evaluated));
    const timer = setTimeout(
      () => router.refresh(),
      Math.min(delay + 100, 2147483647),
    );
    return () => clearTimeout(timer);
  }, [boundary, evaluated, router]);
  return null;
}
