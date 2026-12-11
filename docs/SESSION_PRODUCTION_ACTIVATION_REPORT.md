# Continuidad productiva de Session — 2026-12-11

Estado: en preparación. El titular pidió completar la aplicación real manteniendo
los planes gratuitos. Este informe registra la ejecución nueva; no declara una
apertura pública ni reutiliza resultados históricos como comprobaciones actuales.

## Preflight actual

- Supabase vdcqybdjsmwapvkoghqj, organización Merivo: plan free confirmado.
- Historial de 22 migraciones; tres profesionales activos sin cuenta vinculada,
  cinco servicios y un owner con un TOTP verificado. Cero clientes y turnos.
- Los precios numéricos todavía son los de apertura; la migración de promociones
  20261211161406 está pendiente de activación remota.
- public_booking_enabled=false y los tres modos runtime cerrados.
- Netlify merivo-turnos: Free, asignación de 300 créditos. Eso no representa el
  saldo disponible. Lectura posterior del panel: 254,5/300 créditos restantes,
  45,5 consumidos, período 4/12–3/1/2027; $0 y sin tarjeta configurada. El proveedor
  indica que la contabilización puede demorarse. Sitio privado en todos los contextos, logs privados, builds
  detenidos, PR previews omitidos y rama codex/production-readiness exclusivamente.
- Deployment vigente 6b1c170d5dc08608f1974460, ready, fuente 33443a9d184ef4cc04bed9ce1f509696ec843bf8.
- Catorce variables, cinco secretos, todos sólo production; sin Auth Admin o recovery
  key en hosting. Faltan las dos variables públicas del aviso de privacidad real.

## Validaciones nuevas previas a publicar

- Lint, format:check y typecheck PASS.
- Unitarios: 457 pruebas, 43 archivos, PASS.
- Runner completo descartable con UI: 731 assertions SQL, 76 escenarios de conexiones
  independientes, HTTP y E2E PASS. Incluye promociones, expiración/replay, login/MFA,
  recuperación, roles/invitaciones, catálogo, clientes, horarios, agenda, asistencia,
  reseñas y aislamiento de marca. Recursos de prueba eliminados al terminar.
- Empaquetado Linux de Netlify con configuración productiva sintética PASS: build
  Next.js, Functions y Edge Functions, salida 0. No contiene .env, credenciales o
  datos del titular. El instalador informó dependencias/plugins deprecados o con
  versión posterior disponible; no se actualizaron dependencias dentro de este lote.

## Respaldo previo

Se generó una copia nueva de producción mediante pg_dump de sólo lectura y TLS
verificado. Se cifró con AES-256-GCM y clave de recuperación separada existente;
no se escribió un dump en texto plano ni se subió a Drive en esta etapa.
Archivo: production-before-promotions-2026-12-11T20-38-25-925Z.encrypted.json.
Tamaño cifrado: 924010 bytes. SHA-256:
77843c9faca6c794a68fb9b5fa3ea55a8facf2e7e3a25d69039f7ee386d9a717.

Restauración local en un PostgreSQL descartable sin red: PASS. Coinciden tablas
críticas, propietarios y ACL: un usuario, un factor MFA, un negocio, un miembro,
cero clientes/turnos, veinte auditorías y veintidós migraciones. El contenedor fue
eliminado. No demuestra recuperación alojada del servicio Auth, de sus secretos
externos o de objetos de Storage. La copia sigue en una sola computadora hasta
verificar un destino externo y su restauración descargada.

## Observaciones de seguridad y presupuesto

El advisor actual informa funciones SECURITY DEFINER de api ejecutables por
authenticated. Es el contrato de RPC autorizado; revisar sus guardas, MFA y tenant,
no revocar indiscriminadamente el acceso ni ampliar permisos para silenciar avisos.
Las pruebas de autorización y RLS anteriores pasaron en la ejecución nueva.

También informa protección de contraseñas filtradas deshabilitada. El proveedor
la reserva a Pro o superior; no se contrata ese plan ni se oculta el pendiente.
Se conservan las medidas existentes de contraseña, MFA y autorización. Referencia:
[seguridad de contraseñas](https://supabase.com/docs/guides/auth/password-security).

## Próximas operaciones y gates

1. Publicación revisada de promociones sólo en codex/production-readiness, main intacta.
2. Despliegue privado compatible y migración nueva coordinados con respaldo previo.
3. Carga de importes y ventana del 13/12 de 12:00 a 20:00 Buenos Aires mediante el
   flujo autorizado; verificar horarios martes–sábado y excepción de inauguración.
4. Resolver emails/alta/vínculo de los tres barberos y prueba de recuperación separada.
5. Custodia externa de producción, aviso final, consumo y pruebas alojadas pendientes.
6. Abrir el circuito real sólo después de comprobar todos sus requisitos.

No se modifican cuentas/MFA del titular, Google Apps Script, Ecosistema Merivo,
staging o su base local como efecto de estas comprobaciones. La demo del inversor
es independiente y no se convierte en backend de producción.
