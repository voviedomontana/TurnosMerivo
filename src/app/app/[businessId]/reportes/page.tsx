import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessPage } from "@/modules/auth/page-session";
import { AccessError } from "@/modules/auth/service";
import { reportQuery } from "@/modules/reports/schemas";
import { readBusinessReport } from "@/modules/reports/service";
import { BusinessReportView } from "@/components/reports/report";

export default async function ReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { businessId } = await params;
  const { member } = await requireBusinessPage(businessId);
  if (member.role === "barber") notFound();
  const raw = await searchParams;
  const query = reportQuery.safeParse({
    from: typeof raw.from === "string" ? raw.from : undefined,
    days: typeof raw.days === "string" ? raw.days : undefined,
  });
  const input = query.success ? query.data : { from: undefined, days: 7 };
  let report;
  try {
    report = await readBusinessReport(businessId, input.from, input.days);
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
        <p className="product-eyebrow">NÚMEROS DEL NEGOCIO</p>
        <h1>
          Reportes<span>.</span>
        </h1>
        <p>
          Turnos, facturación estimada, ocupación y ausencias del período, por
          profesional y por servicio. Sólo para administración.
        </p>
      </section>
      {!query.success && (
        <p className="form-feedback" role="status">
          La fecha o el período no eran válidos; mostramos los próximos 7 días.
        </p>
      )}
      {report ? (
        <BusinessReportView
          report={report}
          base={`/app/${businessId}/reportes`}
        />
      ) : (
        <section className="product-card">
          <h2>Los reportes todavía no están disponibles.</h2>
          <p>Este entorno aún no está habilitado para mostrar reportes.</p>
        </section>
      )}
    </>
  );
}
