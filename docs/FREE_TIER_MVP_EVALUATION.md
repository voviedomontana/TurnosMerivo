# Evaluación de infraestructura gratuita del MVP

Fecha: 2026-12-04. Pedido: evaluar el sistema para mantener costo de infraestructura
de USD 0 por ahora, con hasta 30 clientes por día.

## Resultado y alcance

**Viable como objetivo de piloto, condicionado a pruebas y límites; no demostrado
todavía como operación productiva gratuita.** Candidato principal: Netlify Free
para Next.js, Supabase Free para PostgreSQL/Auth y Turnstile Free. No contratar
planes pagos, recargas o complementos para resolver límites sin otra autorización.

La evaluación no modifica código, dependencias, migraciones, cuentas, MFA,
infraestructura, facturación, DNS ni gates. No crea proyectos ni despliega. El
Preview Vercel actual se conserva. La restricción de presupuesto no autoriza
reducir aislamiento, MFA, cifrado, auditoría o protección contra abuso.

Se distinguen observaciones actuales, datos publicados por proveedores y propuestas.
Las propuestas siguientes no representan configuración aplicada ni resultados de
pruebas de carga. No se afirma que las cuentas existentes estén libres de cargos:
no se inspeccionaron suscripciones, tarjetas, consumos ni facturas.

## 1. Inspección actual

Observaciones de archivos del repositorio:

- `package.json`: Next.js 16.4.6, React 19.3.1, Node >=24 <25; build/start estándar.
- `src/modules/public-booking/config.ts`: sólo acepta discardable o staging; este
  último exige Vercel Preview y proyecto pinado. Producción no está implementada.
- `src/modules/public-booking/antiabuse.ts`: identidad de red basada en el header
  exclusivo de Vercel y HMAC; no puede trasladarse confiando en un header arbitrario.
- `src/modules/public-booking/http.ts`: origen, cookies, autorización, cuotas
  persistentes, gate y respuestas privadas sin caché deben conservarse.
- `src/lib/database/server.ts`: postgres.js sobre TCP/TLS, pool máximo 2 por
  instancia, prepare:false. El rol remoto tiene un límite de conexiones que también
  exige revisar el escalado, no sólo los créditos del hosting.
- `src/lib/database/config.ts`: pooler Supabase y usuario técnico pinados, TLS
  verificado. No requiere reemplazar PostgreSQL ni ampliar grants por usar Netlify.
- `src/modules/auth/actions.ts`: alta de acceso del personal mediante Auth Admin
  y email; invitación al negocio es un paso diferente. El cliente público no
  necesita una cuenta Auth o email para reservar.
- `.github/workflows/ci.yml`: runners ubuntu-latest y Node 24; se dispara en PR y
  push a main. No agregar push automático a main para activar CI.
- Existen purgas privadas de registros temporales de membresías, catálogo,
  clientes, horarios, turnos y portal; la búsqueda no encontró un scheduler de
  operación que las ejecute. No asumir que expiración lógica libera espacio.

Metadata remota consultada en sólo lectura: staging kuqtskhtsvpluhalxiav está
ACTIVE_HEALTHY, PostgreSQL 17, región us-east-1, organización Merivo. El conector
no devuelve plan ni consumo en esas consultas. El informe histórico de provisión
registraba FREE; no se presenta como verificación actual de facturación.

El circuito sintético alojado y los pendientes se documentan en
[STAGING_PUBLIC_CIRCUIT_TEST_REPORT.md](STAGING_PUBLIC_CIRCUIT_TEST_REPORT.md) y
[STAGING_HOSTED_HTTP_SECURITY_REPORT.md](STAGING_HOSTED_HTTP_SECURITY_REPORT.md).
Se revisaron como evidencia anterior; no se repitieron sus pruebas en esta tarea.

## 2. Componentes y alternativas

| Componente                 | Propuesta de costo cero                    | Condición de aceptación                                                              |
| -------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| Web y backend              | Netlify Free, candidato                    | Validar adaptador Next.js, Node 24, TCP/TLS, Auth SSR y nuevo ingreso de red         |
| PostgreSQL, Auth, MFA TOTP | Supabase Free                              | Confirmar plan, cupo de proyecto productivo separado, recursos y respaldo propio     |
| Antibots                   | Turnstile Free                             | Agregar explícitamente el hostname elegido y probar Siteverify real                  |
| URL y TLS                  | Subdominio del hosting con HTTPS           | Sin compra de dominio; comprobar cookies y redirects Auth                            |
| Código y CI                | GitHub público existente, runners estándar | Sin secretos, datos de clientes o respaldos en repositorio/artefactos                |
| Email Auth del personal    | SMTP gratuito por validar                  | Proveedor, remitente, límites y entrega efectiva pendientes                          |
| Recuperación               | Copias cifradas en medios ya disponibles   | Copia fuera del equipo y ensayo de restauración, responsabilidad operativa explícita |
| Supervisión                | Paneles incluidos y revisión operativa     | Sin contratar APM, analytics, logs extendidos o monitores pagos                      |

