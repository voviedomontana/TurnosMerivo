# Cuenta gratuita Netlify: preparación del candidato

Fecha: 2026-12-04. Continuación del propietario tras completar personalmente el
ingreso/registro. Observaciones del panel web, sin leer credenciales o usar APIs
de sesión por fuera de la interfaz.

## Verificado

- Equipo voviedomontana, propietario identificado en el panel.
- Plan Free efectivo, USD 0.00 y 300 créditos por mes.
- 300/300 créditos disponibles, sin consumo mostrado en el período actual.
- El panel indica que no hay tarjeta guardada ni necesidad de ingresar pago.
- Sin dominios comprados, facturas o recibos mostrados.
- Vista de proyectos invita a crear la primera aplicación; no se creó un sitio.

No se contrató prueba paga, plan, recarga, IA, dominio o complemento. Estas
observaciones corresponden a Netlify; no verifican facturación de otros proveedores.

## Conexión GitHub preparada, no autorizada todavía

Se abrió Import from Git y Connect GitHub. La app oficial Netlify presenta el paso
Authorize para voviedomontana: verificar identidad, conocer recursos accesibles,
actuar en nombre del usuario y leer direcciones de email. No se pulsó Authorize.
Se solicita confirmación puntual porque crea autorización persistente nueva.

No se instala la app en repositorios por ese consentimiento preliminar. Si el
flujo continúa, revisar la pantalla real de instalación y sus permisos antes de
aprobar acceso exclusivamente a TurnosMerivo. No autorizar todos los repositorios.
No guardar URL/estado OAuth, códigos, tokens o datos privados en este informe.

## Estado preservado y trabajo posterior

- Sin sitio Netlify, variables remotas, secretos cargados o despliegue.
- Staging Vercel y Supabase sin modificaciones; reservas reales no habilitadas.
- Código de adaptación local conservado, aún sin nueva publicación en GitHub.
- Manifest NETLIFY_STAGING_TARGET_PENDING.json continúa sin sitio/origen y con
  aislamiento no confirmado; no rellenar identificadores inventados para pasarlo.
- Antes de importar/desplegar, revisar cómo impedir deploy inicial, forks y otras
  ramas; no asumir que el guard local existe en el commit remoto anterior.
- La publicación del lote local requiere revisión y autorización concreta; no se
  crea commit o push automáticamente por conectar una cuenta.

Este bloque sólo observa cuenta/plan y prepara una autorización revisable. No se
repiten pruebas de aplicación porque no hay cambios funcionales nuevos. Formato
documental y diff se comprueban tras escribir el informe; las suites del lote
anterior siguen documentadas en NETLIFY_PREPARATION_REPORT.md, no como tests nuevos.

## Actualización — instalación GitHub aprobada y comprobada

El propietario autorizó expresamente pulsar Install sólo para TurnosMerivo, con
lectura de código/metadatos y lectura/escritura de checks, estados de commits,
issues y pull requests. Se ejecutó esa acción una sola vez. El popup se cerró al
completar; no se repitió la instalación por la desaparición de esa pestaña.

Verificación posterior en GitHub Settings → Applications → Netlify, instalación
189103866: Only select repositories, un repositorio seleccionado,
voviedomontana/TurnosMerivo, sin cambios pendientes de guardar. Los permisos
coinciden con los aprobados. Netlify ya lista TurnosMerivo como importable.
La instalación de Vercel y otras instalaciones existentes no se modificaron.

Se inspeccionó el paso de configuración manual sin enviarlo. Borrador:

- Nombre propuesto: merivo-turnos-staging-free; no se afirma que esté reservado.
- Build: node scripts/netlify-build-guard.mjs && npm run build.
- Publicación: .next; Node: 24; ninguna clave o secreto cargado.
- Branch to publish continúa main, sólo como valor no enviado del formulario.
  No se convierte codex/staging-readiness en rama de producción para evitar el guard.

Netlify lee main, que sólo contiene documentación y no permite detectar el framework.
No se eligió setup mediante IA ni se pulsó Start building. Ese botón crea el sitio
y arranca un build; el flujo observado no ofrece una creación vacía separada.
La adaptación/guard local aún no está en el remoto, por lo que no se debe iniciar
la importación como si ya estuviera publicada.

