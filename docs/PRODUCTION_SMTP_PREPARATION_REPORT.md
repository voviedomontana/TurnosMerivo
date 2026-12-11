# Preparación SMTP del personal — 2026-12-09

Estado actualizado al 2026-12-11: invitación aceptada por Supabase y recepción
confirmada por el responsable. Alta, contraseña y MFA en la web alojada todavía
pendientes; no se habilitan reservas ni correos comerciales para clientes.
Las secciones siguientes conservan el recorrido previo de configuración.

## Evidencia nueva

- Alta de Brevo finalizada: sesión en el panel principal, fuera de complete-profile.
- Uso de cuenta muestra Plan Free, 300 emails diarios y 300 disponibles al inspeccionar.
  No se seleccionaron upgrades, créditos, SMS, complementos o medios de pago.
- Remitente Merivo con el contacto público aprobado, valenoviedomerivo@gmail.com,
  aparece Verificado. El dominio Gmail no está autenticado y el panel conserva el
  aviso de requisitos de remitentes; verificar correo no acredita DKIM/DMARC propio.
- La sección SMTP y API no contiene claves SMTP anteriores: su tabla ofrece generar
  la primera. No se crearon, activaron, eliminaron o rotaron credenciales existentes.
- El panel exige verificar teléfono antes del primer envío. Se abrió el diálogo
  Añadir un número de teléfono; el titular debe introducirlo y completar SMS/llamada.
  No se leyó ni guardó su número o código y no se solicitó un SMS automáticamente.

El bloqueo previo de completar el perfil queda resuelto por la actuación del
propietario. Persisten la verificación del proveedor y la credencial SMTP.

## Uso y destino de credenciales

Brevo servirá a Supabase Auth para invitaciones y recuperación del personal. Los
clientes reservan sin cuenta Auth ni correo obligatorio; este trabajo no autoriza
emails de reservas, campañas, importación de contactos o automatizaciones Brevo.

Se prepararon archivos privados vacíos e ignorados para Login SMTP y clave SMTP,
con acceso sólo del propietario y SYSTEM. El titular genera una clave dedicada
merivo-turnos-production y guarda ambos valores sin enviarlos por chat. No usar
una API key ni la contraseña de ingreso de Brevo como contraseña SMTP.

Destino futuro exclusivo: configuración SMTP de Supabase vdcqybdjsmwapvkoghqj.
No enviar esa clave a Git, Netlify, staging, clientes, logs o tablas de negocio.
La configuración y la prueba de envío todavía no se ejecutaron.

Parámetros públicos propuestos: smtp-relay.brevo.com, puerto 587 con negociación
STARTTLS y validación del certificado, nombre de remitente Merivo Turnos. Login
debe ser el mostrado por Brevo, que puede diferir del correo de ingreso. Confirmar
habilitación del proveedor, cifrado y opciones del cliente antes de guardar.

Referencias oficiales:
[configuración SMTP Brevo](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP)
y [SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp).

## Verificación restante

### Actualización: credenciales recibidas y origen SMTP

El titular guardó Login y clave en los archivos privados. El archivo de Login
incluía seis líneas de configuración; se extrajo un único usuario smtp-brevo.com,
sin imprimirlo y conservando el original. Se creó una copia privada de un solo
valor para facilitar su ingreso. La clave tiene formato SMTP, no API.

Una conexión real al puerto 587 completó STARTTLS y verificación del certificado.
AUTH recibió 525 y no se ejecutaron MAIL FROM, RCPT TO o DATA. La documentación
del proveedor asocia ese código a IP no autorizada; no se lo trató como contraseña
incorrecta ni se repitieron intentos. El panel confirmó bloqueo por IP para SMTP,
clave dedicada Activa y vencimiento 2027-12-09. El bloqueo se conservó. No se
autorizó la IP local, un rango de nube o una IP de Supabase inferida de su DNS.

Referencia: [error SMTP 525](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP).

La configuración privada se protegió con DPAPI y respaldo AES-GCM fuera del
repositorio; recuperación desde disco PASS y rechazo de clave/AAD incorrectos.
Esto verifica custodia de bytes, no autenticación o envío SMTP correctos.

En Supabase producción se observó el registro abierto predeterminado y se
desactivó para conservar el acceso por invitación aprobado en S2 y config.toml.
Confirm email sigue activo, anonymous sign-ins y manual linking desactivados.
GET /auth/v1/settings confirmó disable_signup=true, mailer_autoconfirm=false y
proveedor email habilitado. No se realizó un intento de signup, crearon cuentas
o cambiaron factores MFA para probarlo.

El formulario SMTP quedó preparado con remitente público, host y puerto, sin
ingresar Username/Password ni pulsar Save changes. El titular completa esos dos
campos y guarda; después se comprobarán el origen real de Supabase y la política
de IP. La autenticación desde la PC no acredita ni descarta que el origen del
servicio Auth esté autorizado. No se desactivaron protecciones para resolverlo.

La revisión del código también distingue alcance: existen alta por OTP invite,
login y cambio de contraseña con sesión en /seguridad. No hay un formulario de
solicitud de recuperación sin sesión ni manejo de OTP recovery en este bloque.
Preparar SMTP no demuestra una recuperación autónoma completa. Ese flujo y sus
pruebas quedan explícitamente pendientes antes de prometerlo al personal.

