# Conexión restringida app_server — 2026-12-04

## Resultado

El usuario pidió «conectalo» tras preparar la custodia externa y las variables de
Preview. Se provisionó únicamente el rol técnico existente app_server en Supabase
staging kuqtskhtsvpluhalxiav y se configuró su conexión en Vercel Preview para la
rama codex/staging-readiness. No se publicó ni desplegó código.

Estado: CONNECTED_AND_CONFIGURED. Se verificó autenticación real desde el entorno
del agente al pooler transaccional 6543, identidad app_server y TLS con cadena y
hostname verificados. Esto todavía no demuestra una conexión originada en Vercel:
se requiere deployment actualizado y prueba alojada posterior.

## Cambios mínimos

- Rol app_server: LOGIN habilitado y contraseña exclusiva CSPRNG de 32 bytes,
  almacenada en PostgreSQL como verificador SCRAM-SHA-256. No se reutilizaron claves
  del propietario, postgres, Auth Admin o Turnstile.
- Conserva NOSUPERUSER, NOBYPASSRLS, NOCREATEDB, NOCREATEROLE, NOINHERIT, límite de
  cinco conexiones y configuración previa. Sin membresías ni nuevos grants.
- Cero permisos directos de tablas de auth/public/app/api/app_internal/storage,
  comprobado antes y después. Se reutilizan las capacidades privadas ya aprobadas.
- DATABASE_URL_APP_SERVER: Secret (sensitive), sólo Preview/rama indicada.
- DATABASE_SSL_CA: certificado público Config (encrypted), mismo alcance.
- No se cargó la URL administrativa de postgres o una clave Auth como conexión de
  la aplicación; no se cambiaron usuarios humanos, contraseñas o factores MFA.

El pooler y el username quedan pinados al proyecto. Se conserva prepare:false,
sin parámetros arbitrarios ni bypass de TLS. La credencial se preparó con respaldo
antes de habilitar LOGIN; el auxiliar rechaza archivos existentes para evitar
rotaciones o sobrescrituras silenciosas.

La provisión comprobó el modo de logging del servidor y parámetros de error; pasó
el verificador mediante parámetro a una variable local de la transacción. El DO
de ALTER ROLE no contiene contraseña/verificador literal y enmascara excepciones
antes de propagarlas. No se alteró configuración global de logging ni se guardó
una función privilegiada nueva para configurar contraseñas.

## Respaldo y pruebas nuevas

La conexión local se protege con DPAPI CurrentUser en el destino ignorado
.private/staging-activation/app-server-connection.dpapi. Otro respaldo AES-GCM
queda en la subcarpeta externa respaldos/app-server-connection.encrypted.json,
con nonce nuevo y AAD ligado al proyecto. No se escribió la URL en texto plano.
La clave de recuperación continúa fuera de Vercel y del paquete de runtime.

Resultados reales:

| Comprobación                                                    | Resultado                                     |
| --------------------------------------------------------------- | --------------------------------------------- |
| Autenticación real como app_server sobre TLS estricto           | PASS                                          |
| Identidad de rol/base y lectura del gate privado                | PASS, gate false                              |
| Lectura directa de businesses, auth.users y appointment_reviews | Tres denegaciones 42501 esperadas             |
| Inspección independiente posterior del rol                      | LOGIN, sin privilegios elevados ni membresías |
| Permisos directos sobre tablas                                  | Cero                                          |
| Historial remoto de migraciones                                 | 21, sin cambios en este bloque                |
| Restauración del respaldo externo de conexión                   | PASS, coincide exactamente con paquete DPAPI  |
| ACL del respaldo nuevo                                          | Sólo usuario Windows y SYSTEM                 |
| Metadatos independientes de variables Vercel                    | Secret/Config y Preview/rama correctos        |
| Gate público                                                    | Cerrado; modo disposable no habilitado        |

Los intentos de lectura denegados se ejecutaron en transacciones READ ONLY sin
consultar datos personales. No se crearon turnos/fixtures ni se modificaron filas
de negocio para probar esta conexión. No se repitieron suites unitarias/SQL/E2E
anteriores como resultados nuevos; no hubo cambios funcionales de código o SQL.
Format check documental y git diff --check: PASS.

## Límites y continuidad

La custodia continúa en un solo equipo, aunque fuera del repositorio: antes de uso
real se necesita copia privada en otro medio y prueba de recuperación independiente.
Detalles en STAGING_EXTERNAL_KEY_CUSTODY_REPORT.md. No se declara resuelto ese gate.

El Preview previo conserva su código/configuración anterior; las variables nuevas
se usarán al crear otro deployment. Faltan revisión del lote, detección de secretos,
publicación autorizada, build protegido y prueba Vercel → pooler/Turnstile real.
No abrir el gate para compensar un deployment incompleto. Un eventual cierre debe
considerar LOGIN y conexiones existentes; no se ejecutaron revocaciones/terminaciones
de sesiones en esta entrega.

Sin commit/push, deployment, apertura pública, nueva migración, cambios en main,
base local del propietario, Ecosistema Merivo o Google Apps Script. Evidencia sin
valores en app-server-connection-result.json y app-server-backup-verify.json del
directorio privado ignorado.
