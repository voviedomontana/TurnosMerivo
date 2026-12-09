# Preparación de producción — 2026-12-08

Estado actualizado: PR-01 implementado y validado en descartable por autorización
posterior del usuario. Supabase y Netlify productivos separados creados vacíos;
respaldo cifrado en Drive descargado y restaurado. El lanzamiento real sigue
condicionado a los criterios operativos. Evidencia vigente en
PRODUCTION_PREPARATION_IMPLEMENTATION_REPORT.md. Las secciones siguientes conservan
el punto de partida y el contrato aprobado, con sus actualizaciones indicadas.

## 1. Versión y evidencia alojada

Publicación autorizada de los 20 archivos revisados, sin cambios adicionales:

- Rama: codex/netlify-readiness.
- Commit: 8bdb9ce00721ca39c95b5c846ddd44738319394d.
- Deploy Netlify: 6b1629ee4ce2698b4e81632f, ready, branch-deploy.
- main conserva 7cd26bf8cd1c6e5be8842a9c0c1e210d23a58ec3.
- codex/staging-readiness conserva 9b7d73c6e415d2b2b7c7c0facbd1450c67771786.
- Sin merge, PR, force push, publicación productiva ni migraciones nuevas.

En la ventana del 2026-12-07 pasaron 32 controles HTTP nuevos sobre esa versión:
aislamiento, owner/barber, proyecciones, origen, cookies y resistencia a los
headers de red falsificados ensayados. Esto no demuestra un límite por persona.

Recorrido de navegador: creación con Turnstile real PASS; intercambio de enlace
y limpieza del fragmento PASS; reprogramación del 9/12 a las 09:00 al 10/12 a las
10:00 PASS. La cancelación pidió CAPTCHA interactivo y no se completó. Consulta
posterior confirmó sólo eventos públicos created v1 y rescheduled v2. No marcar
cancelación pública PASS por haber realizado después una limpieza administrativa.

Faltan pruebas alojadas de cancelación, replay/respuestas perdidas, competencia
cliente/cliente y cliente/admin y rechazo de versiones ausentes/obsoletas. Las
pruebas descartables anteriores no se presentan como evidencia del hosting real.

## 2. Cierre de la ventana

La autorización duraba como máximo 60 minutos, hasta 2026-12-07T04:38:55.306Z.
El gate SQL vencía automáticamente; la visibilidad de Netlify no tenía cierre
automático y permaneció pública durante la espera del CAPTCHA. Se restauró a
Private para producción y previews al retomar el 2026-12-08. No renovar la ventana
como forma de habilitar producción. Para futuras pruebas, preparar cierre
independiente de la devolución del navegador y comprobarlo antes de abrir.

Se cerró explícitamente el gate, se restauraron los ajustes del fixture y se
canceló su turno mediante api.manage_appointment con el owner ficticio real,
sesión vigente y versión 2. Resultado cancelled v3; se revocó una generación de
capacidad, con auditoría. Se conservaron clientes, eventos y registros históricos.

Verificación independiente final: cero negocios habilitados, cero turnos,
ocupaciones y tokens activos del fixture; cinco eventos y dos clientes ficticios
conservados. HTTP anónimo a Netlify: 401. No se operó sobre la base local del
propietario ni sobre Ecosistema Merivo; no se modificaron cuentas ni factores MFA.

## 3. Qué falta para producción

| Bloque                   | Situación comprobada                                                     | Criterio de cierre                                                                                |
| ------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Circuito alojado         | Crear y reprogramar PASS; cancelación incompleta                         | Cancelación, replay, respuesta perdida y carreras PASS sin eludir Turnstile                       |
| Modo productivo          | Build, runtime, fallback If-Match y SQL sólo admiten staging/descartable | Contrato productivo explícito, cerrado por defecto y probado con aislamiento                      |
| Destino real             | Existe staging; no hay producción provisionada por este trabajo          | Sitio y base separados, secretos propios y datos reales sin fixtures                              |
| Acceso del personal      | Auth/MFA implementados; SMTP real pendiente                              | Remitente verificado, invitación/alta/recuperación entregadas; MFA conservado                     |
| Privacidad y continuidad | Responsable/contacto informados; Drive elegido                           | Aviso revisado, retención y derechos operables; copia externa cifrada restaurada y cuotas medidas |

