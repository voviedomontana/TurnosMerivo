# Correo entregado y origen productivo — 2026-12-11

Estado actualizado: entrega SMTP confirmada; corrección validada y desplegada como
candidato privado. Email, contraseña y MFA del titular confirmados; Session Barber
Studio creado con reservas cerradas. Alta en SESSION_BUSINESS_ACTIVATION_REPORT.md.
No hay reservas reales habilitadas. No se modifican migraciones, funciones SQL,
dependencias, identidad visual o funcionalidades de negocio.

## Correo y acceso

El titular autorizó la invitación al contacto aprobado. El primer intento falló;
el log Auth confirmó SMTP 525 Unauthorized IP address. Brevo registró un origen
Amazon a esa misma hora. El titular aprobó únicamente esa dirección y completó
personalmente su verificación SMS. Se comprobó una sola IP autorizada, filtro SMTP
activo y origen de la PC excluido; sin rangos o desactivación de protecciones.

Un único reintento autorizado creó el acceso Auth y el titular confirmó que recibió
el correo. No se leyó o guardó su código. SQL de sólo lectura confirmó un usuario
invitado, cero factores MFA, cero negocios y cero modos runtime habilitados. No se
asignaron membresías, permisos de negocio o una contraseña. Los factores y cuentas
anteriores se conservaron. Alta, contraseña y enrolamiento MFA desde la web real
siguen pendientes; la recuperación sin sesión tampoco está implementada.

El resultado prueba entrega de esta invitación. No acredita una IP de salida
inmutable, entregabilidad sostenida con Gmail ni el envío desde la Server Action
administrativa productiva: no se cargó Auth Admin en Netlify.

## Origen de compilación

El guard y next.config usaban DEPLOY_PRIME_URL para fijar el origen productivo.
Netlify distingue esa URL de despliegue del dominio principal publicado mediante
URL. La API asocia los candidatos al alias de la rama de lanzamiento; el dominio
canónico aprobado es https://merivo-turnos.netlify.app.

El diagnóstico oficial NETLIFY_BUILD_DEBUG produjo otra salida 2 del guard, sin
publicación. Sus logs no aportaron el valor efectivo de DEPLOY_PRIME_URL; no se
presenta como una observación directa de esa variable. Se retiró después la única
variable temporal y se verificaron las catorce originales, Free, privacidad y pausa.
Deploy diagnóstico: 6b1bf6a55135a7bd33210a9f, fuente 06743de2e611f1f2c22317d613da2da01f786527.

La corrección usa URL exclusivamente en producción y conserva DEPLOY_PRIME_URL en
staging. El guard y el origen compilado usan la misma selección. Se mantienen:

- HTTPS, host canónico Netlify sin paths, queries, credenciales o alias y coincidencia
  exacta con PUBLIC_BOOKING_ORIGIN; sin fallback cuando falta URL.
- Contexto y rama autorizados, sitio y base separados, bloqueo de PR/previews,
  Vercel y recovery keys, y gate PostgreSQL cerrado.
- Validación de host/origen de solicitudes y funciones administrativas intactas.

Una prueba previa reprodujo ocho fallos con el código anterior. Después se verificó
la compilación con URL canónica y alias en DEPLOY_PRIME_URL, así como rechazos de
URL vacía, HTTP, ajena, alias, path, query y userinfo. Staging sigue rechazando un
DEPLOY_PRIME_URL ajeno aunque URL coincida con su origen aprobado.

