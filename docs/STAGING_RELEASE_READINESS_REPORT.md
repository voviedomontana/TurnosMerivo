# Preparación del release de staging — 2026-12-04

## Lote y destino comprobados

Actualización acumulada del MVP: control de asistencia observacional sin sanciones,
horarios propios del barbero, reseñas privadas posteriores al fin, configuración
TLS y aliases de secretos compatibles con Vercel. Incluye migraciones ya aplicadas
y verificadas en staging, pruebas, corrección de aislamiento de Playwright,
documentación operativa y parches compatibles Next/eslint-config-next 16.4.6 y
cross-spawn 7.1.2. No agrega reservas reales, estados terminales, notificaciones,
any-staff, marketing o integraciones GAS.

Destino exclusivo: repositorio público voviedomontana/TurnosMerivo, rama
codex/staging-readiness; Vercel merivo-group / merivo-turnos-staging,
prj_mXJlbJZQjxMi1cMaBC17AeCMhZ6Y, entorno Preview protegido. Supabase staging:
kuqtskhtsvpluhalxiav. La base local y Ecosistema Merivo quedan excluidos.

Antes de publicar se comprobó main local y remoto en
7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3; staging local y remoto en
bfdc368ea63b8bcaa3cf2fbbe63cbe4744f89fd2. Sin ediciones de las 18 migraciones
históricas ni de arquitectura-v1.1. Las tres fuentes nuevas mantienen sus versiones.

La configuración Git real de Vercel conserva producción en main y este comando
de ignorado: test "$VERCEL_ENV:$VERCEL_GIT_COMMIT_REF" != "preview:codex/staging-readiness".
SSO all_except_custom_domains permanece habilitado; no se promueve a producción.

## Verificaciones nuevas del conjunto

| Comprobación ejecutada en esta preparación            | Resultado                 |
| ----------------------------------------------------- | ------------------------- |
| Unit tests                                            | 316, 32 archivos, PASS    |
| Lint, typecheck, formato global y build               | PASS                      |
| pgTAP en descartable nuevo                            | 672 comprobaciones, PASS  |
| Concurrencia PostgreSQL independiente                 | 71 escenarios, PASS       |
| SQL/HTTP/E2E S1/S2 y módulos del MVP                  | PASS                      |
| Public booking HTTP                                   | 23 escenarios, PASS       |
| Navegador desktop/móvil, replay de reseñas y permisos | PASS                      |
| Retiro de contenedores/volúmenes/red descartables     | Comprobado por el harness |
| git diff --check y fuentes históricas sin diff        | PASS                      |

Build/unit no consumen conexiones del propietario. SQL/E2E utilizan únicamente
fixtures sintéticos y contenedores nuevos, nunca staging o la instancia local.
La nueva ejecución no se confunde con cifras históricas de informes anteriores.
No se ejecutó auth.spec.ts contra el propietario: Auth/MFA/roles se validan en el
harness completo aislado. La evidencia nueva privada no recupera el manifiesto
perdido de cuentas alojadas ni sus factores.

## Revisión de secretos y privacidad

Se inventariaron todos los archivos candidatos no ignorados, con SHA-256, tamaño y
marca de cambio. Primera revisión: 352 candidatos y 75 cambios, antes de este
informe; el inventario definitivo se actualiza al cerrarlo. Se revisaron 103 alertas
por patrones, URLs de credenciales, emails y alta entropía: ejemplos ficticios,
URIs sintéticas/interpoladas, identificadores públicos, alfabeto Base32, nombres
de respaldos y prueba negativa PEM sin material de clave. Cero alertas sin clasificar.

Se compararon en memoria nueve valores privados reales del operador/staging contra
todo el inventario: cero coincidencias. No se imprimieron ni conservaron esos
valores en el informe del escáner. No hay archivos .env privados, .private, backups,
sesiones, dumps o material de recuperación entre los candidatos. .env.example
contiene placeholders vacíos. No se añadieron imágenes nuevas con metadatos.

No es garantía absoluta de ausencia de secretos. Se preserva el límite de detener
la publicación ante un hallazgo real/probable o un archivo modificado después de
su revisión. Staging de Git debe usar la lista explícita y verificar hashes;
nunca git add -f, resets destructivos, clean, force push, PR o merge automáticos.

## Gates del Preview

Supabase ya tiene 21 migraciones y la conexión app_server está configurada sin
tablas o privilegios elevados. Variables nuevas limitadas a Preview/rama, con
secretos sensitive. La recuperación permanece fuera del runtime, en la carpeta
privada externa elegida por el propietario. La custodia todavía comparte equipo:
no se considera resuelta la recuperación frente a pérdida del dispositivo.