Antes de autorizar publicación, revisar el lote local y sus secretos. Un push a
codex/staging-readiness puede disparar el Preview Vercel existente automáticamente:
su efecto debe incluirse en la aprobación o evitarse mediante un cambio de pipeline
autorizado por separado. Instalar Netlify no autoriza ese push, un merge a main,
un despliegue o cambiar el proyecto Vercel.

La propuesta posterior de NETLIFY_PUBLICATION_REVIEW.md evita ese efecto preparando
codex/netlify-readiness como rama independiente: el filtro Vercel actual la omite,
comprobado mediante consulta de metadata y ensayo sin red. Se confirmó también
Hobby activo en merivo-group, sin leer datos de pago ni modificar planes.
El formulario Netlify continúa sin enviar; no existe todavía sitio o despliegue.

## Actualización — sitio creado tras el pedido «armalo»

El estado vigente reemplaza las observaciones anteriores de formulario sin enviar.
Tras publicar el lote autorizado en codex/netlify-readiness, el propietario pidió
crear y configurar el sitio de pruebas. Se creó merivo-turnos-staging-free, ID
6900a7eb-b40b-420d-a283-d3ad1827b6cb, en el equipo voviedomontana. El panel muestra
Free y 0 de 300 créditos usados. No se contrató plan, IA, dominio o complemento.

Configuración comprobada en la interfaz:

- Repositorio voviedomontana/TurnosMerivo; rama de producción main conservada.
- Previews de ramas: sólo codex/netlify-readiness; no todas las ramas.
- Previews de pull requests desactivados. La política de solicitudes externas
  permanece Ask before building them; no se concedió acceso automático a secretos.
- Visibilidad de producción y Deploy Previews: Private. No se pulsó Publish ni
  Edit visibility. La protección efectiva del futuro branch deploy aún debe probarse.
- Build node scripts/netlify-build-guard.mjs && npm run build; .next; Node 24.
- Sólo NODE_VERSION y cuatro variables públicas; no credenciales cargadas.

Las cuatro variables PUBLIC_BOOKING_ENVIRONMENT, PUBLIC_BOOKING_NETWORK_MODE,
PUBLIC_BOOKING_NETLIFY_SITE_ID y PUBLIC_BOOKING_ORIGIN tienen valor de producción
disabled y override Branch deploys con staging, netlify-direct, el UUID del sitio
y el origen canónico propuesto, respectivamente. Los otros contextos heredan el
valor inválido disabled. La única rama permitida es la indicada arriba; no se
definieron manualmente SITE_ID, CONTEXT, BRANCH o DEPLOY_PRIME_URL.

El importador inició inevitablemente un build de main al crear el sitio, sin
secretos. Resultado real: Didn't build, deploy 6b1306d1b171ecc49eff1cf9, main@7cd26bf,
contexto production. Falló por ausencia de scripts/netlify-build-guard.mjs en main,
que sólo contiene documentación. No ejecutó npm run build ni publicó una aplicación.
Esto no constituye una prueba del guard ejecutado ni del código de la rama nueva.

El manifest nuevo NETLIFY_STAGING_TARGET.json registra el sitio real y el hostname
previsto del branch deploy. Mantiene isolationConfirmed=false: no demuestra que
ese hostname esté desplegado, protegido o conectado. La plantilla pendiente original
se conserva. Preflight debe permanecer bloqueado sin credenciales/aislamiento.

La interfaz observada sólo ofrece Trigger deploy / Deploy project sobre producción;
no se ejecutó otro build de main ni se cambió la rama de producción como atajo.
El primer branch deploy necesita un disparador explícito para la rama existente,
por ejemplo la API/CLI oficial con autorización del operador. No se creó un commit,
push, PR, webhook con secreto ni credencial de CLI para provocar ese disparador.

Pendientes antes de considerar operativo el candidato: carga segura y revisión de
custodia de secretos de staging, primer build de rama, protección efectiva del
preview, conexión TLS/rol mínimo, Auth/MFA, hostname Turnstile, ingreso de red y
pruebas HTTP/concurrencia. La habilitación SQL de reservas sigue sin abrirse.
No se modificó Supabase, Vercel, cuentas, MFA, migraciones o Google Apps Script.

