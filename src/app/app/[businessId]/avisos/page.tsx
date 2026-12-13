import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessPage } from "@/modules/auth/page-session";
import { AccessError } from "@/modules/auth/service";
import { listInitialNotices } from "@/modules/notices/service";
import { NoticesFeed } from "@/components/notices/feed";

export default async function NoticesPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const { member } = await requireBusinessPage(businessId);
  let initial;
  try {
    initial = await listInitialNotices(businessId);
  } catch (error) {
    if (error instanceof AccessError && [403, 404].includes(error.status))
      notFound();
    if (!(error instanceof AccessError) || error.status !== 503) throw error;
  }
  return (
    <>
      <Link className="back-link" href={`/app/${businessId}`}>
        ← {member.name}
      </Link>
      <section className="product-title">
        <p className="product-eyebrow">NOVEDADES DE LA AGENDA</p>
        <h1>
          Avisos<span>.</span>
        </h1>
        <p>
          Turnos nuevos, reprogramados y cancelados de los últimos 30 días.{" "}
          {member.role === "barber"
            ? "Sólo ves los de tus turnos."
            : "Incluye todo el negocio."}{" "}
          No se muestran los cambios que hiciste vos.
        </p>
      </section>
      {initial ? (
        <NoticesFeed
          businessId={businessId}
          initial={initial}
          canOpenAgenda={member.role !== "barber"}
        />
      ) : (
        <section className="product-card">
          <h2>Los avisos todavía no están disponibles.</h2>
          <p>Este entorno aún no está habilitado para mostrar avisos.</p>
        </section>
      )}
    </>
  );
}
