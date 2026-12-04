# Custodia externa de staging — 2026-12-04

## Resultado y destino

El propietario eligió una carpeta fuera del repositorio. Se creó en su carpeta
Documentos el destino Merivo-Privado/TurnosMerivo-Staging, con dos subcarpetas:

- respaldos: keyring.encrypted.json y runtime-settings.encrypted.json.
- recuperacion: staging-recovery-key.txt.

La ruta absoluta del operador permanece en el manifest ignorado
.private/staging-activation/custody-target.json. No se publica su perfil local.
El directorio padre tiene ACL protegida, sin herencia: sólo el usuario Windows
actual y SYSTEM con control total. Se verificó también la ACL efectiva de los
tres archivos; no aparecen otros principales. No se sobrescribieron archivos.

La clave de recuperación se conserva como texto en esa subcarpeta restringida,
separada de los sobres cifrados. No está en Git, Vercel, PostgreSQL, eventos o logs.
No se afirma separación física: ambos destinos están en el mismo equipo. Antes
del piloto real el custodio debe disponer de copia recuperable en otro medio o
ubicación privada; perder el equipo todavía pone en riesgo esta custodia local.

## Generación y comprobaciones reales

Se generaron mediante CSPRNG claves nuevas y exclusivas de staging, 32 bytes cada
una, independientes entre sí: AES, HMAC de desafío, huella de red y recuperación.
No se reutilizó ninguna credencial de Supabase, Turnstile o del propietario.

El keyring usa el contrato existente de backupKeyring/restoreKeyring AES-256-GCM.
Otro sobre cifrado respalda las tres variables operativas, con nonce nuevo y AAD
merivo-staging-runtime-backup-v1 ligado al proyecto kuqtskhtsvpluhalxiav. La clave
de recuperación no forma parte del contenido de ese sobre. No se guarda keyring
en texto plano. El paquete local para carga se protege con DPAPI CurrentUser y
queda ignorado en .private/staging-activation/runtime-secrets.dpapi.

Pruebas nuevas, PASS:

- Lectura de respaldos y recuperación desde los archivos guardados.
- Restauración exacta de las tres variables operativas.
- Descifrado de un token canario sintético con el keyring restaurado.
- Simulacro en memoria de nueva clave activa conservando la anterior: el canario
  original continúa abriéndose. No se cambió la clave activa desplegada por ese test.
- Rechazo de una clave de recuperación incorrecta.
- ACL del directorio y los tres archivos: sólo usuario Windows y SYSTEM.

No se creó una reserva o token de gestión real para probar el canario. No se
alteraron cuentas/MFA ni datos de negocios, y no se imprimieron valores de claves.
El auxiliar no regenera ni sobrescribe material existente en una repetición.

## Carga limitada a Vercel Preview

Se cargaron por stdin, como Secrets, exclusivamente:

- BOOKING_ENCRYPTION_KEYS.
- BOOKING_CHALLENGE_KEY.
- BOOKING_NETWORK_KEY.

Destino: merivo-group / merivo-turnos-staging, Preview y override de rama
codex/staging-readiness. Se verificaron después mediante metadatos independientes
del conector, sin descifrar valores; tipo sensitive y alcance limitado a esa rama.
No se sobrescribieron variables, no se subió la clave de recuperación y no se
creó un deployment. La clave Turnstile cargada en el bloque anterior se preserva.

Evidencia sin valores: runtime-custody-result.json y runtime-key-upload-result.json
en .private/staging-activation. Archivos protegidos por Git ignore. Format check
de los documentos cambiados y git diff --check: PASS. No se modificó código
funcional en este bloque ni se repitieron suites anteriores como cifras nuevas.

## Estado y pendientes

La custodia está preparada y probada para staging en este equipo, con la limitación
de medio único indicada arriba. Las variables sólo estarán disponibles en un
deployment futuro. Los aliases privados BOOKING_ siguen en código local pendiente
de publicación revisada; el Preview anterior no los consume todavía.

Faltan la conexión restringida app_server y su prueba TLS, revisión de publicación,
deployment protegido y desafío real de Turnstile con recorrido sintético alojado.
No se modificó app_server, el gate, la base local, Ecosistema Merivo o Google Apps
Script. Sin commits, push, despliegues o reservas reales por esta entrega.
