# Registro de cambios de especificación

## 2026-12-15 — Biografías, Instagram y «Finalizó»

Pedido del titular. En la página pública el turno se gestiona sólo en la guía de
arriba; debajo cada barbero muestra foto y biografía (texto editable en Negocio →
Equipo). Fotos entregadas por el titular, recortadas y sin metadatos, en
`public/brand/session/team`. La reserva pide Instagram obligatorio en lugar del
email y guarda el usuario limpio en la ficha del cliente.

«Finalizó» cierra un turno asistido y registra la duración real, de llegada a fin;
se puede deshacer y no se ofrece pasadas 12 horas. Migración 29
(`20261215230000_service_finish.sql`) con reversa probada; primero la base y después
la app. Publicación autorizada por el titular el 2026-12-16, junto con el aviso de
privacidad `session-20261216-v2`: nombre, teléfono e Instagram obligatorios. El
aviso sigue sin autorizar marketing. Cambia también el borrador del aviso en
`PUBLIC_PRIVACY_NOTICE_DRAFT.md`.

## 2026-12-15 — Negocio de demostración y enlace por WhatsApp

Pedido del titular para mostrar el producto. Al confirmar una reserva pública, el
cliente puede abrir su propio chat de WhatsApp con el enlace de gestión escrito; la
app no envía mensajes. El negocio de prueba `session-prueba-703f3e93-e81` usa la
identidad visual de Session, con sus datos separados. Sin migraciones ni permisos
nuevos. Los enlaces compartidos de ambos negocios muestran el logo de Session. El
cartel de verificación humana queda centrado y admite reintentos.

## 2026-12-15 — Versión 2 publicada en producción

Autorización expresa del titular, sin respaldo previo por su decisión. Migración 28
(`20261215120000_simple_operations.sql`, SHA-256
`6b2bf5fe0a69f4dd950c2f38122bda0391679f0b6d4a3903300c4d4e833401b4`) aplicada en
`vdcqybdjsmwapvkoghqj` en una transacción: historial de 27 a 28, una sola cuenta en
`platform_admins` con MFA, y turnos, clientes y usuarios sin cambios de cantidad.
Commit `cff1a83` en `codex/production-readiness` por avance directo; deploy
`6b21717cb32afdb3da95cba7` en línea. Builds automáticos detenidos otra vez. Deploy
anterior para volver atrás: `6b1ff79a64dc4fe3102ef8a2` (`0913f27`). El
titular ingresó después y revisó la consola.

## 2026-12-15 — Versión 2: operación simple

Pedido explícito del titular. Consola del Propietario (usuarios, contraseñas,
accesos, autenticador, negocios y página pública) sin mails; calendario con una
columna por barbero y vistas Día, Semana y Lista; asistencia con hora de llegada y
minutos tarde; horarios propuestos por el barbero y aprobados por administración.
Un servicio nuevo se asigna a todo el equipo salvo que se desmarque. Recordatorio por
WhatsApp que abre el chat escrito (sin integración), bloqueo de un rato desde el
mismo toque del calendario y «Sin turno» para agendar en el momento.

Cambios de reglas: sólo el Propietario otorga accesos, y el barbero ya no cambia
su horario sin aprobación (configurable). El autenticador es obligatorio sólo para
el Propietario, por pedido expreso: los administradores entran con email y contraseña. Se retiran las pantallas y endpoints de
invitación, alta y recuperación por mail, agenda y asistencia anteriores, y el
piloto por negocio: todos usan las mismas pantallas.

Migración 28 (`20261215120000_simple_operations.sql`) con reversa probada en
`supabase/rollback/`. Los arneses retiran los recorridos de pantallas eliminadas;
conservan concurrencia, reserva pública, promociones, clientes, avisos, reportes y
reseñas. Sin commit, despliegue ni migración remota. Guía: docs/V2_GUIA.md.

## 2026-12-13 — Experiencia nueva sólo para Session

El tema y la experiencia nueva quedan como piloto de Session. Los demás negocios
conservan las pantallas clásicas y reciben las funciones nuevas (avisos,
reportes, historial, estados de atención y bloqueos) con esa interfaz.

## 2026-12-13 — Logo oficial de Session restaurado

Logo del perfil oficial ampliado 4× con bordes nítidos y fondo transparente,
sin redibujar; se integra con el fondo sin recuadro. El afiche completo deja de
publicarse. Pruebas de marca actualizadas.

## 2026-12-13 — Historial del cliente

La ficha de cliente muestra historial de turnos y resumen (visitas, ausencias,
cancelaciones, gasto estimado con precio congelado, hábitos y próximo turno),
sólo para owner/admin. Migración 27 de lectura (`api.customer_history`), 20
aserciones pgTAP y E2E a 360px. Runbook actualizado. Sin despliegue ni
migración remota.

## 2026-12-13 — Bloqueos propios del barbero

El barber ya podía bloquear y liberar su propio horario; se agregan 10
aserciones pgTAP y E2E que fijan los límites (sin compañeros, sin negocio
entero, sin tapar turnos confirmados) y una etiqueta que aclara que el motivo
sólo lo ve administración. Sin migración nueva.

## 2026-12-13 — Reportes para administración

Nueva sección Reportes para owner/admin: turnos, facturación estimada, ocupación,
ausencias, cancelaciones y reservas online, por día, profesional y servicio.
Migración 26 sólo de lectura (`api.business_report`), sin datos de clientes;
19 aserciones pgTAP y E2E a 360px. Runbook actualizado. Sin despliegue ni
migración remota.

## 2026-12-13 — Estados de atención «En curso» y «Completado»

Migración 25 aditiva sobre la asistencia: inicio y fin de atención sin motivo,
correcciones auditadas como antes; la reserva, la ocupación y los precios no
cambian. Botones y foco del día en asistencia, contadores nuevos, 29 aserciones
pgTAP y E2E. Runbook de despliegue actualizado con la migración 25 y su
advertencia de reversión. Sin despliegue ni migración remota.

## 2026-12-13 — Avisos dentro de la app para el personal

Nueva sección «Avisos» con contador y aviso en pantalla para turnos nuevos,
reprogramados y cancelados de los últimos 30 días. Owner/admin ven el negocio;
barber sólo sus turnos. Sin contactos, notas, motivos ni precios; sin mensajes
externos. Migración nueva `20261213120000_staff_notices.sql` (sin aplicar en
producción). Decisiones del titular: sin WhatsApp y siempre con barbero elegido.

## 2026-12-13 — Session lote 3: vistas del personal

Barra de secciones según rol, vista del día en agenda y asistencia (contadores,
siguiente cliente, marcador «Ahora») y ocupación semanal. Sólo interfaz sobre
datos y permisos vigentes: sin cambios de API, migraciones, commit, push o deploy.

## 2026-12-13 — Session lote 2: inicio tipo app y autogestión

Catálogo público con botones que abren la reserva guiada preseleccionada, panel
de promoción sólo cuando el catálogo informa una activa, y autogestión rediseñada
con cuenta regresiva y archivo de calendario local sin datos de acceso. Sólo
interfaz: sin cambios de API, migraciones, commit, push o deploy.

## 2026-12-13 — Visual del prototipo en Session y relevamiento

