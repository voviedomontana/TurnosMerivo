# Diseño: avisos dentro de la app para el personal

Fecha: 2026-12-13. Estado: implementado en la rama local `codex/session-ui-refresh` (aprobado por el titular con las tres propuestas). Sin aplicar en producción.
Aprobado por el titular como funcionalidad; no incluye WhatsApp, email, SMS ni
notificaciones push al teléfono.

## Qué ve cada persona

Una sección «Avisos» en la barra del negocio, con un número de no leídos.

| Aviso              | Origen                               | Owner/admin       | Barber                        |
| ------------------ | ------------------------------------ | ----------------- | ----------------------------- |
| Turno nuevo        | Reserva online o carga del equipo    | Todos del negocio | Sólo turnos de su profesional |
| Turno reprogramado | Autogestión del cliente o del equipo | Todos             | Sólo los suyos                |
| Turno cancelado    | Autogestión del cliente o del equipo | Todos             | Sólo los suyos                |

Cada aviso muestra: tipo, quién lo originó («Reserva online» o «Equipo»),
servicio, profesional, nombre del cliente, horario (y horario anterior si se
reprogramó) y cuándo ocurrió. Owner/admin pueden abrir el turno en la agenda.

**No muestra** teléfonos, emails, notas privadas, motivos de cancelación o
reprogramación, precios (para barber) ni datos de otros negocios. El barber ve
lo mismo que ya ve en su asistencia.

## Cómo funciona

- **Origen de datos:** `public.appointment_events`, que ya registra cada alta,
  reprogramación y cancelación, pública o interna. No se modifican la reserva, la
  agenda, sus tablas ni sus funciones.
- **Lectura:** una función nueva de sólo lectura, `security definer`, con la misma
  autorización que la asistencia: owner/admin activos con MFA ven el negocio;
  barber sólo eventos de turnos de su profesional vinculado a su membresía.
  Proyección explícita de columnas; últimos 30 días; paginada.
- **No leídos:** tabla nueva `app.staff_notice_reads` (negocio, usuario, última
  lectura). «Marcar como leídos» guarda la hora del aviso más reciente visto.
  Es por persona, no por dispositivo.
- **Actualización:** mientras la app está abierta, consulta cada 60 segundos sólo
  el número de no leídos (y al volver a la pestaña). Si aparece uno nuevo,
  muestra un aviso discreto en pantalla. Sin tiempo real ni servicios externos:
  se mantiene en planes gratuitos.
- **API:** `GET /api/v1/businesses/{id}/notices`,
  `GET …/notices/unread-count` y `POST …/notices/read` (con Idempotency-Key,
  como el resto de las escrituras).

## Cambios necesarios

- **Migración nueva (sería la 24):** tabla de lecturas con RLS forzada y sin
  permisos directos, y tres funciones (`api.staff_notices`,
  `api.staff_notice_unread_count`, `api.mark_staff_notices_read`). No edita
  migraciones aplicadas.
- Módulo `src/modules/notices`, rutas de API, página «Avisos», número en la
  barra y aviso en pantalla.
- **Pruebas:** pgTAP de permisos y aislamiento (barber sin avisos ajenos, otro
  negocio sin acceso, anon/service_role denegados, proyección sin contactos ni
  motivos), unitarias y E2E en la regresión aislada.

## Lo que esto no autoriza

Aplicar la migración en Supabase de producción, publicar o desplegar requiere
tu autorización específica, como hasta ahora. Todo se prueba en contenedores
descartables.

## Decisiones a confirmar

1. ¿El barber ve el **nombre del cliente** en el aviso? Propuesta: sí, como ya lo
   ve en su asistencia.
2. ¿Owner/admin ven el **motivo** de una cancelación del equipo? Propuesta: no
   en el aviso; sigue visible en el detalle del turno.
3. ¿Ventana de **30 días**? Alcanza para el uso diario y limita la consulta.

## Implementación (2026-12-13)

- Decisiones confirmadas: el barber ve el nombre del cliente; el motivo no
  aparece en el aviso; ventana de 30 días.
- Migración `20261213120000_staff_notices.sql`: tabla
  `app.staff_notice_reads`, índice sobre `appointment_events` y las funciones
  `api.list_staff_notices`, `api.staff_notice_unread_count`,
  `api.mark_staff_notices_read` (más el ayudante privado
  `app.visible_staff_notices`). Las acciones propias no generan aviso.
- Ajuste respecto del diseño: «marcar como leídos» no usa Idempotency-Key
  porque la marca sólo avanza (nunca retrocede ni supera la hora del servidor) y
  repetirla no tiene efecto. Las escrituras con cookie exigen mismo origen.
- Inventarios de seguridad actualizados: superficie RPC en
  `s2_security_fixes.test.sql` y conteo de funciones `security definer` en
  `tenancy.test.sql` (52 → 55).
- Interfaz: página `/app/{negocio}/avisos`, pestaña «Avisos» con contador (se
  quitó «Clientes» de la barra para no pasar de cinco pestañas; sigue en el
  inicio) y aviso en pantalla cuando llega uno nuevo, consultando cada 60 s
  sólo con la pestaña visible. Abrir la página marca como leídos los avisos
  mostrados.
- Pruebas: pgTAP `staff_notices.test.sql` (29 aserciones), 2 unitarias y
  E2E «Staff notices HTTP/E2E» en la regresión aislada.
