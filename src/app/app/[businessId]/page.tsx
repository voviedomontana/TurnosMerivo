import { z } from "zod";
import { Calendar, type CalendarView } from "@/components/calendar/calendar";
import { requireBusinessPage } from "@/modules/auth/page-session";
import { readCalendar } from "@/modules/calendar/service";
import { isDate, weekStart } from "@/modules/calendar/time";

export default async function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { businessId } = await params;
  const { member } = await requireBusinessPage(businessId);
  const query = await searchParams;
  const barber = member.role === "barber";
  const view: CalendarView =
    query.vista === "semana" || query.vista === "lista"
      ? query.vista
      : barber
        ? "lista"
        : "dia";
  // "Today" belongs to the business timezone, so the database answers it.
  const date = isDate(query.fecha)
    ? query.fecha
    : (await readCalendar(businessId, null, 1)).today;
  const data = await readCalendar(
    businessId,
    view === "dia" ? date : weekStart(date),
    view === "dia" ? 1 : 7,
  );
  const id = (value: unknown) => z.uuid().safeParse(value).data;
  const openId = id(query.turno);
  return (
    <Calendar
      key={openId}
      businessId={businessId}
      businessName={member.name}
      data={data}
      date={date}
      view={view}
      staffId={id(query.barbero) ?? null}
      openId={openId}
    />
  );
}
