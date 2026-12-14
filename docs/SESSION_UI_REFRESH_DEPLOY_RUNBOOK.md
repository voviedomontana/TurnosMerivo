# Runbook de despliegue: renovación UX/UI de Session y avisos del personal

Fecha: 2026-12-13. Para el agente que ejecute el despliegue. Este documento
describe pasos; **no autoriza** ninguno. Cada paso marcado con 🔒 necesita la
autorización explícita del titular en el chat de ese agente, en el momento.

## 1. Qué se despliega

| Dato              | Valor                                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Rama de trabajo   | `codex/session-ui-refresh` (en GitHub)                                                                                     |
| Commit a publicar | Punta de la rama: `9d58d79` (UI y avisos) + estados, reportes, bloqueos, historial + runbook                               |
| Base              | `f02f4328c19e67594021e659d8fa98e247b2163b` (publicado hoy; fast-forward directo)                                           |
| Migración 24      | `20261213120000_staff_notices.sql`, SHA-256 `37bb72c57436e131083880bfb3b7d41fd68c03d3b28da53b41fe4174477988fd`             |
| Migración 25      | `20261213150000_attendance_service_states.sql`, SHA-256 `47941ccbd5d5eec9ef05153260b0cd76d5c3d2010f02a6e1b3b85abfa889d0b0` |
| Migración 26      | `20261213180000_business_reports.sql`, SHA-256 `89c0272ddf0374ee78b5375e8b42e79a46b71e88ea2fc35baa097400429b2d40`          |
| Migración 27      | `20261213200000_customer_history.sql`, SHA-256 `67a1fc272226389beb6991b077137a56896b7cfdf983505847bc330bd2dd9100`          |
| Detalle funcional | `docs/SESSION_UI_REFRESH_REPORT.md`, `docs/SESSION_STAFF_NOTICES_DESIGN.md`                                                |

Contenido: visual del prototipo sólo para Session; reserva guiada; catálogo que
abre la reserva preseleccionada; panel de promoción activa; autogestión con
cuenta regresiva y calendario local; barra por rol; vista del día y semanal en
agenda/asistencia; **avisos dentro de la app** (migración 24) y **estados de
atención «En curso» y «Completado»** en asistencia (migración 25) y
**reportes** para owner/admin (migración 26) e **historial del cliente** en la
ficha (migración 27). Las cuatro migraciones son las únicas partes que tocan la
base.

**Alcance por negocio.** El tema visual y la experiencia nueva (reserva guiada,
catálogo con «Reservar», promoción, autogestión nueva, barra de pestañas, vista
del día y foco de asistencia) son **sólo para Session**, que funciona como
negocio piloto. Los demás negocios conservan las pantallas clásicas publicadas
en `f02f432` y reciben las **funciones** nuevas con esa interfaz: tarjetas
«Avisos» y «Reportes» en el inicio, historial en la ficha del cliente, botones
«Empezar/Terminar atención» y bloqueos del barbero. La variable
`MERIVO_PILOT_UX_TEST_PREFIXES` es sólo para servidores de prueba desechables
(se ignora fuera de `PUBLIC_BOOKING_ENVIRONMENT=discardable`): **no** cargarla
en Netlify.

## 2. Destino de producción (de los informes vigentes)

| Dato                         | Valor                                                                 |
| ---------------------------- | --------------------------------------------------------------------- |
| Netlify site                 | `merivo-turnos`, id `6caa772f-4d9e-410e-86d2-b9469ae12e62`, plan Free |
| Origen                       | `https://merivo-turnos.netlify.app`                                   |
| Rama de producción permitida | `codex/production-readiness` (el build guard rechaza cualquier otra)  |
| Builds automáticos           | Detenidos; PR/deploy previews desactivados y privados                 |
| Deploy vigente (rollback)    | `6b1ee2ff4a50dddcd4336833`, fuente `f02f4328`                         |
| Supabase producción          | `vdcqybdjsmwapvkoghqj` (Free), historial actual: 23 migraciones       |
| Proyectos prohibidos         | `aadrzawmzrstpyuluxqk`, `kuqtskhtsvpluhalxiav` y Ecosistema Merivo    |
| `main`                       | `7cd26bf8…`; no se toca                                               |

Verificar estos valores en modo lectura antes de empezar; si alguno no coincide,
detenerse e informar al titular.

