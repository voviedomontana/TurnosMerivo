/** Human countdown from the server clock returned with the appointment. */
export function countdownLabel(startsAt: string, now: string): string | null {
  const minutes = Math.round(
    (new Date(startsAt).getTime() - new Date(now).getTime()) / 60000,
  );
  if (minutes < 0) return null;
  if (minutes < 1) return "Es ahora";
  const days = Math.floor(minutes / 1440);
  if (days >= 2) return `Faltan ${days} días`;
  if (days === 1) return "Falta 1 día";
  const hours = Math.floor(minutes / 60),
    rest = minutes % 60;
  if (!hours) return `Faltan ${rest} min`;
  return rest ? `Faltan ${hours} h ${rest} min` : `Faltan ${hours} h`;
}

const stamp = (value: string) =>
  new Date(value)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
const escapeText = (value: string) =>
  value.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");

/**
 * Calendar file generated in the browser. It deliberately carries no
 * management link, token, customer data or contact information.
 */
export function calendarFile(input: {
  id: string;
  business: string;
  service: string;
  staff: string;
  startsAt: string;
  endsAt: string;
  now: string;
}): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TurnosMerivo//Turno//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${input.id}@turnos`,
    `DTSTAMP:${stamp(input.now)}`,
    `DTSTART:${stamp(input.startsAt)}`,
    `DTEND:${stamp(input.endsAt)}`,
    `SUMMARY:${escapeText(`${input.service} · ${input.business}`)}`,
    `DESCRIPTION:${escapeText(`Con ${input.staff}.`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
