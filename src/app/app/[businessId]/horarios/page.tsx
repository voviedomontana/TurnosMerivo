import { HoursScreen } from "@/components/hours/hours-screen";
import { requireBusinessPage } from "@/modules/auth/page-session";
import { readHours } from "@/modules/hours/service";

export default async function HoursPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  await requireBusinessPage(businessId);
  const data = await readHours(businessId);
  return (
    <>
      <section className="product-title">
        <h1>
          {data.can_manage ? "Horarios" : "Mis horarios"}
          <span>.</span>
        </h1>
      </section>
      <HoursScreen businessId={businessId} data={data} />
    </>
  );
}