[Panel del sitio](https://app.netlify.com/projects/merivo-turnos-staging-free/manage).
No se repiten cifras de suites anteriores como verificaciones de esta configuración:
en este bloque se comprobaron el panel, el build fallido y el preflight offline.

Resultados nuevos: npm run format:check PASS; git diff --check PASS. El preflight
del manifest nuevo terminó BLOCKED (exit 1), sin contactar servicios, por falta de
entorno/credenciales y aislamiento sin confirmar. No se vuelven a ejecutar lint,
tipos, unitarios, build local, SQL o E2E en este bloque de configuración remota y
registro documental: sus resultados anteriores no certifican el sitio recién creado.
Sin cambios de código o de las 21 migraciones. No se crearon commits ni pushes
adicionales; HEAD continúa 45562ce, main 7cd26bf y staging-readiness 9b7d73c.

## Actualización 2026-12-06 — autorización de CLI pendiente

Se retomó el primer despliegue sin modificar la configuración remota. La CLI oficial
Netlify 27.23.0 permite iniciar un ticket de autorización para operador/agente.
Se preparó uno en el directorio privado ignorado, sin almacenar su URL o código
en documentación. Esto no implica que el propietario haya concedido acceso.

Una consulta pública getSite confirmó ID, nombre y equipo; no devolvió configuración
privada de build. La consulta al inventario privado no tuvo éxito y no se usa como
evidencia de autenticación. No se imprimieron valores de variables.

La revisión automática del navegador rechazó abrir el flujo de autorización de
la CLI: puede conceder acceso persistente adicional, no autorizado expresamente
por el pedido general de staging. No se reintentó por otra vía. La instalación
GitHub de Netlify no equivale a este acceso de administración de la CLI.

Se requiere aprobación explícita para abrir y revisar ese flujo antes de conceder
permisos. No se presume que la credencial pueda limitarse a un único sitio: revisar
el alcance real mostrado y usarla sólo sobre merivo-turnos-staging-free según el
alcance autorizado. No se cargaron secretos, dispararon builds, crearon commits,
hicieron pushes ni modificaron Supabase, Vercel, cuentas o MFA durante este intento.

## Actualización 2026-12-06 — primer branch deploy operativo y privado

El propietario autorizó abrir y revisar el flujo de Netlify CLI; completó después
la autorización del panel. El check oficial devolvió authorized. Su alcance es
la cuenta, sin límite de sitio en el consentimiento; las operaciones realizadas
se pinan exclusivamente al sitio 6900a7eb-b40b-420d-a283-d3ad1827b6cb. La credencial
se transfirió al almacén seguro de Windows, con lectura directa verificada antes
de retirar la copia de texto plano del perfil de la CLI. Un control inicial que
leía primero el perfil se corrigió para verificar directamente el almacén seguro.

La revisión automática bloqueó inicialmente la carga de secretos por falta de
aprobación específica del destino. El propietario autorizó expresamente después
los cinco secretos y su sitio/rama. No se eludió ese bloqueo.

### Configuración y custodia aplicadas

- Cinco variables marcadas secret: DATABASE_URL_APP_SERVER,
  BOOKING_ENCRYPTION_KEYS, BOOKING_CHALLENGE_KEY, BOOKING_NETWORK_KEY y
  BOOKING_TURNSTILE_SECRET. Único contexto de cada una: branch, con parámetro
  codex/netlify-readiness. Inventario posterior verificado, sin valores en logs.
- Otras cinco variables públicas en ese mismo contexto: CA de base de datos,
  URL y publishable key Supabase, referencia de proyecto y site key Turnstile.
  No se cargaron Auth Admin, service_role ni recuperación.
- Se conservaron main, los cuatro valores públicos de preparación y las políticas
  skip_prs=true, untrusted_flow=review y sólo main/rama autorizada como destinos.
- Se usaron los scopes estándar del plan Free. La primera llamada recibió 403
  por la serialización del nombre post_processing; se corrigió para coincidir
  con la CLI oficial y la carga pasó. No se contrató Pro ni aislamiento granular.
- Clave activa nueva netlify_staging_v1, una clave anterior retenida y claves
  HMAC nuevas independientes. Vercel conserva su keyring sin modificaciones.
- Paquete local protegido con DPAPI y respaldo AES-GCM nuevo en la carpeta externa
  privada previamente elegida. Restauración desde disco y descifrado con clave
  retenida PASS; recuperación incorrecta rechazada. ACL del respaldo: únicamente
  usuario Windows y SYSTEM, heredadas del directorio privado. Continúa faltando
  una copia fuera de esta PC y su prueba de recuperación independiente.

### Despliegue real

Se invocó createSiteBuild con sitio, rama y commit explícitos, sin zip, PR, draft,
promoción o modificación de la rama de producción. Resultado:

- Deploy 6b15ac0f50f3815834496bbc, READY.
- Contexto branch-deploy; rama codex/netlify-readiness.
- Commit 45562cecdcf783ad8945c6f0deb1c2f6c40bdec2.
- Guard alojado STAGING_BUILD_ALLOWED, nueve controles PASS,
  readyForBookings=false; no se relajó el guard.
- Adaptador Next.js 5.16.10; compilación Next 16.4.6 y Netlify Build Complete,
  45 segundos informados por el log. La interfaz indica No exposed secrets detected.
- published_deploy continúa null: no se publicó producción. Main sigue en su
  commit original; el build histórico fallido de main no se reintentó.

[Preview privado](https://codex-netlify-readiness--merivo-turnos-staging-free.netlify.app/login).
La protección de equipo de Netlify conduce al usuario autorizado al preview;
después se requiere por separado una sesión de la aplicación Merivo para administrar.

### Validaciones nuevas y límites

La conexión app_server se comprobó mediante transacciones READ ONLY: TLS validado,
identidad correcta, gate del nuevo origen false y tres denegaciones de SELECT
directo (businesses, auth.users y appointment_reviews). No se modificaron datos.

Prueba HTTPS sin cookies ni bypass: landing, login, /app, catálogo y disponibilidad
del fixture cerrado devolvieron 401 de Netlify, cinco controles PASS. En navegador
con sesión de Netlify: landing y login renderizan; /app sin sesión Merivo redirige
a /login. El catálogo del fixture cerrado devuelve 404 NOT_FOUND con request_id,
sin detalles SQL. No se usaron credenciales de usuarios humanos o MFA.

No se ejecutaron aquí login autenticado, MFA, roles, reservas, Turnstile, carreras,
replays o respuestas perdidas de extremo a extremo en Netlify. No se presentan
las suites locales del commit anterior como validaciones nuevas del hosting.
El gate y la configuración comercial del fixture siguen cerrados; no se abrió
una ventana de pruebas ni se habilitaron datos reales.

Pendientes: hostname/configuración real Turnstile para este origen, garantía del
header de red frente a falsificación, Auth/MFA con cuentas ficticias autorizadas,
pruebas completas HTTP/crypto/concurrencia y ventana sintética con cierre verificado.
El manifest conserva isolationConfirmed=false hasta completar esa revisión.
No se aplicaron migraciones, cambiaron usuarios/MFA, tocaron otros proyectos,
crearon commits/pushes nuevos o modificaron Vercel/Google Apps Script.

## Continuidad 2026-12-06 — preparación para clientes reales

El propietario pidió avanzar hasta habilitar clientes. Este objetivo no convierte
el staging sintético en producción ni aprueba avisos legales o captación real por
sí mismo. Se preserva el entorno publicado mientras se cierran las dependencias.

### Cambios y pruebas completados

- Turnstile: hostname exacto codex-netlify-readiness--merivo-turnos-staging-free.netlify.app
  agregado y guardado en el widget existente. El panel confirma dos hostnames;
  se conserva Vercel, Managed y sin pre-clearance. No se rotaron/revelaron claves.
  Un primer envío por Enter guardó sin agregar el hostname; se verificó el único
  hostname conservado, se eligió después la opción de alta y se confirmó el total dos.
- Autorización explícita posterior: exactamente dos actores Auth ficticios y un
  negocio nuevo sólo en staging. Creación final: owner y barber, un único TOTP nuevo
  en el owner; cero cambios en los cuatro usuarios/tres factores anteriores.
- Fixture nuevo 894a6359-8150-48d2-84f8-e83faead55b7,
  slug stg-netlify-ea8e9850-682: profesional ligado al barber, servicio ficticio de
  30 minutos y plan de trabajo de prueba. Alta de fixture auditada con actor system.
  No se simularon clientes con usuarios Auth ni claims de sesión.
- Diez controles reales de Auth/Data API PASS: aal1 denegado, owner aal2 autorizado,
  barber sin configuración privada, otro tenant denegado, selectores aislados,
  lectura de horarios ligados de ambos actores, usuarios/MFA anteriores intactos
  mediante huellas de metadata y restauración del respaldo cifrado de credenciales.
- Credenciales y sesiones nuevas sólo en paquete DPAPI privado; respaldo AES-GCM
  externo con recuperación verificada. Ningún password, secreto TOTP o token en
  documentación, repositorio, argumentos de procesos o informes.

Los controles anteriores de los actores se hicieron contra Auth/Data API reales
de Supabase; no se presentan como login/MFA E2E desde el navegador Netlify.

### Nueva regresión descartable

Lint PASS; 361 unitarios en 34 archivos PASS; build estándar PASS con variables de
Supabase/negocio vacías; typecheck PASS. El primer build dentro del sandbox falló
sin diagnóstico webpack útil; el reintento del mismo helper fuera del sandbox pasó.

Docker estaba detenido y el primer harness no pudo crear su red. Se inició Docker
Desktop, se verificó su motor y se ejecutó otra vez el harness en recursos nuevos:
672 pgTAP y 71 escenarios con conexiones independientes PASS, además de SQL/HTTP/E2E
de S1/S2, catálogo, clientes, horarios, agenda, asistencia, portal y reseñas privadas.
Incluye replay, respuestas perdidas, autorizaciones, rollback y tamaños móvil/desktop.
El harness retiró sus contenedores, volúmenes y red; ambos sentinels de conservación
continúan presentes. No se usó la instancia del propietario como fixture.

### Transporte privado y próxima ventana propuesta

Se intentó el acceso temporal oficial usado por Netlify CLI curl, sin exportar ni
persistir cookies de navegador o crear un bypass permanente. La API respondió 404
para este hostname; el auxiliar terminó TRANSPORT_AUTH_FAILED sin ejecutar checks
HTTP de aplicación. No se contabilizan pruebas inexistentes ni se cambia el origen
de la API, simulan credenciales o desactiva protección como alternativa automática.

Para probar HTTP/concurrencia alojada se preparó, sin ejecutar, una ventana de
60 minutos únicamente para el fixture nuevo. El auxiliar exige gate cerrado, cero
otros negocios habilitados, raíz exclusiva, versión vigente, aviso sintético,
auditoría y expiración SQL. Prepara cierre/restauración sin borrar historial.

La interfaz de visibilidad Netlify está abierta para revisión; todavía no se
guardó visibilidad pública. Se pidió aprobación específica de una apertura temporal
del sitio de staging y su restauración a privado. No hay producción publicada.
El gate del fixture permanece cerrado mientras esa aprobación esté pendiente.

### Trabajo mínimo antes de clientes reales

1. Completar las pruebas alojadas: Turnstile real, headers de red falsificados,
   cliente/cliente y cliente/admin, replay, respuestas perdidas, gestión y cierre.
2. Provisionar destino productivo separado. La lista de proyectos observada contiene
   un staging activo y Ecosistema Merivo pausado; no se operó sobre ese proyecto.
   El cupo gratuito efectivo debe confirmarse antes de crear producción. No mezclar
   fixtures con clientes ni reanudar/borrar otro proyecto para conseguir cupo.
3. Preparar y probar el contrato productivo de build/runtime/SQL, cerrado por defecto,
   con origen y secretos nuevos. El contrato actual sólo permite staging y la ventana
   de 24 horas; no se habilita producción renovando esa ventana o usando discardable.
4. Sustituir el aviso y textos de prueba con información real aprobada del responsable,
   contacto, finalidades, retención y atención de derechos. Datos solicitados al
   propietario; no se inventan ni publican sus datos personales como contacto.
5. Habilitar correo Auth del personal mediante proveedor gratuito verificado y probar
   entrega/alta/recuperación. No comprar dominio ni plan ni desactivar MFA/confirmación.
6. Copia cifrada fuera de la PC y restauración; registrar responsables, presupuesto
   medido, procedimiento manual y aceptación del lanzamiento antes de abrir datos reales.

El propietario confirmó que no tiene dominio ni correo transaccional y pidió
preparar una alternativa gratuita. Candidato: Brevo Free, 300 envíos diarios para
acceso del personal, condicionado a cuenta/remitente verificado y entrega real.
Sin dominio propio puede reescribir el remitente; es una solución transitoria,
no una garantía de entrega. No se creó cuenta, aceptaron términos, generaron claves
SMTP, enviaron correos o configuró SMTP remoto. Los clientes siguen sin necesitar
cuenta Auth y no se amplía el alcance a notificaciones de reservas o marketing.

Fuentes: [SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp),
[límites Free Brevo](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan),
[remitentes Brevo](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders),
[cupo Free Supabase](https://supabase.com/docs/guides/platform/billing-faq).
No se declara costo cero productivo ni lanzamiento completado por esta preparación.

## Ventana alojada 2026-12-07 — creación PASS, cambios bloqueados

Continuación del propietario tras la propuesta concreta de ventana sintética.
El sitio de staging se abrió temporalmente, sin publicar una versión de producción.
Se verificó y restauró después Private para producción y previews. No se ingresaron
datos reales ni se cambió una cuenta, MFA, migración o permiso de negocio existente.

El preflight detectó un defecto del fixture de la sesión anterior: business_settings
había heredado public_booking_enabled=true del esquema. El gate global permanecía
cerrado, pero el fixture no tenía la bandera comercial cerrada que se había asumido.
Se corrigió sólo ese negocio nuevo bajo raíz y versión 1, sin turnos, con auditoría:
public_booking_enabled=false y allow_any_staff=false. No se editó la migración ni
otros negocios. Un primer intento de normalización usó un schema incorrecto para
la comprobación de turnos y revirtió sin efectos; se verificó la tabla y se reintentó.

La ventana real se abrió con vencimiento 2026-12-07T04:08:54.635Z y se cerró a
2026-12-07T03:15:54.908Z (00:15:54 ART), antes de ese vencimiento. Se conserva el
identificador de aviso sintético preparado el día anterior; no es un aviso real.

### Resultados alojados nuevos

- 32 controles HTTP/estado PASS, con Netlify → aplicación → Supabase real:
  catálogo y 35 slots proyectados sin datos ajenos, Auth ausente 401, origen/headers
  y cross-site 403, otro negocio 404, owner y barber con sus sesiones reales,
  clientes/reseñas privados denegados al barber y otro tenant inaccesible.
- Cookie de intento con HttpOnly, Secure y SameSite=Lax. Dos valores sintéticos
  distintos de x-nf-client-connection-ip y una cadena X-Forwarded-For/Vercel falsa
  no cambiaron la identidad observada de la cuota: mismo contador persistente,
  sin registrar IP real o hashes de red en el informe. Esta prueba no es identidad
  verificable por persona ni sustituye otras pruebas de concurrencia.
- Navegador: profesional/servicio explícitos, aviso sintético leído, datos ficticios,
  fecha 9/12 09:00, ARS 1600 y 30 minutos; creación confirmada con Turnstile real.
  Managed validó sin interacción CAPTCHA manual. No se extrajeron respuestas del
  widget ni se usaron desafíos dummy o resultados Siteverify simulados.
- Intercambio del enlace de gestión y eliminación del fragmento PASS; detalle
  persistente correcto y reseña del turno futuro bloqueada hasta después del fin.
- Reprogramación pública FALLÓ con precondición requerida; refrescar el detalle no
  resolvió el rechazo. La cancelación administrativa HTTP, enviando If-Match explícito,
  devolvió también 428 PRECONDITION_REQUIRED. No se declara autogestión Netlify PASS.

Se detuvieron las pruebas de mutación dependientes. La reserva ficticia
707c98af-f6df-4449-86fd-2ecab9b40a73 se canceló por la RPC administrativa existente,
con la sesión aal2 real del owner ficticio y versión explícita. Estado final
cancelled, versión 2. No se usó postgres como sustituto de ese actor.

Una captura automática de accesibilidad incluyó la capacidad del enlace sintético.
No se reproduce su valor aquí. Se revocó esa generación bajo raíz y auditoría;
las observaciones posteriores se limitaron al contenido visible sin ese enlace.
No hay evidencia de un token de cliente real o un secreto en Git; es una limitación
de captura del operador que debe evitarse en futuras pruebas.

Verificación independiente final: gate false, cero negocios habilitados, cero
reservas u ocupaciones activas del fixture, cero capacidades vigentes y HTTP anónimo
401 de Netlify. Se conservan dos eventos y un cliente ficticio, sin borrar historia.

### Corrección local candidata de precondiciones, todavía sin publicar

Evidencia: cliente envía la versión explícita mediante If-Match; en ambos recorridos
alojados la RPC recibe una precondición ausente y devuelve 428. La misma operación
administrativa con p_expected explícito funciona directamente en Data API. Se
investiga transporte/adaptador; no se ha instrumentado el salto exacto que pierde
el header ni se afirma corregido el hosting por superar tests locales.

Cambio compatible propuesto:

- Cliente conserva If-Match y añade X-Merivo-If-Match con exactamente el mismo tag,
  incluidos los tags compuestos de asistencia. No deriva versiones del estado actual.
- El servidor usa la copia únicamente si falta el header estándar y coinciden sitio
  real/configurado/sellado, contexto branch-deploy, rama aprobada, origen canónico,
  modo staging/netlify-direct y ausencia de Vercel. Fuera de ese candidato la copia
  sola no satisface la precondición. Producción sigue bloqueada.
- Si ambos headers difieren, 400. Si faltan ambos, sigue la precondición requerida
  428 de cada recurso. Las validaciones originales de tags, máximo de versión,
  autorización previa, replay y comparación SQL permanecen en su posición original.
- No amplía roles, grants, identidad, RLS o funciones SQL. No acepta If-Match débil
  como sustituto; los validadores existentes conservan su rechazo. No fusiona la
  precondición con Idempotency-Key ni modifica el resultado/auditoría de replays.

Archivos funcionales: lib/http/if-match.ts; handlers auth, services, customers,
availability, appointments, attendance y public-booking; cliente public-booking y
componentes de clientes, horarios, agenda y asistencia. Tres archivos de tests nuevos.
Se conserva estructura, stack, UI, dependencias y las 21 migraciones intactas.

Regresión nueva posterior a la corrección: 384 unitarios en 37 archivos PASS, lint,
typecheck y build PASS; 672 pgTAP, 71 escenarios con conexiones independientes y
SQL/HTTP/E2E descartables PASS, con recursos retirados. Son ejecuciones de este lote;
no se confunden con los 32 controles alojados del commit anterior ni demuestran que
la nueva copia alcance el origen real de Netlify. La revisión React no alteró hooks,
estado, accesibilidad o estilos; sólo construcción de headers y sus imports.

Empaquetado Netlify Linux PASS (1 min 51,5 s): SSR y middleware Edge generados,
sin credenciales copiadas ni despliegue solicitado. Revisión de 5215 archivos del
artefacto: cero rutas de secretos, sesiones, backups o archivos privados. El runner
usa docker --rm; su ejecución terminó con código 0. La consulta independiente
posterior requirió acceso de lectura al pipe Docker fuera del sandbox y confirmó
que el contenedor de este run ya no existe.

Lote candidato: 20 archivos, incluidas las constancias locales de publicación
anterior y destino staging; sin cambios de dependencias o migraciones. Detección
de patrones y alta entropía: tres coincidencias revisadas, todas referencias
públicas (documentación Brevo, commit GitHub e identificador de deployment Vercel).
Ningún secreto real o probable identificado en el lote. Inventario y hashes se
conservan localmente en el registro privado de revisión.

Una nueva publicación requiere autorización específica:
el permiso anterior cubrió exclusivamente los 29 archivos del commit 45562ce.
No se crearon commits, push, PR, merge, despliegue nuevo o migraciones por esta corrección.

## Actualización 2026-12-08 — publicación autorizada y cierre de prueba

La autorización posterior permitió publicar únicamente los 20 archivos revisados:
commit 8bdb9ce, rama codex/netlify-readiness, deploy 6b1629ee4ce2698b4e81632f ready.
Main y staging-readiness conservan sus commits. Nueva ventana sintética del 7/12:
32 controles HTTP PASS; creación Turnstile y reprogramación públicas PASS. La
cancelación quedó ante CAPTCHA interactivo y no se completó. Se verificó esa
ausencia en eventos; limpieza posterior mediante owner ficticio real, sin atribuir
ese resultado al circuito público. Ventana vencida cerrada explícitamente al
retomar, privacidad restaurada, cero turnos/ocupaciones/tokens activos y HTTP 401.

El gate de escritura vencía automáticamente; la visibilidad Netlify no se cerró
sola mientras se esperaba la intervención humana. Preparar cierre independiente
antes de otra ventana. Evidencia, límites y siguiente lote en
PRODUCTION_READINESS_REPORT.md. El propietario proporcionó responsable/contacto
y eligió Drive para respaldo cifrado; borrador en PUBLIC_PRIVACY_NOTICE_DRAFT.md,
sin publicación web, subida de backups o habilitación real. Estos documentos
posteriores quedan locales y no generan otro push o deploy.