Tema Session alineado con el prototipo interactivo (paleta, Inter/Lora autoalojadas,
formas y etiquetas), limitado al perfil Session. Nuevo relevamiento
SESSION_PROTOTYPE_GAP_ANALYSIS.md que clasifica cada función del prototipo en
existente, sólo interfaz, backend con aprobación o contraria a reglas vigentes.
Sin cambios funcionales, migraciones, commit, push o deploy.

## 2026-12-13 — Renovación UX/UI de Session, lote 1 (reserva pública guiada)

Rama local codex/session-ui-refresh. Reserva pública en cuatro pasos (barbero,
servicio, día y hora con semana de disponibilidad real, datos) con resumen
persistente y conflictos que recargan horarios. Mismos endpoints y contratos;
la semana usa days=7, ya admitido por API y motor. Sin migraciones, cambios de
reglas, dependencias, cuentas, gates, commit, push o deploy. Scripts de navegador
actualizados a los nuevos selectores. Informe: SESSION_UI_REFRESH_REPORT.md.

## 2026-12-11 — Continuación de la activación real de Session

Pedido explícito de completar producción en los planes gratuitos. Se retoma el
lote de promociones con preflight remoto, regresión nueva y respaldo cifrado
restaurado en aislado, conservando los gates cerrados. Alcance y resultados actuales
en SESSION_PRODUCTION_ACTIVATION_REPORT.md. No equivale a apertura pública ni a
permisos generales para otras bases, cuentas, servicios pagos o migraciones históricas.

## 2026-12-11 — Promociones implementadas y validadas sólo en descartable

Modelo SERVICE_PROMOTION_PROPOSAL.md aprobado explícitamente. Nueva migración 23,
precio habitual/promocional, ventana por confirmación, cotizaciones revalidadas,
snapshots y replay conservados, UI y pruebas SQL/HTTP/concurrencia/E2E. Las 22 fuentes
históricas permanecen intactas. Sin publicación, despliegue, migración remota o
apertura de reservas; limitación de parsers antiguos y activación coordinada
documentadas en SERVICE_PROMOTION_IMPLEMENTATION_REPORT.md. No cambia alcance,
dependencias, marca, cuentas/MFA o planes gratuitos.

## 2026-12-11 — Propuesta de promociones con ventana temporal

Se registran las reglas confirmadas de precio habitual/promocional, vigencia por
confirmación y ventana del 13/12 de 12:00 a 20:00 en Buenos Aires. Modelo, contratos,
compatibilidad y pruebas propuestos en SERVICE_PROMOTION_PROPOSAL.md; todavía sin
SQL o implementación de promociones. Los cambios operativos de horarios pedidos
aparte usan el flujo existente y mantienen reservas cerradas.

## 2026-12-11 — Plantilla de recuperación y despliegue privado activados

Aplicación autorizada de la plantilla recovery en Supabase producción, con asunto
y cuerpo comprobados después de recargar. Un único deploy privado de 33443a9 listo
en Netlify; Free confirmado en ambos proveedores, builds automáticos detenidos y
reservas cerradas en SQL antes/después. Smoke HTTP/UI sin enviar correos o cambiar
cuentas/MFA. Recepción SMTP de recuperación pendiente. Evidencia actualizada en
PRODUCTION_ACCESS_RECOVERY_REPORT.md; sin código, migraciones o publicación nuevos.

## 2026-12-11 — Recuperación de contraseña sin eliminar MFA

Continuación de preparación productiva: código recovery por email y pantalla propia,
feedback sin enumeración, cambio de contraseña revalidado y AAL2 para factores
verificados. Plantilla OTP sin secretos en URL; pruebas sólo descartables. No cambia
el modelo de negocio, permisos, reservas o cuenta del titular. Estado y resultados
en PRODUCTION_ACCESS_RECOVERY_REPORT.md. Se conserva el cierre local anterior de
SESSION_BRAND_REPORT.md en el inventario de publicación.

## 2026-12-11 — Identidad visual exclusiva de Session

Perfil azul noche/blanco/gris y logo original encuadrado del adjunto sólo en las
pantallas de negocio y portal de Session Barber Studio. Plataforma/otros negocios
conservan Merivo; selección administrativa posterior a membresía/MFA. Sin migraciones,
permisos, reglas del afiche o apertura de reservas. Nuevas pruebas de marca y regresión
descartable aprobadas; evidencia y límites en SESSION_BRAND_REPORT.md.

## 2026-12-11 — Session Barber Studio creado

El titular corrigió el nombre propuesto y autorizó Session Barber Studio. Alta de
mantenimiento atómica del negocio/settings y primer owner de la cuenta existente,
con raíz, revalidación y dos auditorías correlacionadas; sin Auth/MFA, grants o
migraciones nuevos. Selector y panel de propietario comprobados en el sitio privado.
Reservas y runtime cerrados; sin fixtures comerciales. Evidencia y pendientes en
SESSION_BUSINESS_ACTIVATION_REPORT.md.

## 2026-12-11 — Origen canónico de build productivo

Guard y origen compilado usan URL de Netlify en producción; staging conserva
DEPLOY_PRIME_URL. Sin aceptar aliases/HTTP como origen canónico, cambiar hosts de
solicitudes, contexto, sitio, base, gates o migraciones. Regresión nueva: 424
unitarios, 697 pgTAP, 72 escenarios concurrentes, HTTP/E2E y empaquetado Linux
aprobados en descartable. Diagnóstico temporal retirado del hosting; candidato
alojado de la corrección todavía pendiente. Evidencia en PRODUCTION_ORIGIN_FIX_REPORT.md.

## 2026-12-11 — Invitación productiva entregada

Auth confirmó SMTP 525 en el primer intento. El titular aprobó una sola IP Amazon
observada en Brevo y completó su verificación SMS; filtro SMTP activo y origen de
la PC excluido. Un único reintento aceptado creó el acceso del responsable, quien
confirmó recepción. Sin membresías, negocio o reservas habilitados; alta/MFA
alojados y recuperación sin sesión siguen pendientes. Evidencia en
PRODUCTION_SMTP_PREPARATION_REPORT.md.

## 2026-12-09 — Candidato privado bloqueado por origen

Logs de Netlify restringidos antes de usar secretos en builds. Dos candidatos y un
diagnóstico temporal terminaron en salida 2 del guard de origen, sin publicar.
Rama/sitio/base/contexto pasaron; diferencia de metadatos todavía por resolver sin
relajar el guard. Builds detenidos y filtro restaurado; sin código, commit o push.
Resultados, identificadores y límites en PRODUCTION_AUTH_CANDIDATE_REPORT.md.

## 2026-12-09 — Contrato Auth productivo alineado

Site URL productiva y plantilla Invite user OTP del repositorio guardadas y
comprobadas tras navegar/recargar. OTP remoto de ocho a seis dígitos para conservar
el validador existente; expiración de una hora preservada. Política mínima de diez
caracteres guardada y máximo de dos factores TOTP comprobado. Sin cuentas, factores,
envíos o cambios funcionales. Evidencia y límites de redacción en
PRODUCTION_SMTP_PREPARATION_REPORT.md.

## 2026-12-09 — SMTP guardado; entrega pendiente

