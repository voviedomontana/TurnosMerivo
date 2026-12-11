# Acceso Auth y candidato privado — 2026-12-09

Estado: configuración Auth alineada; candidato alojado bloqueado por el guard de
origen. No hay versión publicada ni reservas reales abiertas. Sin cambios en
código, dependencias, migraciones, cuentas, contraseñas o factores MFA.

Actualización posterior del 2026-12-11: la invitación fue autorizada, aceptada por
Supabase y recibida por el responsable después de autorizar sólo la IP observada
de Auth. Estado actual del correo en PRODUCTION_SMTP_PREPARATION_REPORT.md. Las
observaciones de cero cuentas y ausencia de envíos de este informe son del 9/12.

## Auth: cambios y verificación

- Site URL productiva https://merivo-turnos.netlify.app persistida; sin redirects
  adicionales, comodines o localhost.
- Plantilla Invite user del repositorio guardada y cuerpo verificado tras recargar:
  marca Merivo, Token y enlace SiteURL/auth/alta. No se envió un correo para probarla.
- OTP remoto de ocho a seis dígitos; reabrir el proveedor confirma seis y expiración
  de 3600 segundos. Contraseña mínima de diez ingresada y guardado exitoso; lectura
  protegida por redacción, sin comparación posterior del valor privado.
- TOTP habilitado, máximo de factores alineado de diez a dos y verificado en UI.
  Sesión AAL1 limitada a quince minutos preservada. SMS MFA deshabilitado.
- HTTP de configuración Auth PASS: registro público deshabilitado, confirmación
  de email requerida y proveedor email activo; no se probaron altas públicas.
- SQL de sólo lectura en la base productiva: cero usuarios, factores MFA y negocios;
  una fila runtime, cero modos habilitados y cero vínculos productivos configurados.

La invitación al contacto del responsable está preparada sin enviar, pendiente de
confirmación específica para crear su primer acceso Auth persistente. No concede
por sí misma membresías o permisos sobre un negocio. El filtro IP SMTP permanece
activo y su comportamiento desde Supabase Auth todavía no está demostrado.

La recuperación de contraseña sin sesión no está implementada en la aplicación.
No se presenta como resuelta por configurar SMTP o la plantilla de alta.

## Candidato Netlify: ejecuciones reales

Fuente remota comprobada en sólo lectura:

- codex/production-readiness: 06743de2e611f1f2c22317d613da2da01f786527.
- main: 7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3, conservada.
- Sin diferencias locales en src, scripts, migraciones, dependencias o netlify.toml.

Cuenta Free, sitio y previews privados con autenticación del proveedor para todos
los contextos. Se fijaron y comprobaron logs privados antes de iniciar el build.
Catorce variables, cinco secret y contexto production exclusivo comprobados; no
se imprimieron sus valores. Se conservan PR omitidos y untrusted_flow=review.

| Intento                                               | Deploy                   | Resultado                                                           |
| ----------------------------------------------------- | ------------------------ | ------------------------------------------------------------------- |
| Primer candidato privado                              | 6b19947761ea2b2b53a49931 | Error, guard de origen, salida 2                                    |
| Reintento sin parámetro branch en la solicitud        | 6b199521ac2632fb103d75b7 | Error, guard de origen, salida 2                                    |
| Diagnóstico con filtro temporal de metadatos públicos | 6b1995f31acd665a2319fc70 | Error, guard de origen, salida 2; no apareció la salida diagnóstica |

El segundo intento evaluó si omitir branch cambiaba el comportamiento del contexto
productivo; no resolvió el problema. En el tercero el filtro temporal fue aceptado
y leído por API, pero no produjo la salida esperada en esta ejecución manual. No
se considera diagnóstico exitoso ni se afirma haber leído DEPLOY_PRIME_URL real.
No se repetirán builds iguales sin nueva evidencia o una corrección comprobada.

Los diez controles del guard corrieron; sólo branch_origin_pinned devolvió false.
Contexto production, rama, sitio, separación de base, ausencia de PR/recovery key
y modo explícito pasaron. El build se detuvo antes de Next.js. No es una regresión
de las pruebas del motor ni prueba de funcionamiento de la aplicación alojada.

La API asocia los candidatos al alias
https://codex-production-readiness--merivo-turnos.netlify.app, mientras el origen
aprobado es https://merivo-turnos.netlify.app. force_ssl=true y la URL SSL canónica
están presentes. Esto orienta el diagnóstico, pero no acredita por sí solo el valor
exacto de DEPLOY_PRIME_URL dentro del build. No se sustituyeron variables reservadas,
simuló staging, aceptaron dominios arbitrarios o relajó el guard para publicar.

Después de cada solicitud se restauró stop_builds=true; después del diagnóstico se
restauró también build_filter a su valor previo. La privacidad y logs privados se
comprobaron por API. Ningún candidato quedó publicado. No hubo commit o push nuevo.

## Controles y siguiente paso

Comprobaciones nuevas: Auth HTTP PASS, consulta SQL de sólo lectura PASS, identidad
remota Git PASS, políticas de hosting y variables PASS, persistencia de ajustes Auth
en UI PASS con las limitaciones de redacción indicadas. Los tres intentos alojados
fallaron; no se cuentan como build PASS. Formato de los informes y diff se verifican
por separado. No se reejecutó la suite SQL/E2E ni se usaron fixtures productivos.

Para cerrar esta unidad:

1. Obtener evidencia mínima de los metadatos públicos efectivos del build y probar
   la corrección de compatibilidad con el origen canónico. Mantener fail-closed,
   contexto/rama/sitio/base pinados y denegación de previews y orígenes alternativos.
2. Ejecutar un candidato privado exitoso; probar sus rutas de acceso sin abrir el
   gate de reservas ni convertir producción en entorno de fixtures.
3. Con autorización específica, enviar una invitación al responsable y comprobar
   recepción, origen SMTP y código de alta. Contraseña y enrolamiento MFA los
   completa el titular; no pedirlos por chat o escribirlos en scripts.

Continúan pendientes aviso final, custodia externa productiva, recuperación sin
sesión, carga real del negocio, pruebas alojadas del circuito y medición del consumo.
No se compraron servicios ni se alteraron staging, base local, Ecosistema o GAS.
