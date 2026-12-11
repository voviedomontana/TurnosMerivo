# Correo entregado y origen productivo — 2026-12-11

Estado al preparar la publicación: entrega SMTP confirmada; corrección del origen
validada localmente y en descartable, todavía pendiente de comprobación alojada.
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
Esta corrección contractual todavía debe superar el build alojado; no se cambia
ninguna variable reservada de Netlify para aparentar un contexto permitido.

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
| Formato                                             | PASS antes del cierre documental; se repite sobre el lote final                                           |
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

Lote previsto: cinco archivos de código/pruebas y siete documentos, únicamente en
codex/production-readiness. Revisar inventario/hash, secretos conocidos, alta
entropía y privacidad antes de staging explícito y publicación. No incluir .private,
recibos, .env, respaldos o artefactos de tests. Conservar main sin merge o PR.

Después de publicar el lote: solicitar un único candidato privado del commit
revisado, conservar logs privados y restaurar builds detenidos. Probar rutas y
activación del responsable antes de habilitar un negocio. No considerar terminado
el MVP por aceptar un correo o compilar una copia sintética.

Pendientes de apertura: candidato alojado, alta/MFA y recuperación del personal,
aviso final, custodia externa productiva, carga real del negocio y políticas,
pruebas públicas alojadas y consumo del plan gratuito. El SMTP del personal no
agrega notificaciones comerciales, marketing o correos de reservas al alcance.
