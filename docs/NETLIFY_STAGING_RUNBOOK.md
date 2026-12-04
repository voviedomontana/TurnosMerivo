# Netlify gratuito: preparación de staging

Fecha: 2026-12-04. Continuación autorizada de la evaluación de costo cero.
Este lote adapta y prueba localmente; no crea cuentas, configura recursos remotos,
publica commits ni habilita producción. El Preview Vercel existente se conserva.

Actualización del mismo día: el destino de publicación local se prepara en
codex/netlify-readiness. La consulta del pipeline Vercel confirmó que sólo construye
Preview para codex/staging-readiness y omite las otras ramas. El cambio evita
actualizar ese Preview al publicar Netlify; no modifica el pipeline Vercel o main.
Esta rama todavía requiere autorización de creación/commit/push. Las menciones de
la rama anterior en informes de pruebas describen la instantánea ensayada antes.

## Contrato implementado

- Netlify únicamente como branch-deploy de codex/netlify-readiness. Producción,
  Deploy Previews/PR, otras ramas y dev se rechazan. No importar la rama de trabajo
  como production branch para intentar saltar esta restricción.
- Sitio pinado por PUBLIC_BOOKING_NETLIFY_SITE_ID, comparado con SITE_ID de runtime.
- next.config.ts incorpora exactamente cuatro identificadores públicos de build:
  sitio, contexto, rama y origen. Nunca claves, URLs de BD o una copia de process.env.
  En builds fuera de Netlify, estos identificadores quedan vacíos.
- El runtime exige que el artefacto provenga de branch-deploy y la rama aprobada;
  no depende de CONTEXT/BRANCH presentes durante la ejecución. El hostname canónico
  debe ser codex-netlify-readiness--NOMBRE.netlify.app y coincidir con el build.
- PUBLIC_BOOKING_ENVIRONMENT=staging y PUBLIC_BOOKING_NETWORK_MODE=netlify-direct.
  El modo production sigue sin estar implementado; no se simula Vercel ni loopback.
- Identidad de red únicamente del header x-nf-client-connection-ip. Sin fallback a
  X-Forwarded-For, headers Vercel o valores enviados por el formulario. IP válida,
  normalización IPv6 e identidad HMAC por negocio y proveedor. No registrar IP cruda.
- Se conserva public_staging_ready(origen): cerrado por defecto y máximo 24 horas.
  No se abre por configurar variables o pasar preflight; todas las garantías SQL,
  autorización, cuotas, Turnstile, idempotencia y cifrado siguen activas.

