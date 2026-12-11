# Configuración de hosting productivo — 2026-12-09

Estado: configuración parcial verificada, sin despliegue publicado ni reservas
reales habilitadas. Continúa la preparación de producción autorizada, con costo
cero como condición. No se modificó funcionalidad de negocio.

Actualización posterior: se intentó el candidato privado y quedó bloqueado por el
guard de origen antes de compilar Next.js. Logs ahora privados; builds nuevamente
detenidos, sin versión publicada. Ejecuciones e investigación en
[el informe de Auth y candidato](PRODUCTION_AUTH_CANDIDATE_REPORT.md). Las secciones
siguientes conservan las observaciones previas a esos intentos.

## Supabase Data API

Se guardó en vdcqybdjsmwapvkoghqj únicamente public y api, retirando graphql_public.
La autoexposición de tablas permanece desactivada. No se agregaron grants mediante
los selectores de tablas o funciones. app y app_internal siguen privados.

Verificación HTTP real sin sesión ni fixtures: 16 comprobaciones PASS.

- app, app_internal, auth, storage, extensions y graphql_public: 406/PGRST106 por
  Accept-Profile GET y Content-Profile POST; doce comprobaciones.
- api.me anónimo: 401/42501 tanto en GET como POST.
- Lectura directa anónima de business_settings: 401/42501.
- public_production_ready no tiene alias público: 404/PGRST202.

Estas pruebas no sustituyen login/MFA y autorización de una sesión productiva:
todavía no se creó una cuenta en este proyecto. No se modificaron datos mediante
las solicitudes de verificación.

## Netlify y Git

Sitio merivo-turnos, 6caa772f-4d9e-410e-86d2-b9469ae12e62, cuenta verificada Free.
Se vinculó exclusivamente voviedomontana/TurnosMerivo y codex/production-readiness.
La revisión automática inicial del vínculo quedó resuelta tras la autorización
posterior del propietario para aplicar los dos cambios preparados.

La vinculación inicial no conservó stop_builds=true y provocó un build automático
de 06743de2e611f1f2c22317d613da2da01f786527. Se detectó y se aplicó por separado el
ajuste de builds; no se ignoró el incumplimiento. El único deploy observado terminó
en error, sin publicación. No había secretos configurados durante ese build.
No quedaba una ejecución activa que cancelar cuando se revisó.

Estado posterior comprobado por API:

- Rama de producción y allowed_branches: sólo codex/production-readiness.
- stop_builds=true, skip_prs=true y untrusted_flow=review.
- Sin published_deploy; sitio y previews Private verificados en el panel.
- Sin nuevos commits, push, merge, PR o cambios de main en este bloque.

## Variables y restricción del plan gratuito

La propuesta inicial de limitar secretos sólo a Functions fue rechazada por
Netlify con HTTP 403. La documentación confirma que scopes específicos requieren
Pro o Enterprise. Se comprobó después que no había variables parciales guardadas.
No se contrató un plan pago ni se amplió el alcance sin consultar.

El propietario aprobó expresamente la alternativa Free: los mismos cuatro secretos
con alcance Builds, Functions y Runtime, únicamente en el contexto production.
Por ello un script de build autorizado podría leerlos; los builds automáticos
permanecen detenidos y los PR/forks no reciben sus valores. Esto no equivale a la
separación Functions-only propuesta inicialmente.

Fuentes del proveedor:
[scopes de variables](https://docs.netlify.com/build/environment-variables/overview/)
y [variables de funciones](https://docs.netlify.com/build/functions/environment-variables/).

Se cargaron y verificaron doce variables: cuatro marcadas como secret y ocho
configuraciones públicas. Un único valor contextual production por variable;
ninguno de branch-deploy, deploy-preview, dev o all.

| Secretos                | Alcance aprobado                       |
| ----------------------- | -------------------------------------- |
| DATABASE_URL_APP_SERVER | Builds, Functions, Runtime; production |
| BOOKING_ENCRYPTION_KEYS | Builds, Functions, Runtime; production |
| BOOKING_CHALLENGE_KEY   | Builds, Functions, Runtime; production |
| BOOKING_NETWORK_KEY     | Builds, Functions, Runtime; production |

Las configuraciones públicas son URL/publishable key de Supabase, project ref,
modo/origen/site ID/red del circuito y CA pública. Tienen los scopes estándar de
Free. Ningún secreto se configura para post-processing. No se cargaron Auth Admin,
service_role, recovery key o Turnstile. No se imprimieron valores privados.

El primer envío fue bloqueado por revisión automática por faltar aprobación de
egress productivo; no se ejecutó. Tras recibir la autorización exacta se intentó
Functions-only y ocurrió el rechazo del plan. Después de aprobar el nuevo alcance,
la carga compatible con Free y la lectura de verificación pasaron.

## Presupuesto y límites

Cuenta confirmada Free, credit-free, con asignación de 300 créditos por período.
No es una medición de créditos restantes ni una proyección de tráfico real.
El plan Free tiene límite duro y no permite auto recharge; no se compraron créditos,
dominios o complementos. El agotamiento puede interrumpir el servicio: todavía falta
medir reservas y navegación alojadas antes de afirmar capacidad sostenida.

Referencia: [planes y límite Free](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/).
Se mantiene la base Supabase separada y sus reservas cerradas. No se crearon
servicios pagos o una base adicional en Netlify.

## Pendientes y límites de evidencia

Esta sección conserva el cierre previo a que el propietario creara Turnstile.
El widget y sus dos variables se resolvieron posteriormente; estado actualizado
en [el informe Turnstile](PRODUCTION_TURNSTILE_CONFIGURATION_REPORT.md).

- Turnstile: preparado un widget nuevo merivo-turnos-production, hostname único
  merivo-turnos.netlify.app, Managed, sin pre-clearance. Todavía no creado ni con
  claves productivas guardadas; el widget de staging se conserva.
- SMTP del personal: cuenta/proveedor gratuito y verificación del remitente aún
  pendientes. No se promete que el correo predeterminado de Supabase alcance para
  invitaciones productivas.
- Faltan aviso final, custodia fuera de esta PC, cuenta/MFA del responsable, carga
  explícita del negocio y pruebas alojadas antes de publicar y abrir reservas.
- No se ejecutó build nuevo solicitado por el operador ni E2E productivo. Las 16
  pruebas HTTP anteriores son del Data API, no del circuito completo en Netlify.
- No se probaron escrituras de negocio en producción ni se usaron datos reales.

Los recibos y operadores privados permanecen ignorados en .private. La activación
de la base y sus pruebas se conservan en
[el informe de base](PRODUCTION_DATABASE_ACTIVATION_REPORT.md); las cifras de las
regresiones descartables previas no se presentan como pruebas nuevas de este bloque.
