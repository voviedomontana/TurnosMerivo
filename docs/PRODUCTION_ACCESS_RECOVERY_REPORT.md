# Recuperación de acceso del personal — 2026-12-11

Estado: implementado y validado en descartable; publicación y plantilla alojada
pendientes por límite de revisión automática. No se declara recuperación productiva
terminada ni se modificó la cuenta del titular.
Continuación autorizada por el titular para cerrar pendientes técnicos de producción.
No se inventan profesionales, servicios, precios o jornadas. Las reservas permanecen
cerradas y los planes gratuitos se conservan.

## Contrato

1. /login enlaza a /auth/recuperar. La pantalla general conserva Merivo; Session
   mantiene su perfil exclusivamente en sus páginas de negocio.
2. Solicitar código invoca resetPasswordForEmail con la clave pública y un cliente
   SSR por petición. No utiliza Auth Admin, service_role, consultas de usuarios,
   registro público, redirects del formulario o reintentos automáticos.
3. Para un email de sintaxis válida la respuesta visible es la misma si existe,
   no existe, falla el transporte o se alcanza un límite. No se promete igualdad
   de tiempos ni entrega por mostrar ese mensaje. Los límites efectivos de Auth
   y SMTP siguen aplicándose; no se implementa una cuota por persona.
4. Se verifica exclusivamente OTP recovery de seis dígitos, ligado al email por
   Supabase Auth. La plantilla usa Token y un enlace SiteURL/auth/recuperar sin
   secretos en URL, query o fragmento. TTL previsto: 3600 segundos, un solo uso.
5. Un OTP válido dirige a /seguridad?recovery=1. El marcador sólo modifica texto y
   destino después de MFA; nunca concede permisos ni evita una verificación.
6. passwordAction vuelve a verificar identidad confirmada y factores. Si existe
   algún factor verificado, exige AAL2; falla cerrado si no puede consultar factores
   o nivel. El control existe también ante invocación directa de Server Actions.
7. El formulario de nueva contraseña permanece deshabilitado hasta verificar el
   autenticador existente. El retorno de MFA conserva el flujo de contraseña;
   el recorrido habitual de MFA sigue llevando a /app.
8. No se elimina, sustituye o restablece MFA. Perder el dispositivo y el correo
   no tiene recuperación autónoma aprobada; requiere un procedimiento separado.
9. Sin nuevas migraciones, grants, dependencias o variables. Las veintidós fuentes
   históricas y la base local del propietario se preservan. Los tests de escritura
   usan únicamente contenedores nuevos e identidades ficticias.

## Archivos del lote

- src/modules/auth/recovery-actions.ts; acciones de verificación MFA/contraseña
  existentes en src/modules/auth/actions.ts.
- Nueva pantalla auth/recuperar y componente recovery-forms; enlace de login y
  controles de seguridad/forms existentes.
- supabase/templates/recovery.html y referencia local en config.toml. Editar el
  archivo no aplica configuración al stack del propietario ni al servicio remoto.
- tests/unit/auth-recovery.test.ts y tests/e2e/recovery.spec.ts.
- scripts/lib/auth-recovery-browser.mjs, conectado al runner descartable existente
  mediante am0405-integration y am0405-browser. La capacidad de generar OTP de prueba
  vive sólo en Node, nunca se entrega como variable a Next o al navegador.

## Validaciones

Resultados nuevos de esta implementación:

- Lint y typecheck PASS. Suite unitaria final: 446 tests, 42 archivos PASS, incluidos
  quince casos de recuperación, MFA, identidad y destinos de retorno constantes.
- Build Next.js PASS con conexiones/credenciales anuladas; nueva ruta compilada.
- npm run test:e2e -- landing.spec.ts recovery.spec.ts: cuatro casos PASS, escritorio
  y móvil, sin conectar a Supabase. No se ejecuta el test Auth histórico que requiere
  escribir en supabase_db_turnosmerivo. Se repitieron los cuatro casos después del
  ajuste final de la aserción textual; PASS, sin cambios en la aplicación.