Fuentes: [variables de build](https://docs.netlify.com/build/configure-builds/environment-variables/),
[variables de funciones](https://docs.netlify.com/build/functions/environment-variables/),
[header de red del proveedor](https://answers.netlify.com/t/upcoming-change-stripping-exposed-netlify-headers-from-function-and-proxy-requests/52665).
La prueba local no demuestra que el ingreso alojado sobrescriba headers falsificados.
Esa garantía debe verificarse antes de abrir una ventana pública de pruebas.

## Preparación local reproducible

Con dependencias instaladas mediante npm ci:

```sh
npm run test:netlify:build
# Linux aislado mediante Docker:
npm run test:netlify:build -- --linux
```

El helper crea exclusivamente test-results/netlify-build/UUID y copia una lista
explícita de fuentes/configuraciones públicas. No copia .env, .private, .git,
sesiones, credenciales, backups ni datos de cuentas. Instala el lockfile con scripts
de instalación deshabilitados. Usa la CLI oficial Netlify 27.23.0 en modo offline,
sin login, link, publicación o carga de variables. La instalación de paquetes puede
contactar el registro público; offline describe el build de Netlify, no npm ci.

El adaptador @netlify/plugin-nextjs 5.16.10 se fija como única dependencia dev
adicional para reproducir esta validación. Los proveedores recomiendan generalmente
actualizaciones automáticas; aquí se documenta la versión exacta validada. No se
actualizan dependencias de negocio o stack. [Adaptador oficial](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/).

La CLI local sustituye DEPLOY_PRIME_URL por un placeholder. Sólo en la copia de
prueba, el helper reemplaza el comando por un wrapper que restaura el origen
sintético antes del guard y de Next build. No modifica ni relaja el guard distribuido.
El resultado es un ensayo de empaquetado con metadata sintética, no una certificación
del proveedor, de un sitio existente o de una petición HTTPS real.

Con --linux, el contenedor oficial Node 24 monta únicamente esa copia; no monta
Docker socket, el repositorio completo, credenciales o directorios del operador.
Se elimina el contenedor al terminar. Los artefactos y recibos de cada run se
conservan para revisión; no se limpian carpetas compartidas de test-results.

Preflight sin red, con el manifest pendiente:

```sh
npm run pilot:preflight -- --target docs/NETLIFY_STAGING_TARGET_PENDING.json
```

BLOCKED es el resultado esperado mientras no exista sitio/origen aprobado y
confirmación de aislamiento. No cargar .env.local del propietario para hacerlo pasar.
El manifest Vercel anterior sigue soportado, sin cambios de formato obligatorios.

## Antes de crear el candidato remoto

Esta lista prepara una acción futura, no autoriza su ejecución por sí misma:

1. Verificar Free efectivo, 300 créditos con límite duro y sin prueba paga,
   recargas, IA, complementos o dominios comprados. Revisar facturación existente
   sin cancelar servicios o planes automáticamente.
2. Crear/revisar un sitio de pruebas dedicado. El usuario completa registro y
   términos; revisar permisos de GitHub limitados a TurnosMerivo antes de concederlos.
   No importar main ni activar un despliegue automático sin revisión.
3. Permitir exclusivamente la rama codex/netlify-readiness como branch deploy;
   deshabilitar previews de PR/forks y otros disparadores no confiables antes de
   cargar secretos. Un guard del repositorio no protege secretos de código de fork
   que pudiera editar ese mismo guard. La política del proveedor es necesaria.
4. Revisar el acceso del candidato: Free no se presume equivalente al SSO del
   Preview actual. No exponer herramientas, identidades o fixtures privadas.
5. Completar sitio/origen en una copia revisada del manifest, y confirmar que
   Supabase es staging sintético, nunca Ecosistema Merivo o la base del propietario.
6. Cargar configuración únicamente en el sitio/contexto confiable mediante su
   panel/API, sin valores en Git, chat, argumentos de procesos o logs. Nunca
   importar indiscriminadamente el entorno local o productivo.

## Variables y limitaciones del plan gratuito

| Variable o grupo                                             | Tratamiento                                                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| SITE_ID                                                      | Metadata de runtime suministrada por Netlify; no definirla manualmente                           |
| NETLIFY, CONTEXT, BRANCH, DEPLOY_PRIME_URL                   | Metadata del build suministrada por Netlify; se sella en el artefacto                            |
| PUBLIC_BOOKING_NETLIFY_SITE_ID                               | UUID público del sitio aprobado                                                                  |
| PUBLIC_BOOKING_ORIGIN                                        | Origen canónico exacto del branch deploy                                                         |
| PUBLIC_BOOKING_ENVIRONMENT / NETWORK_MODE                    | staging / netlify-direct                                                                         |
| NEXT_PUBLIC_SUPABASE_URL / PUBLISHABLE_KEY                   | URL y clave pública del staging aprobado                                                         |
| SUPABASE_PROJECT_REF                                         | Referencia pinada de ese mismo staging                                                           |
| DATABASE_URL_APP_SERVER / DATABASE_SSL_CA                    | Rol técnico mínimo y CA pública; TLS siempre verificado                                          |
| BOOKING_ENCRYPTION_KEYS / CHALLENGE_KEY / NETWORK_KEY        | Secretos independientes exclusivos del candidato; revisar custodia antes de generarlos/cargarlos |
| PUBLIC_BOOKING_TURNSTILE_SITE_KEY / BOOKING_TURNSTILE_SECRET | Widget aprobado para el hostname exacto y secret en backend                                      |
| SUPABASE_AUTH_ADMIN_KEY                                      | Sólo si se autoriza probar alta Auth; nunca tablas de negocio                                    |
| BOOKING_RECOVERY_KEY / PUBLIC_BOOKING_RECOVERY_KEY           | Prohibidas en el hosting; custodia externa                                                       |

Las variables de netlify.toml no se convierten en variables de funciones. Además,
la selección granular de scopes requiere Pro: en Free no se promete aislar una clave
a Functions y excluirla de Builds. Usar un sitio dedicado, contextos disponibles y
builds confiables; no incluir secretos en next.config.env ni logs del build.
Si la configuración efectiva no permite impedir acceso desde builds no confiables,
detener la carga de secretos. No contratar Pro silenciosamente para resolverlo.
[Scopes del proveedor](https://docs.netlify.com/build/functions/environment-variables/).

El guard rechaza una clave de recuperación en el build, pero no protege de una
clave agregada después sólo a runtime. Su ausencia debe comprobarse también al
revisar el inventario remoto de variables, sin imprimir valores.

Si se comparte la base de staging, revisar los sobres cifrados todavía vigentes:
no asignar bytes nuevos a un key_id existente ni perder claves retenidas necesarias
para replay. La elección/rotación del keyring del candidato requiere su plan de
custodia y recuperación; no regenerar o sobrescribir las claves del Preview actual
al copiar esta guía. Los secretos HMAC siguen independientes de los de cifrado.

## Pruebas remotas pendientes y apertura

Antes de habilitar siquiera el fixture público: comprobar ingreso real y rechazo
de headers falsos, origen/alias/contextos, CA/pooler y rol mínimo, Auth/MFA reales
de pruebas, alcance de variables, aislamiento y protección del candidato. El gate
debe seguir cerrado al inicio; no copiar la base del propietario para fixtures.

Después, una ventana explícitamente autorizada sobre un negocio ficticio debe
demostrar Turnstile real, cuotas compartidas, dos clientes/admin compitiendo, replay,
respuestas perdidas, cookies/tokens/AAD y rollback. Registrar consumo real del
proveedor y cerrar el gate en finally con verificación independiente.

SMTP gratuito del personal, recuperación fuera de la PC, destino productivo separado,
presupuesto medido y privacidad siguen pendientes del plan de costo cero. No declarar
producción habilitada por superar un build o una suite local. No se compra un dominio
ni se agregan notificaciones por esta preparación.
