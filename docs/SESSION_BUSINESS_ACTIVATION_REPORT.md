# Alta de Session Barber Studio — 2026-12-11

Estado: negocio creado en producción y acceso de propietario comprobado en la web
privada. Las reservas públicas permanecen cerradas. El titular corrigió la propuesta
inicial Merivo y solicitó expresamente Session Barber Studio; no se creó el negocio
propuesto anteriormente ni se modificó la marca de la aplicación.

## Alcance ejecutado

- Destino exclusivo: Supabase vdcqybdjsmwapvkoghqj; staging, Ecosistema Merivo y
  base local del propietario excluidos.
- Nombre: Session Barber Studio; slug: session-barber-studio.
- Futura ruta pública: /b/session-barber-studio, todavía sin habilitación.
- Una membresía owner activa para la cuenta existente y ya verificada del titular.
- Configuración inicial existente: moneda ARS, zona America/Argentina/Buenos_Aires,
  public_booking_enabled=false. No se inventaron teléfono, dirección o datos del local.
- No se crearon profesionales, servicios, horarios, clientes, turnos o reseñas de prueba.

## Seguridad y atomicidad

Preflight de sólo lectura: base sin negocios, slug libre, una identidad confirmada
con contraseña configurada y TOTP verificado, runtime único y todos los modos
cerrados. El operador fue postgres; no se elevó app_server, service_role o el usuario
a platform_admin.

Se ejecutó una única transacción de mantenimiento, sin crear funciones o migraciones:
primitiva app.create_business existente, lock de la nueva raíz, comprobación de que
la fila pertenece a esta transacción y no fue reutilizada por conflicto de slug,
revalidación de identidad/estado, inserción del primer owner y dos auditorías atómicas.
Las auditorías usan actor system, rol real del operador y un request_id compartido;
no se falsificó auth.uid() o una sesión de usuario para ejecutar el bootstrap.

La operación exige público deshabilitado antes y después de insertar la membresía.
No realizó llamadas externas mientras mantenía locks ni reintentos automáticos.
No se modificaron Auth, contraseñas, factores MFA, grants, filas previas o runtime.
El SQL y los recibos de mantenimiento están en archivos privados ignorados por Git.

## Verificaciones reales posteriores

- Negocio activo con nombre y slug esperados; un owner activo para la cuenta acordada.
- Dos auditorías de mantenimiento y un request_id correlacionado.
- public_booking_enabled=false; cero modos runtime habilitados.
- Auth conserva un usuario y un factor verificado; historial de veintidós migraciones.
- En el navegador, el selector mostró Session Barber Studio con rol Propietario.
  La navegación autenticada y con MFA abrió su panel administrativo: equipo,
  profesionales, servicios, horarios, clientes, agenda, asistencia y reseñas privadas.
- La protección Private de Netlify se mantuvo visible. No se abrió el portal público.

Una consulta de verificación inicial usó s.timezone y fue rechazada: la columna
pertenece a businesses. Se corrigió a b.timezone y pasó la lectura; el alta no se
repitió ni se modificaron datos para resolver ese error.

No se ejecutaron tests de escritura sobre producción ni se usaron datos reales como
fixtures. No se repitieron suites unitarias/SQL/E2E por esta provisión sin cambios
funcionales; las validaciones de código anteriores se conservan en
PRODUCTION_ORIGIN_FIX_REPORT.md. Se verifica formato y diff documental por separado.

## Pendientes

Faltan los datos reales de profesionales, servicios/precios/duraciones, asociaciones
y horarios; revisión de políticas y aviso; recuperación del personal, custodia externa
productiva, pruebas públicas alojadas y medición del consumo gratuito. El nombre del
negocio no implica personalización de logo/tema ni habilitación para captar clientes.
Sin cambios de código, migraciones, commits, push, despliegue adicional o GAS en esta alta.
