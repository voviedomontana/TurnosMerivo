# Relevamiento: app real de Session vs. prototipo interactivo

Fecha: 2026-12-13. Rama local `codex/session-ui-refresh`. Compara el prototipo
navegable mostrado al titular (cliente + barbero, datos de ejemplo, estado en
memoria) con la aplicación real. Es un relevamiento: no aprueba funcionalidades.

## Cómo leer la tabla

| Clase | Significado                                                                            |
| ----- | -------------------------------------------------------------------------------------- |
| A     | Ya existe en la app real (puede necesitar sólo ajuste visual).                         |
| B     | Se puede hacer sólo con interfaz, usando API, datos y permisos actuales.               |
| C     | Necesita backend o migración nueva: requiere diseño y aprobación específica.           |
| D     | Contradice una regla vigente (alcance o privacidad): sólo con decisión explícita tuya. |

Los datos del prototipo (precios, duraciones, nombres, «lunes cerrado», 10 a 20 hs)
eran inventados. La app real usa el catálogo y horarios cargados: Lautaro, Lucas
y Miqueas; cinco servicios; martes a sábado de 11 a 20.

## Visual

| Prototipo                                    | Estado en la app                                                                                   | Clase |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----- |
| Paleta azul noche, tarjetas, panel claro     | Aplicada al tema Session en esta rama (sólo Session; Merivo y otros negocios sin cambios).         | A     |
| Inter + cursiva serif (Lora)                 | Aplicadas con `next/font` autoalojado, sin pedidos externos en ejecución, sólo en el tema Session. | A     |
| Etiquetas en minúscula, botones redondeados  | Aplicado en el tema Session.                                                                       | A     |
| Logo «SESSION» redibujado en texto           | No se replica: la regla vigente prohíbe recrear el logo. Se usa el recorte del original.           | D     |
| Logo nítido a cualquier tamaño               | Requiere que el titular aporte el archivo oficial del logo (SVG o PNG separado).                   | —     |
| Formato «app de teléfono» con barra inferior | Las páginas son web responsivas; la barra inferior por rol es posible (ver Personal).              | B     |

## Cliente

| Función del prototipo                              | Estado en la app                                                                                                                                | Clase |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Reserva en 4 pasos, semana con lugares, franjas    | Implementado en el lote 1.                                                                                                                      | A     |
| Resumen siempre visible y confirmación con resumen | Implementado en el lote 1.                                                                                                                      | A     |
| Inicio tipo app: servicios y equipo tocables       | El catálogo existe; falta que tocar un servicio o barbero abra la reserva con esa elección.                                                     | B     |
| Tarjeta de promoción (estilo afiche)               | Mostrar un panel sólo cuando el catálogo informe una promoción activa. No cargar textos del afiche como datos.                                  | B     |
| «Próximo lugar libre» por barbero en el inicio     | Posible con la API actual (una consulta de 7 días por barbero), pero suma lecturas y cotizaciones por visita. Conviene cargarlo al tocar.       | B     |
| «El primero disponible» (cualquier barbero)        | Fuera de alcance: la reserva exige barbero explícito.                                                                                           | D     |
| Nota para el barbero al reservar                   | La creación pública no acepta notas del cliente; necesita campo y reglas nuevas.                                                                | C     |
| Confirmación y recordatorio por WhatsApp           | Sin WhatsApp ni notificaciones de reservas por regla vigente.                                                                                   | D     |
| «Agregar a mi calendario»                          | Generar un archivo de calendario en el navegador con los datos del turno, sin enviar nada.                                                      | B     |
| «Mis turnos» (lista de todos mis turnos)           | No hay portal ni cuenta de cliente: cada turno se gestiona con su enlace seguro. Guardar enlaces en el dispositivo exige revisión de seguridad. | D     |
| Reprogramar / cancelar con confirmación            | Existe en la autogestión con límites vigentes; falta llevarla al nuevo lenguaje visual.                                                         | A     |
| Cuenta regresiva «faltan 2 h»                      | Con la hora de inicio y la hora del servidor que ya devuelve la autogestión.                                                                    | B     |
| Reseña después del turno                           | Existe (privada para administración); no estaba en el prototipo.                                                                                | A     |
| Perfil de cliente                                  | No existe cuenta de cliente.                                                                                                                    | D     |

