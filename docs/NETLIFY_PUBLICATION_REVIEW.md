# Lote revisable para publicar la preparación de Netlify

Fecha: 2026-12-04. Preparación local; no autorización implícita de commit, push,
creación de sitio o despliegue. El propietario aprobó instalar la app GitHub de
Netlify exclusivamente en TurnosMerivo; esa instalación ya fue verificada.

## Decisión técnica de aislamiento

La consulta de metadata Vercel confirmó:

- Proyecto merivo-turnos-staging, producción asociada a main.
- Equipo merivo-group con plan Hobby activo; no se modificó facturación.
- Comando de omisión vigente:

```sh
test "$VERCEL_ENV:$VERCEL_GIT_COMMIT_REF" != "preview:codex/staging-readiness"
```

Ese comando devuelve cero para Preview/codex/netlify-readiness, es decir, omitir
el build. Se ejecutó esa condición exacta en un contenedor sin red y se obtuvo 0.
No se cambió la configuración Vercel, la protección SSO, main o la rama existente.
No se afirma que un recurso de deployment cancelado nunca pueda aparecer; se
evita publicar una nueva versión del Preview bajo el filtro verificado.

**Propuesta de publicación: rama nueva codex/netlify-readiness desde 9b7d73c.**
La configuración Netlify, el manifest y sus pruebas ahora fijan esa rama y el
prefijo codex-netlify-readiness--. No se amplía a ramas arbitrarias; la rama
anterior también se rechaza explícitamente en los tests del candidato Netlify.
La ruta Vercel existente sigue compatible. Antes de cualquier push, volver a
comprobar el filtro remoto; si cambió, detenerse en vez de disparar otro pipeline.

## Estado real de las plataformas

Netlify Free: USD 0, 300/300 créditos, sin tarjeta guardada, verificado en su panel.
GitHub: instalación personal Netlify 189103866 con Only select repositories y
un único repositorio, voviedomontana/TurnosMerivo. Lectura de código/metadatos;
lectura/escritura de checks, estados, issues y pull requests. No se ampliaron
instalaciones existentes o permisos de Vercel.

No hay sitio Netlify creado. El formulario manual está sin enviar: nombre propuesto
merivo-turnos-staging-free, Node 24, publish .next y comando con guard. No contiene
secretos. main sólo tiene documentación; no se debe iniciar el build suponiendo
que la adaptación local ya existe en esa rama. Tampoco elegir setup por IA o
convertir la rama de pruebas en producción para saltar el guard.

## Inventario propuesto

El lote abarca 29 archivos, incluidos documentación técnica nueva e informes
alojados de sesiones anteriores que todavía no estaban publicados. No se incluyen
artefactos de pruebas, credenciales o contenido de .private/.netlify. main y
codex/staging-readiness conservarán sus commits si se aprueba esta rama separada.

| Área                     | Archivos                                                                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configuración            | .env.example, .gitignore, .prettierignore, eslint.config.mjs, next.config.ts, netlify.toml                                                                                       |
| Dependencias             | package.json, package-lock.json: únicamente adaptador dev 5.16.10 y comando de prueba                                                                                            |
| Runtime                  | src/modules/public-booking/antiabuse.ts, config.ts y http.ts                                                                                                                     |
| Operación offline        | scripts/public-staging-preflight.mjs, netlify-build-guard.mjs y test-netlify-build-isolated.mjs                                                                                  |
| Pruebas                  | tests/unit/netlify-build.test.ts, netlify-staging.test.ts, public-booking-http.test.ts y staging-preflight.test.ts                                                               |
| Guías Netlify            | docs/FREE_TIER_MVP_EVALUATION.md, NETLIFY_ACCOUNT_SETUP_REPORT.md, NETLIFY_PREPARATION_REPORT.md, NETLIFY_STAGING_RUNBOOK.md, NETLIFY_STAGING_TARGET_PENDING.json y este informe |
| Evidencia alojada previa | docs/STAGING_HOSTED_HTTP_SECURITY_REPORT.md, STAGING_PUBLIC_CIRCUIT_TEST_REPORT.md, STAGING_PUBLIC_TEST_WINDOW_PLAN.md y STAGING_RELEASE_DEPLOYMENT_REPORT.md                    |
| Registro                 | docs/CHANGELOG.md                                                                                                                                                                |

La revisión privada guarda inventario y hashes de cada archivo candidato. El
staging Git futuro deberá usar una lista explícita revisada; no git add -A,
archivos forzados, resets, clean, force push, merges o PR automáticos.

## Seguridad de publicación

Se volvió a ejecutar el escáner sobre el inventario publicable, sin leer secretos
del operador. Incluye patrones de credenciales, JWT, claves privadas, URLs con
credenciales, emails y entropía. Las integridades SHA de package-lock se reconocen
estructuralmente como hashes publicados, no se excluye el resto de su contenido.

