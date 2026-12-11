# Promociones de servicios — implementación y pruebas descartables

Fecha: 2026-12-11. Modelo aprobado: SERVICE_PROMOTION_PROPOSAL.md.

Estado: implementado y validado en entornos descartables. La migración nueva no
se aplicó a producción, staging ni a la instancia local del propietario. No se
publicó este código ni se abrieron reservas. Las promociones reales de apertura
todavía no están programadas en campos estructurados.

## Comportamiento implementado

El precio habitual permanece en services.price_cents. La promoción usa un importe
menor y una ventana absoluta [inicio, fin), validada en SQL y Zod. Antes y después
de esa ventana se ofrece el habitual; al confirmar dentro de ella se conserva el
importe promocional en el snapshot del turno aunque su fecha sea posterior.

La expiración es lógica, sin scheduler, actualizaciones automáticas o cambios de
versión por el paso del tiempo. Los overrides explícitos por profesional mantienen
su precedencia y no anuncian una promoción general que no les corresponde.

La administración permite activar, editar y retirar la promoción. Las fechas se
interpretan y muestran en la zona autorizada del negocio. El portal y su cotización
muestran importe habitual tachado, precio vigente, fecha/hora de vencimiento y zona;
distinguen promociones programadas y vencidas. Las pantallas refrescan al cruzar
la siguiente frontera temporal y descartan cotizaciones frescas vencidas.

El servidor conserva la autoridad sobre el precio. La agenda nueva envía
expected_price_cents sólo cuando el catálogo anuncia pricing_version=2; no permite
imponer un importe. Si no coincide con el snapshot calculado, devuelve 412 y hace
rollback. Las cotizaciones públicas guardan el precio y no sobreviven al siguiente
cambio programado; su vigencia y precio se vuelven a comprobar después de la
creación compartida. No se cobra otro importe en silencio.

Se preservan las intenciones en vuelo tras pérdida de respuesta: el replay
autorizado puede recuperar el resultado original después del vencimiento, sin
crear otra ficha, reserva, evento o auditoría. Reprogramar o cancelar conserva el
snapshot promocional; no se recalculan turnos históricos.

## Migración y permisos

Nueva fuente: supabase/migrations/20261211161406_service_promotions.sql.
Las 22 fuentes SQL históricas coinciden con HEAD, normalizando únicamente CRLF/LF.
Git tampoco presenta diferencias en ninguna de ellas. Hay 23 fuentes SQL en el
árbol de trabajo; eso no significa 23 migraciones aplicadas en producción.

- Tres columnas nullable y CHECK coherente en public.services:
  promotion_price_cents, promotion_starts_at y promotion_ends_at.
- app.public_quotes.quoted_price_cents nullable para compatibilidad histórica;
  expires_at se acota sólo en cotizaciones nuevas de creación, no de reprogramación.
- Nuevos helpers invoker privados app.service_promotion_payload(jsonb) y
  app.service_price(uuid,uuid,uuid,timestamptz), con search_path vacío y sin EXECUTE
  para PUBLIC, anon, authenticated, app_server o service_role.
- Se reemplazan conservando identidad/firma/propietario/grants: app.catalog_payload,
  app.write_catalog, api.list_catalog, app_internal.get_public_catalog,
  app.schedule_snapshot, app.apply_appointment_change, api.manage_appointment,
  app_internal.public_availability y app_internal.public_create.
- app.public_validate_quote permanece intacta: se reutiliza su control de vigencia
  y versiones. No se agrega otra función SECURITY DEFINER.
- Catálogo, preview y creación comparten cálculo privado. Una lectura de catálogo
  usa un único instante para evitar discrepancias entre precio y metadatos.
- Mismas guardas owner/admin activos con MFA, aislamiento, raíz exclusiva,
  revalidación después de espera, versiones, auditoría, ledger, ocupación y EXCLUDE.
  No se amplían grants de tablas o capacidades de los roles técnicos.
- Auditoría de cambios del servicio incluye importes/ventanas explícitos; no se
  añaden contactos, tokens o credenciales al registro de promoción.

## Archivos del bloque