1. Teléfono validado y servicio transaccional habilitado sin pago.
2. Credencial SMTP dedicada, custodia cifrada y recuperación probada.
3. Revisar configuración Auth productiva y URLs exactas de confirmación/recuperación
   antes de guardar SMTP; no cambiar usuarios, MFA o sesiones existentes.
4. Prueba controlada de invitación/recuperación con destino autorizado, entregabilidad,
   From efectivo, Reply-To y enlaces correctos; no crear cuentas confirmadas ficticias
   como sustituto de comprobar recepción real.
5. Revisar el reemplazo temporal de remitente Gmail por el dominio del proveedor.
   No afirmar DKIM propio o entrega garantizada sin dominio controlado.

### Actualización: guardado por el titular comprobado

Después de la confirmación del titular se abrió una pestaña nueva de Supabase
producción. SMTP aparece habilitado, con host smtp-relay.brevo.com, puerto 587,
nombre Merivo Turnos y Save changes deshabilitado. Los campos privados están
protegidos por redacción: no se compararon sus valores ni se interpretó la
redacción como un correo inválido. La configuración persistida no demuestra
autenticación o entrega. No hay botón de prueba en el formulario inspeccionado.

El filtro de IP de Brevo protege el uso de la credencial SMTP: restringe los
servidores que pueden enviar correos. No filtra visitantes de la agenda ni
ubicaciones de clientes. Debe verificarse el origen real de Supabase Auth, sin
inferirlo de la IP de la base o autorizar la PC para superar el diagnóstico local.
El rechazo 525 desde la PC no prueba un rechazo desde Supabase. Se conserva la
protección. La página de límites Auth se consultó sin modificar valores.

SMTP no está listo por haber terminado el alta o guardado la configuración.
No se enviaron emails ni hubo
despliegues, migraciones, nuevos commits o cambios de funcionalidad en este bloque.
Se registran observaciones reales de UI y comprobaciones locales de archivos/ACL;
no se repiten ni atribuyen a este bloque los resultados unitarios o E2E anteriores.

### Actualización: contrato de alta Auth alineado

Se configuró Site URL con https://merivo-turnos.netlify.app y se comprobó su
persistencia al volver al panel. No se agregaron redirect URLs, comodines,
dominios de previews o localhost. La plantilla remota Invite user se reemplazó
por supabase/templates/invite.html: marca, variable Token y enlace SiteURL/auth/alta.
Se comprobó que el cuerpo persiste después de recargar; el asunto ingresado fue
Activá tu cuenta de TurnosMerivo y su lectura posterior permanece redactada.

El proveedor remoto generaba OTP de ocho dígitos, incompatible con el validador
existente de seis. Se guardaron seis dígitos y contraseña mínima de diez; la
expiración de 3600 segundos se conservó. Reabrir el proveedor confirmó seis y
3600, sin cambios por guardar. La longitud mínima está redactada en la lectura;
se acredita la entrada de diez y guardado exitoso, sin afirmar lectura del valor.

TOTP ya estaba habilitado. Se alineó el máximo de factores de diez a dos conforme
a config.toml; el panel confirmó dos después de guardar. El límite de sesión AAL1
de quince minutos se conservó activo; SMS MFA continúa deshabilitado. No se
crearon usuarios o factores para esta operación, ni se modificó una contraseña.
Consulta de sólo lectura confirmó cero usuarios, factores MFA y negocios en esta
base. El registro público y anónimo permanecen deshabilitados y Confirm email activo.

Esta configuración todavía requiere recepción real y recorrido de alta. La
recuperación sin sesión sigue pendiente; no se habilitó por cambiar plantillas.

### Actualización 2026-12-11: entrega real confirmada

Con autorización posterior del titular se intentó la invitación al contacto
aprobado. Auth devolvió error de envío; su log confirmó SMTP 525 Unauthorized IP
address. Brevo mostró un origen Amazon nuevo a la hora exacta del intento, distinto
del origen de la PC. El titular aprobó exclusivamente esa dirección y completó
personalmente la verificación SMS del proveedor. No se leyó o guardó el código.

Se comprobó una única IP autorizada, el filtro SMTP activo y la IP de la PC todavía
sin autorizar. No se autorizaron rangos ni se desactivó la protección. Con la misma
autorización se realizó un único reintento: Supabase aceptó la invitación y creó el
acceso Auth; el titular confirmó recepción del correo en el chat. Esto demuestra
entrega en este intento, no garantiza la estabilidad futura de la IP de salida o
la entregabilidad de un remitente Gmail sin dominio propio.

Consulta SQL de sólo lectura posterior: un usuario Auth, correspondiente a la
invitación del responsable, cero factores MFA, cero negocios y cero modos runtime
habilitados. No se asignaron membresías o permisos de negocio. No se alteraron
cuentas o MFA anteriores. Todavía no se completaron OTP, contraseña o enrolamiento
MFA desde la aplicación alojada; el candidato Netlify sigue bloqueado. El código
de alta vence a la hora; no se guarda ni se reutiliza como evidencia de acceso.