Revisión inicial del lote: ocho alertas en archivos modificados, clasificadas como
dos URLs oficiales, un ID público de deployment y cinco coincidencias de fixtures
con contraseña explícitamente sintética (incluidos falsos positivos de email).
Cien alertas heredadas se contrastaron con fingerprints y ubicaciones del inventario
revisado del release anterior: archivos idénticos, sin reutilizar su clasificación
para código cambiado. El escáner se repite tras cerrar este informe.

Esto no es una garantía absoluta de ausencia de secretos ni una comparación nueva
contra valores privados reales. Si surge un hallazgo real/probable o no clasificado,
detener la publicación y reportar sólo ubicación/tipo. No imprimir su valor.
.env.example conserva valores vacíos; next.config.env contiene únicamente cuatro
identificadores públicos explícitos y nunca una copia del entorno completo.

## Validaciones del candidato separado

Ejecuciones nuevas de este cierre:

- Unitarios: PASS, 361 tests en 34 archivos.
- Lint y typecheck: PASS.
- Build estándar: PASS, con variables de negocio vacías y sin conectar al propietario.
- Netlify Linux offline: PASS completo en 1m 57,4s, SSR y middleware Edge;
  artefacto final con sello codex/netlify-readiness verificado. 2457 archivos
  inspeccionados por nombres de rutas privadas prohibidas, sin coincidencias;
  contenedor retirado. No acredita ingreso HTTPS o reservas alojadas en Netlify.
- SQL/concurrencia/HTTP/E2E: PASS, 672 pgTAP y 71 escenarios con conexiones
  independientes, regresión Auth/MFA/equipo/catálogo/clientes/horarios/agenda/
  asistencia/portal/reseñas y desktop/móvil; contenedores/volúmenes/red retirados.
- Auditoría npm runtime: cero hallazgos. Auditoría completa: exit 1, siete
  moderados en herramientas dev (TypeScript ESLint/minimatch), sin altos/críticos;
  pendientes conocidos, no correcciones automáticas o cambios de dependencias.
- Format check, diff, inventario y escaneo final: se comprueban tras cerrar el texto.

El cambio de destino tuvo seis fallos positivos reproducidos antes de actualizar
los pins de runtime/guard/preflight; los tests pasan luego con la rama nueva.
No se edita SQL ni el modelo. El entorno del propietario permanece fuera de los
tests, y no se escriben fixtures en Supabase remoto.

El helper Linux instala dependencias en almacenamiento temporal para evitar el
costo de I/O del bind mount Windows. El primer ensayo con tmpfs noexec rechazó
módulos nativos y falló en SWC/CSS. Se corrigió el montaje únicamente del contenedor
descartable; no se cambiaron permisos del host o dependencias para ocultarlo.
La CLI usa offline; npm instala paquetes públicos sin credenciales de negocio.

La revisión final queda congelada en los JSON privados de inventario/clasificación
y su lista explícita de paths. No contienen valores encontrados ni credenciales.
El lote debe conservar esos hashes hasta el staging/commit; cualquier cambio exige
revisar el archivo afectado antes de publicar.

Las regresiones de 359 unitarios y el primer build Netlify de
NETLIFY_PREPARATION_REPORT.md describen la instantánea anterior, no sustituyen
estos checks del candidato final. Las vulnerabilidades dev pendientes allí
documentadas siguen vigentes; no se ejecuta audit fix indiscriminadamente.

Cierre comprobado: formato y diff PASS. Escaneo de 368 archivos publicables,
29 candidatos modificados/nuevos; ocho alertas del lote clasificadas y cien
heredadas sobre archivos sin cambios. No se identificaron secretos reales/probables
o alertas sin clasificar. Plantilla de entorno vacía, 21 migraciones y arquitectura
histórica sin diff. main remoto sigue 7cd26bf y staging-readiness sigue 9b7d73c;
la rama propuesta no existe aún localmente ni en remoto.

## Aprobación propuesta y límites

Una aprobación concreta posterior puede autorizar crear codex/netlify-readiness,
stagear exclusivamente el inventario verificado, crear un commit y hacer push sólo
a esa rama de voviedomontana/TurnosMerivo, condicionado a checks satisfactorios y
al filtro Vercel sin cambios. Verificar después hashes/remoto y commits intactos
de main y codex/staging-readiness. No se ejecuta ninguna de esas escrituras aquí.

Crear/conectar el sitio y revisar sus políticas de ramas/forks, exposición y
secretos sigue siendo un paso remoto independiente. No abrir gate, desplegar
producción, aplicar migraciones, cargar claves, enviar correos o usar datos reales
por publicar el código. Las pruebas HTTPS/ingreso del hosting, custodia, SMTP y
capacidad medida siguen pendientes del piloto seguro gratuito.
