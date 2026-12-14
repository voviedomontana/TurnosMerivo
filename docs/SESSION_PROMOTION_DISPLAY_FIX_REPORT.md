# Session — presentación de promociones

Fecha: 2026-12-14, Buenos Aires. Base productiva: 9ee8f23. Estado: revisión
según la aclaración del titular, validada en descartable. Sin publicación productiva.

## Pedido y comportamiento

El titular aclaró: «lo único que se tiene que mostrar —cuando hay una promoción
vigente— es por cuánto tiempo va a estar disponible». Se retiran «Promoción
vencida» y «Precio habitual vigente»; la promoción activa sí informa su fecha y
hora límite. Esta aclaración reemplaza la interpretación de ocultar todo vencimiento.
Esta instrucción reemplaza exclusivamente la presentación temporal descrita en
SERVICE_PROMOTION_IMPLEMENTATION_REPORT.md; su política de cálculo se conserva.

- Sin promoción activa, se muestra únicamente el importe efectivo. Tampoco se
  anuncian promociones programadas, expiradas o desplazadas por un override.
- Con promoción activa, se mantienen el identificador de promoción, el importe
  habitual tachado y el precio promocional. Se indica «Disponible hasta el…
  (hora del local)», con fecha y hora en la zona del negocio, sin cuenta regresiva.
  Cada servicio informa su propio límite; no se asigna a todos el primer
  vencimiento del panel. La presentación compacta conserva sólo los importes.
- El formulario administrativo conserva inicio y fin para configurar la ventana.
  El componente compartido mantiene su contrato de props para los consumidores.
- Se conservan la expiración lógica, el refresco de catálogo y cotizaciones,
  los precios confirmados, el replay autorizado y los errores de cotización.
  No se extiende ni reactiva ninguna promoción.

## Archivos del lote

1. src/components/catalog/service-price.tsx: precio efectivo y aviso sólo activo.
2. src/components/public-booking/promotion.tsx: panel activo con límite por servicio.
3. tests/unit/promotion-display.test.ts: trece casos de renderizado por estado,
   presentación compacta, zona del negocio, límites distintos y compatibilidad.
4. scripts/lib/service-promotion-browser.mjs: aserciones de ausencia de mensajes
   inactivos y de presencia del límite activo en la zona del negocio, conservando
   los circuitos de precio, replay, vencimiento y rollback.
5. Este informe.

Los demás documentos y tutoriales locales preexistentes quedan fuera del lote.
No se modifican CSS, dependencias, configuración, endpoints, SQL ni permisos.

## Verificación

Los trece casos de renderizado de la revisión actual pasan. La reproducción y
las validaciones del candidato anterior se conservan en
test-results/promotion-display-fix/; no se atribuyen a esta nueva revisión.

Resultados nuevos de este bloque:

| Control                        | Resultado                                         |
| ------------------------------ | ------------------------------------------------- |
| npm run lint                   | PASS, cero warnings                               |
| npm run format:check           | PASS                                              |
| npm run typecheck              | PASS                                              |
| npm run test                   | PASS, 491 casos en 50 archivos                    |
| SQL/pgTAP                      | PASS, 838 aserciones                              |
| Concurrencia PostgreSQL        | PASS, 76 escenarios con conexiones independientes |
| HTTP y E2E completos           | PASS, suite descartable con --ui                  |
| Next y adaptador Netlify Linux | PASS, build offline en configuración sintética    |

El E2E de promociones comprueba administración con zona del negocio aunque el
navegador esté en Tokio, precios activos/programados/vencidos, ausencia de los
mensajes retirados y presencia del límite activo, replay tras expirar, refresco
automático, rechazo 412 y rollback; incluye vista móvil de 390 px. No se ejecuta
el comando E2E con .env.local del propietario: se
utiliza el runner completo de HTTP/navegador contra la copia aislada de Next.

Contenedores, volúmenes y red del lote retirados. Logs y recibos nuevos en
test-results/promotion-display-active-until/, ignorados por Git. Las 182 entradas
de aplicación, recursos y configuración coinciden con la copia del build Linux;
netlify.toml coincide tras la sustitución sintética documentada del builder.
Detección de secretos conocidos, JWT, claves privadas, URLs con credenciales,
alta entropía y privacidad: sin hallazgos en los cinco candidatos revisados.
No se copian credenciales ni archivos del entorno del propietario. El manifiesto
de publicación debe fijar el nuevo commit, archivo y SHA-256 antes de aprobarlo.

## Publicación y límites

La lectura de metadatos previa confirmó Netlify Free, producción en 9ee8f23,
deploy 6b1f505b9df5150455ee4096, builds detenidos, previews/logs privados y cero
builds activos. main conserva 7cd26bf8 y production-readiness permanece en
9ee8f23. El candidato previo 753bf74 se publicó sólo en session-ui-refresh,
sin fast-forward productivo ni deploy; su archivo/SHA-256 no corresponde a esta
aclaración y no debe utilizarse para autorizarla. Preparar un candidato nuevo.

Mantener las autorizaciones individuales de los pasos de publicación del runbook
SESSION_UI_REFRESH_DEPLOY_RUNBOOK.md: fast-forward de production-readiness y un
único deploy, cada uno con archivo, SHA-256 y destino. No reutilizar permisos
consumidos por el hotfix móvil anterior ni activar builds anticipadamente.

No se consulta ni modifica la base productiva. Reservas abiertas y planes
gratuitos conservados; sin cambios de cuentas/MFA, Turnstile, Brevo o gates.
La comprobación alojada del cambio permanece pendiente hasta el deploy aprobado.
Las limitaciones históricas de Safari físico y validación excepcional de reservas
no se reclasifican mediante estas pruebas de presentación.