El titular completó el guardado en Supabase producción. Una pestaña nueva confirma
SMTP habilitado, host/puerto/nombre previstos y ausencia de cambios por guardar;
campos privados redactados. Sin envío, cuentas nuevas o cambios del filtro IP.
El rechazo local 525 no acredita el comportamiento del origen Supabase Auth.
Límites Auth consultados sin modificaciones. Evidencia y próximos controles en
PRODUCTION_SMTP_PREPARATION_REPORT.md.

## 2026-12-09 — Credencial SMTP y restricción de origen

Credencial dedicada recibida en archivos privados; normalización conservadora del
Login y custodia cifrada con recuperación PASS. STARTTLS real completado, AUTH
rechazado con 525; panel confirma filtro IP SMTP y clave Activa. Se conserva la
protección y no se envían mensajes. Registro público Auth productivo desactivado
para ajustar S2; confirmado por GET de configuración, sin crear usuarios o tocar
MFA. Formulario SMTP preparado, todavía sin credenciales ingresadas ni guardado.
Recuperación sin sesión identificada como pendiente. Evidencia y límites en
PRODUCTION_SMTP_PREPARATION_REPORT.md.

## 2026-12-09 — Plan y remitente Brevo verificados

Alta del titular completada; panel confirma Free y 300 emails diarios disponibles.
Remitente Merivo verificado, con advertencia de dominio Gmail no autenticado.
Sin claves SMTP existentes; teléfono aún requiere verificación del titular.
Preparados archivos privados vacíos con ACL mínima. SMTP Supabase y pruebas de envío
no ejecutados. Evidencia y límites en PRODUCTION_SMTP_PREPARATION_REPORT.md.

## 2026-12-09 — Registro Brevo pendiente de perfil

Sesión de la cuenta creada presente, pero alta todavía en complete-profile 1/2.
La revisión automática exigió finalización por el titular y se preparó entrega de
control; sin eludir el bloqueo, credenciales SMTP, correo enviado, cambio de plan o
configuración Auth. Estado registrado en PRODUCTION_TURNSTILE_CONFIGURATION_REPORT.md.

## 2026-12-09 — Turnstile productivo separado

Widget productivo creado por el propietario y verificado con hostname único,
Managed y sin pre-clearance. Siteverify reconoce la clave y rechaza la respuesta
inválida; desafío real aún pendiente. Custodia cifrada y recuperación desde disco
PASS. Con aprobación específica se añadieron sus dos variables sólo a production
de merivo-turnos: catorce en total, cinco secret y nueve públicas, anteriores
preservadas. Free y builds detenidos verificados. Sin despliegue o apertura real.
SMTP gratuito todavía pendiente; alcance y límites en
PRODUCTION_TURNSTILE_CONFIGURATION_REPORT.md.

## 2026-12-09 — Data API, vínculo Git y variables Free

Guardados public/api y autoexposición desactivada en producción; dieciséis pruebas
HTTP reales PASS sin sesión o datos nuevos. Netlify vinculado sólo a la rama de
lanzamiento, builds detenidos y PR previews desactivados tras corregir el estado
inicial de vinculación. Un build automático falló sin publicar ni recibir secretos.
Functions-only resultó incompatible con Free; tras aprobación específica se cargó
el lote de cuatro secretos y ocho valores públicos únicamente en production con
scopes estándar de Free. Sin upgrade, apertura de reservas o deploy solicitado.
Detalles, limitaciones y pendientes en PRODUCTION_HOSTING_CONFIGURATION_REPORT.md.

## 2026-12-09 — Base productiva aislada y custodia

Contraseña privada verificada y 22 fuentes aplicadas atómicamente sólo a
merivo-turnos-production, conservando versiones y contenido histórico. RLS/FORCE,
grants mínimos, identidad app_server y reservas cerradas verificados; SSL exigido.
Claves productivas y conexión técnica respaldadas cifradas, con restauración
comprobada y acceso local restringido. Sin fixtures, usuarios, MFA o negocios
nuevos, despliegues ni cambio de planes. Data API y vínculo Git pendientes de
confirmación específica. Evidencia y límites en
PRODUCTION_DATABASE_ACTIVATION_REPORT.md. No cambia la arquitectura histórica.

## 2026-12-08 — PR-01 y recursos productivos separados

Pedido explícito de avanzar con todo para producción; organización Merivo y costo
cero confirmados. Implementado contrato de build/runtime Netlify, vínculo SQL
productivo cerrado por defecto, contexto por transacción, If-Match compatible y
aviso público versionado. Nueva migración 20261208235418; las 21 previas intactas.
Regresión descartable 697 pgTAP/72 conexiones y HTTP/E2E PASS sobre PostgreSQL
17.12.0.002. Build local y empaquetado Linux productivo PASS. Inventario final de
validaciones, riesgos y archivos en PRODUCTION_PREPARATION_IMPLEMENTATION_REPORT.md.
Supabase y Netlify productivos creados vacíos, separados de staging; sin activar
reservas. Respaldo de staging cifrado, subido a Drive con autorización específica,
descargado y restaurado en contenedor sin red. Aviso actualizado con el domicilio
público informado; retención y configuración externa siguen pendientes.
AGENTS y documentos actuales se actualizan para registrar esta autorización; no se
reescribe la arquitectura histórica. No se modifican datos o MFA del propietario.

## 2026-12-08 — Cierre alojado y preparación productiva

Registrada publicación autorizada 8bdb9ce de 20 archivos y deploy Netlify ready;
crear/reprogramar PASS, cancelación pública pendiente tras CAPTCHA. Gate vencido
cerrado explícitamente, fixture cancelado mediante su owner real de prueba y
capacidad revocada; privacidad/UI/HTTP y cero actividad residual verificados.
PRODUCTION_READINESS_REPORT.md separa pruebas pendientes del contrato productivo
aún no implementado. PUBLIC_PRIVACY_NOTICE_DRAFT.md incorpora responsable, correo
público y CABA informados por el usuario; Drive elegido, copia todavía pendiente.
Nueva ejecución de 63 tests dirigidos PASS; advertencia de cierre de dos servidores Vite.
Sin nueva funcionalidad, SQL, commit, push o despliegue por estos documentos.

## 2026-12-07 — Prueba alojada y corrección local de precondiciones Netlify

Ventana sintética ejecutada y cerrada: 32 controles alojados y creación Turnstile
PASS; reprogramación y cancelación HTTP devuelven 428, por lo que la autogestión
queda bloqueada. Fixture normalizado tras detectar un default comercial abierto;
gate global cerrado antes de esa normalización. Turno ficticio cancelado mediante
RPC con actor/versión reales, capacidad revocada, privacidad restaurada y cierre
independiente verificado. Conserva cliente/eventos/auditoría.

Corrección local candidata: duplicación exacta de If-Match en header explícito,
fallback sólo en candidato Netlify sellado y rechazo de valores contradictorios,
sin cambiar autorización, validadores de recursos o SQL. 384 unitarios, lint,
typecheck, build, 672 pgTAP, 71 carreras y HTTP/E2E descartables PASS. Empaquetado
Netlify Linux SSR/Edge PASS; lote de 20 archivos revisado sin secretos detectados.
Alcance,
evidencia, límites y revisión de publicación en NETLIFY_ACCOUNT_SETUP_REPORT.md.
Sin commit/push/deploy nuevo ni habilitación real; necesita prueba alojada posterior.

