# Release de staging publicado — 2026-12-04

## Publicación y deployment comprobados

- Rama exclusiva: codex/staging-readiness, repositorio voviedomontana/TurnosMerivo.
- Commit: 9b7d73c6e415d2b2b7c7c0facbd1450c67771786.
- Lote: 76 archivos, 5410 inserciones y 98 eliminaciones; inventario completo en
  STAGING_RELEASE_READINESS_REPORT.md. No se incluyeron archivos ignorados.
- Preview: dpl_d2qwaaDsTE6FMQgnm455kaZ9ysPe, READY, target null, source Git.
- URL: https://merivo-turnos-staging-9u9yn0jan-merivo-group.vercel.app.
- Alias estable: https://merivo-turnos-staging-git-codex-staging-readiness-merivo-group.vercel.app.
- main local/remoto conserva 7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3.

Se verificaron hashes y lista explícita antes de staging/commit. Push sólo a esa
rama, sin force, merge, PR, promoción o despliegue de producción. La integración
Git existente construyó el Preview con las variables de rama ya configuradas.
El conector continuó devolviendo BUILDING mientras la API directa devolvió READY;
se contrastó con solicitudes HTTP reales antes de afirmar el resultado final.

## Controles de seguridad y validación previa

Inventario final: 353 archivos publicables y 76 cambios. Se clasificaron las 105
alertas del escáner de patrones/entropía/privacidad como fixtures, ejemplos o
metadatos públicos. Cero hallazgos reales/probables sin resolver. Comparación en
memoria contra nueve valores privados reales: cero coincidencias; el informe
adicional de preparación contiene sólo destinos, nombres y resultados sin valores.
Las 18 migraciones históricas y arquitectura-v1.1 permanecen sin diff.

Checks nuevos del lote: 316 tests unitarios en 32 archivos; 672 pgTAP; 71 escenarios
con conexiones independientes; regresión HTTP/E2E completa desktop/móvil; lint,
typecheck, formato y build, todos PASS. Contenedores/volúmenes/red descartables
retirados; no se usó la base del propietario para tests. Detalle en el informe de
preparación. No se presentan resultados históricos como ejecuciones nuevas.

## Pruebas alojadas nuevas

Sólo GET sin cuenta de aplicación y lecturas de estado en Supabase:

| Comprobación                                                      | Resultado                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| /login, acceso Vercel autorizado                                  | 200                                                               |
| /api/v1/me, sin sesión de aplicación                              | 401 UNAUTHENTICATED, request_id                                   |
| Catálogo público con slug inexistente                             | 404 NOT_FOUND, request_id                                         |
| Disponibilidad usando hostname efímero y sin encabezado requerido | 403 FORBIDDEN, esperado por guard de origen                       |
| Disponibilidad en alias canónico, x-merivo-public:1               | 503 PUBLIC_BOOKING_DISABLED, request_id                           |
| /login sin credenciales Vercel después de limpieza                | 302, protección activa                                            |
| Estado Supabase posterior                                         | 21 migraciones, gate false, cuatro usuarios sintéticos y tres MFA |

El 404 de catálogo se obtiene tras ejecutar su RPC privada mediante app_server;
la ruta de disponibilidad validó configuración staging y consultó el gate SQL,
retornando su cierre explícito. Son pruebas alojadas de la conexión del backend
actualizado con TLS y de fallos cerrados; no prueban escritura pública o un desafío
humano aceptado. No se desactivó TLS ni se cambió Host para simular el origen.

El primer wrapper capturó incorrectamente el status de curl; se corrigió la
captura separando cuerpo/status y se repitieron las solicitudes. Un 403 inicial
no fue una falla de conexión: faltaban hostname canónico/encabezado requeridos;
se conservó el guard y se comprobó después 503 en el origen correcto.

## Efecto adicional de vercel curl y limpieza

La CLI autenticada creó automáticamente una credencial persistente de Protection
Bypass for Automation al primer GET, un efecto que la guía de acceso no anticipó.
No se imprimió su valor, no se copió a código ni se usaron URLs con el secreto.
Se informó durante el trabajo y se retiró al terminar, identificando exactamente
la única credencial nueva por timestamp/ámbito y revocándola sin regeneración.

Verificación posterior: cero bypasses de automatización; SSO conserva
all_except_custom_domains. Una solicitud sin credenciales confirmó protección 302.
No volver a ejecutar vercel curl como una lectura inocua sin considerar que puede
crear ese acceso persistente. No se borraron otras credenciales o sesiones.

## Límites y siguiente unidad

Reservas públicas cerradas, sin cuentas/MFA nuevos, fixtures escritos o datos
reales en staging. No se probaron login/MFA administrativos en este release
alojado: el manifiesto privado anterior sigue perdido y no se alteraron cuentas
para sustituirlo. La regresión Auth completa sí pasó en descartable.

Faltan un desafío Turnstile real y el circuito sintético alojado completo, incluida
competencia público/interno, replay y autogestión. Eso requiere una ventana de
pruebas acotada y preparación explícita de los fixtures alojados; no se abre aquí.
La copia de recuperación en otro medio sigue pendiente antes del piloto real.
No se declara listo el MVP para captar reservas o clientes reales.

Este informe de cierre se guarda localmente después de publicar el commit citado;
no está incluido en él ni provoca otro deployment documental. Evidencias privadas
sin valores en .private/staging-activation/release-*.json. No se restauraron
artefactos históricos perdidos por crear estas evidencias nuevas.
