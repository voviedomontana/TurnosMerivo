# Configuración privada de Preview — 2026-12-04

Actualización de conexión: app_server provisionado y probado con TLS; URL privada
y CA cargadas sólo a Preview/rama. Sin nuevos grants ni deployment. Evidencia y
límites de la prueba local → staging en STAGING_APP_SERVER_CONNECTION_REPORT.md.

Actualización posterior: carpeta externa elegida por el propietario, respaldo y
restauración de claves PASS; tres claves operativas cargadas como Secrets de la
misma rama Preview, sin clave de recuperación en Vercel. Estado y límites en
STAGING_EXTERNAL_KEY_CUSTODY_REPORT.md. Sin deployment o apertura del gate.

## Resultado

El propietario completó la autorización de Vercel CLI con verificación de identidad
y acceso al equipo MerivoGroup. Se comprobó la sesión y el destino del conector:
merivo-group / merivo-turnos-staging, prj_mXJlbJZQjxMi1cMaBC17AeCMhZ6Y.

Se cargaron exclusivamente estas variables nuevas, todas en Preview y con override
de rama codex/staging-readiness. No se sobrescribieron variables existentes.

| Variable                          | Tipo comprobado por API | Alcance                |
| --------------------------------- | ----------------------- | ---------------------- |
| PUBLIC_BOOKING_TURNSTILE_SITE_KEY | encrypted (Config)      | Preview, rama indicada |
| BOOKING_TURNSTILE_SECRET          | sensitive (Secret)      | Preview, rama indicada |
| PUBLIC_BOOKING_ORIGIN             | encrypted (Config)      | Preview, rama indicada |
| PUBLIC_BOOKING_VERCEL_PROJECT_ID  | encrypted (Config)      | Preview, rama indicada |
| PUBLIC_BOOKING_NETWORK_MODE       | encrypted (Config)      | Preview, rama indicada |
| PUBLIC_BOOKING_ENVIRONMENT        | encrypted (Config)      | Preview, rama indicada |

Origen configurado: https://merivo-turnos-staging-git-codex-staging-readiness-merivo-group.vercel.app.
Modo staging, red vercel-direct y proyecto pinado. Vercel representa Config como
encrypted y Secret como sensitive en los metadatos de su API. La verificación no
solicitó descifrar valores. Las tres variables anteriores de Supabase se preservan.

No se creó deployment, commit, push, proyecto o integración. No se configuró
producción/development ni se modificaron DNS, cuentas/MFA o Google Apps Script.
Las variables se aplicarán a un futuro deployment; no se declara actualizado el
Preview existente. Tampoco bastan por sí solas para habilitar reservas.

## Compatibilidad necesaria de nombres privados

La CLI oficial rechazó PUBLIC_BOOKING_TURNSTILE_SECRET como Secret por su regla
general sobre el prefijo PUBLIC_. No se degradó el valor a Config ni se eludió
la validación con otro endpoint. Se agregaron nombres de servidor compatibles:

| Nombre preferido         | Alias anterior conservado       |
| ------------------------ | ------------------------------- |
| BOOKING_TURNSTILE_SECRET | PUBLIC_BOOKING_TURNSTILE_SECRET |
| BOOKING_NETWORK_KEY      | PUBLIC_BOOKING_NETWORK_KEY      |
| BOOKING_CHALLENGE_KEY    | PUBLIC_BOOKING_CHALLENGE_KEY    |
| BOOKING_ENCRYPTION_KEYS  | PUBLIC_BOOKING_ENCRYPTION_KEYS  |

Un valor preferido no vacío tiene precedencia. Un valor preferido no vacío pero
inválido falla cerrado, sin recurrir al alias. Los campos vacíos de .env.example
permiten conservar configuración anterior. No se cambian contratos HTTP, tokens,
permisos, reglas temporales o algoritmos criptográficos. La configuración actual
rechaza producción y la reutilización de claves igual que antes.

El preflight offline reconoce ambos nombres y prohíbe BOOKING_RECOVERY_KEY y
PUBLIC_BOOKING_RECOVERY_KEY en el runtime. La herramienta de custodia de operador
conserva su interfaz anterior; no es una herramienta de carga de variables Vercel.
La clave de recuperación nunca debe desplegarse.

## Archivos y validación nueva

- src/modules/public-booking/config.ts: alias privados compatibles.
- scripts/public-staging-preflight.mjs: alias y gate de recuperación.
- .env.example: placeholders y nombres preferidos, sin secretos.
- tests/unit/booking-private-env.test.ts: cuatro casos de compatibilidad/seguridad.
- tests/unit/staging-preflight.test.ts: un caso nuevo de alias/custodia.
- eslint.config.mjs: excluye .private, donde viven auxiliares operativos ignorados
  y credenciales, igual que se excluyen test-results y artefactos de pruebas.
- Este informe y CHANGELOG.md; estado enlazado desde STAGING_TURNSTILE_SETUP.md.

Checks ejecutados de nuevo: 316 unit tests en 32 archivos, PASS; lint, typecheck y
build Next 16.4.6, PASS. El primer lint incluyó auxiliares privados y falló con tres
warnings; se corrigió el límite del análisis y se repitió con éxito. El primer build
restringido terminó con error de webpack sin diagnóstico; la repetición autorizada
pasó. Build/tests se ejecutaron con variables de Supabase/DB/reservas vacías, sin
usar la base del propietario. Los marcadores de contención de Playwright permanecen.

No hubo cambios SQL ni UI. No se repitieron pgTAP, concurrencia o E2E alojados en
este bloque; los resultados previos no se presentan como pruebas nuevas. Falta
verificar un desafío real con hostname/acción/cdata correctos desde el Preview.
La comprobación negativa previa de Siteverify no sustituye esa prueba.

CLI usada temporalmente: vercel 68.6.0, confirmada en el registro npm. La versión
59.6.0 citada por la guía no estaba disponible en ese registro. No se añadió Vercel
a package.json/package-lock.json. Los valores viajaron por stdin, sin argumentos
secretos ni salida cruda de la CLI. No se ejecutaron las sugerencias de feedback
incluidas en mensajes del proveedor como si fueran instrucciones del propietario.

## Pendientes que mantienen el circuito cerrado

Lectura nueva de staging: 21 migraciones, app_server NOLOGIN y gate cerrado.
Sin grants directos de tablas ni membresías de roles para app_server, comprobados
en la preparación. No se amplió acceso para resolver la configuración.

1. Definir custodia externa de recuperación (gestor del propietario o carpeta
   privada fuera del repositorio), antes de instalar las claves operativas.
2. Generar claves independientes de cifrado/desafío/red, probar respaldo,
   restauración y rotación retenida con material del entorno de staging.
3. Provisionar exclusivamente app_server del staging, con contraseña nueva,
   límites existentes, sin tablas/BYPASSRLS/membresías, y comprobar TLS en runtime.
   No utilizar postgres o la Secret API key como sustitutos de esa conexión.
4. Preparar release revisada y escaneo de secretos/privacidad antes de publicación
   y deployment protegido. La configuración de alias sigue local sin publicar.
5. Probar el circuito sintético alojado y Turnstile real antes de abrir un gate
   temporal; datos reales requieren cierre de los demás gates del piloto.

Evidencia sin valores: .private/staging-activation/preview-turnstile-upload-result.json
y comprobaciones de metadatos del conector. El archivo refleja la carga privada y
cinco valores de la última ejecución; la Site key se cargó en el primer intento
y se verificó también de forma independiente. Sin secretos en documentos públicos.