- Runner completo --ui: 697 aserciones pgTAP y 72 escenarios con conexiones
  independientes PASS; regresión HTTP y navegador de S1/S2, catálogo, clientes,
  horarios, agenda, asistencia, reseñas, marca y reservas públicas PASS.
- Prueba nueva con Auth real descartable PASS para cuentas nuevas con y sin MFA:
  OTP vencido y reutilizado rechazados, OTP válido aceptado, contraseña anterior
  rechazada después del cambio y nueva aceptada, TOTP existente exigido antes del
  cambio y conservado; pantallas escritorio/móvil y sin errores pageerror.
- Primer y segundo intentos descartables fallaron en el caso de vencimiento. El
  primero no identificaba la subetapa y se agregó diagnóstico sin datos sensibles.
  El segundo confirmó que el OTP de dos horas era aceptado: GoTrue usa por defecto
  86400 segundos, no la hora configurada en el proyecto. Se fijaron explícitamente
  GOTRUE_MAILER_OTP_EXP=3600 y OTP_LENGTH=6 sólo en el runner. La tercera ejecución
  completa pasó. No se debilitó la aserción ni el verificador para resolverlo.
- Los tres runs eliminaron únicamente sus propios contenedores/volúmenes/redes;
  sin escrituras en la base local del propietario o en las bases remotas.
- Revisión de dieciocho candidatos, privacidad y secretos: cero hallazgos pendientes
  en el control inicial. Trece alertas se clasificaron como emails example.test,
  alfabeto público Base32 y URLs con contraseña sintética generada en ejecución.
  La revisión y hashes finales se actualizan tras el cierre documental.

No se reutilizan cifras previas como resultados de esta ejecución. El código de
Auth de referencia confirmó el default del contenedor:
[configuración GoTrue v2.197.0](https://github.com/supabase/auth/blob/v2.197.0/internal/conf/configuration.go).

## Estado de publicación

Se inspeccionó sólo la pantalla Reset password del proyecto productivo correcto.
Conserva la plantilla por defecto en inglés y ConfirmationURL; no se editaron ni
guardaron campos. Al retomar para alinear el contenido, la revisión automática
informó límite de uso y no ejecutó la acción de acceso al panel. No se intenta
sortearla con otra vía de acceso remoto o credenciales alternativas.

Al preparar el lote no hay commit, push o despliegue nuevos. Se prepara de forma
independiente su publicación revisada en la rama autorizada; la configuración remota
y el despliegue quedan pendientes de resolver el acceso al panel. HEAD productivo
previo: 07b5233b9fe90f0b44a29f9945349b949a15ce16, con la identidad Session. main y
las migraciones se conservan. No se envió email de recuperación al titular, se alteró
su contraseña/TOTP, se agregaron cuentas productivas o se abrió el sitio.

Orden para retomar: revisar hashes finales y publicar sólo codex/production-readiness;
aplicar exclusivamente la plantilla recovery revisada y comprobar su persistencia;
realizar un build privado en Free y restaurar builds detenidos; comprobar la nueva
pantalla alojada. La entrega de recuperación real debe probarse con consentimiento
y una cuenta de prueba en el entorno autorizado, nunca resetear al propietario.

## Operación y pendientes de apertura

- La plantilla alojada debe coincidir con el circuito OTP antes de utilizarlo.
- El envío SMTP ya demostrado para invitación no demuestra recuperación entregada.
  No se envían solicitudes a la cuenta del titular ni se cambia su contraseña/MFA
  como parte de una prueba automatizada.
- Mantener el sitio privado y el gate cerrado mientras se completan custodia externa
  productiva y restauración, revisión del aviso y pruebas alojadas del circuito público.
- El titular pidió seguir con lo técnico; catálogo y horarios reales siguen pendientes
  de datos del negocio. No se extraen del afiche ni se cargan fixtures productivos.
- Verificar consumo efectivo en Free antes de abrir; asignación mensual no equivale
  a saldo disponible. No se instala scheduler ni se contrata un servicio nuevo.

Referencias verificadas: [OTP y plantillas](https://supabase.com/docs/guides/auth/auth-email-templates),
[recuperación](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail)
y [MFA](https://supabase.com/docs/guides/auth/auth-mfa).
