# Versión 2 — uso, activación y vuelta atrás

## Quién hace qué

| Rol           | Pantallas                                       | Puede                                                                                                                                           |
| ------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Propietario   | Consola y todos los negocios                    | Crear, bloquear y renombrar usuarios; cambiar contraseñas; dar o quitar accesos; restablecer el autenticador; crear, suspender o abrir negocios |
| Administrador | Calendario, Horarios, Clientes, Avisos, Negocio | Gestionar toda su barbería y aprobar horarios. No da accesos                                                                                    |
| Barbero       | Mi agenda, Mis horarios, Avisos                 | Agendar, mover y cancelar sus turnos; marcar asistencia; proponer horarios                                                                      |

Sólo el Propietario usa el autenticador, y es obligatorio. Administradores y
barberos entran con email y contraseña: conviene que cada uno tenga la suya.

**Usuario nuevo:** Consola → Nuevo usuario → generar contraseña → Crear → Copiar
datos de acceso. No se envía ningún mail: los datos los pasás vos.

**Barbero que ya figura en el equipo:** usá exactamente el mismo nombre del perfil.
Así la cuenta se une a él y conserva sus turnos. Con otro nombre se crea un
barbero nuevo. Si pasó, se corrige en Negocio → Equipo, cambiando la cuenta.

**Turno:** tocar un espacio libre de la columna del barbero. Fuera de horario, la
app avisa y permite agendar igual. Sobre otro turno, no.

**Cliente sin turno:** botón «Sin turno», en el día de hoy. Se toca el servicio y
queda agendado desde ese minuto, con la asistencia marcada. Si el barbero ofrece un
solo servicio, se agenda con ese único toque. Todos quedan en la ficha «Cliente
sin turno», para no llenar la lista de clientes.

**Bloquear un rato:** tocar un espacio libre y elegir «Bloquear». Para liberarlo,
tocar el bloqueo. Si el barbero necesita aprobación para cambiar horarios, el
bloqueo queda pendiente hasta que el administrador lo apruebe.

**Recordatorio:** abrir el turno → «Recordar por WhatsApp». Se abre el chat con el
mensaje escrito y lo enviás vos. Aparece sólo si el turno tiene un teléfono
válido; los de fuera de Buenos Aires necesitan el código de área.

**Asistencia:** «Asistió» guarda la fecha y hora de ese momento y calcula los
minutos tarde. «Corregir hora» sirve si se marcó después. «No asistió» también
guarda cuándo se marcó.

**Fin del servicio:** después de «Asistió» aparece «Finalizó». Guarda la hora y
cuánto tardó desde la llegada. «Deshacer» vuelve a «Asistió» sin perder la llegada.
Se ofrece hasta 12 horas después de que llegó el cliente.

**Biografías:** en Negocio → Equipo se escribe el texto que ven los clientes debajo
de la foto de cada barbero. Las fotos de Session son archivos de la app.

**Horarios:** el barbero envía el cambio y el administrador lo aprueba en Horarios.
El administrador puede desactivar la aprobación en esa misma pantalla. Aprobar no
borra turnos ya agendados.

## Activar en producción

Cada paso necesita autorización expresa. Según los informes guardados, Session
está abierta con reservas reales: hacerlo fuera del horario de atención.

1. **Respaldo** de la base productiva, como en las activaciones anteriores.
2. **Comprobar** que el historial tenga 27 migraciones y que exista
   `SUPABASE_AUTH_ADMIN_KEY` en Netlify production. Sin esa clave, la consola abre
   pero no puede crear usuarios ni cambiar contraseñas.
3. **Aplicar** sólo `supabase/migrations/20261215120000_simple_operations.sql`.
   La versión anterior sigue funcionando con esta base, con tres
   diferencias: el administrador no da accesos, el barbero no cambia horarios sin
   aprobación y la base pide el autenticador sólo a los owners.
4. **Definir al Propietario.** La migración lo hace sola únicamente si hay un solo
   owner en toda la base. En producción también hay un negocio de prueba con su
   propia cuenta, así que probablemente haya que indicarlo a mano:

   ```sql
   select u.email from public.platform_admins p join public.users u on u.id = p.user_id;
   -- Si no devuelve tu cuenta:
   insert into public.platform_admins(user_id)
     select id from public.users where email = 'TU_EMAIL';
   ```

   Debe quedar sólo tu cuenta. Con esto recibís acceso a todos los negocios.

5. **Publicar** el código en `codex/production-readiness`, la rama que Netlify
   tiene permitida, y hacer un deploy.
6. **Revisar** ingreso con autenticador, consola, calendario con los turnos
   existentes y página pública.
7. **Cuentas invitadas antes por mail:** aparecen en la consola. Guardá su nombre
   igual al del perfil, asignales una contraseña y después el acceso.

La reserva online de los clientes no cambia de reglas ni se abre o cierra con esta
activación. «Abrir página pública» muestra el negocio; tomar reservas online
depende además de la configuración productiva existente.

## Volver atrás

La versión anterior quedó identificada con la etiqueta `pre-v2`
(commit `0913f27c577aaca147b113062d93070409462017`). La carpeta original
`MERIVO-TURNOS` no se modificó.

1. En Netlify → Deploys, elegir el deploy anterior y «Publish deploy». Alcanza
   para volver a las pantallas anteriores; la base nueva es compatible.
2. Sólo si también se quieren las reglas anteriores de accesos y horarios, ejecutar
   `supabase/rollback/20261215120000_simple_operations.sql`, siempre **después** del
   paso 1.

Para quitar sólo «Finalizó»: primero volver al deploy anterior, poner otra vez
`session-20261211-v1` en `business_settings.privacy_policy_version` y, si hace falta,
ejecutar `supabase/rollback/20261215230000_service_finish.sql`. Conserva las
duraciones ya guardadas.

No se pierden turnos, asistencias, clientes, horarios ni usuarios creados con la
versión 2. La reversa está probada: deja funciones, permisos y disparadores
idénticos a los anteriores.

## Si perdés tu propio acceso

La consola no cambia la contraseña ni el autenticador del Propietario, para que
nadie pueda quitarte la cuenta desde ahí. Se recupera desde el panel de Supabase
(Authentication → Users).

## Pruebas

```sh
npm run test:v2          # migración, reversa, permisos y recorrido por roles
npm run test:regression  # concurrencia, reserva pública y pantallas conservadas
```

Usan bases descartables en Docker. No leen `.env.local` ni tocan datos reales.