## 2026-12-06 — Cierre técnico preparatorio para uso real

Continuación pedida hasta clientes: Turnstile admite el hostname de Netlify y
conserva Vercel/Managed. Creación específicamente autorizada de dos actores y un
negocio ficticios nuevos en staging; MFA sólo del owner nuevo, credenciales cifradas
y diez controles reales Auth/Data API PASS; usuarios/factores previos intactos.
Regresión nueva descartable: 361 unitarios, 672 pgTAP, 71 escenarios concurrentes,
HTTP/E2E, lint, tipos y build PASS tras resolver Docker detenido/permisos de sandbox.
Prueba HTTP alojada bloqueada por transporte privado oficial; ventana sintética
temporal preparada y pendiente de aprobación de visibilidad, sin gate abierto.
Correo gratuito, aviso real, respaldo fuera de la PC y destino productivo separados
siguen pendientes. Evidencia y límites en NETLIFY_ACCOUNT_SETUP_REPORT.md.

## 2026-12-06 — Primer preview privado Netlify desplegado

Autorización de CLI completada por el propietario y aprobación explícita de la
carga de cinco secretos sólo para merivo-turnos-staging-free/codex/netlify-readiness.
Credencial CLI en almacén seguro Windows; custodia cifrada del candidato restaurada
y verificada, con claves anteriores retenidas. Branch deploy 6b15ac0f50f3815834496bbc
READY sobre 45562ce, guard alojado PASS y producción sin publicar. Cinco rutas sin
cookies rechazadas 401; landing/login y redirección administrativa comprobadas en
navegador autorizado. TLS app_server, gate cerrado y tres SELECT denegados PASS.
Evidencia y límites en NETLIFY_ACCOUNT_SETUP_REPORT.md. No abre reservas, certifica
E2E completo, modifica código/SQL, aplica migraciones o publica nuevos commits.

## 2026-12-04 — Creación del sitio privado de pruebas Netlify Free

Pedido posterior «armalo»: creado merivo-turnos-staging-free, sin credenciales,
compras o publicación de aplicación. Main se conserva como rama de producción;
previews limitados a codex/netlify-readiness, PR previews desactivados y política
externa con revisión manual. Cuatro variables públicas de staging, producción
disabled. El build inicial de main falló cerrado por ausencia del guard, sin ejecutar
la aplicación. Actualización de NETLIFY_ACCOUNT_SETUP_REPORT.md y manifest nuevo
NETLIFY_STAGING_TARGET.json, con aislamiento aún sin certificar. Secretos, primer
branch deploy y validaciones alojadas pendientes; sin cambios SQL, cuentas o MFA.

## 2026-12-04 — Acceso Netlify limitado y candidato en rama separada

Cuenta Free y app GitHub instaladas/verificadas con autorización, sólo TurnosMerivo.
Formulario de sitio sin enviar, sin secretos o despliegues. Consulta del pipeline
Vercel y ensayo offline justifican preparar codex/netlify-readiness para evitar
actualizar su Preview; no se cambió Vercel ni se creó esa rama todavía. Pins y
pruebas Netlify actualizados, 361 unitarios PASS. Inventario, checks y límites de
publicación en NETLIFY_PUBLICATION_REVIEW.md; no hay autorización automática de
commit/push, sitio, migraciones o apertura de reservas por esta preparación.

Regresión nueva del candidato separado: lint, typecheck, build estándar y 361
unitarios PASS; 672 pgTAP, 71 escenarios independientes y HTTP/E2E descartables
PASS. Recursos del harness retirados. El informe registra aparte el build Linux
y la revisión final del inventario; no se reutiliza el resultado de la rama anterior.

Build Netlify Linux del destino final PASS (SSR/middleware); sello y 2457 paths
de artefacto revisados, contenedor retirado. Auditoría runtime sin hallazgos;
auditoría completa conserva siete moderados dev, sin fixes fuera de alcance.

## 2026-12-04 — Adaptación local de staging Netlify gratuito

Continuación autorizada del objetivo de costo cero: guard de build sólo para la
rama de pruebas, sello público de sitio/contexto/origen y proveedor de red explícito;
preflight Vercel compatible y adaptador dev exacto. Regresión nueva: 359 unitarios,
672 pgTAP, 71 carreras y HTTP/E2E PASS; sin modificar 21 SQL, cuentas/MFA o servicios
remotos. Informe NETLIFY_PREPARATION_REPORT.md y runbook NETLIFY_STAGING_RUNBOOK.md;
se distingue el empaquetado local del ingreso alojado aún no validado. Sin deploy,
commit, push, compra de planes o habilitación productiva.

Build del adaptador Netlify completo PASS en Linux, incluidos SSR y middleware;
limitación de rutas CJS en Windows documentada, sin quitar autenticación. Inventario
del artefacto y sello público comprobados; el contenedor se retiró al terminar.

## 2026-12-04 — Evaluación de infraestructura gratuita del MVP

Pedido del propietario: mantener costo de infraestructura cero por ahora. Nueva
evaluación en FREE_TIER_MVP_EVALUATION.md: candidato Netlify Free, Supabase Free y
Turnstile, escenarios de créditos, compatibilidad real pendiente, SMTP del equipo,
cupo de proyectos separados y recuperación fuera del equipo. No cambia arquitectura
aprobada, código, migraciones, infraestructura, planes, cuentas/MFA o gates. No se
despliega ni se afirma operación productiva gratuita ya validada.

## 2026-12-04 — Preparación revisada del release de staging

Inventario completo, revisión de patrones/alta entropía/privacidad y comparación
contra valores privados reales sin coincidencias. Nueva regresión: 316 unit tests,
672 pgTAP, 71 escenarios concurrentes y HTTP/E2E PASS; lint, formato, tipos y build
PASS. Destinos remotos y protección comprobados antes de publicar, main intacta,
gate cerrado. Inventario y alcance en STAGING_RELEASE_READINESS_REPORT.md.

## 2026-12-04 — Conexión app_server de staging configurada

Pedido explícito «conectalo»: habilitado LOGIN del rol técnico existente con una
credencial exclusiva SCRAM, sin ampliar grants/membresías. TLS e identidad reales
PASS; tres lecturas de tablas denegadas y gate cerrado. URL como Secret y CA como
Config sólo Preview/rama; respaldo cifrado externo restaurado y ACL comprobada.
Sin deploy, cambios de negocio, usuarios/MFA o migraciones. La conexión desde
Vercel sigue pendiente del release; informe STAGING_APP_SERVER_CONNECTION_REPORT.md.

## 2026-12-04 — Custodia externa y claves operativas de staging

Carpeta externa elegida por el propietario: ACL restringida a usuario Windows y
SYSTEM, respaldo AES-GCM y recuperación en subcarpetas separadas, sin sobrescrituras.
Restauración desde disco, canario, rotación retenida y rechazo de clave incorrecta
PASS. Tres claves independientes cargadas sólo como Secrets de Preview/rama;
recuperación fuera de Vercel. Limitación de un solo equipo documentada, sin prometer
recuperación ante pérdida del dispositivo. Sin cambios de cuentas/MFA/roles, gate,
código funcional o despliegues. Informe: STAGING_EXTERNAL_KEY_CUSTODY_REPORT.md.