| Área                  | Creados o modificados                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SQL                   | supabase/migrations/20261211161406_service_promotions.sql; supabase/tests/service_promotions.test.sql                                                                                                  |
| Contrato de servicios | src/modules/services/promotions.ts, schemas.ts, catalog.ts, actions.ts                                                                                                                                 |
| Parsers y preview     | src/modules/availability/schemas.ts, http.ts; src/modules/appointments/schemas.ts; src/modules/public-booking/schemas.ts; src/modules/businesses/public-catalog.ts                                     |
| Componentes           | src/components/catalog/forms.tsx, service-price.tsx, pricing-boundary.tsx; src/components/appointments/agenda.tsx; src/components/public-booking/reserve.tsx                                           |
| Páginas y estilo      | src/app/app/[businessId]/servicios/page.tsx; src/app/b/[slug]/page.tsx; src/app/globals.css                                                                                                            |
| Pruebas               | tests/unit/service-promotions.test.ts; scripts/lib/service-promotion-concurrency.mjs; scripts/lib/service-promotion-browser.mjs; scripts/test-s2-security-isolated.mjs; scripts/lib/am0405-browser.mjs |
| Documentación         | AGENTS.md; docs/CHANGELOG.md; docs/SERVICE_PROMOTION_PROPOSAL.md; este informe                                                                                                                         |

Los cambios preexistentes en PRODUCTION_ACCESS_RECOVERY_REPORT.md y su entrada de
CHANGELOG se conservaron. No pertenecen a esta implementación de promociones.
No se modificaron dependencias, package-lock, stack, branding o Google Apps Script.

## Pruebas ejecutadas

Resultados nuevos de esta implementación, no cifras copiadas de informes anteriores:

| Ejecución                                                      | Resultado real                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm run lint                                                   | PASS, cero advertencias. Se corrigieron durante desarrollo dos observaciones del linter sobre estado React del formulario.                                                                                                                                                                                                             |
| npm run format:check                                           | PASS.                                                                                                                                                                                                                                                                                                                                  |
| npm run typecheck                                              | PASS.                                                                                                                                                                                                                                                                                                                                  |
| npm run test                                                   | PASS: 457 pruebas, 43 archivos; 11 casos nuevos de promoción.                                                                                                                                                                                                                                                                          |
| npm run build                                                  | PASS tras repetir con permiso de escritura; el primer intento compiló pero falló al crear un directorio .next con EPERM de Windows.                                                                                                                                                                                                    |
| node scripts/test-s2-security-isolated.mjs                     | PASS: 727 assertions pgTAP y 76 escenarios con conexiones independientes, incluidos cuatro nuevos de promoción.                                                                                                                                                                                                                        |
| node scripts/test-s2-security-isolated.mjs --ui                | PASS: 727 assertions y 76 escenarios, más regresión HTTP/E2E completa descrita abajo.                                                                                                                                                                                                                                                  |
| node scripts/test-s2-security-isolated.mjs --public-focus --ui | PASS final: 731 assertions, incluidas 34 específicas de promociones, y 24 escenarios concurrentes. Este modo omite las carreras administrativas ya ejecutadas en la corrida completa; no reemplaza ni vuelve a sumar sus 76 escenarios. Incluye el formulario final y las cuatro assertions adicionales de reprogramación/cancelación. |
| Playwright landing.spec.ts y recovery.spec.ts                  | PASS: 4 tests desktop/mobile, conexiones Supabase explícitamente vacías, sin enviar correos ni tocar cuentas. El servidor también completó build.                                                                                                                                                                                      |
| Integridad y credenciales                                      | 22 migraciones históricas sin cambios, git diff --check PASS y ningún patrón conocido de credencial en archivos candidatos; no equivale a una auditoría externa.                                                                                                                                                                       |

Los runners crean contenedores, red y almacenamiento con identificador UUID propio,
no leen .env del propietario y los eliminan al finalizar. La UI completa se compila
en una copia temporal con Auth/API sintéticos. No se ejecutó db sobre una instancia
existente ni se usaron datos productivos como fixtures.

