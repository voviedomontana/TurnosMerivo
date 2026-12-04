# Preparación TLS del backend de staging — 2026-11-03

## Alcance y estado

Continuación solicitada después del estado del roadmap. Se implementó localmente
la configuración opcional DATABASE_SSL_CA. No se publicó ni desplegó este cambio.
La conexión desde Vercel con el rol app_server sigue pendiente; el circuito público
permanece cerrado. No hay migraciones nuevas ni cambios de cuentas, MFA, grants,
dependencias, interfaz o funcionalidades de negocio.

## Archivos del cambio

- src/lib/database/config.ts: parser de SSL con CA pública opcional.
- src/lib/database/server.ts: pasa esa configuración al cliente postgres existente.
- .env.example: variable vacía e instrucciones de alcance servidor.
- tests/unit/database-config.test.ts: certificados y compatibilidad de loopback.
- tests/unit/database-server.test.ts: integración del getter con el cliente simulado.
- docs/CHANGELOG.md y este informe: alcance, evidencia y pendientes.
- docs/STAGING_ACTIVATION_REPORT.md: enlace al avance posterior.
- docs/STAGING_TURNSTILE_SETUP.md: preparación manual del proveedor pendiente.

STAGING_TARGET_PENDING.json y el informe de activación ya estaban pendientes en el
árbol de trabajo antes de este cambio; no son una nueva activación remota.

## Contrato de configuración

DATABASE_SSL_CA es opcional, sólo de servidor y contiene un único certificado de
CA pública X.509 en PEM con saltos de línea reales, hasta 16 KiB. Obtenerlo del panel
del proyecto aprobado; no aceptar certificados de origen desconocido. No utilizar
una clave privada ni pegar secretos en esta variable. Una CA configura confianza:
el parser verifica formato y atributo CA, no acredita por sí mismo su procedencia.

En conexiones remotas se mantiene rejectUnauthorized:true, con o sin CA explícita.
Node valida cadena, vigencia y hostname durante el handshake; no se reemplaza
checkServerIdentity ni se desactiva la confianza global. PEM inválido, varios
certificados, material adicional o tamaño excesivo provocan un error genérico sin
copiar el valor. Las secuencias literales backslash-n no sustituyen saltos reales.

Las conexiones de loopback conservan SSL desactivado como antes. Si falta la URL,
el getter devuelve null sin construir un cliente ni exigir la CA. Se preservan
el parser de URL/rol restringido, prepare:false y max:2. La CA queda fijada al
cliente cacheado: los cambios de entorno requieren un proceso/deployment nuevo.

## Validaciones nuevas

npm run format:check global: PASS.

| Comprobación                                  | Resultado real                                                             |
| --------------------------------------------- | -------------------------------------------------------------------------- |
| npm run lint                                  | PASS                                                                       |
| npm run typecheck                             | PASS                                                                       |
| npm run test                                  | PASS: 279 tests, 28 archivos                                               |
| npm run build                                 | PASS, variables Supabase/DB/reservas vacías en el proceso                  |
| TLS local Node → pooler compartido de staging | PASS: CA oficial, TLS 1.3                                                  |
| CA ajena                                      | Rechazada: SELF_SIGNED_CERT_IN_CHAIN                                       |
| Hostname incorrecto con CA oficial            | Rechazado: ERR_TLS_CERT_ALTNAME_INVALID                                    |
| HTTP sobre build local sin base configurada   | PASS: landing/login 200; dos rutas públicas 503 UNAVAILABLE con request_id |

La prueba TLS negoció SSL sin autenticarse ni enviar SQL: no demuestra conexión
app_server, identidad de una base concreta ni ejecución desde Vercel. No se leyeron
credenciales para esa prueba. El getter se probó con postgres simulado y la misma
configuración SSL se usó en el handshake real. Evidencia privada ignorada:
test-results/staging-activation/tls-ca-probe.json, tls-build.json y
tls-http-smoke.json. El sandbox inicialmente impidió DNS y acceso HTTP local;
las repeticiones autorizadas fuera de esa restricción pasaron. No fueron fallos
de permisos PostgreSQL ni se relajó TLS para resolverlos.

No se repitieron pgTAP, concurrencia PostgreSQL ni E2E de reservas alojadas en este
bloque: no hubo cambios SQL/UI y faltan las credenciales operativas del circuito
público. Los resultados históricos no se presentan como ejecuciones nuevas.

Revisión de seguridad del árbol candidato: 313 archivos, cero hallazgos sin
clasificar. Se revisaron dos alertas nuevas de fixtures: un encabezado literal de
clave inválida sin material criptográfico en el test negativo, y una contraseña
sintética seguida del hostname público del pooler detectada como email. No son
secretos ni información personal; las excepciones son por archivo y huella exacta,
no exclusiones globales. Los archivos privados de test-results siguen ignorados.
Las 18 migraciones, dependencias y config.toml no presentan diff. main conserva
7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3 y HEAD sigue en
bfdc368ea63b8bcaa3cf2fbbe63cbe4744f89fd2: no hubo commit ni push.

## Pendientes para staging

1. Revisar y autorizar publicación del diff concreto en codex/staging-readiness y
   reconstrucción del Preview protegido; conservar main y las 18 migraciones.
2. Configurar CA y credencial app_server restringida en Preview, sin usar postgres
   o service_role como backend rutinario ni ampliar grants; verificar desde Vercel.
3. Crear cuenta/widget Turnstile: el usuario confirmó que aún no existen. Guía en
   STAGING_TURNSTILE_SETUP.md; la búsqueda de plugins no encontró uno disponible.
4. Completar custodia/rotación/recuperación de claves y pruebas públicas sintéticas
   antes de abrir un gate temporal. No habilitar reservas reales por este informe.

Referencias consultadas: [conexiones Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres),
[X509Certificate en Node 24](https://nodejs.org/docs/latest-v24.x/api/crypto.html#class-x509certificate).
