import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AccessShell } from "@/components/auth/shell";
import {
  BusinessForm,
  BusinessRow,
} from "@/components/platform/business-forms";
import { UserCard } from "@/components/platform/user-card";
import { UserForm } from "@/components/platform/user-form";
import { requirePageSession } from "@/modules/auth/page-session";
import { readPlatform } from "@/modules/platform/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Consola | Merivo",
  robots: { index: false, follow: false },
};

export default async function ConsolePage() {
  const { me, aal } = await requirePageSession();
  if (!me.platform_admin) notFound();
  if (aal !== "aal2") redirect("/seguridad");
  const { users, businesses } = await readPlatform();
  return (
    <AccessShell signedIn platformOwner>
      <section className="product-title">
        <h1>
          Consola<span>.</span>
        </h1>
        <p>Todos los usuarios y negocios, en un solo lugar.</p>
      </section>
      <div className="members-layout">
        <section>
          <h2>Usuarios</h2>
          <div className="member-list">
            {users.map((user) => (
              <UserCard key={user.id} user={user} businesses={businesses} />
            ))}
          </div>
        </section>
        <aside className="product-card">
          <h2>Nuevo usuario</h2>
          <UserForm businesses={businesses} />
        </aside>
      </div>
      <div className="members-layout console-section">
        <section>
          <h2>Negocios</h2>
          <div className="member-list">
            {businesses.map((business) => (
              <BusinessRow key={business.id} business={business} />
            ))}
          </div>
        </section>
        <aside className="product-card">
          <h2>Nuevo negocio</h2>
          <BusinessForm />
        </aside>
      </div>
    </AccessShell>
  );
}
