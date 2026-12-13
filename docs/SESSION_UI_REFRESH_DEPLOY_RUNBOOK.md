# Runbook de despliegue: renovación UX/UI de Session y avisos del personal

Fecha: 2026-12-13. Para el agente que ejecute el despliegue. Este documento
describe pasos; **no autoriza** ninguno. Cada paso marcado con 🔒 necesita la
autorización explícita del titular en el chat de ese agente, en el momento.

## 1. Qué se despliega

| Dato              | Valor                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------- |
| Rama de trabajo   | `codex/session-ui-refresh` (en GitHub)                                                |
| Commit a publicar | Punta de la rama: `9d58d79` (código) + un commit posterior sólo con este runbook      |
| Base              | `f02f4328c19e67594021e659d8fa98e247b2163b` (publicado hoy; fast-forward directo)      |
| Migración nueva   | `supabase/migrations/20261213120000_staff_notices.sql` (sería la 24)                  |
| SHA-256 migración | `37bb72c57436e131083880bfb3b7d41fd68c03d3b28da53b41fe4174477988fd` (contenido en git) |
| Detalle funcional | `docs/SESSION_UI_REFRESH_REPORT.md`, `docs/SESSION_STAFF_NOTICES_DESIGN.md`           |

Contenido: visual del prototipo sólo para Session; reserva guiada; catálogo que
abre la reserva preseleccionada; panel de promoción activa; autogestión con
cuenta regresiva y calendario local; barra por rol; vista del día y semanal en
agenda/asistencia; **avisos dentro de la app** (única parte que toca la base).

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
   contiene `9d58d79`, que después sólo cambia `docs/`, y que
   `origin/codex/production-readiness` = `f02f4328` (ancestro directo).
2. En la rama: `npm ci`, `npm run lint`, `npm run typecheck`,
   `npm run format:check`, `npm test` (esperado: 469 PASS).
3. Regresión aislada (Docker, contenedores descartables, no lee `.env`):
   `node scripts/test-s2-security-isolated.mjs --ui`. Resultado de referencia:
   exit 0, 760 aserciones pgTAP, 76 escenarios, incluido
   «Staff notices HTTP/E2E PASS». Debe terminar con 0 contenedores
   `merivo-s2-check-*`.
4. Build de Netlify en Linux: `npm run test:netlify:build -- --linux` (en Windows
   el empaquetado edge falla por un problema previo, ajeno a este cambio).
5. Lectura en producción: historial remoto con exactamente las 23 migraciones del
   repositorio y ninguna `20261213120000`; Netlify con builds detenidos y deploy
   publicado `6b1ee2ff…`.
6. Opcional pero recomendado: probar en un iPhone/Safari real (no se hizo).

## 5. 🔒 Aplicar la migración 24 en Supabase producción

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

- Tema Session con Inter/Lora; logo original; sin pedidos a Google Fonts.
- «Reservar con …» y «Reservar» por servicio abren la reserva en el paso 3 con
  barbero y servicio elegidos; se ven días y horarios. **No confirmar** una
  reserva salvo autorización específica.
- Panel de promoción sólo si el catálogo informa una activa (hoy no debería).
- Turnstile sigue apareciendo y validando en el paso de datos.

Personal (owner con MFA):

- Barra: Inicio, Agenda, Asistencia, Horarios, Avisos. Agenda y asistencia con
  contadores y, para hoy, «Siguiente cliente» y «Ahora».
- `/app/{negocio}/avisos` responde 200 y lista los movimientos de los últimos
  30 días (los de la propia persona no aparecen). Abrirla limpia el contador.
- `GET /api/v1/businesses/{id}/notices/unread-count` 200 con sesión; 401 sin ella.
- Barber (si ya aceptó su alta): sin Agenda; Avisos sólo de sus turnos.
- Logs de funciones sin errores 5xx nuevos.

## 8. Reversión

- **Frontend:** republicar el deploy `6b1ee2ff4a50dddcd4336833` (fuente
  `f02f4328`) desde Netlify. Es instantáneo y no toca datos. Opcionalmente
  devolver `codex/production-readiness` a `f02f4328` con un push normal sólo si
  el titular lo autoriza (sería un retroceso de rama: requiere su aprobación).
- **Base:** la migración 24 puede quedar; la versión anterior no la usa. Si hubiera
  que retirarla, crear una migración correctiva nueva (nunca editar ni borrar la 24) y aplicarla con la misma autorización y verificación.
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
- El logo es el recorte del afiche; falta el archivo oficial para verlo nítido.
