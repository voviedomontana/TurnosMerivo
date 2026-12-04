# Activación controlada de staging

Fecha: 2026-11-03. **Supabase migrado y verificado; Vercel Preview READY protegido,
con pruebas sintéticas administrativas y de turnos internos. Circuito público
pendiente de configuración y pruebas específicas, con escritura cerrada.**
No está habilitado el piloto ni se autorizan reservas reales.

## 1. Publicación e integridad

- Repositorio: [voviedomontana/TurnosMerivo](https://github.com/voviedomontana/TurnosMerivo).
- Rama: [codex/staging-readiness](https://github.com/voviedomontana/TurnosMerivo/tree/codex/staging-readiness).
- Commit publicado: `bfdc368ea63b8bcaa3cf2fbbe63cbe4744f89fd2`.
- Base anterior: `9d7d7dcb219bba89bcbb10249407d551fbefed8a`.
- Nueve archivos de reconciliación publicados y comprobados contra el remoto;
  árbol de 309 archivos. Este informe posterior permanece local, sin commit.
- `main` local/remoto conserva `7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3`.
- Sin force push, merge, PR, integración de hosting ni cambios funcionales nuevos.

Archivos de aquel commit: AGENTS.md, docs/CHANGELOG.md,
docs/PUBLIC_PILOT_RUNBOOK.md, docs/STAGING_PROVISIONING_REPORT.md,
docs/STAGING_DATA_API_CONTRACT.md, docs/STAGING_DATA_API_RECONCILIATION_REPORT.md,
scripts/lib/data-api-contract.mjs, scripts/test-s2-security-isolated.mjs y
tests/unit/data-api-contract.test.ts.

El control previo incluyó patrones de credenciales, alta entropía, datos personales,
artefactos privados y metadatos de imágenes: cero hallazgos sin clasificar. No
constituye garantía absoluta de ausencia de secretos. Las evidencias del operador
están ignoradas en test-results/publication-audit/ y test-results/staging-activation/.
No se agregó ningún archivo ignorado a Git.

Las 18 migraciones se comprobaron nuevamente idénticas byte por byte al commit
publicado antes de ejecutarlas. config.toml conserva public+api y autoexposición
false. No se editó ninguna fuente SQL ni se creó una migración nueva.

## 2. Destino y preflight real

| Propiedad                        | Resultado verificado              |
| -------------------------------- | --------------------------------- |
| Proyecto                         | merivo-turnos-staging             |
| Referencia                       | kuqtskhtsvpluhalxiav              |
| Organización                     | Merivo FREE, fmcxbhqrzyunytkumxtd |
| Región / compute                 | us-east-1 / Nano                  |
| Estado                           | ACTIVE_HEALTHY                    |
| PostgreSQL                       | 17.11, server_version_num 170011  |
| Base / operador de mantenimiento | postgres / postgres               |

Verificado primero en dashboard y luego por el conector Supabase y conexión
PostgreSQL privada. El rótulo main PRODUCTION del proveedor no autoriza producción.
No se consultaron otros proyectos para descubrir el destino.

Antes de migrar: cero relaciones de aplicación, sin historial de migraciones ni
rol app_server; cero usuarios, sesiones, factores MFA, buckets y objetos. Sólo se
leyeron metadatos y contadores, nunca datos personales ni credenciales de tablas.
pgcrypto en extensions; citext, pgcrypto y btree_gist disponibles. El operador tenía
CREATE, CREATEROLE y permiso de trigger sobre auth.users.

El conector se instaló durante la tarea. Su acceso administrativo no se confundió
con una sesión del runtime: se probaron separadamente los poolers.

## 3. TLS y procedimiento aplicado

- Pooler compartido: aws-0-us-east-1.pooler.supabase.com.
- Puerto 6543: autenticación y transacción READ ONLY correctas, prepare:false.
- Puerto 5432: autenticación y transacción READ ONLY correctas; usado por el CLI
  para conservar afinidad de sesión durante su coordinación de migraciones.
- TLS 1.3 y validación estricta de cadena/hostname: PASS.

El primer handshake sin CA explícita falló con SELF_SIGNED_CERT_IN_CHAIN. Se
obtuvo la CA pública desde Download certificate del dashboard autorizado y se
repitió con rejectUnauthorized:true. No hubo bypass ni confianza global. El panel
mostraba SSL enforcement desactivado: exigir TLS en el cliente no demuestra rechazo
servidor de conexiones sin TLS. Evaluar ese endurecimiento antes del piloto.

El usuario completó privadamente la contraseña del staging. Se consumió dentro de
los procesos, sin imprimirla ni guardarla en evidencias. El archivo de ingreso está
ignorado por Git; no es un almacén cifrado y requiere custodia local del usuario.
No se copiaron valores de .env.local al staging ni se usaron credenciales del
propietario en conexiones. Los operadores de migración no cargaron ese archivo.

Se revisó la documentación oficial mediante el skill Supabase y se descargó su
changelog. No se cambiaron dependencias. La consulta inicial de ayuda del CLI fue
bloqueada por su archivo de telemetría fuera del sandbox; funcionó al ejecutarla
con permisos ampliados. No fue un rechazo de revisión automática.

El CLI se ejecutó desde una copia aislada de config.toml, la plantilla invite.html
que exige su parser y las 18 fuentes SQL. No se enviaron correos ni se configuró
Auth por copiar esa plantilla. Se corrigieron dos problemas del procedimiento
antes de aplicar: faltaba copiar dicha plantilla y --db-url no consumía la
contraseña desde SUPABASE_DB_PASSWORD. También se corrigió una comparación local
de saltos de línea; la comprobación final fue de bytes exactos. Estos intentos
previos no aplicaron migraciones.

Dry-run: PASS, exactamente 18 fuentes esperadas, ninguna adicional. Aplicación:
CLI exit 0 con --skip-vault, sin seeds, roles.sql, reset ni link del repositorio a
otro destino. Sólo se usó el URL del proyecto autorizado, con TLS estricto.

Referencia: [Supabase: certificados SSL](https://supabase.com/docs/guides/platform/ssl-enforcement).

## 4. Migraciones aplicadas y verificadas

El historial remoto se consultó después y coincide en versión y nombre con:

```text
20261031231242_init_tenancy.sql
20261031231400_allow_maintenance_server_role.sql
20261031232111_restrict_future_function_execute.sql
20261101000100_auth_memberships.sql
20261101000200_invitation_lifecycle.sql
20261101000300_restrict_private_business_reads.sql
20261101000400_identify_last_owner_error.sql
20261101000500_reauthorize_membership_operations.sql
20261101000600_correlate_membership_requests.sql
20261101000700_paginate_business_members.sql
20261101000800_expire_membership_replays.sql
20261101000900_create_professional_service_catalog.sql
20261101001000_create_customer_directory.sql
20261102000100_create_scheduling.sql
20261102000200_internal_appointments.sql
20261102000300_public_catalog.sql
20261102000400_public_booking.sql
20261102000500_public_staging_gate.sql
```

Verificación alojada de sólo lectura: **216 comprobaciones PASS**.

- Historial de 18 versiones/nombres exactos.
- 33 tablas, inventario igual al de las fuentes; todas con RLS y FORCE RLS.
- 83 funciones presentes; definers con search_path vacío y EXECUTE PUBLIC revocado.
- 208 constraints validados, incluidos 59 FK y un EXCLUDE de ocupación.
- 79 índices válidos y preparados.
- app_server conserva NOLOGIN, sin privilegios elevados ni permisos sobre tablas.
- A-08: authenticated no tiene SELECT de businesses/settings; RPC privada tiene
  grant de sesión y no anónimo.
- Denegaciones reales de SELECT de settings bajo anon/authenticated, SELECT de
  customers bajo app_server y RPC privada bajo anon, en transacciones READ ONLY.
- Gate de escritura pública false; cero usuarios, sesiones, MFA y negocios al
  terminar esta verificación inicial, antes de crear los fixtures de la sección 6.

No equivalen a probar login/MFA HTTP, autorización multi-tenant con fixtures,
concurrencia de reservas o runtime Vercel; esas pruebas siguen pendientes.

Advisor de seguridad: sin ERROR/WARN; un aviso INFO agrupado con 26 tablas RLS sin
políticas. Coincide con las tablas de acceso denegado por defecto y capacidades
explícitas del modelo. No se agregaron políticas permisivas para silenciarlo.
[Referencia del aviso](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

## 5. Data API guardada y HTTP

| Ajuste                              | Actual guardado y verificado |
| ----------------------------------- | ---------------------------- |
| Data API                            | Habilitada                   |
| Exposed schemas                     | Exactamente public, api      |
| Automatically expose new tables     | Desactivado                  |
| Extra search path                   | public, extensions           |
| app / app_internal / graphql_public | Excluidos                    |

El usuario confirmó expresamente guardar public y api. Se pulsó Save en el único
staging autorizado y se verificó el resultado. No se alteraron grants, tablas,
funciones, autoexposición o search path para resolver la exposición.

La consulta limitada de overrides pgrst.db_schemas y pgrst.db_extra_search_path en
pg_db_role_setting no devolvió filas. No sustituye los ajustes del servicio.

HTTP alojado ejecutado con publishable key, sin sesión ni datos personales:

1. Auth /health: 200 por HTTPS.
2. Perfil api antes de guardar: 406/PGRST106; baseline histórico de esta tarea.

Después de guardar, **16 comprobaciones HTTP nuevas PASS**:

- GET/Accept-Profile y POST/Content-Profile contra app, app_internal, auth, storage,
  extensions y graphql_public: doce rechazos 406/PGRST106.
- api.me anónimo: 401/42501. El perfil api ya es reconocido y no autoriza sesión.
- SELECT anónimo de business_settings bajo public: 401/42501.
- public_staging_ready bajo public: 404/PGRST202, sin alias de la capacidad privada.
- Auth /health por HTTPS con publishable key: 200.

Contrato de exposición y rechazos anónimos verificados. Las pruebas con sesión
válida, MFA y tenants sintéticos todavía no se ejecutaron; no se las incluye en
esas dieciséis comprobaciones. Evidencia ignorada: http-data-api.json y
data-api-saved.jpg bajo test-results/staging-activation/.

## 6. Vercel operativo; circuito público todavía cerrado

### Configuración y destino efectivos

- Equipo MerivoGroup Hobby, slug merivo-group,
  ID team_AREBO7woHsSbr8vJ9JARXdWf.
- Proyecto [merivo-turnos-staging](https://vercel.com/merivo-group/merivo-turnos-staging),
  ID prj_mXJlbJZQjxMi1cMaBC17AeCMhZ6Y. Un solo proyecto; el nombre temporal de su
  creación vacía se reemplazó inmediatamente por el autorizado.
- Repositorio conectado exclusivamente: voviedomontana/TurnosMerivo.
- Rama codex/staging-readiness y commit bfdc368ea63b8bcaa3cf2fbbe63cbe4744f89fd2.
- Framework Next.js, Node 24.x, npm ci, npm run build, raíz del repositorio.
- Vercel Authentication / Standard Protection activo. Password Protection y
  Trusted IPs desactivados; no se contrataron addons. Sin bypass secrets,
  shareable links ni excepciones nuevas.
- Auto-Assign Custom Production Domains desactivado. No promoción ni asignación
  de dominios productivos durante esta tarea.
- Tres variables de configuración, sólo Preview: NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY y SUPABASE_PROJECT_REF del staging.
  Metadata API verificada sin descifrar valores: los tres targets son preview;
  hiddenProductionEnvCount=0. No se cargaron postgres, Auth Admin o secretos de
  reservas en Vercel. La clave Auth Admin del harness quedó sólo en archivo privado.

El usuario inició sesión en GitHub. Después aprobó expresamente la instalación de
la app oficial Vercel con Only select repositories y únicamente TurnosMerivo.
Permisos mostrados: lectura de Actions/metadatos y lectura/escritura de
administración, checks, código, estados, deployments, issues, PR, hooks y workflows
sobre el repositorio elegido. Instalación confirmada: 178076305. No se modificó la
instalación Merivo-group/Ecommerce ni se seleccionó All repositories.

El conector Vercel se agregó posteriormente. Su primera consulta devolvió 403 por
falta de consentimiento del equipo. El usuario completó la autorización específica
para merivo-group; se reutilizó la conexión y el API confirmó accountId y projectId
correctos. No se solicitó acceso a otros equipos para evitar el error.

### Intento cancelado y resolución

El formulario del dashboard confirmó Preview y Create Preview Deployment, pero la
solicitud quedó clasificada Production/Staged. El
[registro BJve2sjRSRD8pfxR6bLdyMfF8DFa](https://vercel.com/merivo-group/merivo-turnos-staging/BJve2sjRSRD8pfxR6bLdyMfF8DFa)
quedó CANCELED en un segundo por Ignored Build Step. No se promovió ni sirvió una
aplicación. Se conservó ese registro y se detuvo el formulario; no se debilitó el
control para forzar éxito.

Regla conservada durante ambas solicitudes:

```sh
test "$VERCEL_ENV:$VERCEL_GIT_COMMIT_REF" != "preview:codex/staging-readiness"
```

Exit 1 permite sólo Preview de la rama autorizada; exit 0 omite Production, main,
otras ramas y variables ausentes. Seis casos Bash locales PASS. El primer intento
local no pudo iniciar Bash dentro del sandbox; funcionó con el ejecutable de Git
instalado y ejecución ampliada. La cancelación alojada confirmó el rechazo de
Production. No se cambió esta regla para el segundo deployment.

La documentación del conector/API establece Preview cuando se omite target. Se
usó create_deployment con equipo/proyecto explícitos, gitSource GitHub con repoId,
ref y SHA exactos, sin target production, redeploy heredado, force o promoción.
[Contrato documentado de create_deployment](https://vercel.com/docs/agent-resources/vercel-mcp/tools/deployments).

Resultado verificado por API:

| Campo                             | Resultado                                                       |
| --------------------------------- | --------------------------------------------------------------- |
| Deployment                        | dpl_Fj6MxDN5Kw1GoLLfmqjigFw8MxRg                                |
| Target                            | Preview; target null en el API                                  |
| Estado                            | READY                                                           |
| URL                               | https://merivo-turnos-staging-ewjvg29jf-merivo-group.vercel.app |
| Rama / commit                     | codex/staging-readiness / bfdc368                               |
| Duración entre buildingAt y ready | 138 segundos                                                    |
| Framework / Node                  | Next.js / 24.x                                                  |

El listado final mostró dos registros: este Preview READY y el intento Production
CANCELED. Ningún Production READY. La regla pasó y el log confirmó npm ci, el build
de Next.js y Build Completed; no se tomó una notificación de creación como éxito.
El manifest recibió el ID y el origen único realmente comprobados. Un futuro
redeploy que cambie de origen requiere revisar ese pin y las políticas de origen;
no se asumió que un dominio cancelado era un Preview funcional.

### Pruebas alojadas nuevas

- Edge anónimo del dominio cancelado: tres GET con 302 a autenticación Vercel.
- Edge anónimo del Preview READY: tres GET (/, /login y API pública) con 302 a
  vercel.com; sin cookies, tokens o seguimiento de redirecciones.
- Sesión autorizada de Vercel: el navegador abrió la app real sin crear share links,
  bypass secrets o nuevas reglas Trusted Sources.
- Auth Admin: el usuario guardó la clave del staging en un archivo ignorado. El
  harness validó el destino vacío y creó cuatro cuentas sintéticas confirmadas con
  createUser, sin enviar correos. La clave sólo se usó en Auth Admin.
- Dos negocios sintéticos separados, perfiles, clientes, profesionales, servicios
  y jornadas ficticias. El privilegio de mantenimiento se usó únicamente para
  preparar/verificar fixtures; las operaciones de negocio se ejercitaron con JWT
  reales de cada actor, PostgREST y MFA real.
- **41 comprobaciones HTTP PASS:** password login de cuatro actores, contraseña
  incorrecta, selector, denegación anterior a MFA, inscripción/challenge/verificación
  TOTP de owner/admin/otro owner, proyección privada autorizada, A-08, catálogo,
  clientes, horarios, agenda y aislamiento entre tenants. El primer harness esperaba
  403 entre tenants; el contrato y la regresión existente exigen 404. Se corrigió
  sólo esa expectativa y continuó con los mismos fixtures, sin cambiar la app.
- **25 comprobaciones de turnos internos PASS:** dos solicitudes HTTPS concurrentes
  al mismo slot producen un éxito y un conflicto; rollback de reserva, ocupación,
  evento, outbox, auditoría y ledger del perdedor; replay autorizado sin duplicados;
  key con otra intención rechazada; reprogramación contra cancelación con una sola
  mutación y 412 para la versión obsoleta; snapshots conservados; acceso ajeno 404.
  Son solicitudes HTTP concurrentes con sesiones de actores distintos; no se
  instrumentaron PIDs PostgreSQL para afirmar una prueba de conexiones directas.
- E2E mediante navegador: login del owner sintético, MFA, selector y negocio;
  servicios, clientes, horarios y agenda cargaron los fixtures. Se creó un servicio
  sintético desde la UI y se verificó respuesta renderizada. **Cuatro comprobaciones
  SQL PASS** probaron una única fila con precio/duración correctos, una auditoría
  correlacionada y un ledger: navegador → Server Action → RPC → DB → UI.
- Logout sintético y rechazo posterior de la ruta privada, redirigida a /login.
  No se usó ni cerró una sesión del propietario local.
- API pública consultada desde el navegador autorizado: respuesta segura 503
  UNAVAILABLE con request_id; no expone PostgreSQL ni credenciales. No equivale a
  una prueba del circuito público habilitado.

Estado final de fixtures, comprobado por SQL de sólo lectura: cuatro usuarios
sintéticos y tres factores verificados; cero turnos sintéticos confirmados y cero
ocupaciones activas. Las reservas de prueba se cancelaron por la RPC autorizada,
conservando historial/auditoría. No se borraron registros para simular rollback.
Ambos negocios tienen public_booking_enabled=false, el gate SQL retorna false y
app_server conserva NOLOGIN. Los fixtures están identificados en un manifest
privado; no son las cuentas o los datos del propietario.

### Logs y dependencias

Se revisó una muestra de 100 eventos de build: cero coincidencias de claves Secret,
JWT completos, claves privadas o URLs PostgreSQL con contraseña. No es una revisión
exhaustiva de todos los logs del proveedor. La consulta de runtime del Preview en
una ventana de 30 minutos devolvió No logs found; no se transforma ese resultado
en una garantía de ausencia absoluta de errores o filtraciones.

El build informó 17 hallazgos moderados. Se ejecutaron npm audit --json y npm audit
--omit=dev --json, sin installs/fixes ni cambios de package.json/package-lock.json.
Resultado: 17 moderados en el árbol completo y cero hallazgos en el árbol sin dev.
Los hallazgos afectan la cadena ESLint/TypeScript ESLint y minimatch; son entradas
propagadas del grafo, no 17 vulnerabilidades independientes de la app. El advisory
principal verificado es
[GHSA-g3hv-75wg-m249 / CVE-2026-118764](https://github.com/advisories/GHSA-g3hv-75wg-m249),
consumo excesivo por patrones glob. Se requiere un lote separado y revisado para
actualizar herramientas compatibles. No se ejecutó audit fix --force ni se
aceptaron las degradaciones mayores propuestas automáticamente por npm.
También se observaron warnings de cache-dir y deprecación de ESLint; sin parches
fuera del alcance autorizado.

### Límites y siguiente preparación pública

La infraestructura administrativa está operativa como Preview protegido; **el
circuito público no está habilitado ni completamente probado en hosting**.
Pendientes que bloquean exclusivamente esa unidad:

1. Provisionar la conexión privada app_server, conservando su rol sin tablas y
   sin privilegios elevados. Nunca colocar postgres/service_role en su lugar.
2. Demostrar TLS Vercel → pooler. El preflight Node necesitó CA oficial; el getter
   actual sólo admite rejectUnauthorized:true y no recibe CA explícita. Antes de
   activar el backend hay que comprobar la confianza real del runtime o incorporar
   configuración de CA revisada. No usar rejectUnauthorized:false, NODE_TLS_REJECT_UNAUTHORIZED=0
   ni parámetros arbitrarios de URL. No se afirma un fallo remoto no probado.
3. Configurar Turnstile real y origen/red fiables exclusivamente de staging;
   probar desafío del proveedor, rechazo, cuotas persistentes y fail-closed.
   No usar llaves dummy ni modo discardable en Vercel.
4. Provisionar keyring AES-GCM y claves independientes, con recuperación fuera del
   runtime y prueba de custodia/rotación/restauración. Ninguna clave en PostgreSQL,
   Git, URLs o logs. No desplegar la clave de recuperación junto a la aplicación.
5. Abrir un gate de pruebas acotado sólo después de esos controles y probar el
   circuito público sintético, replay cifrado, tokens, cancelación/reprogramación,
   carreras público/interno y errores. Mantener usuarios reales fuera del alcance.
6. Resolver el respaldo/restauración de staging y revisar privacidad/retención antes
   de captar datos reales. La apertura real requiere autorización separada.

Propuesta operativa para revisión si hace falta una CA explícita: parámetro de
servidor DATABASE_SSL_CA con PEM de CA pública, validación de formato/tamaño y
rechazo de material de clave privada; ssl:{ca,rejectUnauthorized:true}. Mantener
la conducta existente cuando no se configure y no cambiar roles/grants/URL.
Archivos candidatos: getter/config de DB, .env.example y tests unitarios pertinentes.
No requiere migración ni funcionalidad de negocio nueva. **No se implementó ni
publicó ese cambio**: la autorización del commit anterior se limitó a reconciliar
Data API. Un nuevo diff/commit/push sólo de compatibilidad TLS requiere aprobación
específica antes de publicarlo. Tampoco se creó un recurso Turnstile externo.

### Validaciones de publicación y artefactos

Validaciones finales ejecutadas nuevamente en esta continuación: npm run lint,
npm run format:check global, npm run typecheck y npm run test PASS; 265 tests / 27 archivos reales de esa nueva
ejecución. También pasaron antes los siete tests acotados de staging-preflight y
data-api-contract. Build remoto READY es una validación nueva del mismo commit,
con sólo variables de staging.

Se ejecutó nuevamente npm run build local con las variables de Supabase/conexión
privada/reservas explícitamente vacías en el proceso, anulando las de .env.local
sin editarlo. Next informó ese archivo en su carga habitual de configuración;
no se imprimieron valores ni se conectó al propietario. El primer intento falló
por EPERM del sandbox al crear .next/types; la repetición con ejecución ampliada
pasó compilación, TypeScript y generación. Evidencia separada de ambos intentos.
Esto comprueba además que el build conserva su funcionamiento sin Supabase activo.

El preflight offline actualizado sigue BLOCKED, readyForBookings=false y
contactedServices=false: reconoce el origen HTTPS, pero faltan configuración de
modo/origen/credenciales declaradas para reservas. No se cargó el entorno del
propietario para hacerlo pasar. Sin invocar comandos db contra su instancia.

No se repitió toda la suite pgTAP/E2E local descartable histórica; los escenarios
alojados anteriores no la sustituyen. Archivos publicables locales: este informe y
STAGING_TARGET_PENDING.json con ID/origen reales. Scripts, claves, tokens, MFA y
credenciales de fixtures, auditorías npm y capturas permanecen ignorados. Ninguna
captura contiene QR/secretos de MFA; sólo pantallas con datos sintéticos.
Sin commit/push adicional, merge, PR, nuevas migraciones o cambios funcionales.

## 7. Recuperación y gates

Overview no mostraba backups y no se afirma una copia restaurable inexistente.
El preflight documentó una base sin datos de usuario; no se copió Auth ni Storage.
Las fuentes permiten reconstruir el esquema, pero no recuperan futuros datos.
Las migraciones no tienen down scripts: no improvisar reset ni inversas destructivas.

El CLI aplicó las 18 fuentes y el historial está consistente. Ante un fallo futuro,
cerrar primero el gate y el acceso al hosting, preservar evidencia sin secretos y
evaluar restauración sólo del proyecto autorizado. No se concede permiso implícito
para borrar el proyecto ni resetearlo. No se necesita merge o modificación de main.

Antes de reservas reales: cerrar pruebas alojadas completas, protección de acceso,
antiabuso y origen de red fiables, custodia/rotación/recuperación de claves,
respaldo/restauración probados, monitoreo/soporte y revisión de privacidad/retención.
La apertura requiere autorización separada.

No se operó sobre Ecosistema Merivo, la base local del propietario o Google Apps
Script. No se copiaron cuentas, sesiones, MFA o datos personales. Sin emails reales,
reservas reales o funcionalidades nuevas. La solicitud clasificada Production/Staged
por el proveedor quedó cancelada antes de construir/publicar la aplicación.

## 8. Continuación posterior: preparación TLS local

Tras este cierre y el pedido de continuar, se implementó localmente el soporte
opcional de CA descrito en la propuesta anterior. Alcance, pruebas nuevas y
limitaciones en [STAGING_TLS_PREPARATION_REPORT.md](STAGING_TLS_PREPARATION_REPORT.md).
Esto no modifica el commit del Preview anterior ni demuestra conexión Vercel →
pooler. Sin publicación adicional ni apertura del gate público. El usuario confirmó
que falta crear cuenta y widget Cloudflare; pasos en STAGING_TURNSTILE_SETUP.md.