El gate público continúa cerrado. Un deployment READY no lo abre ni autoriza
captación real. Después de publicar corresponde comprobar desde Vercel el pooler,
TLS, fail-closed, rutas privadas y un desafío real de Turnstile bajo el hostname
exacto, sin resolver CAPTCHAs automáticamente. Pruebas de reservas alojadas exigirán
una ventana sintética acotada y controles posteriores; no se abren por este informe.

Este informe registra la preparación revisable previa al commit/deployment; los
identificadores del release efectivamente publicado y resultados alojados deben
registrarse después sin inventar éxito de pasos aún no ejecutados.

## Archivos incluidos en el lote

- .env.example
- .gitignore
- docs/ATTENDANCE_IMPLEMENTATION_REPORT.md
- docs/CHANGELOG.md
- docs/LOCAL_TEST_ARTIFACT_INCIDENT.md
- docs/MVP_FOCUSED_SCOPE.md
- docs/OWN_SCHEDULES_IMPLEMENTATION_REPORT.md
- docs/PRIVATE_REVIEWS_IMPLEMENTATION_REPORT.md
- docs/STAGING_ACTIVATION_REPORT.md
- docs/STAGING_APP_SERVER_CONNECTION_REPORT.md
- docs/STAGING_EXTERNAL_KEY_CUSTODY_REPORT.md
- docs/STAGING_MVP_MIGRATION_ACTIVATION_REPORT.md
- docs/STAGING_PREVIEW_CONFIGURATION_REPORT.md
- docs/STAGING_RELEASE_READINESS_REPORT.md
- docs/STAGING_RESUMPTION_REPORT.md
- docs/STAGING_TARGET_PENDING.json
- docs/STAGING_TLS_PREPARATION_REPORT.md
- docs/STAGING_TURNSTILE_SETUP.md
- eslint.config.mjs
- package-lock.json
- package.json
- playwright.config.ts
- scripts/lib/am0405-browser.mjs
- scripts/lib/attendance-browser.mjs
- scripts/lib/attendance-concurrency.mjs
- scripts/lib/private-review-browser.mjs
- scripts/lib/private-review-concurrency.mjs
- scripts/lib/private-review-fixture.mjs
- scripts/lib/schedule-browser.mjs
- scripts/lib/schedule-concurrency.mjs
- scripts/public-staging-preflight.mjs
- scripts/test-s2-security-isolated.mjs
- src/app/api/v1/businesses/[businessId]/appointments/[appointmentId]/attendance/route.ts
- src/app/api/v1/businesses/[businessId]/attendance/route.ts
- src/app/api/v1/businesses/[businessId]/reviews/route.ts
- src/app/app/[businessId]/agenda/page.tsx
- src/app/app/[businessId]/asistencia/page.tsx
- src/app/app/[businessId]/page.tsx
- src/app/app/[businessId]/resenas/page.tsx
- src/app/globals.css
- src/components/appointments/attendance.tsx
- src/components/availability/manager.tsx
- src/components/public-booking/manage.tsx
- src/components/public-booking/review.tsx
- src/components/reviews/list.tsx
- src/lib/database/config.ts
- src/lib/database/server.ts
- src/modules/attendance/http.ts
- src/modules/attendance/schemas.ts
- src/modules/attendance/service.ts
- src/modules/availability/http.ts
- src/modules/availability/schemas.ts
- src/modules/public-booking/challenge.ts
- src/modules/public-booking/client.ts
- src/modules/public-booking/config.ts
- src/modules/public-booking/http.ts
- src/modules/public-booking/repository.ts
- src/modules/reviews/http.ts
- src/modules/reviews/schemas.ts
- src/modules/reviews/service.ts
- supabase/migrations/20261203205459_appointment_attendance.sql
- supabase/migrations/20261203223518_own_staff_schedules.sql
- supabase/migrations/20261203225229_private_appointment_reviews.sql
- supabase/tests/attendance.test.sql
- supabase/tests/own_schedules.test.sql
- supabase/tests/private_reviews.test.sql
- supabase/tests/s2_security_fixes.test.sql
- supabase/tests/tenancy.test.sql
- tests/unit/attendance-http.test.ts
- tests/unit/booking-private-env.test.ts
- tests/unit/database-config.test.ts
- tests/unit/database-server.test.ts
- tests/unit/playwright-output-safety.test.ts
- tests/unit/private-reviews.test.ts
- tests/unit/scheduling-http.test.ts
- tests/unit/staging-preflight.test.ts
