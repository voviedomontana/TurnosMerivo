# Continuidad del piloto alojado — 2026-12-03

Actualización 2026-12-04: tras autorización específica posterior se aplicaron las
tres migraciones nuevas; historial remoto de 21 versiones y datos existentes
preservados. Gate cerrado y sin deployment. Evidencia vigente de esa activación en
STAGING_MVP_MIGRATION_ACTIVATION_REPORT.md. Los bloqueos e intentos descritos abajo
se conservan como registro de la preparación anterior.

## Alcance autorizado y límites

El usuario pidió avanzar con recuperación operativa, reactivación/verificación de
staging, Turnstile, configuración privada, publicación/activación y pruebas alojadas.
El destino sigue siendo Supabase kuqtskhtsvpluhalxiav y Vercel merivo-group /
merivo-turnos-staging, rama codex/staging-readiness y entorno Preview protegido.
No se modifica main, Ecosistema Merivo aadrzawmzrstpyuluxqk, la base local del
propietario, cuentas/MFA existentes ni Google Apps Script. No se habilitan reservas
con datos reales por esta preparación.

## Comprobaciones nuevas

- Supabase devolvió INACTIVE. Se solicitó su reactivación mediante restore_project
  exclusivamente para kuqtskhtsvpluhalxiav: success=true. La última consulta de esta
  preparación pasó de COMING_UP a RESTORING. En la continuación se confirmó
  ACTIVE_HEALTHY y se realizaron las lecturas indicadas abajo.
- Vercel conserva el deployment dpl_Fj6MxDN5Kw1GoLLfmqjigFw8MxRg, READY y target
  nulo (Preview), protegido por SSO all_except_custom_domains. No se desplegó código.
- Alias de rama verificado contra ese deployment:
  merivo-turnos-staging-git-codex-staging-readiness-merivo-group.vercel.app.
- Inventario de variables, sin descifrar valores: NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY y SUPABASE_PROJECT_REF, sólo Preview.
  No hay conexión app_server ni secretos de Turnstile/cifrado configurados allí.
- Inventario SHA-256 local de las 21 fuentes SQL en el directorio ignorado
  .private/staging-activation. Las 18 fuentes históricas no presentan diff; las
  tres nuevas son asistencia, horarios propios y reseñas privadas.
- npm run pilot:keys -- drill: PASS nuevo con claves sintéticas. Verificó archivo
  cifrado/restauración, descifrado con clave retenida y rechazo de recuperación
  incorrecta. No demuestra todavía custodia de claves operativas del staging.
- git check-ignore confirma protección de los destinos privados propuestos.

Después de confirmar ACTIVE_HEALTHY, una nueva lectura del historial devolvió las
18 versiones esperadas. Una transacción de sólo lectura comprobó app_server sin
LOGIN, gate de staging inactivo y marcador disposable falso. No se aplicaron las
tres migraciones pendientes ni se alteraron roles. Esto no sustituye la revisión
completa de grants/exposición antes de activar el backend.

## Secuencia pendiente

1. Confirmar salud; leer historial, estado del gate y rol app_server sin secretos
   ni datos personales. Comprobar grants y exposición public/api.
2. Recuperar copias privadas de contraseña/Secret API key. No recrear sesiones ni
   factores de usuarios alojados para sustituir el manifiesto perdido. Si no hay
   copias, acordar recuperación antes de rotar o alterar cuentas/credenciales.
3. Obtener y verificar respaldo recuperable de staging antes de aplicar las tres
   migraciones nuevas, conservando sus versiones. No resetear ni ejecutar fixtures
   sobre el propietario. Las fuentes de esquema no reemplazan respaldo de datos.
4. Completar cuenta/widget Turnstile por su propietario. Usar hostname exacto del
   alias verificado, modo Managed y sin pre-clearance; no contratar planes ni tocar
   DNS. Las claves no se comparten por chat. Guía STAGING_TURNSTILE_SETUP.md.
5. Provisionar conexión app_server con TLS verificado y permisos mínimos; claves
   independientes de cifrado/desafío/red y respaldo cifrado con custodia de
   recuperación fuera del runtime. Probar restauración antes de abrir el gate.
6. Revisar todos los candidatos y ejecutar detección nueva de secretos/privacidad
   antes de commit/push exclusivamente a codex/staging-readiness. Desplegar sólo
   Preview con configuración de staging; no merge/PR/producción automáticos.
