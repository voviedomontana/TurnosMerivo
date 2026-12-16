import { addDays, longDay, toTime } from "./time";

/**
 * Number for wa.me from however the shop typed it. Argentine mobiles need
 * 54 9 + area code + number, without the local 0 and 15. Returns null when the
 * number cannot be completed, because a wrong chat is worse than no button.
 */
export function whatsappNumber(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  const international = raw.trim().startsWith("+") || digits.startsWith("00");
  digits = digits.replace(/^00/, "");
  if (international && !digits.startsWith("54"))
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  if (digits.startsWith("54") && digits.length >= 12)
    digits = digits.slice(2).replace(/^9/, "");
  digits = digits.replace(/^0/, "");
  if (digits.length === 12) {
    // Area code (11, or 3 to 4 digits) + 15 + number.
    const area = digits.startsWith("11")
      ? 2
      : [3, 4].find((length) => digits.startsWith("15", length));
    if (!area || !digits.startsWith("15", area)) return null;
    digits = digits.slice(0, area) + digits.slice(area + 2);
  } else if (digits.length === 10 && digits.startsWith("15"))
    digits = `11${digits.slice(2)}`;
  // Only the Buenos Aires area has eight-digit numbers.
  else if (digits.length === 8) digits = `11${digits}`;
  return digits.length === 10 ? `549${digits}` : null;
}

/** Link that opens the chat with the reminder written; the person sends it. */
export function reminderLink(
  appointment: {
    customer_name: string;
    phone: string | null;
    service_name: string;
    date: string;
    start_minute: number;
  },
  context: { today: string; business: string; staff?: string },
): string | null {
  const number = appointment.phone && whatsappNumber(appointment.phone);
  if (!number) return null;
  const { date } = appointment;
  const day =
    date === context.today
      ? "hoy"
      : date === addDays(context.today, 1)
        ? `mañana ${longDay(date)}`
        : `el ${longDay(date)}`;
  const name = appointment.customer_name.trim().split(/\s+/)[0];
  const staff = context.staff ? ` con ${context.staff}` : "";
  const text = `¡Hola ${name}! Te recordamos tu turno en ${context.business}: ${day} a las ${toTime(appointment.start_minute)}${staff} (${appointment.service_name}). ¡Te esperamos!`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/**
 * Opens the customer's own chat with their management link written. Nothing is
 * sent by the app: the customer taps send, and the link stays in their chat.
 */
export function manageLinkMessage(booking: {
  phone: string;
  business: string;
  when: string;
  service: string;
  staff: string;
  url: string;
}): string | null {
  const number = whatsappNumber(booking.phone);
  if (!number) return null;
  const text = `Mi turno en ${booking.business}: ${booking.when}, ${booking.service} con ${booking.staff}. Para verlo, cambiarlo o cancelarlo: ${booking.url}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
