# Activación del esquema MVP en staging — 2026-12-04

## Autorización y resultado

El usuario respondió «autorizo» a la solicitud explícita de aplicar exclusivamente
las tres migraciones de asistencia, horarios propios y reseñas en Supabase staging
kuqtskhtsvpluhalxiav, conservando datos/MFA y reservas públicas cerradas. Esta
autorización reemplaza la prohibición previa sólo para ese destino y esas fuentes.

Resultado: APPLIED. El historial remoto pasó de 18 a 21 versiones, comprobado por
una lectura independiente posterior mediante el conector de Supabase.

| Versión        | Nombre                      |
| -------------- | --------------------------- |
| 20261203205459 | appointment_attendance      |
| 20261203223518 | own_staff_schedules         |
| 20261203225229 | private_appointment_reviews |

Las fuentes históricas y las tres fuentes aprobadas se conservaron intactas. Se
verificaron sus SHA-256 contra el inventario privado anterior. No se modificó la
base local del propietario, Ecosistema Merivo, usuarios, MFA, invitaciones, GAS,
main o el deployment de Vercel. No hubo commit, push ni publicación del frontend.

## Respaldo y procedimiento

Se reutilizó el respaldo previo cifrado DPAPI, con hash/inventario/decodificación
comprobados y restauración real exitosa en un contenedor descartable sin red ni
puertos. El contenedor se retiró. Alcance y límites del respaldo en
STAGING_RESUMPTION_REPORT.md; no equivale a recuperación independiente del equipo.

Conexión al pooler de sesión pinado al proyecto, como operador de migraciones;
cadena y hostname TLS verificados con CA oficial, sin desactivar validación.
No se utilizó la credencial administrativa de base como conexión del runtime.

El aplicador privado exigió las 18 versiones exactas, app_server sin LOGIN y gate
cerrado. Aplicó las tres fuentes y sus registros de historial en una transacción
única, manteniendo las versiones originales. Cada registro conserva la fuente
íntegra como un elemento del array statements. No se usó un generador remoto que
asignara timestamps diferentes ni se alteraron entradas anteriores.

Hubo dos intentos fallidos por el mismo error del auxiliar: sql.array fue retirado
en postgres v4. Ambos revirtieron la transacción; se comprobó que persistían 18
versiones y no existían las tablas nuevas. Se identificó la causa en el cliente
instalado y se corrigió sólo el auxiliar ignorado para pasar el array directamente
con cast text[]. El intento posterior confirmó las tres migraciones atómicamente.
No se cambió el SQL aprobado ni una restricción para hacer pasar la activación.

## Validaciones nuevas sobre staging

- Fingerprints de filas por tabla antes/después, dentro de la transacción: datos
  existentes idénticos en auth, public, app, app_internal y storage. Evidencia de
  hashes/conteos privada; no se imprimieron filas, credenciales o tokens.
- Se preservaron los cuatro usuarios sintéticos, tres factores MFA y cuatro
  membresías. No se crearon fixtures nuevos ni se rotaron sesiones o factores.
- Cuatro tablas nuevas vacías: app.appointment_attendance, attendance_events,
  attendance_requests y appointment_reviews. RLS y FORCE RLS activos; sin acceso
  directo SELECT/INSERT/UPDATE/DELETE/TRUNCATE para anon, authenticated, app_server
  o service_role. Verificado también por lectura independiente tras el commit.
- Funciones administrativas nuevas y de horarios: EXECUTE authenticated, denegado
  para anon/app_server. Helpers de horarios privados sin EXECUTE para el runtime.
- Capacidades privadas de reseñas: sólo app_server entre los roles de runtime;
  requieren las comprobaciones de token/gate implementadas. Sin grants de tablas.
- Las diez funciones examinadas conservan SECURITY DEFINER y search_path vacío.
- app_server permanece NOLOGIN y el gate público cerrado. No se habilitó el modo
  descartable en una base alojada ni se extendió una ventana de apertura.
- Historial remoto completo: 21 versiones esperadas. Archivos históricos sin diff.
- Format check de los documentos cambiados y git diff --check: PASS.

No se ejecutaron fixtures ni pruebas de escritura de negocio contra staging en
esta activación. No se repitieron lint/typecheck/unit/build ni la suite completa
descartable: no hubo cambios funcionales de código/SQL. Los 311 tests unitarios,
672 pgTAP y 71 escenarios concurrentes del informe de reseñas son validaciones
anteriores, no cifras nuevas de esta activación. E2E alojado del frontend nuevo
sigue pendiente de publicación y configuración; no se declara probado aquí.

## Evidencia y continuidad

Auxiliar, inventario, respaldo y migration-activation-result.json permanecen en
.private/staging-activation, ignorado por Git y separado de la salida de Playwright.
No se leyeron ni copiaron secretos de .env.local. La Secret API key seguía pendiente
de corrección porque el archivo recibido contenía una clave publishable; eso no
se usó para autorizar estas migraciones.

Siguiente trabajo: recuperar/verificar esa Secret key por el canal privado,
completar cuenta/widget Turnstile, custodiar claves operativas y provisionar la
conexión app_server restringida. Antes de publicar el frontend: revisión completa
de candidatos, secretos/privacidad y validaciones de release; sólo Preview y rama
autorizados. Las reservas reales continúan fuera de esta activación.

## Verificación posterior de la credencial — 2026-12-04

El usuario corrigió y guardó auth-admin-key.txt. Nueva comprobación: formato
sb_secret válido y Auth Admin de staging respondió HTTP 200 a una lectura limitada.
El cuerpo no se imprimió ni conservó; no se alteraron usuarios, factores o sesiones.
Se repitió la conexión PostgreSQL con TLS verificado y transacción de sólo lectura:
PASS. Ambas credenciales operativas de ingreso están verificadas para el staging.
Permanecen en .private/staging-activation, ignorado por Git; no se instalaron en
Vercel ni se habilitó el circuito público por esta comprobación. Turnstile y los
demás gates operativos anteriores siguen pendientes.
