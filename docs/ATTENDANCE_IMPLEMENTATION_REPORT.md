# Control de asistencia — implementación 2026-12-03

## Alcance

Primer bloque del MVP acotado solicitado por el usuario: llegada, ausencia y
tardanza mayor a 30 minutos, con listado interno y corrección auditada. Se conserva
la marca Merivo y el catálogo/agenda existentes. No hay sanciones, puntajes,
restricciones para reservar ni cambios automáticos de estado del turno.

La observación es independiente de appointments: no implementa estados completed
o no_show en el motor, no cancela, no libera ocupación y no cambia versiones ni
snapshots del turno. La configuración de horarios propios y las reseñas quedan
como trabajo siguiente en MVP_FOCUSED_SCOPE.md.

## Modelo y contratos

Migración nueva: 20261203205459_appointment_attendance.sql. Las 18 fuentes anteriores
se conservan. No se aplica al propietario, Supabase staging o producción.

Tres tablas privadas app.appointment_attendance, app.attendance_events y
app.attendance_requests, con RLS/FORCE y sin grants directos a roles de runtime.
FK compuesta de negocio/turno y referencia compuesta al miembro de los eventos.
Historia de eventos append-only; auditoría y ledger en la misma transacción.

- Estado observacional: unmarked, arrived o absent; versión inicial virtual 0.
- Llegó registra clock_timestamp del servidor, salvo hora real explícita al corregir
  o cargar tardíamente. La hora no puede ser futura. Las llegadas anticipadas no
  generan tardanza. Ausencias sólo se marcan manualmente una vez iniciado el turno.
- Exactamente 30 minutos no es incidencia; 30 minutos y un segundo sí. El listado
  incluye ausencias y llegadas por encima de ese umbral, sin efectos comerciales.
- Cada registro conserva el inicio programado al marcarlo. Si luego se reprograma
  el turno, se muestra la diferencia; una corrección explícita captura el horario
  vigente y los eventos anteriores conservan su evidencia. No se reescribe historia.
- Después del primer registro, cualquier corrección exige un motivo. Se puede
  volver a Sin registrar sin borrar eventos o auditoría.
- Turnos cancelados conservan la evidencia, pero no admiten nuevas marcaciones.

Owner/admin activos con MFA consultan y marcan su negocio. Barber sólo puede hacerlo
para turnos ligados a su staff activo/no eliminado mediante member_id propio.
La proyección contiene nombre del cliente, profesional, servicio y tiempos, sin
contactos, notas privadas, identificadores de cliente ni configuración del negocio.
Anon, app_server, service_role y otros tenants no reciben estas capacidades.

RPC nuevas: api.read_attendance, api.list_attendance_page y api.mark_attendance.
Todas derivan identidad de auth.uid(), fijan search_path vacío y tienen EXECUTE
revocado de PUBLIC. El helper privado app.require_attendance_appointment comprueba
la relación real; app.attendance_projection no es definer ni accesible al runtime.

La escritura preautoriza sin bloqueo, exige READ COMMITTED, toma la raíz exclusiva
del negocio, reautoriza identidad/relación y bloquea el turno. Comprueba versiones
de turno y asistencia antes de mutar. No realiza llamadas externas dentro del lock.

API nuevas:

- GET /api/v1/businesses/{businessId}/attendance.
- GET y POST /api/v1/businesses/{businessId}/appointments/{appointmentId}/attendance.
- Pantalla /app/{businessId}/asistencia, enlazada desde negocio y agenda.

If-Match compuesto: "appointment_version:attendance_version", por ejemplo "1:0".
Falta versión: 428; versión obsoleta: 412; conflicto de estado/replay: 409. HTTP
autentica y autoriza el turno antes de interpretar precondiciones. Conserva origen
para escrituras con cookie, bearer verificado, errores seguros, Cache-Control
private/no-store y UUID request_id, correlacionado en eventos y auditoría.

Idempotency-Key UUID por intención; replay idéntico reautorizado durante 48 horas,
sin duplicar observación/evento/auditoría. Distinta intención con misma key: 409.
Vencida la ventana se verifican otra vez ambas versiones; una key antigua no
autoriza repetir efectos. El ledger excluye nombres y no almacena secretos.
No se agrega scheduler ni purga de las nuevas tablas: definir mantenimiento y
retención antes de volumen real, sin borrar auditoría o historia de asistencia.

Keyset por starts_at/id, 50 filas por defecto y máximo 200; rango de hasta 31 días.
Cursor ligado a negocio, actor y filtros; cada página reautoriza. No se usa el
listado como mecanismo de autorización de escrituras.

## Archivos

- Migración nueva y supabase/tests/attendance.test.sql.
- src/modules/attendance/{schemas,service,http}.ts.
- src/components/appointments/attendance.tsx y página asistencia/page.tsx.
- Dos rutas API de lectura/marcación y enlaces en negocio/agenda.
- tests/unit/attendance-http.test.ts.
- scripts/lib/attendance-concurrency.mjs y attendance-browser.mjs.
- Integración en el harness aislado y actualización explícita de los inventarios
  de RPC/definers en s2_security_fixes.test.sql y tenancy.test.sql.
