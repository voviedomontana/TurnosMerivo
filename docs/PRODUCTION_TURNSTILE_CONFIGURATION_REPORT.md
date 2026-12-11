# Turnstile productivo y preparación SMTP — 2026-12-09

Estado: Turnstile configurado, sin despliegue productivo publicado ni reservas
reales habilitadas. No se cambió código de aplicación, dependencias o migraciones.

## Widget separado

El propietario creó merivo-turnos-production y guardó sus claves en archivos
privados ignorados por Git. Se verificó en el panel de Cloudflare:

- Un único hostname: merivo-turnos.netlify.app.
- Modo Managed, sin pre-clearance.
- Widget de staging conservado, con sus dos hostnames y claves anteriores.
- Site key guardada coincidente con el widget productivo; claves de sitio/secreta
  distintas entre sí y de las de staging. Sin claves sintéticas.

No se copiaron valores secretos del panel a herramientas o registros de salida.

## Pruebas nuevas y custodia

Se probó Siteverify oficial con una respuesta deliberadamente inválida:

- Clave productiva: HTTP 200, success=false, invalid-input-response.
- Control con clave aleatoria inválida: HTTP 400, invalid-input-secret.
- La diferencia comprueba reconocimiento de la credencial y rechazo del intento
  inválido; no acredita un desafío humano válido ni un circuito de reserva completo.

Las claves se protegieron con Windows DPAPI y se respaldaron AES-GCM fuera del
repositorio, usando la recuperación productiva existente y AAD ligado a sitio/base.
Restauración desde disco PASS; claves y AAD incorrectos rechazados. Acceso local
restringido al propietario y SYSTEM. Custodia todavía en una sola computadora;
esta copia productiva no fue subida a Drive y no reemplaza ese pendiente.

## Netlify

El propietario aprobó específicamente añadir BOOKING_TURNSTILE_SECRET y su Site key
pública al sitio merivo-turnos, únicamente en el contexto production de
codex/production-readiness. No se interpretó la aprobación previa de cuatro
secretos como permiso para enviar este quinto secreto.

Carga y lectura de verificación PASS:

- BOOKING_TURNSTILE_SECRET marcada secret, scopes Builds, Functions y Runtime,
  conforme al alcance Free aprobado; no Functions-only ni post-processing.
- PUBLIC_BOOKING_TURNSTILE_SITE_KEY pública, scopes estándar de Free.
- Doce variables anteriores preservadas; total catorce: cinco secret y nueve públicas.
- Un único contexto production por variable, sin valor branch/dev/preview/all.
- Builds automáticos detenidos, PR previews omitidos y untrusted_flow=review.
- Cuenta Free; sin cambio de plan o compra de créditos/complementos.
- Ningún deploy publicado. Sólo permanece el build fallido anterior a los secretos.
- Sin Auth Admin, service_role o claves de recuperación en Netlify.

Se guardaron exclusivamente metadatos y resultados seguros en recibos ignorados.
No se enviaron claves a PostgreSQL, Git, auditoría o logs. Sin commit, push o nuevo
build solicitado. La publicación futura requiere su procedimiento de validación.

## SMTP gratuito: siguiente paso todavía pendiente

Para invitaciones y recuperación del personal se prepara Brevo Free. Su oferta
actual incluye SMTP transaccional y 300 envíos diarios, sin tarjeta ni vencimiento
del plan gratuito. No se crearon cuenta, credencial SMTP, remitente o suscripción;
no se configuró Supabase ni se enviaron correos en este bloque.

El servicio SMTP predeterminado de Supabase restringe destinatarios a miembros
de su organización y no está previsto para producción. No se lo presenta como
solución al acceso de los barberos. Los clientes siguen sin necesitar cuenta o
correo para reservar; no se agregan notificaciones o marketing al producto.

El responsable no dispone de dominio propio. Brevo documenta que reemplaza
temporalmente los remitentes Gmail/no autenticados por un dominio del proveedor.
Esa medida no garantiza entregabilidad sostenida. Antes de aceptar esta opción
para el piloto se debe comprobar habilitación SMTP, remitente, From efectivo,
Reply-To, entrega de invitación/recuperación y enlaces exactos del destino.
Si exige pago o dominio comprado, detener esa configuración y presentar el bloqueo;
no contratar ni prometer una entrega que no se pudo verificar.

Crear la cuenta implica datos y condiciones del proveedor: el propietario completa
el registro, contraseña, verificación y aceptación, usando exclusivamente Free.
No se solicita publicar credenciales por chat ni se aceptan términos por él.

Fuentes consultadas:
[SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp),
[planes Brevo](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans),
[límites Free](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan)
y [sustitución del remitente](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders).

## Antes de abrir clientes

### Actualización del registro Brevo

El estado posterior al cierre de este apartado está en
[la preparación SMTP](PRODUCTION_SMTP_PREPARATION_REPORT.md): el titular completó
el alta y se verificaron Free y remitente; teléfono y SMTP siguen pendientes.

El propietario indicó haber creado la cuenta. La sesión abierta en Brevo confirmó
acceso al flujo complete-profile, todavía en el paso 1/2, no al panel SMTP.
Se completó únicamente el nombre público de organización en el formulario, sin
enviarlo. La revisión automática rechazó continuar el alta y exigió que la termine
el titular; no se intentó otra vía para eludirla. Se deja el formulario para control
manual. Esa sesión no acredita por sí sola email verificado, plan Free confirmado
en el panel, habilitación SMTP, credencial creada o remitente validado.

No se enviaron correos, configuró Supabase, contrató un plan o modificaron cuentas
de producción en este intento. El pendiente SMTP del apartado anterior se mantiene
hasta completar el alta y poder verificarlo con evidencia real.

Quedan SMTP y acceso real del responsable con MFA; aviso aprobado; custodia externa
productiva; carga explícita del negocio; candidato alojado y pruebas reales de
desafío, permisos, reservas, cancelación, replay, carreras y presupuesto. El registro
de Cloudflare o la carga de variables no abre el gate de reservas.

No se ejecutaron suites unitarias/SQL/E2E o build por esta operación de configuración.
Se ejecutaron las comprobaciones de credencial, custodia y API indicadas arriba;
las regresiones anteriores no se presentan como resultados nuevos. Formato y diff
documental verificados por separado.
