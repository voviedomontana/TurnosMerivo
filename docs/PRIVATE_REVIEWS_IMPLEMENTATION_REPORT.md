# Reseñas privadas del MVP — 2026-12-03

## Contrato aprobado

El usuario confirmó estrellas/comentarios sólo para administración y una reseña
por turno después de su horario de finalización, desde un enlace seguro vigente,
sin exigir marca de asistencia. No hay publicación, moderación, promedios,
rankings o sanciones. Una reseña no certifica atención efectivamente prestada;
la asistencia y los estados terminales no se usan como condición adicional.

## Implementación

Migración nueva 20261203225229_private_appointment_reviews.sql, fuente número 21.
Se conservan las 18 históricas y las pendientes de asistencia/horarios propios.
No se aplica a instancias existentes.

app.appointment_reviews es privada, con RLS/FORCE y sin grants de tablas al runtime.
FK compuestas a negocio/turno e intento; rating entero 1–5; comentario opcional NFC
de hasta 2000 caracteres; unicidad por turno; generación de capacidad; key/hash de
intención y UUID request_id. No contiene manage_token, claves o copias de contactos.

Owner/admin activos con MFA consultan la bandeja; barber, anon, app_server y
service_role no acceden a ella ni a la tabla. app_server recibe sólo EXECUTE de
public_review_status y submit_private_review: comprueban negocio, gate y token
hash vigente. No se amplía SELECT/INSERT directo ni se fabrica identidad Auth.
Auditoría pública usa actor_type=public y actor_attempt_id real de la capacidad.

La escritura preautoriza, adquiere la raíz exclusiva, revalida gate/capacidad y
bloquea el turno. Exige versión y ends_at <= clock_timestamp, conserva ocupación,
snapshots/versiones del turno y confirma reseña/auditoría atómicamente. El texto
no se copia a auditoría, eventos, URLs o recibos de replay. Las verificaciones
externas de Turnstile ocurren antes del lock.

Replay idéntico con key y autoridad originales devuelve sólo {id,submitted:true}.
Otra intención con la misma key: 409 IDEMPOTENCY_KEY_REUSED. Otro envío para el
turno: 409 REVIEW_ALREADY_SUBMITTED. Revocación/expiración/rotación de autoridad
impiden recuperar resultados antiguos. La unicidad no depende de ledgers purgables.
No se añade scheduler, borrado automático ni edición/eliminación de reseñas.

## API y UX

- GET /api/v1/public/{slug}/manage/{id}/review: sólo submitted/can_submit.
- POST en esa ruta: rating/comment, If-Match de turno e Idempotency-Key.
- GET /api/v1/businesses/{businessId}/reviews: bandeja privada keyset, 50 por
  defecto y máximo 200; orden created_at/id descendente y cursor ligado a tenant.
- /app/{businessId}/resenas: estrellas, texto y contexto mínimo, sin notas o contactos
  privados del directorio. Se enlaza sólo para administradores.

El cliente reutiliza cookie HttpOnly/SameSite, origen/CSRF, cuotas persistentes y
desafío purpose=review ligado a nonce/recurso. React muestra el comentario como
texto escapado. Un error de red conserva la intención para reintentar sin duplicar.
No se modifica el contrato estricto de public_read: la reseña es un subrecurso.
Las lecturas públicas no devuelven estrellas, comentarios, listados o promedios.

El token conserva su vencimiento anterior, normalmente inicio + 24 horas; no se
extiende para reseñas y debe seguir vigente después del fin. No hay recuperación
por teléfono/email ni nuevos secretos. La reseña permanece en administración una
vez vencido el enlace. No se agrega una condición de asistencia o estado terminal.

## Archivos y validación

Migración y private_reviews.test.sql; src/modules/reviews; rutas/pantalla/listado
administrativos; formulario en gestión pública; extensión del purpose de desafío
y errores allowlisted; scripts/lib/private-review-{fixture,concurrency,browser}.mjs;
tests/unit/private-reviews.test.ts e inventarios explícitos de RPC/definers.

Los primeros intentos detectaron falta de
visibilidad pgTAP para el rol del fixture y una referencia incompleta al actor
público de auditoría. Se corrigió el fixture y se añadió actor_attempt_id real,
sin relajar constraints o grants del runtime. La ejecución final descartable pasó:
672 comprobaciones pgTAP, incluidas 37 de reseñas, y 71 escenarios con conexiones
independientes, incluidos cuatro nuevos de reseñas. Regresión SQL/HTTP/E2E de
S1/S2, catálogo, clientes, horarios propios, agenda, asistencia y portal: PASS.
Se comprobó respuesta perdida después del commit y replay con una sola reseña
y auditoría; vencimiento de autoridad y cierre del gate durante espera; bandeja
privada, comentario escapado y ausencia de desbordamiento móvil. Se inspeccionaron
las capturas móviles de cliente y administración con fixtures sintéticos.

Lint, typecheck, format check y build Next 16.4.6: PASS. Unit tests: 311 en 31
archivos, PASS. Smoke de landing: dos casos desktop/móvil, PASS, conservando
marcadores de protección fuera de test-results/playwright. Auth.spec.ts no se
ejecuta contra el entorno del propietario: login, MFA, roles e invitaciones se
comprueban en el harness descartable. Evidencia nueva en
.private/verification/private-reviews-isolated.log y registros de checks separados.

La reinstalación reproducible npm ci pasó con los parches compatibles documentados
en OWN_SCHEDULES_IMPLEMENTATION_REPORT.md. Audit final: siete entradas moderadas
de desarrollo, cero altas/críticas; omit-dev: cero vulnerabilidades. No se declara
ausencia de avisos en todo el árbol de desarrollo.

## Límites

Sólo fixtures sintéticos y contenedores descartables. Evidencia nueva en
.private/verification, capturas en test-results/private-reviews y salida de
Playwright exclusiva. No se afirma recuperación de credenciales o evidencia
histórica perdida: LOCAL_TEST_ARTIFACT_INCIDENT.md sigue vigente para ese asunto.

Antes de datos reales: aviso de privacidad para esta finalidad, retención y
operación de derechos con revisión correspondiente; no equivale a consentimiento
de marketing. Siguen pendientes staging/Turnstile/custodia y apertura autorizada.
Sin commit, push, despliegue, cambios del propietario, MFA, GAS o producción.