## 2026-12-04 — Turnstile y configuración cargados a Preview de staging

Vercel CLI autorizada por el propietario. Se cargaron seis variables nuevas sólo
en Preview/codex-staging-readiness, Secret de Turnstile como sensitive y sin
sobrescribir valores. Compatibilidad de nombres BOOKING_ privados con aliases
anteriores por rechazo del prefijo PUBLIC_ para secretos de la CLI; preflight y
cinco pruebas nuevas conservan fallos cerrados. 316 unit tests, lint, typecheck y
build PASS nuevos. .private se excluye del lint. Sin deploy, commit, push, nuevas
migraciones o apertura pública. Informe: STAGING_PREVIEW_CONFIGURATION_REPORT.md.

## 2026-12-04 — Credencial Turnstile reconocida y archivos separados

Secret key guardada por el usuario en el archivo de Site key: identificada mediante
Siteverify con respuesta sintética inválida y control de secreto inválido. Archivo
movido al destino privado correcto sin sobrescribir otra credencial; Site key
pública restaurada y prueba repetida. Ambas claves fuera de Git. Sin desafíos
reales aceptados, cambios de Vercel o apertura del gate; integración alojada aún
pendiente. Evidencia y límites en STAGING_TURNSTILE_SETUP.md.

## 2026-12-04 — Widget Turnstile de staging verificado

Cuenta y widget creados por el propietario tras preparar el formulario. Verificado
merivo-turnos-staging, Managed, hostname exacto de la rama y sin pre-clearance.
Site key pública guardada sólo en destino ignorado; Secret key pendiente de custodia
privada por el operador. No se cambiaron DNS, cuentas/MFA, hosting o gate; no hay
prueba alojada ni reservas reales habilitadas. Estado en STAGING_TURNSTILE_SETUP.md.

## 2026-12-04 — Credenciales de staging verificadas

Tras corregir el archivo privado, Secret API key sb_secret validada mediante una
lectura de Auth Admin HTTP 200; conexión PostgreSQL de sólo lectura con TLS PASS.
Sin valores o datos de usuarios en logs, cambios de cuentas/MFA, publicación de
credenciales, deployment o apertura del gate. Actualización en
STAGING_MVP_MIGRATION_ACTIVATION_REPORT.md.

## 2026-12-04 — Tres migraciones del MVP activadas en staging

Autorización explícita posterior para asistencia, horarios propios y reseñas,
exclusivamente en kuqtskhtsvpluhalxiav. Aplicadas atómicamente, versiones originales,
historial de 18 a 21; respaldo cifrado/restaurado antes y fingerprints de datos
idénticos después. RLS/grants y gate cerrado verificados por lectura independiente.
Dos intentos previos hicieron rollback por sql.array retirado en postgres v4; se
corrigió sólo el auxiliar privado. Sin cambios de SQL histórico, cuentas/MFA,
propietario, GAS, commits, push o despliegues. Informe y límites en
STAGING_MVP_MIGRATION_ACTIVATION_REPORT.md.

## 2026-12-03 — Reanudación operativa de staging

El usuario pidió avanzar con la preparación alojada del MVP. Se verificaron los
destinos, protección de Preview, alias y nombres de variables sin descifrar valores.
Se solicitó reactivar exclusivamente Supabase staging kuqtskhtsvpluhalxiav; último
estado RESTORING. Inventario privado de 21 fuentes SQL, históricas sin diff, y nuevo
simulacro sintético de custodia PASS. Sin migraciones, publicaciones, despliegues,
cuentas/MFA ni datos reales. Secuencia y bloqueos en STAGING_RESUMPTION_REPORT.md.

Continuación: staging ACTIVE_HEALTHY y 18 migraciones verificadas por lectura nueva.
Contraseña verificada sobre TLS estricto; Secret API key aún pendiente porque el
archivo recibido contiene una publishable. Respaldo cifrado DPAPI y restauración
real en contenedor nuevo aislado PASS, conservando usuarios/factores sintéticos.
La revisión automática rechazó aplicar las tres migraciones por la restricción
previa de staging; ejecución detenida antes de modificar el destino y autorización
específica solicitada. No se elude el rechazo mediante otro conector o comando.

## 2026-12-03 — Reseñas sólo para administración

El usuario confirmó visibilidad privada y una reseña por turno después de su
finalización, sin exigir asistencia. Tabla privada con RLS, capacidad de gestión
vigente, desafío/cuotas y replay sin duplicados. Bandeja owner/admin con MFA;
ningún listado público o acceso barber. Migración nueva sin editar fuentes
anteriores, tocar instancias existentes o ampliar grants de tablas. Contratos y
resultados finales en PRIVATE_REVIEWS_IMPLEMENTATION_REPORT.md.

## 2026-12-03 — Horarios propios y parches compatibles

Continuación pedida del MVP acotado: barber puede gestionar exclusivamente jornadas,
excepciones y bloqueos de su perfil activo/vinculado. Se conserva el motor de horarios,
guard de reservas, coordinación de raíz, replay, auditoría y MFA de owner/admin.
Dos helpers privados en migración nueva, sin editar fuentes anteriores o aplicar a
instancias existentes. UI distingue permisos personales/globales. Evidencia y
validación final en OWN_SCHEDULES_IMPLEMENTATION_REPORT.md. Se instalaron parches Next/
eslint-config-next 16.4.6 y cross-spawn 7.1.2 para los avisos previamente detectados,
sin cambiar el stack ni realizar upgrades mayores. Sin publicación ni despliegue.

## 2026-12-03 — MVP acotado y control de asistencia

El usuario prioriza catálogo, horarios propios, reserva pública, asistencia y
reseñas. Aclara que el control de ausencias/tardanzas no tiene castigos ni efectos
sobre futuras reservas. Primer bloque: observaciones privadas independientes del
estado/ocupación del turno, barbero limitado a sus turnos, correcciones auditadas,
versiones compuestas, replay y listado keyset. Migración nueva; no se editan ni
aplican las 18 anteriores. Contratos y evidencia en ATTENDANCE_IMPLEMENTATION_REPORT.md;
continuidad y límites en MVP_FOCUSED_SCOPE.md. Sin publicación ni cambios remotos.

La suite descartable pasó; después, un smoke adicional limpió la carpeta compartida
test-results por el outputDir predeterminado de Playwright. Incidente y recuperación
pendiente en LOCAL_TEST_ARTIFACT_INCIDENT.md. Se fija una salida exclusiva en
playwright.config.ts y .private/ queda ignorado para separar credenciales. También
se registran avisos actuales de Next y cross-spawn; no se actualizan dependencias.

## 2026-11-03 — Preparación local de CA para PostgreSQL alojado

Continuación solicitada para preparar el circuito público seguro. DATABASE_SSL_CA
opcional admite una CA pública PEM y conserva verificación TLS estricta, límites
del pool y comportamiento local/sin base. No cambia contratos de negocio, roles,
grants, dependencias ni migraciones. Evidencia y pendientes en
STAGING_TLS_PREPARATION_REPORT.md; guía manual STAGING_TURNSTILE_SETUP.md después de
confirmar que todavía no existe cuenta/widget. Sin commit, push ni nuevo deployment.