Referencia del proveedor:
[URLs y metadatos de build](https://docs.netlify.com/build/configure-builds/environment-variables/#deploy-urls-and-metadata).
La corrección contractual superó después el build alojado, como se registra al
final; no se cambia ninguna variable reservada para aparentar un contexto permitido.

## Archivos de código

- next.config.ts: origen canónico compilado según entorno.
- scripts/netlify-build-guard.mjs: misma selección, con condiciones estrictas previas.
- scripts/test-netlify-build-isolated.mjs: metadatos sintéticos coherentes en la copia
  descartable; no se copian secretos o ajustes reales de la cuenta.
- tests/unit/production-booking.test.ts y netlify-build.test.ts: regresión y denegaciones.

Los informes operativos de base, hosting, Turnstile, SMTP y candidato anteriores se
conservan y actualizan con referencias históricas explícitas; CHANGELOG registra el
motivo. No se reescribe arquitectura histórica.

## Validaciones nuevas

| Comprobación                                        | Resultado real                                                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Lint                                                | PASS                                                                                                      |
| Formato                                             | PASS sobre el lote final antes de publicar                                                                |
| Typecheck                                           | PASS                                                                                                      |
| Unitarios                                           | 424 PASS, 40 archivos                                                                                     |
| Build Next.js local                                 | PASS con conexiones vaciadas; primer intento sandbox falló sin diagnóstico webpack detallado              |
| Build/adaptador Netlify Linux, producción sintética | PASS; SSR y Edge empaquetados, sin despliegue, 2m 2.4s de Netlify Build                                   |
| SQL pgTAP                                           | 697 PASS en contenedores nuevos, fuentes históricas comprobadas                                           |
| Conexiones independientes                           | 72 escenarios PASS                                                                                        |
| HTTP/E2E descartable                                | PASS: S1/S2, permisos, MFA, catálogo, clientes, horarios, agenda, asistencia, reservas y reseñas privadas |
| Cierre y aislamiento remotos                        | PASS en sólo lectura; sin fixtures en producción                                                          |

El ensayo de navegador incluye respuesta perdida, replay, cookies/tokens,
reprogramación/cancelación, cutoffs/versiones, cuotas compartidas, aislamiento,
layouts móvil/escritorio y correcciones de asistencia. No sustituye Turnstile real
o pruebas sobre el candidato alojado. El runner eliminó sólo sus contenedores,
volúmenes y red descartables; no usó la base local del propietario.

Advertencias conservadas: el empaquetado informó dependencias transitivas
deprecadas, locale y una actualización del plugin disponible. No se cambió el
lockfile ni se actualizaron dependencias fuera de alcance. El límite gratuito sigue
sin una medición de carga real sostenida.

## Publicación y siguientes controles

Lote publicado: cinco archivos de código/pruebas y siete documentos, únicamente en
codex/production-readiness. Se revisaron inventario/hash, secretos conocidos, alta
entropía y privacidad antes de staging explícito y publicación. Se excluyeron .private,
recibos, .env, respaldos y artefactos de tests. main se conservó sin merge o PR.

Después de publicar el lote se solicitó un único candidato privado del commit
revisado, con logs privados y builds nuevamente detenidos. Las rutas se comprobaron;
la activación del responsable sigue pendiente antes de habilitar un negocio. No se
considera terminado el MVP por aceptar un correo o compilar una copia sintética.

Pendientes de apertura: alta/MFA y recuperación del personal,
aviso final, custodia externa productiva, carga real del negocio y políticas,
pruebas públicas alojadas y consumo del plan gratuito. El SMTP del personal no
agrega notificaciones comerciales, marketing o correos de reservas al alcance.

## Actualización: publicación y candidato alojado

Se revisaron doce archivos explícitos, contenidos y hashes. Control de secretos
conocidos, credenciales, JWT, rutas privadas, correos y alta entropía PASS: cuatro
alertas correspondían a URLs de documentación oficial y una al userinfo sintético
rechazado por una prueba. Se clasificaron individualmente; cero hallazgos pendientes.
No se publicaron archivos ignorados, claves, sesiones, respaldos o artefactos locales.

Commit 4b278120e02a836029b6b7146fae2fa288456f66 publicado únicamente en
codex/production-readiness; doce archivos, 872 inserciones y seis eliminaciones.
Verificación remota PASS. main conserva 7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3;
sin merge, PR o force push.

Se solicitó un único build del nuevo commit, conservando logs privados y restaurando
inmediatamente stop_builds=true. Deploy 6b1bf972b89b2560cd2a6776, contexto production,
commit esperado, estado ready y published_deploy coincidente. La publicación del
artefacto permanece detrás de la protección privada de Netlify en todos los contextos;
no equivale a abrir el sitio a clientes. No se habilitó el gate PostgreSQL.

Pruebas alojadas nuevas:

- Navegador con sesión del proveedor: /login muestra formulario activo y marca;
  /seguridad sin sesión de aplicación redirige a /login; /auth/alta muestra email,
  código de seis dígitos y Confirmar mi email. Logo cargado.
- HTTP HTTPS sin cookies: /login y /auth/alta devuelven 401 de protección privada.
- SQL de sólo lectura después del despliegue: un usuario, cero factores MFA,
  cero negocios y cero modos runtime habilitados, sin fixtures productivos.
- Consola del navegador: un TypeError de MutationObserver.observe, sin fuente
  identificada. No hay referencias a MutationObserver en src/public; no se atribuye
  automáticamente a la aplicación o al toolbar del proveedor. Las rutas y formularios
  se renderizaron; no se declara consola limpia ni alta completa por este smoke test.

La compatibilidad del origen queda comprobada por el build alojado exitoso. Sigue
pendiente que el titular complete OTP, contraseña y MFA; no se modifican sus
credenciales por el agente. El registro posterior al despliegue de esta sección
queda local después del commit fuente; sus evidencias privadas permanecen ignoradas.

## Verificación del alta del titular

Después de que el titular devolvió el control, SQL de sólo lectura confirmó email
verificado y contraseña configurada mediante indicadores booleanos calculados por
el servidor; no se devolvió, imprimió o guardó el hash. Cero factores TOTP verificados.
La pantalla /seguridad muestra Configurar autenticador y todavía no muestra Segundo
factor verificado para esta sesión. Por ello no se marca MFA completo ni se le pide
al titular repetir el cambio de contraseña. El enrolamiento y sus códigos deben
completarse personalmente; no se leen QR, semillas, contraseñas o códigos.

### Actualización: MFA y panel verificados

Tras el enrolamiento completado personalmente por el titular se verificó un factor
TOTP válido en SQL, sin leer su secreto. /seguridad confirmó Segundo factor verificado
para esta sesión; /app mostró el selector vacío con el usuario esperado. Email y
contraseña siguen configurados. Cero membresías, cero negocios y cero modos runtime
habilitados. No se modificaron credenciales, sesiones, grants o datos durante la
verificación. El ciclo de activación y MFA alojado queda comprobado para esta sesión;
no equivale a probar recuperación sin sesión o todos los futuros ingresos.

Se preparó una propuesta privada, todavía sin ejecutar, para crear exclusivamente
el primer negocio y asignar al usuario existente como propietario: nombre Merivo,
slug merivo y futura ruta /b/merivo, sujetos a confirmación del negocio real. Requiere
preflight, raíz, revalidación y auditoría de mantenimiento en la misma transacción;
sin crear platform_admin, nuevas cuentas o fixtures. Preserva sitio privado,
public_booking_enabled=false y gates cerrados. El nombre del comprador no se infiere
por extensión de la marca del producto.
