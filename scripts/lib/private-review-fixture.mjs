import { randomBytes, randomUUID } from "node:crypto";
import { publicBookingFixture } from "./public-booking-fixture.mjs";
export function privateReviewFixture(sql, ownerId) {
  const f = publicBookingFixture(sql, ownerId),
    attempt = randomUUID();
  const appointments = Array.from({ length: 5 }, () => randomUUID());
  const tokens = appointments.map(() => randomBytes(32).toString("base64url"));
  sql(`begin;
    insert into app.public_attempts(id,business_id,secret_hash,expires_at) values('${attempt}','${f.b}',extensions.digest('synthetic-review-authority','sha256'),clock_timestamp()+interval '1 day');
    insert into public.appointments(id,business_id,customer_id,staff_member_id,service_id,starts_at,ends_at,blocked_until,service_name_snapshot,price_cents_snapshot,duration_minutes_snapshot,buffer_minutes_snapshot,created_by) values
      ${appointments.map((id, n) => `('${id}','${f.b}','${f.customer}','${f.staff}','${f.service}',clock_timestamp()+interval '${n === 4 ? 2 : -(n + 1) * 2} hours',clock_timestamp(),clock_timestamp(),'Corte público de prueba',180000,30,15,'${f.owner}')`).join(",")};
    insert into app.appointment_occupancy(business_id,appointment_id,staff_member_id,generation,starts_at,blocked_until) select business_id,id,staff_member_id,1,starts_at,blocked_until from public.appointments where business_id='${f.b}';
    ${appointments.map((id, n) => `insert into app.public_manage_tokens(business_id,appointment_id,generation,token_hash,expires_at,envelope,issued_by_attempt) values('${f.b}','${id}',1,extensions.digest('${tokens[n]}','sha256'),clock_timestamp()+interval '1 day','{}','${attempt}');`).join("\n")}
    commit;`);
  return { ...f, appointments, tokens };
}
