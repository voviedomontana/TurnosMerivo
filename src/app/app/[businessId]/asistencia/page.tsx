import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessPage } from "@/modules/auth/page-session";
import { AccessError } from "@/modules/auth/service";
import { listInitialAttendance } from "@/modules/attendance/service";
import { AttendanceManager } from "@/components/appointments/attendance";
import { ClassicAttendanceManager } from "@/components/appointments/classic/attendance";
import { usesPilotExperience } from "@/modules/businesses/branding";

export default async function AttendancePage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const { member } = await requireBusinessPage(businessId);
  let initial;
  try {
    initial = await listInitialAttendance(businessId);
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
        <p className="product-eyebrow">CONTROL INTERNO</p>
        <h1>
          Control de asistencia<span>.</span>
        </h1>
        <p>
          Registrá llegadas, ausencias y tardanzas.{" "}
          {member.role === "barber"
            ? "Sólo se muestran tus turnos."
            : "Consultá los turnos de tu negocio."}
        </p>
      </section>
      {initial ? (
        usesPilotExperience(member.slug) ? (
          <AttendanceManager businessId={businessId} initial={initial} />
        ) : (
          <ClassicAttendanceManager businessId={businessId} initial={initial} />
        )
      ) : (
        <section className="product-card">
          <h2>El control de asistencia todavía no está disponible.</h2>
          <p>Este entorno aún no está habilitado para registrar asistencia.</p>
        </section>
      )}
    </>
  );
}
