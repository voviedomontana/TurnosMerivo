# Precios habituales y promociones con vigencia — 2026-12-11

Estado: modelo aprobado explícitamente por el titular para implementación y pruebas
sólo en descartable. Activación en producción no autorizada por esa aprobación.
La implementación se registra por separado al finalizar. Las reservas
reales permanecen cerradas y no cambian planes, dependencias o servicios contratados.

## Decisiones recibidas

- Precio habitual y precio promocional separados, visibles en el sistema de turnos.
- La promoción depende del momento en que se confirma la reserva, aunque el turno
  sea posterior. El precio confirmado se conserva al vencer la promoción.
- Ventana solicitada: 13 de diciembre de 2026, 12:00–20:00 en
  America/Argentina/Buenos_Aires. Se propone intervalo [inicio, fin): desde las
  12:00 inclusive hasta antes de las 20:00. UTC: 15:00Z–23:00Z del mismo día.
- La apertura excepcional de ese domingo fue confirmada aparte y ya se carga por
  la función existente de horarios; no se deriva de la promoción. Semana habitual
  corregida: martes a sábado 11:00–20:00; lunes y demás domingos cerrados.

## Modelo propuesto

Conservar public.services.price_cents como precio habitual entero en centavos ARS;
agregar en una migración nueva:

| Campo                 | Tipo propuesto   | Regla                                                |
| --------------------- | ---------------- | ---------------------------------------------------- |
| promotion_price_cents | integer NULL     | Precio menor al habitual, no negativo                |
| promotion_starts_at   | timestamptz NULL | Inicio absoluto finito, mostrado en zona del negocio |
| promotion_ends_at     | timestamptz NULL | Fin absoluto finito y posterior al inicio            |

Los tres campos son todos NULL o todos informados. Ausencia de promoción conserva
el comportamiento actual; no se deducen importes analizando descripciones. Una
promoción futura cobra el habitual antes de empezar y después de vencer. Editar
una promoción exige owner/admin activo, MFA, versión y key existentes; removerla
envía los tres campos NULL de forma explícita.

Mantener la compatibilidad de payloads anteriores: omitir los campos nuevos en una
actualización conserva la promoción existente, no la borra. Su ausencia tampoco
agrega claves a la intención canónica histórica ni cambia hashes de replays viejos.
Validar coherencia con el precio habitual nuevo después del lock; rechazar con el
contrato de validación existente una edición incompatible, sin detalles SQL.

Propuesta para precios especiales por profesional: conservar su precedencia actual;
un override explícito es el precio de ese profesional y no recibe automáticamente
la promoción general. No se crean promociones por profesional en este lote. Los
vínculos actuales del negocio no tienen overrides.

## Precio y transacciones

- Un cálculo privado PostgreSQL compartido resuelve precio habitual, precio efectivo,
  estado programado/vigente/vencido y ventana. Usa el reloj del servidor. Catálogo,
  disponibilidad y creación interna/pública deben consumir la misma regla.
- La expiración es lógica: no precisa scheduler ni UPDATE al vencer, ni altera la
  versión por el paso del tiempo. La UI refresca su cotización al cruzar el inicio
  o el fin; una página abierta nunca autoriza el precio que confirma la base.
- Conservar raíz exclusiva, reautorización, aislamiento y orden de locks. Capturar
  el instante de evaluación después de esperar por la raíz y revalidar dentro de
  la operación atómica; no usar el inicio antiguo de la transacción.
- Las cotizaciones deben fijar el precio mostrado y no ser válidas más allá de su
  siguiente cambio programado de precio. Propuesta: agregar quoted_price_cents
  nullable a app.public_quotes y acotar expires_at existente a esa frontera.
- El control de versiones por sí solo no detecta el vencimiento. Al confirmar,
  revalidar vigencia/precio además de versiones; una cotización obsoleta devuelve
  HTTP 412 y obliga a refrescar, nunca cobra otro importe en silencio. Preservar
  cotizaciones históricas compatibles cuando no interviene una promoción nueva.
