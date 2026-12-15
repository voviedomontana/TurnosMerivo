import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessPage } from "@/modules/auth/page-session";
import { AccessError } from "@/modules/auth/service";
import { listPrivateReviews } from "@/modules/reviews/service";
import { PrivateReviews } from "@/components/reviews/list";
export default async function ReviewsPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const { member } = await requireBusinessPage(businessId);
  if (member.role === "barber") notFound();
  let initial;
  try {
    initial = await listPrivateReviews(businessId);
  } catch (error) {
    if (error instanceof AccessError && [403, 404].includes(error.status))
      notFound();
    if (!(error instanceof AccessError) || error.status !== 503) throw error;
  }
  return (
    <>
      <Link className="back-link" href={`/app/${businessId}/negocio`}>
        ← Negocio
      </Link>
      <section className="product-title">
        <p className="product-eyebrow">ESCUCHÁ A TUS CLIENTES</p>
        <h1>
          Reseñas privadas<span>.</span>
        </h1>
        <p>Estrellas y comentarios, sólo para administración.</p>
      </section>
      {initial ? (
        <PrivateReviews businessId={businessId} initial={initial} />
      ) : (
        <section className="product-card">
          <p>Las reseñas todavía no están disponibles en este entorno.</p>
        </section>
      )}
    </>
  );
}
