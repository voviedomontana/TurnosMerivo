# Session — presentación de promociones

Fecha: 2026-12-14, Buenos Aires. Base: 9ee8f23. Estado: ajuste de interfaz
validado en descartable; pendiente de publicación productiva y comprobación alojada.

## Pedido y comportamiento

El titular pidió retirar «Promoción vencida» y «Precio habitual vigente», no
mostrar cuándo vence una promoción y anunciarla solamente mientras está activa.
Esta instrucción reemplaza exclusivamente la presentación temporal descrita en
SERVICE_PROMOTION_IMPLEMENTATION_REPORT.md; su política de cálculo se conserva.

- Sin promoción activa, se muestra únicamente el importe efectivo. Tampoco se
  anuncian promociones programadas, expiradas o desplazadas por un override.
- Con promoción activa, se mantienen el identificador de promoción, el importe
  habitual tachado y el precio promocional. No se muestran fechas de fin,
  zona horaria de vencimiento ni mensajes «confirmá antes» o «válido hasta».
- El formulario administrativo conserva inicio y fin para configurar la ventana.
  El componente compartido mantiene su contrato de props para los consumidores.
- Se conservan la expiración lógica, el refresco de catálogo y cotizaciones,
  los precios confirmados, el replay autorizado y los errores de cotización.
  No se extiende ni reactiva ninguna promoción.

## Archivos del lote

1. src/components/catalog/service-price.tsx: precio efectivo y aviso sólo activo.
2. src/components/public-booking/promotion.tsx: panel activo sin fecha límite.
3. tests/unit/promotion-display.test.ts: doce casos de renderizado por estado,
   presentación compacta y compatibilidad sin metadatos de promoción.
4. scripts/lib/service-promotion-browser.mjs: aserciones de ausencia de mensajes
   y fechas, conservando los circuitos de precio, replay, vencimiento y rollback.
5. Este informe.

Los demás documentos y tutoriales locales preexistentes quedan fuera del lote.
No se modifican CSS, dependencias, configuración, endpoints, SQL ni permisos.

## Verificación

La prueba nueva reprodujo primero cuatro fallos y ocho casos correctos sobre la
interfaz anterior. Tras el cambio, sus doce casos pasan.

Resultados nuevos de este bloque:

| Control                        | Resultado                                         |
| ------------------------------ | ------------------------------------------------- |
| npm run lint                   | PASS, cero warnings                               |
| npm run format:check           | PASS                                              |
| npm run typecheck              | PASS                                              |
| npm run test                   | PASS, 490 casos en 50 archivos                    |
| SQL/pgTAP                      | PASS, 838 aserciones                              |
| Concurrencia PostgreSQL        | PASS, 76 escenarios con conexiones independientes |
| HTTP y E2E completos           | PASS, suite descartable con --ui                  |
| Next y adaptador Netlify Linux | PASS, build offline en configuración sintética    |

El E2E de promociones comprueba administración con zona del negocio aunque el
navegador esté en Tokio, precios activos/programados/vencidos, ausencia de los
mensajes retirados y de fechas límite, replay tras expirar, refresco automático,
rechazo 412 y rollback; incluye vista móvil de 390 px. Los tests de badge y marca
también pasan. No se ejecuta el comando E2E con .env.local del propietario: se
utiliza el runner completo de HTTP/navegador contra la copia aislada de Next.

Se retiraron los contenedores, volúmenes y red de este lote. Logs y recibos en
test-results/promotion-display-fix/, ignorados por Git. Las 182 entradas de
aplicación, recursos y configuración coinciden con la copia del build Linux;
netlify.toml coincide tras la sustitución sintética documentada del builder.
Detección de secretos conocidos, JWT, claves privadas, URLs con credenciales,
alta entropía y privacidad: sin hallazgos en los cinco candidatos revisados.
Registrar el archivo/hash del commit en release-manifest.json antes de publicar.

La primera ejecución sandbox no pudo acceder a Docker; terminó sin crear el
entorno. Se solicitó acceso a Docker para repetir exclusivamente las pruebas
descartables y el build Linux, sin destinos del propietario ni producción.

## Publicación y límites

La lectura de metadatos previa confirmó Netlify Free, producción en 9ee8f23,
deploy 6b1f505b9df5150455ee4096, builds detenidos, previews/logs privados y cero
builds activos. main conserva 7cd26bf8; las dos ramas de trabajo remotas están en
9ee8f23. Es una lectura, no un despliegue del ajuste.

Mantener las autorizaciones individuales de los pasos de publicación del runbook
SESSION_UI_REFRESH_DEPLOY_RUNBOOK.md: fast-forward de production-readiness y un
único deploy, cada uno con archivo, SHA-256 y destino. No reutilizar permisos
consumidos por el hotfix móvil anterior ni activar builds anticipadamente.

No se consulta ni modifica la base productiva. Reservas abiertas y planes
gratuitos conservados; sin cambios de cuentas/MFA, Turnstile, Brevo o gates.
La comprobación alojada del cambio permanece pendiente hasta el deploy aprobado.
Las limitaciones históricas de Safari físico y validación excepcional de reservas
no se reclasifican mediante estas pruebas de presentación.
