# MVP operativo acotado — 2026-12-03

El usuario priorizó un sistema para registrar barberos, sus horarios y servicios
con duración; reservar desde una web pública; controlar asistencia y recibir
reseñas de una a cinco estrellas. Aclaró expresamente que las ausencias y las
tardanzas son sólo un registro de control, sin castigos ni reglas que afecten
futuras reservas. Se usa el nombre Control de asistencia.

Este recorte orienta la siguiente entrega; no elimina requisitos históricos ni
autoriza publicar, migrar entornos existentes o abrir reservas reales. Los cambios
TLS y documentos pendientes anteriores se preservan en el árbol de trabajo.

| Necesidad                               | Base existente y siguiente trabajo                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Registrar barberos                      | Catálogo administrativo existente; conservar perfiles con/sin cuenta y vínculo explícito a membresía                                             |
| Registrar servicios y duración          | Catálogo existente con ARS, duración y buffer; conservar snapshots de turnos                                                                     |
| Horarios propios del barbero            | Implementación nueva; contratos, validación y estado en OWN_SCHEDULES_IMPLEMENTATION_REPORT.md; sin activación en instancias existentes          |
| Llegadas y ausencias                    | Nuevo bloque independiente de asistencia; evidencia final en ATTENDANCE_IMPLEMENTATION_REPORT.md                                                 |
| Control de tardanzas                    | Más de 30 minutos exactos, sin sanción, bloqueo, cancelación ni liberación automática                                                            |
| Reserva pública con profesional elegido | Circuito desarrollado; falta cierre operativo alojado, proveedor antiabuso y pruebas reales de staging con fixtures sintéticos                   |
| Reseña y estrellas                      | Aprobadas sólo para administración y después del fin sin exigir asistencia; implementación/evidencia en PRIVATE_REVIEWS_IMPLEMENTATION_REPORT.md |

La agenda pública muestra disponibilidad, profesionales y servicios; nunca la
identidad de clientes o detalles de otras reservas. La vista de asistencia de un
barbero sólo admite turnos asociados a su perfil mediante una membresía vigente;
no permite recorrer el directorio de clientes ni los turnos de colegas.

Asistencia, horarios propios y reseñas privadas están implementados y validados
en descartable; no están activados en instancias existentes. La continuidad es
recuperar los archivos operativos privados, completar staging público seguro y
aprobar su activación antes de uso real. Notificaciones, estados terminales, any-staff, integraciones
GAS, marketing y funcionalidades ajenas permanecen fuera de este bloque.

No se considera listo el piloto por compilar el código. Supabase staging figuró
INACTIVE en la revisión anterior de esta conversación; requiere reactivación y
nuevas comprobaciones. El usuario informó que aún no tiene cuenta/widget Turnstile.
La publicación del lote TLS anterior quedó pendiente de aprobación específica.
