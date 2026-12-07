# Publicación aislada de la preparación Netlify

Fecha: 2026-12-04. Publicación autorizada expresamente para el lote revisado de
29 archivos en una rama nueva, sin merge, PR, sitio Netlify o despliegue de app.

## Resultado remoto verificado

- Repositorio público: voviedomontana/TurnosMerivo.
- Rama: codex/netlify-readiness.
- Commit: 45562cecdcf783ad8945c6f0deb1c2f6c40bdec2.
- Mensaje: chore: prepare isolated Netlify staging.
- Lote: 29 archivos, 1948 inserciones y 93 eliminaciones de líneas.
- Padre: 9b7d73c6e415d2b2b7c7c0facbd1450c67771786.
- main remoto conserva 7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3.
- codex/staging-readiness remoto conserva 9b7d73c6e415d2b2b7c7c0facbd1450c67771786.

Se compararon inventario congelado, hashes de archivos y contenido normalizado del
index antes del commit. El index no contenía trabajo previo y se agregó sólo una
lista explícita. Después se verificaron padre, lista de archivos, ramas protegidas
y worktree limpio, antes del push exacto HEAD:refs/heads/codex/netlify-readiness.
Sin force, merge, PR, resets, clean o archivos ignorados forzados. ls-remote
confirmó los tres hashes remotos después de publicar.

[Rama publicada](https://github.com/voviedomontana/TurnosMerivo/tree/codex/netlify-readiness)
y [commit](https://github.com/voviedomontana/TurnosMerivo/commit/45562cecdcf783ad8945c6f0deb1c2f6c40bdec2).
Inventario por áreas y contratos: NETLIFY_PUBLICATION_REVIEW.md.

## Seguridad y pruebas reales previas

Escaneo nuevo de 368 archivos publicables y revisión de los 29 candidatos. Ocho
alertas del lote clasificadas como URLs oficiales, ID público de deployment y
fixtures con contraseña explícitamente sintética; cien heredadas sobre archivos
idénticos al inventario ya revisado. Sin hallazgos reales/probables identificados
o alertas sin clasificar. Incluyó patrones y entropía; no se leyeron secretos del
operador para esta revisión ni se imprimieron valores encontrados.

.env.example conserva valores vacíos. next.config.env contiene sólo cuatro
identificadores públicos explícitos. .private, .netlify, credenciales, sesiones,
resultados, backups y entornos locales no forman parte del commit. Las 21
migraciones y arquitectura-v1.1 permanecen sin cambios.

| Check del candidato final      | Resultado                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------- |
| Lint, formato, typecheck, diff | PASS                                                                                           |
| Unitarios                      | PASS: 361 tests / 34 archivos                                                                  |
| Build Next estándar            | PASS, configuración de negocio vacía                                                           |
| Build Netlify Linux offline    | PASS: SSR y middleware Edge, 1m 57,4s de build                                                 |
| Sello y rutas de artefacto     | PASS: rama/origen correctos, 2457 paths sin nombres privados prohibidos                        |
| SQL descartable                | PASS: 672 pgTAP                                                                                |
| Concurrencia                   | PASS: 71 escenarios con conexiones independientes                                              |
| HTTP/E2E descartable           | PASS: S1/S2, catálogo, clientes, horarios, agenda, asistencia, portal y reseñas; desktop/móvil |
| Auditoría runtime              | PASS: cero hallazgos                                                                           |
| Auditoría completa             | Exit 1: siete moderados dev, sin altos/críticos; limitación conservada y documentada           |

Son ejecuciones del candidato final, no las 359 pruebas de la instantánea anterior.
Los fallos intermedios y su resolución están documentados en los informes de
preparación/revisión; no se eliminó middleware, MFA, TLS o aislamiento para pasar.
Los tests usaron exclusivamente entornos descartables; recursos retirados y
sentinelas de limpieza conservadas. No se ejecutó db contra el propietario.
El empaquetado local no demuestra todavía ingreso o funcionamiento HTTPS de Netlify.

## Vercel después del push

Se releyó el filtro remoto inmediatamente antes de publicar y seguía omitiendo
ramas distintas de Preview/codex/staging-readiness. No se modificó ese filtro.
El push creó el registro Preview dpl_3W58gt4HfGtuKK9oL3Btp7pZnQnf para el nuevo
commit; la API posterior lo devolvió CANCELED. No se publicó una nueva versión.

El último READY sigue siendo dpl_d2qwaaDsTE6FMQgnm455kaZ9ysPe, commit 9b7d73c y
rama codex/staging-readiness. Esa evidencia distingue un registro cancelado de
una aplicación desplegada. No se afirma que no exista registro de deployment.
No se cambió el proyecto, producción, planes, secretos o acceso del Preview actual.

## Estado de Netlify y siguiente unidad

La app GitHub oficial está instalada sólo en TurnosMerivo, verificado en GitHub y
Netlify. Free, 300 créditos y ausencia de tarjeta fueron comprobados en el panel;
no se contrataron servicios o complementos. El formulario manual sigue sin enviar:
no se creó un sitio, cargaron secretos, abrieron reservas o aplicaron migraciones.

Pendiente: crear/revisar un sitio Free de pruebas sin eludir el guard, configurar
branch deploy de codex/netlify-readiness, políticas de forks/contextos/acceso,
manifest con ID/origen reales y custodia/variables revisadas. Después corresponde
probar el ingreso alojado y el circuito sintético, además de resolver SMTP,
respaldo externo y capacidad medida antes de captar datos reales.

Este informe se escribe localmente después del commit aprobado y queda sin
publicar. No se agrega un archivo número 30, se enmienda el commit o se hace otro
push automáticamente. La autorización de este bloque termina con su verificación.
