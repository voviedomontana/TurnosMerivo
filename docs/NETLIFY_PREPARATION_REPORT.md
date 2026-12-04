# Preparación local de Netlify gratuito

Fecha: 2026-12-04. Pedido del propietario: avanzar con la adaptación local tras
evaluar infraestructura gratuita. Alcance: candidato de staging y pruebas
descartables; sin contratar, migrar datos, crear cuentas o desplegar.

## Resultado

Adaptación local implementada: proveedor de red explícito, sitio/origen/contexto
pinados, sello público de build, guard de publicación y preflight compatible con
Vercel. No habilita producción; reservas públicas conservan el gate SQL cerrado
por defecto. El modo production sigue rechazado.

La regresión existente pasa y el build completo del adaptador Netlify pasa en
Linux. El empaquetado en Windows falla con una ruta CJS del middleware; se conserva
como limitación local. No se quita ni desactiva middleware/Auth para hacerlo pasar.

## Archivos

Nuevos en este lote:

- netlify.toml.
- scripts/netlify-build-guard.mjs.
- scripts/test-netlify-build-isolated.mjs.
- tests/unit/netlify-build.test.ts.
- tests/unit/netlify-staging.test.ts.
- docs/NETLIFY_STAGING_TARGET_PENDING.json.
- docs/NETLIFY_STAGING_RUNBOOK.md.
- docs/NETLIFY_PREPARATION_REPORT.md.

Modificados:

- .env.example: identificador público del sitio Netlify, sin valores secretos.
- .gitignore, .prettierignore y eslint.config.mjs: excluir .netlify local/generado.
- next.config.ts: cuatro identificadores públicos de build, sin credenciales.
- package.json/package-lock.json: adaptador dev exacto 5.16.10, un paquete adicional;
  comando de prueba aislada. Dependencias de ejecución preservadas.
- scripts/public-staging-preflight.mjs: manifest Netlify nuevo y contrato Vercel
  anterior compatible; salida sigue offline y readyForBookings=false.
- src/modules/public-booking/config.ts: validación específica del candidato Netlify.
- src/modules/public-booking/antiabuse.ts: selección explícita del header del proveedor.
- src/modules/public-booking/http.ts: pasa el proveedor configurado al adaptador de red.
- tests/unit/public-booking-http.test.ts y staging-preflight.test.ts: regresiones
  para ambos proveedores, sin utilizar datos o servicios reales.
- docs/CHANGELOG.md: registro del alcance y resultados.

Se preservan los documentos locales previos de pruebas alojadas y evaluación.
No se reescriben arquitectura-v1.1 o informes históricos. No hay TSX, cambios de
identidad visual, SQL nuevo, edición de las 21 migraciones o cambios de GAS.

## Contratos y compatibilidad

La configuración de Vercel Preview conserva sus nombres y controles. Su identidad
HMAC mantiene el mismo prefijo y cálculo; el proveedor por defecto del helper sigue
siendo Vercel para sus consumidores actuales. Netlify usa un prefijo diferente.
No se mezclan cuotas entre negocios ni se confía en un proveedor indicado por HTTP.

En Netlify, runtime compara SITE_ID con el sitio esperado y el sello incorporado
por Next. CONTEXT y BRANCH se verifican desde literales del artefacto porque el
proveedor sólo documenta algunas variables de build en runtime. Sello ausente,
producción, PR, otra rama o un origen diferente se rechazan. No se autoriza un
despliegue Netlify a través de variables Vercel falsas.

La nueva ruta sigue invocando public_staging_ready con origen exacto y su máximo
de 24 horas. No modifica funciones SQL, grants, roles, cuentas, MFA, esquemas
expuestos, locks, RLS, snapshots, auditoría, cifrado, replay o permisos de reseñas.
Se conservan TLS y el rol app_server restringido. No hay fixture en el propietario.

## Pruebas ejecutadas en este lote

| Check                             | Resultado real                                                                                                             |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| TDD inicial Netlify               | 8 fallos reproducidos: no existía configuración ni selección correcta de header; luego pasan                               |
| Unitarios completos               | PASS: 359 tests en 34 archivos                                                                                             |
| Lint                              | PASS, después de corregir dos variables de prueba sin uso                                                                  |
| Typecheck                         | PASS, después de corregir el tipo del fixture y repetir secuencialmente tras build                                         |
| Build Next.js estándar            | PASS con configuración Supabase/negocio vacía                                                                              |
| Format check y diff               | PASS; se vuelve a comprobar tras cerrar el informe                                                                         |
| SQL descartable                   | PASS: 672 pgTAP                                                                                                            |
| Conexiones independientes         | PASS: 71 escenarios de concurrencia                                                                                        |
| HTTP y E2E descartable            | PASS: Auth/MFA, equipo, catálogo, clientes, horarios propios, agenda, asistencia, portal y reseñas privadas; desktop/móvil |
| Auditoría de dependencias runtime | PASS: npm audit --omit=dev, cero hallazgos en esta ejecución                                                               |
| Preflight del manifest pendiente  | BLOCKED esperado, sin sitio/origen ni confirmación de aislamiento; no contacta servicios                                   |
| Migraciones y entorno propietario | 21 SQL sin diff; harness retiró sus contenedores/volúmenes/red; sentinelas de limpieza preservadas                         |

