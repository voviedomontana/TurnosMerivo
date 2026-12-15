import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Store } from "lucide-react";
import { requirePageSession } from "@/modules/auth/page-session";
import { AccessShell } from "@/components/auth/shell";
const roles = {
  owner: "Propietario",
  admin: "Administrador",
  barber: "Barbero",
};
export default async function BusinessesPage() {
  const { me, aal } = await requirePageSession();
  const needsMfa =
    aal !== "aal2" &&
    (me.platform_admin || me.memberships.some((m) => m.role === "owner"));
  if (needsMfa) redirect("/seguridad");
  // One business means nothing to choose.
  if (!me.platform_admin && me.memberships.length === 1)
    redirect(`/app/${me.memberships[0].business_id}`);
  return (
    <AccessShell signedIn platformOwner={me.platform_admin}>
      <section className="product-title">
        <h1>
          Negocios<span>.</span>
        </h1>
      </section>
      {me.memberships.length ? (
        <div className="business-grid">
          {me.memberships.map((member) => (
            <Link
              className="product-card business-tile"
              key={member.id}
              href={`/app/${member.business_id}`}
            >
              <Store aria-hidden />
              <span className="role-badge">{roles[member.role]}</span>
              <h2>{member.name}</h2>
              <p>/{member.slug}</p>
              <span className="tile-action">
                Ingresar al negocio <ArrowUpRight aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <section className="product-card empty-state">
          <Store aria-hidden />
          <h2>Todavía no tenés negocios asignados</h2>
          <p>Pedile al propietario que te habilite el acceso.</p>
        </section>
      )}
      <p className="session-caption">Sesión iniciada como {me.email}</p>
    </AccessShell>
  );
}
