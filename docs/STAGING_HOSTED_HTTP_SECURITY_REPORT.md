# Controles HTTP alojados — 2026-12-04

## Resultado

24 controles PASS en el Preview del commit 9b7d73c. Acceso de transporte mediante
OIDC temporal del mismo proyecto, enviado sólo como encabezado al origen Vercel;
no se guardó/exportó el token ni se creó un bypass persistente. Se comprobó después
que hay cero bypasses y SSO all_except_custom_domains sigue activo.

La continuación se limitó al mismo fixture y vencimiento original de la ventana:
16:19:38Z (13:19:38 ART), sin extender el plazo autorizado. El script cerró gate y
restauró bandera/aviso en finally; la lectura independiente posterior lo confirmó.
No se aplicaron migraciones ni se alteraron cuentas, MFA, roles o datos reales.

## Controles nuevos

- Sesión de aplicación ausente: 401, independientemente de la autorización Vercel.
- Origin ajeno, Sec-Fetch-Site cross-site y encabezado público ausente: 403.
- Otro negocio con reserva pública deshabilitada: 404.
- Catálogo y disponibilidad reales disponibles para el fixture; la proyección del
  catálogo no contiene campos de contactos/clientes/notas privadas inspeccionados.
- Dos intentos genuinos independientes, cookies distintas con HttpOnly, Secure y
  SameSite=Lax. Valores sólo en memoria, no en el informe o logs.
- Creación sin cookie del intento o con cookie de otro intento: 404.
- Prueba firmada inválida, respuesta humana ausente/incorrecta y recurso distinto
  al vinculado por el challenge: 403 CHALLENGE_INVALID.
- La respuesta humana inválida se envió al proveedor real; no se simuló Siteverify.
- Gestión sin cookie, con cookie aleatoria o con autoridad de intento: 404.
- Reseña sin autoridad de gestión: 404.
- Dos solicitudes inválidas concurrentes, cada una con su intento/cookie: ambas 403. Son carreras de rechazo, no dos reservas válidas compitiendo por ocupación.

La primera comprobación de presencia de OIDC mediante CLI leyó automáticamente
.env.local; el hijo sólo comprobó presencia del token, sin conexiones o valores.
La ejecución real se hizo desde una carpeta operativa sin .env, y el script eliminó
variables de negocio heredadas antes de sus solicitudes. No se usaron credenciales
o base del propietario. OIDC no se envió a Cloudflare ni a ningún otro origen.

## Persistencia y cierre

Una lectura independiente después del cierre verificó gate false, cero negocios
habilitados, cero reservas para la intención de creación negativa y cero reservas
públicas activas. Permanece sólo la reserva pública cancelada y su cliente ficticio
del recorrido anterior; estos tests no crearon clientes o reservas adicionales.
Los dos intentos y la consulta de disponibilidad se conservan como artefactos
sintéticos del circuito, sin borrar auditoría para simular rollback.
Usuarios/factores existentes permanecen en cuatro/tres.

Evidencia sin valores: hosted-negative-http-result.json y oidc-http-probe-result.json
en .private/staging-activation. Scripts auxiliares privados; sin cambio funcional
de la aplicación, commit, push o deployment. Format check documental/diff: PASS.

## Pendientes que no se presentan como aprobados

Replay positivo, respuesta perdida, recuperación y dos reservas válidas compitiendo
en hosting requieren desafíos humanos reales frescos; los rechazos anteriores no
los demuestran. No se generarán tokens artificiales ni se omitirá Turnstile para
forzar esos casos. La regresión descartable previa no sustituye la prueba alojada.

La prueba administrativo/barber y público/admin sigue sin acceso utilizable a los
actores sintéticos anteriores: no se recuperaron sus contraseñas/factores. El plan
de nuevas identidades de prueba es independiente y requiere autorización específica,
porque el alcance anterior excluyó usuarios/MFA nuevos.

## Propuesta mínima para desbloquear administración, no ejecutada

Crear exactamente dos identidades Auth sintéticas nuevas (owner y barber), con
emails reservados @example.test y contraseñas aleatorias privadas; sin emails de
invitación. Darles acceso sólo a un negocio nuevo e inequívocamente ficticio y a
su profesional/servicio/horario de prueba. No agregarlas a negocios existentes.
Registrar un TOTP únicamente en el owner nuevo, obteniendo aal2 mediante Auth
real; no fabricar JWT/claims ni utilizar postgres como actor de peticiones.

Guardar credenciales/tokens/factor sólo en artefactos privados cifrados y realizar
las peticiones Auth/negocio con esas sesiones reales. Mantener inalterados los
cuatro usuarios/tres factores anteriores y la cuenta del propietario. Al terminar,
deshabilitar únicamente las membresías/cuentas nuevas, cerrar cualquier gate y
conservar auditoría e historial; no borrar cuentas/filas para limpiar evidencia.

Probar con ellas permisos owner/barber, consulta/edición de horarios propios,
asistencia, bandeja privada de reseñas y aislamiento del tenant. La reseña positiva
posterior al fin se probará con una fixture nueva de horario coherente o esperando
su fin, sin reescribir snapshots de un turno real. El circuito público/admin y el
replay positivo siguen requiriendo su preparación real por separado.

No se ejecutó todavía esta propuesta ni se generaron credenciales de esos actores.