## 2026-11-03 — Reconciliación de exposición de Data API

Corrección explícita del runbook y errata en STAGING_PROVISIONING_REPORT.md: el
cliente de sesión necesita api además de public, como ya configura el CLI. Nuevo
STAGING_DATA_API_CONTRACT.md distingue exposición, grants y RLS; app/app_internal
no se exponen. Dos tests de configuración y dieciséis comprobaciones HTTP reales
en entorno descartable protegen ese contrato. Sin cambios al runtime, roles,
migraciones, main, servicios alojados o datos del propietario. Resultados en
STAGING_DATA_API_RECONCILIATION_REPORT.md. No se reinterpretan los quince documentos
históricos formateados ni se renueva automáticamente el permiso de commit/push.

## 2026-11-02 — Publicación inicial del código en rama de staging

Autorización explícita de commit/push exclusivamente a codex/staging-readiness,
sin PR, merge, main, deploy o migraciones remotas. Quince Markdown históricos de
arquitectura-v1.1 reciben sólo Prettier; se compara su estructura Markdown y
ejemplos canónicos contra la copia previa. Se publica el código acumulado existente,
con inventario explícito, detección de patrones/alta entropía y revisión de valores
sintéticos, configuración y artefactos privados. No hay cambios funcionales.
El informe local de publicación conserva el SHA real y la verificación remota,
fuera del commit que identifica: test-results/publication-audit/PUBLICATION_REPORT.md.

## 2026-11-02 — Destinos de staging, pooler y revisión GitHub

Usuario creó Supabase merivo-turnos-staging kuqtskhtsvpluhalxiav; se verificaron
estado Healthy, ausencia de migraciones y exposición automática desactivada.
Ecosistema Merivo aadrzawmzrstpyuluxqk permanece intacto/excluido. Vercel sin proyecto;
GitHub público sólo docs, inspeccionado con autorización posterior de sólo lectura.
Validador backend acepta app_server.PROJECT_REF únicamente con referencia pinada y
host/puerto de pooler admitidos. Preflight offline detecta proyectos cruzados y
mantiene readyForBookings=false. Nuevos manifest/revisión de publicación/informe;
.vercel ignorado. Sin SQL nuevo, cambios de dependencias, commit, push o despliegue.
Ver STAGING_PROVISIONING_REPORT.md y GITHUB_PUBLICATION_REVIEW.md.

## 2026-11-02 — Antiabuso y gate de staging del portal público

Continuación pedida tras elegir Vercel + Supabase. Adaptador server-side Turnstile,
desafío ligado a nonce/acción y widget accesible. Identidad de red desde Vercel
directo pinado, HMAC por negocio y cuotas PostgreSQL existentes. Modo staging
Preview con origen/proyecto y claves independientes; producción rechazada.
Migración 18, sin editar las diecisiete anteriores: gate privado cerrado, máximo
24 h, auditoría y revalidación tras lock; aplicada sólo a pruebas descartables.
Sin despliegue, secretos reales, cambios de cuentas/MFA/instancia del propietario,
emails, GAS, commit o push. Evidencia en PUBLIC_PILOT_ANTIABUSE_REPORT.md.

## 2026-11-02 — Preparación operativa del piloto público

Pedido de preparar piloto seguro; hosting Vercel + Supabase confirmado por el
usuario. Nuevo PUBLIC_PILOT_RUNBOOK.md con etapas, separación de entornos, gates,
pruebas HTTPS, recuperación y cierre. Herramienta npm run pilot:keys para backup
cifrado fuera del repositorio, verificación sin exportar claves y drill sintético
en disco; reutiliza el módulo criptográfico existente. Nuevas pruebas de CLI.
Sin cambios de schema, grants, gates públicos, UI o dependencias; sin despliegue,
provisión remota ni operaciones sobre la base/cuentas/MFA del propietario.
No se considera cerrado el antiabuso productivo ni habilitado el piloto. Resultados
de esta preparación en PUBLIC_PILOT_PREPARATION_REPORT.md.

## 2026-11-02 — PB-02/03/04/05 aprobados para entorno descartable

El usuario aprobó expresamente PB-D02…D10 con condiciones adicionales de custodia,
recuperación, antiabuso, actor público y pruebas concurrentes. Nueva migración 17
sin alterar las dieciséis fuentes anteriores; motor de escritura y snapshot HS
extraídos a helpers privados compartidos. Capacidad anónima por intención, replay
cifrado, autogestión por token y cuotas persistentes. La escritura está bloqueada
fuera de configuración y marcador privado de entorno descartable. No se habilitan
reservas reales ni se aplica a la instancia del propietario. AGENTS registra la
aprobación posterior; las propuestas históricas no se reescriben. Contratos,
evidencia y riesgos en PUBLIC_BOOKING_IMPLEMENTATION_REPORT.md; custodia en
PUBLIC_BOOKING_KEY_CUSTODY.md.

## 2026-11-02 — PB-01, primer tramo del portal público

Tras «avanza con el resto» se desarrolla el catálogo público comercial, independiente
de crear reservas anónimas. Nueva proyección app_internal.get_public_catalog sólo
para app_server, nueva API de lectura y pantalla /b/{slug}. Respeta el modo público
del negocio, elegibilidad online y precios/duraciones efectivos; sin clientes,
agenda, notas o configuración privada. Sin nueva activación local, envíos o hosting.
Las decisiones pendientes de identidad/capacidad anónima y P-06 se concretan en
PUBLIC_BOOKING_MVP_PROPOSAL.md para aprobación, sin convertirlas en código aprobado.
Informe: [PUBLIC_CATALOG_IMPLEMENTATION_REPORT.md](PUBLIC_CATALOG_IMPLEMENTATION_REPORT.md).

## 2026-11-02 — Activación local de clientes, horarios y turnos

El usuario indicó «avanza con el siguiente paso» tras la propuesta concreta de
respaldar y aplicar los tres módulos pendientes a su entorno local. Se ejecutó
scripts/activate-local-booking.mjs --apply-local con respaldo pg_dump custom
verificado, comprobación de destino, hashes SQL y preservación de filas. Historial
de 12 a 15; las 39 tablas previas sin cambios y las 13 nuevas vacías. No se cargaron
fixtures ni se modificaron cuentas/MFA. Se agrega el script operativo y el informe
[LOCAL_BOOKING_ACTIVATION_REPORT.md](LOCAL_BOOKING_ACTIVATION_REPORT.md); AGENTS
registra esta autorización posterior sin reescribir los informes históricos.

## 2026-11-02 — Turnos internos IN-01/02/03 autorizados

El usuario aprobó explícitamente IN-D01…IN-D10 y la representación/predicado de
ocupación de la sección 3 de INTERNAL_BOOKING_MVP_PROPOSAL.md. La implementación
limitada permite agenda owner/admin con MFA y crear, reprogramar o cancelar turnos
futuros. Nueva migración 15; las catorce anteriores se conservan. Ocupación separada
con EXCLUDE sobre asignaciones no liberadas, snapshots y evento/audit/outbox/replay
atómicos. HS descuenta ocupación real y rechaza cambios que invaliden turnos futuros;
la proyección acotada de conflictos se valida antes de devolverla por HTTP.
AGENTS registra esta aprobación, sin reescribir las propuestas históricas. Sólo
pruebas descartables: no se activa en el propietario ni se implementan portal,
estados de atención, notificaciones o integración GAS. Resultados y contratos en
[INTERNAL_BOOKING_IMPLEMENTATION_REPORT.md](INTERNAL_BOOKING_IMPLEMENTATION_REPORT.md).