La aplicación usa Netlify para Next.js, Supabase para PostgreSQL/Auth y Cloudflare
Turnstile para el desafío. El objetivo de presupuesto sigue siendo cero usando
los planes gratuitos evaluados en FREE_TIER_MVP_EVALUATION.md; falta comprobar
cupo efectivo y consumo del destino real. No se contrata un plan o dominio aquí.

## 4. Siguiente lote técnico propuesto

PR-01: contrato de producción local y descartable, separado de su activación.
No basta con cambiar una variable o publicar main:

1. Extender scripts/netlify-build-guard.mjs y public-booking/config.ts con un
   destino productivo pinado por sitio, origen y rama de lanzamiento explícita.
   Mantener cerrados previews, forks, orígenes alternativos y metadatos incompletos.
   No simular staging/discardable ni relajar la lista existente.
2. Nueva migración propuesta para gate privado de producción, cerrado por defecto,
   auditado, con habilitación/revocación por operador autorizado. Mantener firmas,
   grants mínimos y revalidación tras adquirir la raíz del negocio; revisar los
   lectores SQL reales antes de definir el protocolo final. No ampliar app_server.
3. Resolver If-Match en ese destino conservando la versión enviada, autorización,
   428/412/409 y replay. El fallback publicado está limitado al candidato staging;
   no ampliar su alcance sin pruebas equivalentes del destino productivo.
4. Proponer default false de public_booking_enabled para negocios nuevos mediante
   migración nueva; no reescribir datos existentes ni habilitar negocios en lote.
   Activación posterior específica del negocio real, con aviso y políticas revisadas.
5. Pruebas de producción contra configuración sintética y base descartable:
   aislamiento de entornos, secretos, cierres, locks, concurrencia, rollback,
   precondiciones, tokens, cifrado, antiabuso y regresión completa del MVP.

Actualización: el usuario pidió avanzar con todo para producción después de este
informe. PR-01 está implementado con una migración nueva, sin modificar las fuentes
previas; las pruebas se registran en el informe de implementación. Provisionar,
cargar secretos, migrar el destino real y abrir reservas conservan sus verificaciones
y gates; la publicación anterior de 20 archivos no se confunde con este lote.

## 5. Información recibida del propietario

Responsable indicado: Valentino Montana. Operación: CABA, Argentina. Email
autorizado para mostrar: valenoviedomerivo@gmail.com. El borrador de aviso está en
PUBLIC_PRIVACY_NOTICE_DRAFT.md; no se incorpora al portal ni reemplaza todavía el
aviso sintético. Domicilio proporcionado posteriormente: Av. Entre Ríos 950, CABA.
La política operativa de retención se registra en el borrador; falta revisión final
del aviso antes de publicarlo y configurar su versión en el destino.

Medio elegido y conectado: Google Drive. La copia cifrada de staging se subió con
autorización específica, se descargó y se restauró en un contenedor sin red;
carpeta y archivo con acceso únicamente del propietario. Clave de recuperación
separada, no subida. Esto acredita recuperación de la base de staging, no del
servicio Auth ni de las claves/configuración productivas todavía pendientes.

## 6. Validaciones nuevas de este cierre

- 63 tests unitarios en cinco archivos de Netlify/precondiciones: PASS, salida 0.
  Vitest informó al cerrar dos servidores Vite que demoraron más de 10 segundos;
  no hubo tests fallidos. No ocultar esa advertencia de limpieza del runner.
- Netlify ready y commits remotos comprobados nuevamente en sólo lectura.
- Cierre SQL y privacidad HTTP/UI verificados con resultados actuales.
- Formato y git diff --check de los documentos de este cierre: PASS.

La regresión completa previa de la corrección (384 unitarios, 672 pgTAP, 71 casos
con conexiones independientes, SQL/HTTP/E2E, lint, tipos, build y empaquetado Linux)
corresponde al lote del 2026-12-07. No se repite por cambios documentales ni se
presenta como una ejecución nueva del 2026-12-08. Este informe y el aviso quedan
locales, sin otro commit/push/deploy.