7. Abrir gate sintético acotado sólo después de las verificaciones anteriores;
   probar proveedor real, fallos cerrados, reservas concurrentes público/interno,
   replay, autogestión, asistencia, horarios propios y reseñas. Cerrar el gate al
   terminar y conservar evidencia sin secretos fuera de salidas limpiables.
8. Preparar ensayo con operador/barbero; datos reales requieren cierre de privacidad,
   respaldo/restauración, soporte y autorización de apertura.

## Recuperación privada y respaldo comprobados

En la continuación el usuario guardó ambos archivos privados. La contraseña de
base se verificó con una conexión al pooler de sesión del proyecto pinado y una
transacción de sólo lectura, TLS con cadena y hostname verificados. La clave de
auth-admin-key.txt resultó publishable; se solicitó reemplazarla por una Secret
API key sb_secret_ del mismo staging. No se imprimieron valores ni se usó la clave
pública para una operación administrativa.

Se descargó nuevamente la CA pública desde el enlace observado en Database Settings
del staging. El acceso de red inicial del sandbox falló por DNS; la ejecución
autorizada con acceso de red obtuvo y validó una CA X.509. No se desactivó TLS.

Se generó un respaldo custom de los esquemas public, app, app_internal, api, auth,
supabase_migrations, extensions y storage: 636504 bytes, cifrado con DPAPI CurrentUser
antes de escribirlo al host. El archivo privado y su inventario están fuera de
test-results. Se verificaron hash, inventario y decodificación completa. El primer
control de inventario contenía un nombre plural incorrecto; se corrigió el control,
sin cambiar datos ni volver a fabricar una copia.

Restauración real del archivo descifrado sólo en memoria a un contenedor nuevo
sin red ni puertos: PASS. Fue necesario recrear previamente las extensiones de
plataforma verificadas, que pg_dump por esquema no incluye. Se conservaron los
owners/ACL del archivo; app_server se creó sin login para el simulacro. Recuperados:
18 migraciones, cuatro usuarios sintéticos, tres factores MFA, cuatro membresías y
un turno; gate cerrado. El contenedor y sus volúmenes se retiraron al terminar.
La base local del propietario no se usó para respaldar, restaurar o probar.

El respaldo no incluye contraseñas de roles de plataforma, configuración del
proveedor, signing keys, secretos Vercel ni archivos binarios de Storage. DPAPI
requiere el perfil Windows del custodio: no equivale a custodia independiente o
recuperación ante pérdida del equipo. Eso sigue siendo un gate antes de datos reales.

## Bloqueo explícito antes de aplicar migraciones

Se preparó un aplicador privado para exactamente las tres fuentes nuevas, validando
sus hashes, historial de 18 versiones y respaldo restaurado. Usa transacción única,
versiones originales, fingerprints antes/después y controles RLS/grants; no hay
reset ni cambios de cuentas/MFA/gate. No se ejecutó: la revisión automática de
aprobación rechazó la ejecución porque sigue vigente una prohibición explícita
anterior de migrar staging. Se solicitó autorización que la reemplace únicamente
para las tres versiones y kuqtskhtsvpluhalxiav. No se intenta otra vía de escritura.

Una lectura posterior confirmó 18 migraciones, ausencia de las tablas nuevas de
asistencia/reseñas y gate público cerrado. Sin migraciones, commit, push o despliegue.

## Archivos privados y resultados

.private/staging-activation se crea como destino ignorado separado de Playwright.
Contiene únicamente el inventario sin secretos al preparar este informe. El usuario
inicialmente confirmó copias, pero luego informó que no encuentra las credenciales.
La verificación de presencia no encontró db-password.txt ni auth-admin-key.txt.
No se restablecieron contraseñas ni crearon/rotaron claves; se preparó orientación
para recuperación en el dashboard exclusivo del staging, sin valores por chat.
Los archivos perdidos documentados en LOCAL_TEST_ARTIFACT_INCIDENT.md
no se consideran recuperados hasta verificarlos. No se copiaron credenciales desde
.env.local ni de otro proyecto. El usuario confirmó que cuenta/widget Cloudflare
siguen pendientes.

Esta preparación no cambia código funcional y no repite suites como si fueran
resultados nuevos. La última validación funcional completa está documentada en
PRIVATE_REVIEWS_IMPLEMENTATION_REPORT.md. Sin nuevas migraciones aplicadas,
commit, push, deployment o captación real en este punto.