## 2026-11-02 — Horarios HS-01/02/03 autorizados

El usuario aprobó HS-D01…HS-D10 del diseño y su implementación sólo en descartable.
Se agregan planes semanales versionados por staff, excepciones, bloqueos y control
global independiente, con vista previa informativa y reglas DST. Cierre global
prevalece sobre apertura individual. Se conserva raíz exclusiva S2; no se implementa
el protocolo de reservas SHARE/UPDATE ni EXCLUDE. AGENTS registra el alcance aprobado;
las propuestas históricas se preservan. Sin aplicación a la instancia del propietario.
Detalle en [SCHEDULING_IMPLEMENTATION_REPORT.md](SCHEDULING_IMPLEMENTATION_REPORT.md).

## 2026-11-02 — Clientes: CM-01/CM-02 y UI CM-05 autorizados

El usuario aceptó explícitamente CD-01…CD-06 y autorizó implementar/probar el mínimo
administrativo de clientes sólo en entorno descartable. Nueva migración posterior
a las doce existentes; directorio, búsquedas keyset, notas privadas, bajas lógicas,
versiones, auditoría e idempotencia. Contactos compartidos permitidos, sin Auth para
clientes. Se actualiza AGENTS para registrar este alcance; las propuestas originales
no se reescriben. Sin marketing, barber, reservas ni aplicación al propietario.
Resultados y límites en [CUSTOMER_IMPLEMENTATION_REPORT.md](CUSTOMER_IMPLEMENTATION_REPORT.md).

## 2026-11-01 — Activación local del catálogo autorizada

El usuario autorizó expresamente aplicar las migraciones pendientes en su entorno
local, con respaldo previo y sin reset ni cambios de cuentas/MFA. Se aplicaron
20261101000500…20261101000900 mediante CLI --local; historial final de doce versiones.
Comparación de huellas de catorce tablas protegidas sin cambios. No se cargaron
fixtures ni se realizaron pruebas de escritura en esta instancia. AGENTS y el
informe de catálogo registran la activación posterior; no cambian SQL ni aplicación.
Detalle en [LOCAL_CATALOG_ACTIVATION_REPORT.md](LOCAL_CATALOG_ACTIVATION_REPORT.md).

## 2026-11-01 — Catálogo de profesionales y servicios autorizado

El usuario aprobó expresamente el bloque de catálogo: ARS, duración 5–480 minutos,
buffer 0–120, gestión owner/admin con MFA, consulta de barberos, perfiles con/sin
cuenta y bajas lógicas que conservan vínculos. Se incorpora una migración nueva,
RPC con proyecciones explícitas, API, pantallas Merivo y pruebas descartables.
AGENTS.md se actualiza para registrar esta excepción al alcance S2 anterior.
No se aprueban reservas, EXCLUDE ni el resto de decisiones S3-A. Las propuestas
originales permanecen intactas. Contratos y resultados en
[CATALOG_IMPLEMENTATION_REPORT.md](CATALOG_IMPLEMENTATION_REPORT.md).

## 2026-11-01 — A-M06 autorizado: C-06

Reconocimiento de replay por 48 horas desde created_at, expiración lógica independiente
de purga, limpieza privada por lotes 1…500 y SKIP LOCKED. Conserva guardas/versiones
S2, auditoría, invitaciones y trazabilidad. Migración nueva; diez anteriores intactas.
Validación SQL/concurrencia/HTTP sólo descartable, sin scheduler ni DB del propietario.
Detalle en [S2_AM06_REPORT.md](S2_AM06_REPORT.md). Sin S3, GAS, commit, push o despliegue.

## 2026-11-01 — A-M04/A-M05 autorizados: C-03 y C-04

Correlación UUID por intento HTTP/acción, origin_request_id nullable sin reescritura
histórica y paginación keyset opt-in con RPC nueva. Equipo navega páginas de 50 sin
cambiar la identidad visual; legado completo e invitaciones por guard específico.
Dos migraciones nuevas; ocho anteriores intactas. Validación SQL, concurrencia,
HTTP y navegador exclusivamente descartables; nada aplicado al propietario.
Detalle en [S2_AM04_AM05_REPORT.md](S2_AM04_AM05_REPORT.md). C-06 y S3 fuera de alcance.

## 2026-11-01 — A-M03 autorizado: C-01, C-02 y C-07

Nueva migración de preautorización/revalidación de membresías e invitaciones, orden
raíz→replay→miembro→invitación, precondiciones después de autorización y guard
específico para envío Auth. Pruebas descartables con conexiones independientes.
Las siete migraciones previas se preservan; ninguna operación DB sobre el propietario.
Archivos, evidencia y límites en [S2_AM03_REPORT.md](S2_AM03_REPORT.md).
Sin C-03/C-04/C-06, S3, despliegue, commit ni push.

## 2026-11-01 — Correcciones S2 A-08 y A-05 autorizadas

Únicamente proyección privada con MFA/revocación de SELECT amplio y clasificación
específica de LAST_OWNER. Dos migraciones adicionales; las cinco históricas intactas.
Pruebas y compatibilidad en [S2_SECURITY_FIX_REPORT.md](S2_SECURITY_FIX_REPORT.md);
catálogo de funciones actualizado. No se implementa el resto del paquete A ni S3.

Aplicación local posterior autorizada: ambas migraciones aplicadas mediante
`db:migrate` tras respaldo cifrado DPAPI excluido de Git. Trece checks SQL de solo
lectura y smoke HTTP correctos; metadatos de cuentas/MFA/negocio sin cambios.
Detalle y límites de respaldo en el informe. Sin reset, cuentas nuevas ni cambios remotos.

## 2026-10-31 — Consolidación previa al Sprint 1

Motivo: incorporar 14.A–G y retirar instrucciones incompatibles. Sólo Markdown;
se preservaron cambios locales previos y doc 14 íntegro. Sin migraciones ni código.

| Archivos                                                                 | Cambios                                                                                                                    |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| 01_PRODUCT_VISION, 02_FUNCTIONAL_REQUIREMENTS                            | Modo B sólo lectura, gestión individual preservada, reconciliación MVP, token de gestión y propuesta histórica explícita.  |
| 03_SYSTEM_ARCHITECTURE, 04_DATABASE_DESIGN                               | Autoridad en BD, propuesta de privilegios/RLS/helpers, igualdades temporales, mapeos/versiones y protocolo común de locks. |
| 05_API_SPECIFICATION, 06_BOOKING_ENGINE                                  | 428/412/409, ETag/If-Match, replay atómico, contexto interno, locks/reintentos, snapshots y feed reservado.                |
| 07_GOOGLE_APPS_SCRIPT_INTEGRATION, 08_SECURITY, 09_UX_UI_SPECIFICATION   | Sin escritura compartida; Modo A validado, flujo autenticado/conciliación, actor real, revocación y conflictos/undo.       |
| 10_IMPLEMENTATION_ROADMAP, 11_TESTING_STRATEGY, 12_DEPLOYMENT_OPERATIONS | Gates por sprint, dependencia S1/S2, plan de pruebas A–G, barridos, variables y recuperación/migraciones.                  |
| 13_ARCHITECTURAL_DECISIONS                                               | Revisiones ADR-003/007/008/013/017; nuevos ADR-019/020/021, propuestas no aprobadas identificadas.                         |
| CODEX_IMPLEMENTATION_GUIDE, AGENTS.md, README.md                         | Precedencia, npm/estructura real, referencias reparadas, límites y reglas consolidadas.                                    |
| CONSOLIDATION_REPORT.md (nuevo)                                          | Trazabilidad A–G, inconsistencias, riesgos/propuestas P-01…P-08 y checklist S1.                                            |