Los números anteriores son ejecuciones nuevas de este lote, no cifras copiadas de
informes anteriores. El primer typecheck adicional se ejecutó por error junto con
un build que regeneraba .next/types y produjo TS6053; se repitió secuencialmente.
No se cambió TypeScript o se omitieron rutas para ocultar el fallo de coordinación.
La instalación informó siete vulnerabilidades moderadas dev; no se ejecutó audit
fix ni se afirma que el árbol completo carezca de hallazgos.

### Adaptador real y límite de Windows

CLI oficial Netlify 27.23.0, @netlify/build 37.10.2 y adaptador 5.16.10.

1. Primer ensayo: el guard rechazó correctamente el placeholder que la CLI local
   impone como origen. No se relajó la configuración de la app para aceptarlo.
2. Segundo ensayo Windows: wrapper exclusivamente sintético en la copia aislada;
   Next compila y el adaptador empaqueta la función SSR. Falla al compilar middleware
   Edge con MODULE_NOT_FOUND de webpack-runtime.js y una ruta Windows mal formada.
3. Ensayo Linux: PASS completo, función SSR y middleware Edge empaquetados. Imagen
   oficial node:24-bookworm-slim, digest
   f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f.
   CLI en modo offline; build Netlify 3m 9s, aparte de instalación. Contenedor
   descartable retirado al terminar. No es una prueba HTTPS del proveedor.

El artefacto Linux se generó antes de agregar el rechazo adicional VERCEL=1 al
guard de build; esa comprobación más restrictiva pasó después en la suite de
359 unitarios. No cambia el código de aplicación, sello o empaquetado del artefacto.
Se comprobó en required-server-files.json el sello esperado y su lista de cuatro
identificadores públicos. No se incorporan claves a next.config.env.
Inspección adicional de 2457 archivos del árbol .netlify: sin nombres de rutas
privadas prohibidas; función SSR zip y middleware eszip presentes. No equivale a
un escaneo semántico de todo archivo comprimido. La copia no recibió credenciales.
Se verificó que el contenedor de este run ya no estaba en ejecución.

La copia se crea por lista explícita sin .env o artefactos privados. La CLI se usa
offline, sin login/link o deploy. npm ci/npx descargan paquetes públicos; no se
confunde esa instalación con un build completamente desconectado. El wrapper de
fixture restaura sólo el origen sintético para probar el guard distribuido; no
demuestra confianza del ingreso real. Se conservan logs y recibos ignorados por run.

## Estado remoto y presupuesto

Sin nuevas llamadas de escritura a Supabase/Vercel/Cloudflare/Netlify. No hay
commit, push, merge, PR, cambios de main, despliegue, DNS o plan contratado.
El branch continúa codex/staging-readiness y HEAD permanece 9b7d73c.
El Preview existente no recibe estas modificaciones locales por sí mismo.

No se cargaron secretos en Netlify. El plan Free no permite prometer scopes
Functions separados de Builds: se requiere sitio dedicado, política de forks y
builds confiables antes de proporcionar claves. No se traslada la protección SSO
del Preview actual como si fuera una capacidad gratuita de otro proveedor.

La condición de costo cero sigue siendo objetivo a medir: no se verifica capacidad
mensual o facturación de una cuenta por compilar. SMTP, respaldo operativo externo,
cupo de proyecto productivo separado y privacidad siguen pendientes.

## Gates antes del siguiente paso

- Conservar Linux como entorno de empaquetado y revisar el inventario del candidato.
- Revisar una cuenta/sitio Free real y sus permisos/términos antes de crear o conectar.
- Revisar exposición del candidato, política de forks, contextos y variables.
- Demostrar ingreso real con headers falsificados y origen/alias fijados.
- Probar TLS, Auth/MFA sintéticos y circuito público concurrente con Turnstile real.
- Resolver SMTP y recuperación; medir consumo y crecimiento antes de producción.

El runbook describe la secuencia concreta. No abrir reservas reales o producción,
ni usar el modo descartable en Internet para evitar esos gates.