Netlify permite proyectos comerciales en Free y ofrece un adaptador para Next.js;
Node 24 está soportado. Esto acredita compatibilidad general, no la de esta app
desplegada. Fuentes: [uso comercial](https://www.netlify.com/platform/),
[Next.js](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/),
[Node 24](https://www.netlify.com/changelog/2026-07-07-nodejs-24-default-new-sites/).

Vercel Hobby no se propone para la operación comercial por su restricción de uso.
Cloudflare Workers Free queda como alternativa secundaria: 10 ms de CPU por
invocación requieren otra validación del runtime/adaptador y del backend completo.
Una página estática no sustituye las transacciones del sistema. Hospedar en la PC
del local traslada disponibilidad, red y mantenimiento al negocio; no es la opción
propuesta para turnos públicos. Fuentes: [Vercel](https://vercel.com/legal/terms),
[Workers](https://developers.cloudflare.com/workers/platform/pricing/).

Turnstile ofrece plan gratuito. GitHub no cobra cómputo de runners estándar en
repositorios públicos; no extender esa afirmación a runners grandes o toda clase
de almacenamiento. Fuentes: [Turnstile](https://developers.cloudflare.com/turnstile/plans/),
[GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

## 3. Presupuesto de tráfico, no promesa de capacidad

Netlify Free: 300 créditos mensuales con límite duro, compartidos por el equipo.
Tarifas consultadas: producción 15 por despliegue, tráfico 20 por GB, peticiones
2 por 10.000 y funciones 10 por GB-hora. El consumo de ejecución y tráfico de
previews también debe presupuestarse; no confundir despliegue preview sin tarifa
de publicación con solicitudes gratuitas. Al agotar el límite se pausan los
proyectos. Fuentes: [créditos](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/),
[pausa](https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/).

Modelo aritmético propio a partir de esas tarifas; no medición del proveedor:

```text
créditos = 15 × despliegues_productivos
         + 20 × GB_entregados
         + 2 × peticiones_totales / 10000
         + 10 × GB_hora_funciones

GB_hora_funciones = suma(memoria_facturable_GB × duración_facturable_segundos) / 3600
```

| Hipótesis mensual        | Deploys | Peticiones | Tráfico | Funciones | Total estimado |
| ------------------------ | ------: | ---------: | ------: | --------: | -------------: |
| Moderada                 |       4 |     60.000 |    5 GB |    5 GB-h |   222 créditos |
| Mismo uso, doble tráfico |       4 |     60.000 |   10 GB |    5 GB-h |   322 créditos |
| Uso intenso              |       8 |    150.000 |   10 GB |   10 GB-h |   450 créditos |

30 clientes diarios se modelan provisionalmente como hasta 900 reservas en 30
días. No determina cuántas personas consultan sin reservar, recursos por visita,
recargas de agenda, peticiones SSR, duración de SQL/Siteverify ni ataques.
Los ejemplos anteriores no convierten 900 reservas en una garantía de 222 créditos.

Inventario local existente: 78 archivos en .next/static, 1.229.659 bytes en disco,
y logo público de 19.709 bytes. No es transferencia de una visita: faltan selección
de chunks, compresión, caché, HTML, respuestas y recursos de terceros. No se hizo
una navegación o build nuevo para obtener esos tamaños.

Propuesta operativa: objetivo <=240 créditos/mes para dejar margen; revisar al
alcanzar 150 y 210. Son umbrales propios, no alertas ya instaladas. Evitar publicar
en producción cada edición documental. No sustituir pruebas por menor frecuencia
de release. Si la proyección supera 300, optimizar y medir; no activar un pago.

Medir en el candidato: bytes reales, sesiones frías/calientes, flujo de creación,
reprogramación/replay, horas de panel, concurrencia, latencias y memoria facturable.
Usar datos ficticios y un período de observación; no generar carga abusiva ni gastar
el cupo del entorno operativo. Turnstile protege escrituras, pero no elimina todo
el tráfico facturable previo a su verificación.

## 4. Supabase gratuito y separación de entornos

Free publica 500 MB de base, 5 GB de egreso, 1 GB de Storage y pausa tras una semana
de inactividad. Los clientes públicos no consumen un usuario Auth por reserva.
Fuente: [Supabase Free](https://supabase.com/pricing).

Hay un máximo de dos proyectos Free activos entre organizaciones donde la persona
es owner/admin; los pausados no cuentan. Verificar cupo antes de proponer un tercer
proyecto. No crear cuentas para eludir la cuota ni reanudar/pausar/borrar Ecosistema
Merivo para conseguir lugar. [Regla de proyectos](https://supabase.com/docs/guides/platform/billing-on-supabase).

Producción debe tener un destino explícito separado de los tests. Preferencia:
proyecto productivo Free dedicado si el cupo lo permite, staging actual conservado
y regresiones de escritura en Docker local. Si no hay cupo, documentar alternativas
y obtener la decisión antes de aprovisionar; no renombrar staging y mezclar datos
ficticios con clientes reales de manera implícita.

Pendientes de medición: tamaño inicial real, crecimiento por reserva con índices,
clientes independientes, ocupación, eventos, auditoría, ledgers y tráfico de Auth.
No se ejecutó SQL remoto ni se midió la base del propietario para esta evaluación.
No traducir 500 MB en un número de años sin esas mediciones.

Proponer alertas/revisión al 60% y 80% de capacidad y cuota mensual. La auditoría y
los registros comerciales no se borran para caber en Free. Las purgas existentes
requieren procedimiento privado y autorización operativa; nunca darles acceso a
anon o app_server, ejecutarlas ahora, ni instalar scheduler por esta evaluación.

## 5. Email: dependencia que falta cerrar

El SMTP incluido de Supabase se limita a direcciones del equipo del proyecto y
actualmente dos mensajes/hora; no es correo productivo. No agregar barberos al
equipo técnico de Supabase para evadirlo. [SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp).

Los correos de confirmación de reservas siguen fuera del bloque actual y no se
agregan. Sí hay que resolver altas/invitaciones y operación de acceso del personal.
La recuperación autónoma de contraseña también necesita comprobar su flujo real,
no sólo disponer de un proveedor SMTP.

Candidato de correo gratuito a evaluar: Brevo publica 300 envíos/día. Documenta
reescritura de remitentes no autenticados a brevosend.com, incluyendo direcciones
gratuitas. Eso no prueba aprobación de una cuenta o entrega de códigos Auth: son
gates de prueba. Un dominio que ya pertenezca al negocio sería preferible; no
comprar uno ni prometer que un remitente sin dominio propio siempre será admitido.
Fuentes: [cupo gratuito](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans),
[remitente](https://help.brevo.com/hc/en-us/articles/16045394674066-Troubleshooting-Domain-authentication).

No se provisionó SMTP, registró cuenta, aceptaron términos o enviaron mensajes.
No sincronizar directorio de clientes con marketing. Si no se demuestra entrega
segura gratuita, esta dependencia queda bloqueada: no saltar confirmación de email,
MFA o permisos para declarar el objetivo cumplido. Un onboarding asistido alternativo
necesitaría diseño y aprobación; no está implementado por esta propuesta.

## 6. Adaptación técnica pendiente

| Área       | Trabajo propuesto                                             | Evidencia necesaria                                                    |
| ---------- | ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Build      | Ensayar adaptador Next.js y Node 24 sin cambiar stack         | Build aislado y rutas SSR/Server Actions                               |
| Red        | Contrato Netlify de IP, origen y proyecto/contexto confiables | Probar sobrescritura de headers falsos, IPv4/IPv6 y acceso alternativo |
| Gate       | Separar staging y producción autorizada, cerrado por defecto  | No simular VERCEL=1 ni reutilizar modo descartable en Internet         |
| PostgreSQL | Conservar app_server, pooler pinado y CA                      | TLS, concurrencia, límites del rol y rollback reales                   |
| Secretos   | Carga sólo runtime de contexto confiable                      | Ninguna clave en bundle, logs, forks o previews ajenos                 |
| Auth       | URLs y cookies del hostname elegido                           | Login, MFA, invitaciones, expiración y aislamiento                     |
| Portal     | Turnstile y cuotas sin debilitamiento                         | Crear, replay, respuesta perdida, carrera y autogestión                |
| Contextos  | Variables separadas para cada destino                         | Un preview no alcanza la base productiva                               |

No asumir que el nombre de un header demuestra que el proveedor lo protege. El
contrato del nuevo ingreso debe demostrarse en hosting; las pruebas locales con
headers sintéticos no bastan. Los previews gratuitos tampoco se presuponen con
la protección SSO de Vercel: revisar acceso antes de exponer fixtures o herramientas.

No hace falta reescribir el motor de reservas, migrar a SQLite o quitar funciones
de negocio. Cambiar hosting requiere código de adaptación y pruebas posteriores,
que esta evaluación enumera pero no implementa.

## 7. Respaldos, operación y presupuesto cero

Supabase Free no incluye backups automáticos accesibles como los de Pro.
[Backup en Free](https://supabase.com/kb/faqs/platform/free-plan-backups).

Propuesta mínima usando medios existentes: exportación cifrada diaria, copia fuera
de la PC, retención de siete copias diarias y cuatro semanales y restauración
mensual ensayada en descartable. Objetivo propuesto de pérdida máxima de 24 horas,
no garantía mientras el proceso no esté implementado/operado. Incluir roles,
extensiones, Auth/configuración y custodia de claves; un dump solo no reconstruye
todos los servicios. No guardar backups o secretos en el repositorio público o
artefactos públicos de Actions. Proteger el medio y separar la recuperación.

Las copias actuales externas al repo están en la misma PC; no demuestran
recuperación frente a pérdida del equipo. Si no hay medio externo o espacio
privado disponible, queda un pendiente real, no un costo cero ya resuelto.

Antes de contratar: revisar planes/cargos existentes de Vercel, Supabase y GitHub
en sus paneles, en sólo lectura. No bajar planes, borrar proyectos, sacar tarjetas
o desactivar renovaciones automáticamente. No activar pruebas con conversión a
pago, recarga, complementos de observabilidad, SMS, WhatsApp, email de reservas,
IA, imágenes remotas o dominios pagos por esta evaluación.

USD 0 significa suscripciones de infraestructura propuestas; no elimina el costo
de conexión a Internet, trabajo operativo o suscripciones de herramientas de
desarrollo que el propietario ya tenga. Agotar una cuota puede interrumpir el
servicio, aunque no haya factura. Preservar un procedimiento manual de agenda
como contingencia, sin prometer sincronización automática aún inexistente.

## 8. Secuencia y aceptación

1. Confirmar planes, cupos y cargos actuales sin modificarlos; elegir destino
   productivo separado y confirmar disponibilidad de un remitente/medio de backup.
2. Preparar adaptación local en un lote independiente y ejecutar regresión completa
   descartable; no tocar las 21 migraciones aplicadas.
3. Revisar permisos Git, contextos, exposición y secretos de Netlify; el usuario
   completa registro/términos y se revisa el recurso gratuito antes de desplegar.
4. Autorizar y probar un candidato alojado sintético sin sustituir el Preview
   actual. Probar ingreso real, Auth/MFA, portal y SMTP, sin datos del propietario.
5. Medir recursos y crecimiento, demostrar backups/restauración y cerrar privacidad.
6. Aprobar apertura de piloto controlado y producción únicamente con esas evidencias.

Criterio de costo: todos los componentes en planes gratuitos efectivos, sin
prueba paga, auto-recarga o complemento contratado; proyección con margen y
procedimiento ante cuota. Criterio funcional: mismas garantías de S1/S2, catálogo,
clientes, horarios, turnos, asistencia y reseñas privadas. Criterio de seguridad:
autorización, MFA, tenants, antifraude, cifrado, replay y auditoría intactos.

**Estado final: evaluación terminada; recomendación Netlify + Supabase + Turnstile
Free condicionada. Migración, costos reales medidos, SMTP, backup operativo y
habilitación productiva no ejecutados ni declarados completos.**

## 9. Validaciones de esta evaluación

Inspección de código/documentación y consulta de fuentes oficiales actuales.
Metadata Supabase en sólo lectura, sin SQL o credenciales. Cálculo de escenarios
reproducido offline. Formato del informe y diff comprobados después de escribirlo.
No se ejecutan lint, unitarios, typecheck, build, SQL, concurrencia o E2E nuevos
porque no hay cambio funcional; las cifras anteriores no son pruebas nuevas de
Netlify. El informe no acredita despliegue o rendimiento de esa plataforma.