- docs/MVP_FOCUSED_SCOPE.md, este informe y docs/CHANGELOG.md.

Los archivos TLS y documentos de staging preexistentes no se descartan ni se
publican como parte de esta implementación.

## Validación

| Comprobación ejecutada                        | Resultado real                                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| npm run lint                                  | PASS                                                                                                               |
| npm run format:check                          | PASS global antes del ajuste final de aislamiento de Playwright                                                    |
| npm run typecheck                             | PASS                                                                                                               |
| npm run test                                  | PASS: 295 tests / 29 archivos; 16 nuevos de frontera HTTP                                                          |
| Harness descartable con --ui                  | PASS: 613 pgTAP, incluidos 43 de asistencia                                                                        |
| Conexiones PostgreSQL independientes          | PASS: 63 escenarios, incluidos cuatro de asistencia                                                                |
| HTTP y navegador de asistencia                | PASS: rol propio, 428, replay/409, llegada rápida, corrección, filtro y layout desktop/móvil                       |
| Regresión alojada en contenedores del run     | PASS: S1/S2, catálogo, clientes, horarios, agenda, público y criptografía; no es una ejecución en Supabase alojado |
| npm run build sin Supabase/DB/reservas        | PASS en repetición; antes hubo EPERM y una interrupción por aviso de seguridad de Next                             |
| npm run test:e2e -- landing.spec.ts adicional | FAIL antes de ejecutar tests: el servidor dev se detuvo por el aviso de seguridad de Next                          |
| Migraciones anteriores                        | Las 18 fuentes coinciden byte a byte con HEAD; nueva migración sólo en el repositorio                              |

Las carreras nuevas comprobaron una sola marcación ganadora y rechazo después de
esperar la raíz si se revocó la membresía, se reasignó el profesional o se canceló
el turno. La suite SQL comprobó rollback completo ante fallo de auditoría, replay
vencido, aislamiento, correcciones e integridad de la ocupación.

Los intentos iniciales detectaron inventarios antiguos de RPC/definers y un fixture
que debía crear turno y ocupación en una única transacción; se corrigieron las
pruebas sin relajar guards ni modificar migraciones anteriores. Se instaló el
Chromium requerido por la versión fijada de Playwright, sin cambiar dependencias.
Se revisaron visualmente las capturas desktop/móvil del run antes del incidente
de salida documentado abajo.

### Incidente de archivos de pruebas

Después de completar la suite descartable y el build, el smoke adicional de
Playwright limpió test-results por usar el outputDir predeterminado. Esa carpeta
compartida contenía evidencia histórica y archivos privados de staging. No se
aisló correctamente la salida antes de ejecutar el smoke; fue un error de esta
ejecución, no del usuario. Los resultados anteriores fueron observados en consola,
pero sus archivos ignorados y capturas no se conservan tras esa limpieza.

playwright.config.ts fija ahora outputDir a test-results/playwright, un subdirectorio
exclusivo. .gitignore incorpora .private/ para futuras credenciales operativas,
fuera de cualquier carpeta de resultados; no se crean credenciales sustitutas.
El smoke adicional no se repite después del incidente para evitar más escrituras
durante la revisión de recuperación. El ajuste de salida no está probado mediante
una nueva ejecución de navegador: se distingue de la suite E2E que sí pasó antes.

.env.local sigue presente y los respaldos cifrados de supabase/backups también.
El código/migraciones no se borraron, no hubo comandos sobre la BD del propietario
ni alteraciones remotas de cuentas o MFA. No se pudo consultar una copia de sombra
recuperable de Windows. El detalle, las ubicaciones perdidas y la recuperación
pendiente están en LOCAL_TEST_ARTIFACT_INCIDENT.md. No afirmar que se restauraron
credenciales o evidencia histórica.

### Avisos actuales de dependencias

La consulta nueva de npm audit devolvió nueve entradas afectadas: ocho moderadas
y una crítica. Next 16.4.3 tiene avisos moderados; cross-spawn 7.0.6 tiene un aviso
crítico y se encuentra bajo ESLint, fuera del árbol sin dev según npm ls.
Es una revisión diferente del audit de noviembre; sus cifras no se reutilizan.
No se cambiaron package.json/lockfile ni se ejecutó audit fix o un upgrade automático.
Compilar y pasar tests no subsana esos avisos; resolverlos antes de publicar.

Fuentes primarias verificadas:
[Next: exposición de cookie en Edge](https://github.com/vercel/next.js/security/advisories/GHSA-f3mh-rxg3-f5g2)
y [cross-spawn: inyección en Windows](https://github.com/advisories/GHSA-ghv9-86vm-4v8m).
No se afirma explotación ni aplicabilidad de todas las condiciones en esta app.

## Límites operativos

Sin commit, push, despliegue, migraciones remotas o ejecución contra la base del
propietario. No se modifican usuarios, MFA, invitaciones, GAS, dependencias ni assets
de marca. El sitio alojado no incorpora este código hasta su publicación y activación
expresas. No se declara terminado el MVP completo ni habilitado el piloto real.

Estado final: asistencia implementada y validada mediante la suite descartable;
cierre operativo pendiente de la recuperación de archivos privados, corrección de
dependencias y activación autorizada. El resto del MVP acotado sigue pendiente.
