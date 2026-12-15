"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  CalendarDays,
  Clock,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { unreadNotices } from "@/modules/notices/schemas";
import { NOTICES_READ_EVENT } from "@/components/notices/events";

const ICONS: Record<string, LucideIcon> = {
  agenda: CalendarDays,
  schedule: Clock,
  customers: Users,
  notices: Bell,
  business: Store,
};
const POLL_MS = 60_000;

export type StaffTab = {
  href: string;
  label: string;
  icon: string;
  /** Things waiting for this person in that section. */
  waiting?: number;
};

// Navigation only: every destination keeps its own server-side authorization.
// The unread badge polls a count while the page is visible; nothing is sent
// outside the app and no realtime channel is opened.
export function StaffTabbar({
  tabs,
  noticesUrl,
}: {
  tabs: StaffTab[];
  noticesUrl?: string;
}) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState("");
  const [checked, setChecked] = useState(false);
  const last = useRef<string | null | undefined>(undefined);
  // Only the most recently issued check may update state.
  const issued = useRef(0);
  const noticesTab = tabs.find((t) => t.icon === "notices");

  useEffect(() => {
    if (!noticesUrl) return;
    let stopped = false;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      const id = ++issued.current;
      fetch(`${noticesUrl}/unread-count`, { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((value: unknown) => {
          if (stopped || value === null || id !== issued.current) return;
          const parsed = unreadNotices.safeParse(value);
          if (!parsed.success) return;
          const { unread: count, latest_at } = parsed.data;
          // A newer unread notice than the one seen in the previous check.
          if (
            last.current !== undefined &&
            count > 0 &&
            latest_at &&
            latest_at !== last.current
          )
            setToast(
              count === 1
                ? "Tenés un aviso nuevo de la agenda."
                : `Tenés ${count >= 100 ? "más de 99" : count} avisos sin leer.`,
            );
          last.current = latest_at;
          setUnread(count);
          setChecked(true);
        })
        .catch(() => undefined);
    };
    const reset = () => {
      setUnread(0);
      setToast("");
      check();
    };
    check();
    const timer = window.setInterval(check, POLL_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener(NOTICES_READ_EVENT, reset);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener(NOTICES_READ_EVENT, reset);
    };
  }, [noticesUrl]);

  const active = tabs.reduce<StaffTab | null>(
    (best, tab) =>
      (pathname === tab.href || pathname.startsWith(`${tab.href}/`)) &&
      (!best || tab.href.length > best.href.length)
        ? tab
        : best,
    null,
  );
  const onNotices = active?.icon === "notices";
  const badge = unread >= 100 ? "99+" : String(unread);
  return (
    <>
      <nav
        className="staff-tabbar"
        aria-label="Secciones del negocio"
        data-notices-checked={checked ? "" : undefined}
      >
        {tabs.map((tab) => {
          const Icon = ICONS[tab.icon] ?? CalendarDays;
          const count = tab.icon === "notices" && unread > 0 && !onNotices;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active === tab ? "page" : undefined}
            >
              <span className="staff-tab-icon">
                <Icon aria-hidden="true" />
                {!!tab.waiting && (
                  <span className="staff-tab-badge" aria-hidden="true">
                    {tab.waiting}
                  </span>
                )}
                {count && (
                  <span className="staff-tab-badge" aria-hidden="true">
                    {badge}
                  </span>
                )}
              </span>
              <span>{tab.label}</span>
              {!!tab.waiting && (
                <span className="sr-only">, {tab.waiting} por aprobar</span>
              )}
              {count && <span className="sr-only">, {badge} sin leer</span>}
            </Link>
          );
        })}
      </nav>
      <div className="staff-toast-region" aria-live="polite">
        {toast && !onNotices && noticesTab && (
          <div className="staff-toast">
            <Bell aria-hidden="true" />
            <p>{toast}</p>
            <Link href={noticesTab.href} onClick={() => setToast("")}>
              Ver avisos
            </Link>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => setToast("")}
            >
              ×
            </button>
          </div>
        )}
      </div>
    </>
  );
}