## Personal (barbero y administración)

| Función del prototipo                            | Estado en la app                                                                                                                                                                                                    | Clase |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Agenda del día en línea de tiempo con «ahora»    | Owner/admin: la agenda existe como lista; la vista de línea de tiempo es sólo interfaz. Barber: no accede a la agenda, pero sí a la asistencia de sus turnos, que alcanza para una línea de tiempo de sólo lectura. | B     |
| Tarjeta «siguiente cliente» con acción rápida    | La asistencia ya permite marcar llegada rápida; falta destacarla.                                                                                                                                                   | B     |
| Navegación inferior Agenda / Semana / Avisos     | Barra por rol que respete permisos (barber sin agenda general ni clientes).                                                                                                                                         | B     |
| Semana con ocupación por día                     | Owner/admin con la agenda por período; barber con su período de asistencia.                                                                                                                                         | B     |
| Contadores: turnos del día                       | Con datos actuales.                                                                                                                                                                                                 | B     |
| Contadores: huecos libres                        | Owner/admin con la vista previa interna de horarios; para barber hay que confirmar qué puede ver.                                                                                                                   | B/C   |
| Ingreso estimado del día                         | La proyección del barber no incluye precios. Mostrarlo a barberos es una decisión de negocio y de datos.                                                                                                            | C/D   |
| Estados Llegó / No vino                          | Existen (llegada, ausencia, tardanza), sin sanciones.                                                                                                                                                               | A     |
| Estados «En curso» y «Completado · cobrar»       | No existen estados terminales ni pagos.                                                                                                                                                                             | D     |
| Cargar cliente sin turno desde un hueco          | Owner/admin: la agenda ya crea turnos. Barber: no puede crear turnos.                                                                                                                                               | A / D |
| Bloquear un horario                              | Owner/admin: bloqueos puntuales existen. Barber: sólo consulta horarios según el informe de horarios; ampliar requiere aprobación.                                                                                  | A / D |
| Cancelar turno desde el barbero                  | Reservado a owner/admin; el barber no puede.                                                                                                                                                                        | D     |
| Avisar al cliente al cancelar                    | Sin notificaciones.                                                                                                                                                                                                 | D     |
| Avisos en tiempo real (turno nuevo, cancelación) | No hay notificaciones ni tiempo real. Una alternativa sin envíos sería «novedades desde tu última visita», que requiere guardar esa marca.                                                                          | C/D   |
| Ver teléfono y notas del cliente                 | Owner/admin: fichas y notas privadas existen. Barber: su proyección excluye contactos y notas por diseño.                                                                                                           | A / D |
| Escribirle por WhatsApp                          | Sin WhatsApp.                                                                                                                                                                                                       | D     |

## Propuesta de orden

1. **Lote 2, sólo interfaz (B, cliente):** inicio tipo app con servicios y
   barberos que abren la reserva preseleccionada, panel de promoción sólo si está
   activa, autogestión con el nuevo diseño, cuenta regresiva y archivo de calendario.
2. **Lote 3, sólo interfaz (B, personal):** barra inferior por rol, agenda del día
   en línea de tiempo con «ahora» y «siguiente cliente», semana con ocupación y
   contadores, todo dentro de los permisos actuales.
3. **Decisiones tuyas antes de cualquier código (C/D):** nota del cliente al
   reservar, ingreso estimado visible para barberos, bloqueos por el propio
   barbero, «novedades» o avisos, cualquier tipo de mensaje al cliente,
   «cualquier barbero» y estados En curso / Completado. Cada una cambia reglas,
   datos o privacidad y necesita su propio diseño, pruebas y aprobación.
4. **Archivo oficial del logo** para mostrarlo nítido como en el prototipo.

## Decisiones del titular (2026-12-13)

- **WhatsApp:** descartado (confirmación, recordatorio y aviso al cliente).
- **«El primero disponible»:** descartado. El turno se solicita siempre con el
  nombre del barbero.
- **Avisos dentro de la app para el personal:** aprobados como funcionalidad.
  Implementados en la rama local (`docs/SESSION_STAFF_NOTICES_DESIGN.md`);
  falta autorizar su publicación.
- Sin decisión todavía: estados En curso / Completado, permisos ampliados del
  barbero, ingreso estimado para barberos, nota del cliente y «Mis turnos».
