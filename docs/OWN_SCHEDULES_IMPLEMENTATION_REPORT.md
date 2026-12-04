# Horarios propios del barbero — 2026-12-03

## Resultado y alcance

Continuación del MVP acotado: un barbero vinculado a un profesional activo puede
guardar su semana de atención, vigencias, excepciones y bloqueos personales desde
Horarios. No puede operar sobre colegas, cierres globales o perfiles inactivos.
Owner/admin conservan la gestión del negocio con MFA. No se cambian las reservas,
sus estados ni la política observacional de asistencia.

Nueva migración 20261203223518_own_staff_schedules.sql, preparada en el repositorio
y aplicada sólo a bases descartables. Este bloque llevó las fuentes SQL a 20:
las 18 históricas, asistencia y esta nueva. El bloque posterior de reseñas agrega
la fuente 21. No se aplican a ninguna instancia
existente. La migración de asistencia se conserva sin modificaciones.

## Coordinación y compatibilidad

Se reutiliza api.write_schedule con su firma, payloads, idempotencia, versiones,
auditoría, reglas temporales y guard de reservas futuras. El cuerpo del motor
difiere del anterior sólo en dos llamadas de autorización. No se copia un motor
paralelo ni se alteran los archivos de migración anteriores.

app.require_schedule_writer deriva identidad de auth.uid(), valida membresía y
MFA cuando corresponde. Para barber exige staff_id propio, miembro vinculado,
perfil activo y no eliminado; un staff_id nulo/global devuelve 403 y un perfil
ajeno no se encuentra. app.lock_schedule_business preautoriza sin bloqueo, exige
READ COMMITTED, toma la raíz exclusiva y vuelve a comprobar permisos/relación.
Ambos helpers tienen search_path vacío y EXECUTE revocado del runtime/PUBLIC.

Después de la raíz se conservan el orden del ledger/staff/recursos y las
comprobaciones del motor anterior. No se realizan llamadas externas con locks.
Un cambio de horarios que afecte reservas confirmadas retorna 409
APPOINTMENTS_AFFECTED y revierte la operación: no cancela turnos ni libera ocupación.
La reautorización se aplica también a replays después de revocación o reasignación.

api.read_schedule conserva su proyección y privacidad de motivos para barber.
Añade can_manage_global y permite can_manage para el perfil propio activo. La UI
oculta formularios/acciones globales al barbero; SQL conserva el control real aunque
se invoque directamente. Para respuestas antiguas sin el nuevo campo se conserva
la equivalencia histórica can_manage = owner/admin, evitando quitar controles a
administradores antes de activar esta migración.

HTTP autentica y preautoriza el objetivo personal/global antes de interpretar
If-Match y el comando. La escritura revalida dentro de PostgreSQL. Se preservan
401/403/404, 428, 412 y 409; request_id sigue separado de Idempotency-Key.

## Archivos

- Migración nueva y supabase/tests/own_schedules.test.sql.
- src/modules/availability/{http,schemas}.ts.
- src/components/availability/manager.tsx.
- tests/unit/scheduling-http.test.ts y playwright-output-safety.test.ts.
- scripts/lib/schedule-browser.mjs y schedule-concurrency.mjs.
- Inventario de definers en supabase/tests/tenancy.test.sql: dos helpers nuevos,
  sin capacidades RPC adicionales ni grants de tablas.
- package.json/package-lock.json: parches compatibles de seguridad descritos abajo.
- Este informe, MVP_FOCUSED_SCOPE.md y CHANGELOG.md.

## Validaciones

Primera ejecución real, antes de los parches de dependencias: 635 pgTAP, incluidos
22 nuevos de horarios propios; 67 escenarios con conexiones independientes,
incluidos cuatro nuevos de barber. HTTP/E2E de barber propio y regresión integral
S1/S2/catálogo/clientes/horarios/agenda/asistencia/público: PASS. Evidencia nueva en
.private/verification/own-schedules-isolated.log, fuera de las salidas de Playwright.

Las carreras nuevas verificaron replay simultáneo con un solo efecto, revocación
de membresía durante la espera, reasignación del perfil durante la espera y conflicto
entre edición de owner y barber. No se consideran deadlocks un resultado válido.
SQL verifica denegación global/colega/otro tenant, falta de versión, versión vieja,
MFA, perfil inactivo, rollback del cambio que afecta reservas e historia conservada.

Los unit tests anteriores a los parches pasaron: 299 / 30 archivos. Incluyen dos
invariantes nuevas que impiden apuntar outputDir a la raíz compartida o a un padre
de credenciales/backups. Se repitió la suite después de instalar los parches:
635 pgTAP y 67 escenarios concurrentes, PASS. El bloque posterior de reseñas volvió
a validar todo el conjunto: 672 pgTAP, 71 escenarios concurrentes y regresión
HTTP/E2E, PASS; 311 unit tests en 31 archivos, lint, typecheck, format check y
build Next 16.4.6, PASS. Son ejecuciones diferentes; no se suman sus cifras.
Dos smoke de landing desktop/móvil pasaron y conservaron los marcadores privados
y de la raíz compartida. Resultados finales en PRIVATE_REVIEWS_IMPLEMENTATION_REPORT.md.

## Parches de seguridad

Se instalaron Next y eslint-config-next 16.4.6 como actualización patch de la misma
línea. cross-spawn se resuelve a 7.1.2 dentro del rango compatible de ESLint. Se
mantienen React, PostgreSQL, Supabase, npm y el resto de dependencias directas;
sin major upgrades, overrides ni audit fix --force. npm normaliza además nodos
opcionales WASM de Tailwind en el lockfile, sin cambiar su dependencia directa.
La instalación reproducible npm ci pasó. Audit final: siete entradas moderadas
de desarrollo, cero altas/críticas; omit-dev: cero vulnerabilidades.

Motivo: avisos identificados en el bloque anterior, incluido el crítico de
cross-spawn en Windows y los avisos de Next 16.4.3. Versiones y rangos se verificaron
en npm y fuentes primarias. No se ejecutan los comandos sugeridos automáticamente
por mensajes de herramientas para iniciar agentes o upgrades genéricos.

Fuentes: [Next — GHSA-f3mh-rxg3-f5g2](https://github.com/vercel/next.js/security/advisories/GHSA-f3mh-rxg3-f5g2),
[Next 16.4.6](https://github.com/vercel/next.js/releases/tag/v16.4.6),
[cross-spawn — GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m).

## Límites y continuidad

Se conserva la salida exclusiva test-results/playwright. Se colocaron marcadores
sin secretos en la raíz compartida y en .private/verification para comprobar su
preservación. Esto no recupera los archivos históricos eliminados: el incidente
LOCAL_TEST_ARTIFACT_INCIDENT.md sigue pendiente de la respuesta del propietario
respecto de sus copias privadas de credenciales de staging. No se cambian claves,
cuentas o MFA remotos para simular recuperación.

Sin commit, push, despliegue, migraciones al propietario/staging, GAS ni datos reales.
Reseñas privadas posteriores al fin se implementaron y validaron en el bloque
documentado en PRIVATE_REVIEWS_IMPLEMENTATION_REPORT.md. Siguen pendientes Turnstile, conexión restringida
alojada, recuperación operativa de claves y autorización para el piloto público.