## 3. Reglas que siguen vigentes

- Reservas reales abiertas: no cerrar gates, no correr watchdogs ni preflights
  que exijan gates cerrados o cero reservas, no crear reservas ficticias en
  producción sin autorización específica.
- No editar las 23 migraciones aplicadas. No aplicar nada fuera de la 24.
- No crear sitios, no habilitar previews ni builds automáticos, no cambiar la
  rama de producción, no comprar créditos. Todo en planes gratuitos.
- No modificar Turnstile (claves ni dominios), SMTP/Brevo, cuentas, contraseñas,
  MFA, invitaciones, Apps Script ni backups.
- No imprimir ni copiar secretos, `.env`, `.private`, sesiones, cabeceras
  Authorization, OTP o enlaces con token. No agregar variables `NEXT_PUBLIC`.
- No hay variables de entorno nuevas en este cambio.

## 4. Verificaciones previas (sin efectos)

1. `git fetch` y confirmar que la punta de `origin/codex/session-ui-refresh`
   contiene `9d58d79` y el commit de estados de atención, y que
   `origin/codex/production-readiness` = `f02f4328` (ancestro directo).
2. En la rama: `npm ci`, `npm run lint`, `npm run typecheck`,
   `npm run format:check`, `npm test` (esperado: 476 PASS).
3. Regresión aislada (Docker, contenedores descartables, no lee `.env`):
   `node scripts/test-s2-security-isolated.mjs --ui`. Resultado de referencia:
   exit 0, 838 aserciones pgTAP, 76 escenarios, incluidos
   «Staff notices HTTP/E2E PASS», «Attendance HTTP/E2E PASS … start/finish
   service without reason» «Business reports HTTP/E2E PASS» y «Customer history HTTP/E2E PASS». Debe terminar con 0 contenedores
   `merivo-s2-check-*`.
4. Build de Netlify en Linux: `npm run test:netlify:build -- --linux` (en Windows
   el empaquetado edge falla por un problema previo, ajeno a este cambio).
5. Lectura en producción: historial remoto con exactamente las 23 migraciones del
   repositorio y ninguna `20261213120000`, `20261213150000`, `20261213180000` ni `20261213200000`; Netlify con builds detenidos y deploy
   publicado `6b1ee2ff…`.
6. Opcional pero recomendado: probar en un iPhone/Safari real (no se hizo).

## 5. 🔒 Aplicar las migraciones 24, 25, 26 y 27 en Supabase producción

Una por vez, en orden, cada una en su transacción y con su hash verificado.

### 5.1 Migración 24: avisos del personal

Va **antes** del código: es aditiva y la versión publicada no la usa, así que no
afecta lo que hoy está en línea. El código nuevo sí la necesita (página Avisos y
contador; sin ella devuelven error y el resto de la app funciona).

- Autorización explícita: fuente `20261213120000_staff_notices.sql` con el
  SHA-256 de arriba, destino `vdcqybdjsmwapvkoghqj`.
- Mismo procedimiento que la migración de promociones (informe de activación):
  TLS verificado, una transacción, registro en el historial de migraciones,
  sólo ese archivo. Credenciales de operador fuera del repo; no mostrarlas.
- Crea: tabla `app.staff_notice_reads` (RLS forzada, sin grants), índice
  `appointment_events_notices` sobre `public.appointment_events`, función privada
  `app.visible_staff_notices` y tres RPC para `authenticated`:
  `api.list_staff_notices`, `api.staff_notice_unread_count`,
  `api.mark_staff_notices_read`. No modifica datos existentes.
- El índice se crea dentro de la transacción y bloquea escrituras en
  `appointment_events` durante unos milisegundos (tabla chica): aceptable.

Verificación posterior (sólo lectura):

- Historial: 24 migraciones; las 23 anteriores intactas.
- `app.staff_notice_reads` con `relrowsecurity` y `relforcerowsecurity`; sin
  privilegios de tabla para anon, authenticated, app_server ni service_role.
- Las tres RPC ejecutables sólo por `authenticated`; no por anon, app_server ni
  service_role. `app.visible_staff_notices` no ejecutable por `authenticated`.
- Funciones `security definer` en `app`, `api`, `app_internal`: 55.
- Conteos de negocio sin cambios (usuarios, clientes, turnos, auditorías).

