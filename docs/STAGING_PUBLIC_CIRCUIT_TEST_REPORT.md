# Primera prueba pública alojada — 2026-12-04

## Resultado y alcance real

El propietario autorizó expresamente habilitar pruebas y probar lo necesario con
datos ficticios. Se abrió una ventana máxima de 60 minutos únicamente para el
fixture stg-4ebf532c-f2d5-407d-a del staging kuqtskhtsvpluhalxiav, en el Preview
protegido del commit 9b7d73c. Se utilizó el navegador integrado con su sesión Vercel;
no se creó un bypass, cuenta Auth, sesión administrativa o factor MFA nuevo.

**PASS del recorrido básico alojado:** catálogo → intento anónimo → disponibilidad
→ reserva → enlace seguro → reprogramación → cancelación → recarga/persistencia.
No equivale a completar toda la matriz de seguridad/concurrencia alojada ni a
aprobar captación real. Las pruebas pendientes se enumeran expresamente abajo.

La ventana se configuró para vencer a las 13:19:38 ART y se cerró anticipadamente
a las 12:25:10 ART del 4 de diciembre (16:19:38Z y 15:25:10Z respectivamente).
Se restauraron public_booking_enabled=false y privacy_policy_version=null del
fixture, preservando versiones y auditoría: settings versión 1 → 2 → 3. El otro
negocio conserva su versión 1 y permanece deshabilitado. No se habilitó disposable.

## Evidencia del recorrido

| Paso observado en la web publicada | Resultado                                                                        |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| Catálogo público del fixture       | Profesional y servicio correctos, 30 minutos, ARS 1600                           |
| Inicio de intento                  | Formulario y aviso sintético disponibles                                         |
| Disponibilidad del 6/12            | Horarios 09:00–17:30 según plan; sin datos ajenos                                |
| Confirmación a las 09:00           | Reserva creada y mensaje de éxito                                                |
| Turnstile real                     | Validación automática Managed; no hubo interacción humana resuelta por el agente |
| Enlace de gestión                  | Intercambio correcto y fragmento secreto eliminado de la URL                     |
| Reseña del turno futuro            | Formulario no habilitado; mensaje posterior a la finalización                    |
| Reprogramación                     | 7/12 a las 10:00; confirmación visible, precio/duración originales               |
| Cancelación pública                | Confirmación explícita, Turnstile real y mensaje de liberación                   |
| Recarga                            | Estado cancelado persistente con acceso del navegador                            |
| Viewport medido                    | 486 px; sin desbordamiento horizontal en el documento observado                  |
| Recarga tras cerrar gate           | Acceso rechazado de forma segura, sin detalles de PostgreSQL                     |

Datos de prueba: nombre explícitamente ficticio, teléfono sintético usado por el
fixture y email omitido. Se leyó el aviso de prueba antes de marcar su aceptación;
no se otorgó marketing ni se utilizaron datos del propietario o clientes reales.
El selector de fecha requirió navegación por segmentos de teclado para disparar
el cambio nativo de Chromium; no se alteró estado React mediante scripts ni se
eludieron controles. No se modificó el código por esa limitación de automatización.

Turnstile Managed validó sin pedir un clic humano visible. Se ejecutaron las
acciones normales de la aplicación; no se utilizaron claves dummy, tokens de
fixture, callbacks simulados o edición de resultados de Siteverify. La creación,
reprogramación y cancelación recorrieron el backend staging con sus verificaciones
de hostname/acción/nonce. No se exportaron tokens o enlaces privados en el informe.

## Verificación PostgreSQL independiente

Reserva de esta sesión: ba69c919-72b8-4c8e-a187-df479dab4ae3. UUID no otorga acceso.

- Una reserva, cliente asociado único y estado final cancelled, versión 3.
- Eventos created/rescheduled/cancelled en versiones 1/2/3, todos actor public.
- Tres registros de auditoría con request_id distintos, actor_user_id nulo y
  actor_attempt_id real. No se fabricó un usuario humano para el cliente público.
- Ledger con operaciones create, reschedule y cancel. Esto verifica persistencia
  de esas operaciones; no demuestra por sí solo un replay o respuesta perdida.
- Dos generaciones históricas de ocupación, ambas liberadas; cero ocupaciones
  activas para el turno y cero reservas confirmadas de esta sesión al cerrar.
- Snapshot final conserva 160000 centavos y duración 30 minutos.
- Aceptación privada del aviso synthetic-staging-test-20261204-v1 persistida;
  cero reseñas del turno futuro, conforme al contrato aprobado.
- Gate false después del cierre y ambos negocios deshabilitados públicamente.
- Cuatro usuarios sintéticos y tres factores MFA, sin cambios de cuentas/factores.
- Dos auditorías del gate (apertura/cierre), sin borrar historial para limpiar tests.

Se conservan el cliente ficticio y el historial cancelado/auditoría: no se borran
como si fueran rollback. Las consultas de control devolvieron sólo estado,
conteos/proyecciones de la sesión, nunca tokens, contactos privados o hashes secretos.

## Pendientes explícitos

- Replay HTTP real, respuesta perdida y recuperación sobre hosting.
- Dos clientes independientes compitiendo por un horario en hosting; no se considera
  una misma cookie en dos pestañas como evidencia de dos capacidades independientes.
- Competencia público/administrador y UI administrativa alojada. El manifiesto de
  contraseñas/sesiones/MFA sintéticas anterior sigue perdido; no se cambiaron
  cuentas/factores, se falsificaron claims o usó postgres como actor de esa prueba.
- Cookies perdidas/otra autoridad, cuotas persistentes compartidas, desafíos
  inválidos/reutilizados y errores del proveedor dentro del circuito alojado.
- Reseña efectiva tras finalizar, asistencia y horarios propios desde cuentas
  administrativas/barber de staging. No se cambió el tiempo o snapshots de la
  reserva para fabricar esa elegibilidad.
- Copia de recuperación en otro medio y requisitos de privacidad/operación antes
  de admitir usuarios reales.

La regresión completa descartable de 672 pgTAP/71 carreras y las pruebas unitarias
anteriores no reemplazan esos escenarios alojados ni son cifras nuevas de esta
sesión. No se afirma ausencia de toda vulnerabilidad por pasar el recorrido básico.

## Cierre y archivos

Gate cerrado explícitamente y comprobado por lectura independiente; no quedó una
reserva activa de esta sesión. El vencimiento automático estaba configurado; no
se esperaron 60 minutos para ensayarlo en este run. La web también rechazó la
gestión al recargar después del cierre. No se amplió protección, grants, DNS o
privilegios; no hubo nuevas migraciones, commits, push o deployments.

Auxiliar y manifest de apertura/cierre permanecen ignorados en
.private/staging-activation/public-test-window.mjs y public-window-manifest.json.
El plan y este informe se guardan localmente; no provocan un nuevo despliegue.
Format check documental y git diff --check: PASS. No hubo cambios funcionales que
requirieran repetir las suites locales en este bloque.