- La agenda interna enviará el precio esperado del preview actualizado; comprobarlo
  como precondición, nunca como un importe que el cliente pueda imponer. Los clientes
  API anteriores sin ese campo conservan su contrato; reciben el precio confirmado
  por PostgreSQL. La UI nueva siempre lo enviará al crear.
- price_cents_snapshot de appointments sigue inmutable. Reprogramar conserva el
  importe y demás snapshots; cancelar no los elimina. Replay autorizado tras el
  vencimiento devuelve el resultado original, sin otro efecto ni nueva auditoría.
- Una expiración durante la confirmación exige consistencia entre el precio mostrado
  y el snapshot final, o rollback completo. No debe dejar cliente, reserva, ocupación,
  evento, auditoría, outbox o ledger de una operación rechazada.

## Pantallas y API

Administración: precio habitual, activar promoción, precio promocional, inicio/fin
en zona del negocio y vista del estado. Mantener tokens de Session y Merivo y la
validación estricta Zod/SQL. Sin porcentajes, cupones, señas o cobros online nuevos.

Portal: precio habitual tachado y promocional destacado sólo mientras corresponda;
mostrar fecha/hora y zona de vigencia. Una promoción futura debe identificarse como
programada, sin presentar su importe como el precio vigente. Confirmación y enlace
privado muestran el precio efectivamente reservado; no recalculan turnos históricos.

El price_cents efectivo se conserva en las respuestas existentes. Los metadatos
comparativos nuevos requieren evolución compatible de proyecciones y parsers strict;
no exponer versiones internas, notas, membresías o tablas privadas para obtenerlos.
Preparar orden de despliegue con gates cerrados y soporte de respuestas anteriores.

## Puntos reales del código a modificar

- services/schemas.ts, services/actions.ts, catalog/forms.tsx y catálogo administrativo.
- app.catalog_payload, app.write_catalog y api.list_catalog: validación, versiones,
  persistencia, auditoría y compatibilidad de replays.
- app_internal.get_public_catalog, app.schedule_snapshot y app.apply_appointment_change:
  actualmente resuelven precio con coalesce del override y services.price_cents.
- app_internal.public_availability, app.public_validate_quote, public_create y creación
  interna: incorporar frontera temporal sin debilitar autorización o atomicidad.
- public-catalog.ts, public-booking/schemas.ts, portal, reserve y preview de agenda:
  precios visibles y renovación de cotizaciones. Preservar If-Match y errores actuales.

## Pruebas y activación

Primero pruebas descartables con datos sintéticos: antes/inicio/fin/después de la
ventana; zona horaria y valores inválidos; overrides; permisos y otros tenants;
compatibilidad de payloads/quotes/replay; espera por raíz que cruza el vencimiento;
precio y snapshot coincidentes; rollback; respuesta perdida; reprogramación y replay
después del fin. Incluir SQL/pgTAP, HTTP, conexiones independientes, unitarios y E2E.
Ejecutar lint, formato, tipos y build. No usar datos productivos como fixtures.

Conservar las veintidós migraciones históricas. La migración nueva será aditiva y
no habilitará promociones o reservas existentes. Sólo después de validar y contar
con autorización para el destino remoto se aplicará a producción, con respaldo y
gates cerrados, seguida del despliegue compatible y verificación privada.

Los cinco precios habituales/promocionales recibidos se cargarán en campos numéricos
por el flujo administrativo autorizado, con su ventana aprobada. Se retirará sólo
el texto de precios agregado por este agente y verificado, evitando mensajes de
promoción vencidos dentro de descripciones. No se reescribirán textos ajenos.

Esta propuesta no implica que el portal ya esté abierto o que la promoción esté
programada: actualmente el catálogo conserva un único precio y una descripción.