### 5.2 Migración 25: estados de atención

- Autorización explícita: fuente `20261213150000_attendance_service_states.sql`
  con su SHA-256, destino `vdcqybdjsmwapvkoghqj`.
- Agrega a `app.appointment_attendance` las columnas `started_at` y
  `completed_at` (nulas) y reemplaza sus restricciones para aceptar
  `in_service` y `completed`. Reemplaza, con la misma firma y permisos,
  `app.attendance_projection`, `api.mark_attendance` y
  `api.list_attendance_page`. No edita la migración de asistencia aplicada ni
  modifica filas existentes (las actuales cumplen las restricciones nuevas).
- `ALTER TABLE` toma un bloqueo exclusivo breve sobre una tabla chica; las
  restricciones se validan contra las filas actuales dentro de la transacción.
- Compatible hacia atrás: el código publicado (`f02f4328`) sigue funcionando
  mientras no existan filas `in_service` o `completed`, y sólo el código nuevo
  las crea.

Verificación posterior (sólo lectura):

- Historial: 25 migraciones; las 24 anteriores intactas.
- `app.appointment_attendance` con columnas `started_at` y `completed_at`, las
  restricciones `appointment_attendance_status_check`, `_arrival_check`,
  `_started_check`, `_completed_check`, `_order_check` y
  `_completion_order_check`; RLS forzada y sin grants de tabla.
- `api.mark_attendance` ejecutable por `authenticated` y no por anon.
- Funciones `security definer`: sigue en 55 (se reemplazan, no se agregan).
- Conteos de asistencia y de turnos sin cambios.

### 5.3 Migración 26: reportes

- Autorización explícita: fuente `20261213180000_business_reports.sql` con su
  SHA-256, destino `vdcqybdjsmwapvkoghqj`.
- Sólo crea funciones de lectura: `app.staff_available_minutes` (privada) y
  `api.business_report` (security definer, sólo owner/admin con MFA). No crea
  tablas, no modifica datos ni toma bloqueos más allá de la creación de funciones.
- Usa `range_agg` y multirangos (Postgres 14 o superior; producción es 17).

Verificación posterior (sólo lectura):

- Historial: 26 migraciones; las 25 anteriores intactas.
- `api.business_report(uuid, text, integer)` ejecutable sólo por `authenticated`;
  `app.staff_available_minutes` no ejecutable por anon, authenticated,
  app_server ni service_role.
- Funciones `security definer`: 56.

### 5.4 Migración 27: historial del cliente

- Autorización explícita: fuente `20261213200000_customer_history.sql` con su
  SHA-256, destino `vdcqybdjsmwapvkoghqj`.
- Sólo crea la función de lectura `api.customer_history` (security definer,
  owner/admin con MFA, mismos permisos que la ficha). Sin tablas ni cambios de
  datos.

Verificación posterior (sólo lectura):

- Historial: 27 migraciones; las 26 anteriores intactas.
- `api.customer_history(uuid, uuid, integer, timestamptz, uuid)` ejecutable sólo
  por `authenticated`.
- Funciones `security definer`: 57.

## 6. 🔒 Publicar el código

1. Adelantar la rama de producción sin forzar:
   `git push origin origin/codex/session-ui-refresh:codex/production-readiness`
   (debe ser fast-forward; si Git lo rechaza, detenerse).
2. Disparar **un** deploy de producción del sitio `merivo-turnos` para ese commit
   (los builds automáticos están detenidos). Sin limpiar caché salvo necesidad.
3. Confirmar: build guard PASS, deploy `ready`, publicado, con el commit de la
   punta de la rama.

## 7. Comprobación en producción (sin crear datos)

Público (`/b/session-barber-studio`), en celular y escritorio:

- Tema Session con Inter/Lora; logo oficial restaurado (`/brand/session/session-logo.png`,
  fondo transparente) nítido y sin recuadro; `/brand/session/session-reference.png`
  (el afiche) ya no se publica y debe dar 404; sin pedidos a Google Fonts.
- «Reservar con …» y «Reservar» por servicio abren la reserva en el paso 3 con
  barbero y servicio elegidos; se ven días y horarios. **No confirmar** una
  reserva salvo autorización específica.
