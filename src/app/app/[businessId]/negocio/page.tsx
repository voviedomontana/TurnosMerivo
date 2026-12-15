import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart3, Globe, Scissors, Star, Users } from "lucide-react";
import { requireBusinessPage } from "@/modules/auth/page-session";

export default async function BusinessPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const { member } = await requireBusinessPage(businessId);
  if (member.role === "barber") notFound();
  const root = `/app/${businessId}`;
  const tiles = [
    {
      href: `${root}/profesionales`,
      icon: Users,
      title: "Equipo",
      text: "Barberos y los servicios que hace cada uno.",
    },
    {
      href: `${root}/servicios`,
      icon: Scissors,
      title: "Servicios",
      text: "Precios, duración y promociones.",
    },
    {
      href: `${root}/reportes`,
      icon: BarChart3,
      title: "Reportes",
      text: "Turnos, facturación, ocupación y ausencias.",
    },
    {
      href: `${root}/resenas`,
      icon: Star,
      title: "Reseñas",
      text: "Lo que opinan tus clientes. Sólo lo ve la administración.",
    },
    {
      href: `/b/${member.slug}`,
      icon: Globe,
      title: "Página de reservas",
      text: "La página pública para tus clientes. La abre el propietario desde su consola.",
    },
  ];
  return (
    <>
      <section className="product-title">
        <h1>
          {member.name}
          <span>.</span>
        </h1>
      </section>
      <div className="business-grid compact-grid">
        {tiles.map(({ href, icon: Icon, title, text }) => (
          <Link key={href} className="product-card business-tile" href={href}>
            <Icon aria-hidden />
            <h2>{title}</h2>
            <p>{text}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