Cobertura específica:

- Antes/inicio/fin/después de la ventana, fin exclusivo, fechas absolutas, precio
  inválido, ventana incompleta/infinita, overrides y tenant ajeno.
- MFA y denegación de escritura a barber. Los helpers privados no son ejecutables
  por roles de aplicación.
- Intención de catálogo creada antes de la migración y replay después de aplicarla
  en una transacción descartable: mismo resultado, versión y una auditoría.
- Payload viejo sin campos nuevos preserva promoción; payload parcial devuelve 400.
- Conexiones PostgreSQL independientes: expiración real del reloj mientras una
  creación pública espera la raíz, expiración interna con importe esperado,
  edición concurrente que invalida quote y replay concurrente tras el vencimiento.
- Rollback comprueba ficha pública, reserva, ocupación, auditoría, evento, outbox y
  ambos ledgers; no queda efecto parcial al rechazar precio/cotización.
- E2E con navegador en Asia/Tokyo confirma persistencia en horario de Buenos Aires,
  estado del checkbox tras guardar/recargar, importes, vigencia, renovación automática
  y diseño de 390/1280 px. Capturas sintéticas revisadas visualmente en test-results.
- Respuesta pública perdida después del commit, expiración y reintento: un turno,
  un evento y el importe promocional original. Quote vencida produce HTTP 412.
- Reprogramación y cancelación después del vencimiento conservan el precio original.

La corrida UI completa también pasó login/password, recuperación OTP/MFA con cuentas
ficticias, selector, roles, invitaciones, LAST_OWNER, trazabilidad, paginación,
catálogo, clientes, horarios propios/globales, agenda, asistencia y reseñas privadas.
El circuito público conserva pruebas criptográficas/autoridad/antiabuso, 23 escenarios
HTTP, fallos antes/después del commit, autogestión, rollback e identidad visual aislada.

## Compatibilidad y restricciones operativas

Los contratos de escritura anteriores conservan firmas, omisión de campos y hashes
canónicos históricos. El campo de importe esperado sólo participa en una intención
cuando está presente. La aplicación nueva admite respuestas de catálogo y preview
sin metadatos promocionales; en ese caso oculta los controles nuevos.

Las proyecciones nuevas agregan campos: una aplicación antigua con parsers strict
puede rechazarlas hasta desplegar la versión compatible. No se probó un despliegue
mixto alojado. La activación remota requiere una ventana privada coordinada de
migración/despliegue, con respaldo previo y gates cerrados; evitar volver únicamente
al frontend viejo después de actualizar las proyecciones SQL. No editar ni revertir
las fuentes históricas ni eliminar datos promocionales para simular un rollback.

La protección SQL prevalece sobre el temporizador del navegador. Pestañas suspendidas,
latencia o reloj del dispositivo no conceden descuentos ni extienden una quote.
La promoción se evalúa dentro de la creación SQL después de adquirir la raíz; no
por la fecha futura del turno ni por la apertura de la pantalla.

No hay cambios de proveedor, suscripciones, scheduler ni recursos alojados nuevos.
Este desarrollo no genera un cargo de infraestructura. No certifica cuotas futuras
de Free ni cierre de los requisitos operativos y de privacidad del piloto.

## Próximo paso separado

Para activar esta funcionalidad hará falta autorización para publicación, despliegue
y migración en el destino concreto; mantener reservas cerradas. Verificar respaldo
y recuperación, aplicar únicamente la fuente nueva, desplegar código compatible,
comprobar en privado y recién cargar importes habituales/promocionales y ventana
aprobada mediante el flujo administrativo. No se hizo ninguna de esas acciones
remotas como consecuencia de esta aprobación.

Ventana de apertura confirmada: 13/12/2026 12:00–20:00 de Buenos Aires, equivalente
a 15:00Z–23:00Z. No confundir con horarios habituales martes–sábado 11:00–20:00 ni
con la excepción operativa de inauguración del domingo, que usa horarios existentes.
La política de precios y la disponibilidad son controles independientes.

Finaliza exclusivamente este bloque; no se avanza automáticamente al piloto abierto.