- Si existe otro negocio publicado, su página `/b/<slug>` debe verse como
  antes (tarjetas de profesionales con precios, sin «Reservar» por servicio ni
  pasos de reserva guiada) y con identidad Merivo.
- Panel de promoción sólo si el catálogo informa una activa (hoy no debería).
- Turnstile sigue apareciendo y validando en el paso de datos.

Personal (owner con MFA):

- Barra: Inicio, Agenda, Asistencia, Horarios, Avisos, Reportes. Agenda y asistencia con
  contadores y, para hoy, «Siguiente cliente» y «Ahora».
- `/app/{negocio}/avisos` responde 200 y lista los movimientos de los últimos
  30 días (los de la propia persona no aparecen). Abrirla limpia el contador.
- `GET /api/v1/businesses/{id}/notices/unread-count` 200 con sesión; 401 sin ella.
- Barber (si ya aceptó su alta): sin Agenda; Avisos sólo de sus turnos. En
  Horarios puede crear y retirar bloqueos de su propio perfil (no del negocio ni
  de compañeros); el motivo queda visible sólo para administración. No crear
  bloqueos reales para probar sin autorización.
- Asistencia: los botones «Empezar atención» y «Terminar atención» aparecen
  según el estado. No usarlos sobre turnos reales sólo para probar: si hace falta
  probarlos en vivo, pedir autorización y usar un turno real ya atendido.
- `/app/{negocio}/reportes` responde 200 con los números de la semana; cambiar
  período y abrir un día funciona. Los totales deben coincidir con la agenda del
  mismo período. El barber no ve la pestaña y la URL le da 404.
- `GET /api/v1/businesses/{id}/reports?days=7` 200 con sesión owner; 401 sin ella.
- Clientes → «Abrir ficha» muestra «Historial» con visitas, ausencias, gasto
  estimado y turnos; «Ver turnos anteriores» pagina. Sólo lectura: no editar ni
  archivar fichas reales para probar.
- Logs de funciones sin errores 5xx nuevos.

## 8. Reversión

- **Frontend:** republicar el deploy `6b1ee2ff4a50dddcd4336833` (fuente
  `f02f4328`) desde Netlify. Es instantáneo y no toca datos. Opcionalmente
  devolver `codex/production-readiness` a `f02f4328` con un push normal sólo si
  el titular lo autoriza (sería un retroceso de rama: requiere su aprobación).
- **Base:** las migraciones 24 a 27 pueden quedar; la versión anterior no las usa.
  Si hubiera que retirarlas, crear una migración correctiva nueva (nunca editar ni
  borrar las aplicadas) y aplicarla con la misma autorización y verificación.
- **Cuidado con la 25:** si se vuelve al frontend anterior **después** de que el
  personal haya marcado «En curso» o «Completado», la pantalla de asistencia
  anterior no reconoce esos estados y falla al listar los días que los tengan.
  Preferir corregir hacia adelante. Si la reversión es inevitable, el titular
  debe autorizar una migración correctiva que pase esos registros a `arrived`
  conservando la hora de llegada (cambio de datos auditado).
- Ningún paso de reversión borra turnos, clientes ni auditorías.

## 9. Registro al terminar

Actualizar `docs/CHANGELOG.md` y `docs/SESSION_UI_REFRESH_REPORT.md` (o un
informe nuevo de publicación) con: autorizaciones recibidas, hash aplicado,
historial final, id del deploy, commit publicado, resultado de cada comprobación
y cualquier desvío. Sin secretos ni datos personales.

## 10. Riesgos conocidos

- Sin prueba en iPhone/Safari real.
- Avisos: cada pestaña del personal abierta consulta el contador cada 60 s (sólo
  visible). Carga baja para el plan Free.
- La primera vez, cada persona ve como no leídos los movimientos de 30 días.
- «Clientes» ya no está en la barra; sigue en el inicio del negocio.
- Reportes: la facturación es estimada (precio fijado en cada turno, sin
  ausencias), no un registro de cobros. La ocupación usa los horarios de trabajo
  vigentes menos bloqueos; en días con cambio de horario de verano sería
  aproximada (Argentina no lo usa hoy).
- «En curso» y «Completado» son registros internos: no cambian el estado de
  la reserva, no liberan el horario ni afectan precios, reseñas o reservas
  futuras.
- El logo es el recorte del afiche; falta el archivo oficial para verlo nítido.