Cambios funcionales justificados: acciones y vínculos se conservan con identidad
individual en lugar de credencial compartida; reportes se conservan con fallback
de 14.D en lugar de prometer un feed incompleto. La recomendación de no_show no se
aprueba por esta edición. No se eliminan servicios ni se amplía el MVP.

Pendientes y aceptación: ver informe. No se considera implementado S1, aprobado un
PR, verificada seguridad de BD ni realizada revisión legal por consolidar documentos.

## 2026-10-31 — Sprint 1, variante recomendada aprobada

El usuario aprobó P-01/P-07 expresamente: se adelantan sólo identidad/membresía base
para pruebas de aislamiento, sin login. ADR-022 y SPRINT_1_DESIGN.md registran la
matriz y responsabilidades. Se implementan tres migraciones locales inmutables,
catálogo de funciones, RLS, lectura pública con Postgres.js y app_server restringido,
provisionamiento local sin secretos en Git, pgTAP/HTTP/unit y job CI de BD.
El segundo SQL habilita SET ROLE app_server para mantenimiento (no la dirección
inversa). El tercero corrige el default global EXECUTE PUBLIC demostrado por tests.
No se incorporaron reservas, disponibilidad, Auth funcional, integraciones o despliegues.
Resultados y límites: SPRINT_1_REPORT.md. No se modificó la landing ni se hizo commit/push.

## 2026-10-31 — Identidad visual Merivo

Pedido explícito del usuario: llevar el logo y la paleta de sus publicaciones a la
UX/frontend de TurnosMerivo. Se conserva el PNG original en public/brand, se agrega
BrandLogo reutilizable y favicon, y se reemplaza la paleta verde/clara por tokens
negro/carbón, rubí, blanco/gris y dorado. Button y landing adoptan los tokens.
BRAND_GUIDE.md documenta la paleta de implementación derivada de referencias; 09 y
AGENTS fijan la misma identidad para las pantallas futuras. Se extiende E2E para
verificar carga del logo. No se crean pantallas funcionales ni cambios de backend/BD.

## 2026-10-31 — Sprint 2 autorizado: acceso y permisos reales

- Usuario eligió Sprint 2. Auth SSR oficial con @supabase/ssr, cookies HttpOnly,
  MFA TOTP, selector y pantallas de equipo con identidad Merivo.
- Dos nuevas migraciones locales: identidad Auth, platform_admins/audit base,
  operaciones de membresía con locks/versionado/idempotencia/auditoría, invitaciones
  hasheadas de un uso/7 días, rotación/revocación. Sin editar migraciones S1.
- api expuesto con EXECUTE mínimo; app/app_internal privados, app_server intacto,
  service_role sólo Auth Admin. Proveedor email activo y registro público bloqueado.
- Herramientas locales de configuración/bootstrap sin imprimir secretos; plantilla
  de correo OTP capturada por Mailpit. Sin modificar GAS ni iniciar catálogo/reservas.
- Se actualizan AGENTS, README, docs 04/05/08/10/12/13 y guía; se agregan diseño e
  informe S2 y catálogo de funciones. Cambios de especificación indicados expresamente:
  nombres físicos de snapshots y UUID en auditoría base, separación alta/invitación.
- can() probado por matriz; pgTAP con identidades/MFA, E2E reales en escritorio/móvil.
  Se añade job E2E a CI local de BD; CI remoto no ejecutado. Resultados finales en informe.
- next.config deshabilita generación automática de reglas para preservar AGENTS.
  Sin commit, push o despliegue.

## 2026-11-01 — Corrección del QR de MFA en desarrollo

- Supabase devuelve un data URL SVG con XML sin codificar y saltos de línea.
  next/image lo rechazaba en desarrollo; las pruebas previas sólo usaban producción.
- Se normaliza el payload SVG mediante codificación URI, preservando SVG ya codificado
  o base64, sin modificar el QR ni la clave de setup. No se imprime contenido MFA.
- Regresión unitaria reproduce el rechazo de Next en desarrollo con XML sintético;
  E2E comprueba complete/naturalWidth del QR y ausencia de errores de página.
- Playwright permite modo desarrollo y un puerto de producción alternativo; se
  conserva el servidor del usuario y las pruebas usan cuentas temporales locales.
- La suite completa de desarrollo supera ingreso/QR/verificación MFA, pero falla
  después al usar el fragmento de invitación. No se declara resuelta esa incidencia
  ni se cambia su flujo en esta corrección. En producción pasan los cuatro E2E.
- Archivos: src/modules/auth/qr-code.ts, src/components/auth/forms.tsx,
  tests/unit/mfa-qr.test.ts, tests/e2e/auth.spec.ts, playwright.config.ts y estos registros.
- No se modifican factores ni credenciales de la cuenta del usuario, SQL o permisos.
- Validaciones: 62 unitarios, lint, formato y tipos aprobados; build y cuatro E2E
  de producción aprobados. Regresión Next en modo desarrollo reproducida con SVG
  sintético y corregida; la suite completa dev conserva el fallo posterior indicado.

## 2026-11-01 — Invitaciones en desarrollo: origen loopback

- Se identificó la causa del fallo pendiente: Next dev aceptaba el WebSocket de
  hidratación/HMR desde localhost, pero rechazaba su Origin desde 127.0.0.1.
  Las páginas SSR y acciones progresivas respondían, pero el botón de fragmento no
  tenía hidratación disponible. No era un fallo de permisos ni de la invitación SQL.
- next.config.ts autoriza exclusivamente 127.0.0.1 mediante allowedDevOrigins.
  Sin comodines, sin cambiar Origin/Host de APIs, cookies, roles, RLS o credenciales.
- Prueba de handshake local sin sesión: origen loopback pasa a 101; origen externo
  sigue Unauthorized. Los cuatro E2E completos pasan en desarrollo, escritorio/móvil.
- CI incorpora la misma suite en modo desarrollo; Playwright inicia next dev con
  su hostname habitual para cubrir el caso original, usando la URL loopback.
- Archivos: next.config.ts, playwright.config.ts, .github/workflows/ci.yml,
  CHANGELOG y SPRINT_2_REPORT. Se conserva el servidor y la cuenta del usuario.
- Sin SQL nuevo, migraciones, reset, commit, push ni despliegue.
- Validación final: lint/formato/tipos y 62 unitarios aprobados; build y cuatro E2E
  de producción en puerto 3107 aprobados, además de cuatro E2E de desarrollo.
