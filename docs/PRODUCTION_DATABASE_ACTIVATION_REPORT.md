# Activación de base productiva — 2026-12-09

Estado: infraestructura de base preparada; aplicación todavía sin despliegue
productivo ni reservas habilitadas. Continúa la autorización del propietario para
preparar producción dentro de servicios gratuitos. No se amplía el producto.

## Destino y migraciones

- Proyecto nuevo: merivo-turnos-production, vdcqybdjsmwapvkoghqj, organización Merivo.
- PostgreSQL 17.12; pooler de sesión verificado por TLS y CA del proveedor.
- Preflight: cero tablas de aplicación, usuarios y factores MFA; historial ausente.
- Aplicadas las 22 fuentes de supabase/migrations en una transacción con lock de
  mantenimiento, timeouts y comprobaciones anteriores al commit.
- Se conservan versiones, nombres y texto original en el historial compatible con
  Supabase CLI. La comparación posterior de las 22 entradas contra las fuentes
  revisadas pasó. Ninguna migración previa fue editada.
- Sin reset, importación de staging, fixtures, usuarios o negocios reales nuevos.

Los operadores privados están fijados a este proyecto y a la fuente publicada
06743de2e611f1f2c22317d613da2da01f786527. No se ejecutó db:start, db:reset ni un
comando contra la instancia local. Staging y Ecosistema Merivo quedan excluidos.

## Permisos y conexión técnica

- 37 tablas de negocio con RLS y FORCE RLS; ninguna sin esas protecciones.
- authenticated no tiene SELECT directo sobre businesses o business_settings.
- app_server: LOGIN técnico, NOINHERIT, sin SUPERUSER/BYPASSRLS/CREATEDB/CREATEROLE,
  sin membresías de roles y con máximo de cinco conexiones. No se amplían sus
  capacidades SQL respecto de las fuentes aprobadas.
- Cero permisos directos de app_server sobre tablas de public, app, auth o storage.
- Conexión técnica nueva por pooler transaccional, TLS con verificación de cadena y
  hostname; tres lecturas directas de tablas privadas rechazadas con 42501.
- Activada y verificada la exigencia de SSL del proveedor. El primer preflight
  confundía pg_stat_ssl del salto interno del pooler con TLS del cliente; se corrigió
  esa comprobación de sólo lectura. No se desactivó validación de certificados.
- production_enabled, staging_enabled y disposable permanecen false. Vínculo
  productivo todavía sin configurar; ningún setter público ni apertura temporal.

La revisión alojada de seguridad devolvió cero WARN/ERROR y treinta INFO
rls_enabled_no_policy. Corresponden a tablas cuyo acceso directo se deniega y cuya
operación usa funciones autorizadas. No se agregaron políticas permisivas para
silenciar esas observaciones. Referencia:
[RLS sin políticas](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

## Custodia y pruebas reales de este bloque

Se generaron claves CSPRNG independientes para cifrado, desafío, red y recuperación
productivos. Runtime protegido por Windows DPAPI; respaldos AES-GCM y clave de
recuperación separados en una carpeta privada fuera del repositorio. Se restringió
esa carpeta y la carpeta privada de preparación a usuario propietario y SYSTEM.
No se imprimieron valores ni se enviaron secretos a Netlify, Git o PostgreSQL.
Sólo el verificador SCRAM de la credencial técnica se provisiona en el proveedor.

Resultados nuevos:

- Preflight TLS de base vacía: PASS tras corregir la comprobación del pooler.
- Aplicación atómica y comprobación de historial de 22 migraciones: PASS.
- Verificación independiente de cantidades y permisos por conector: PASS; cero
  usuarios, factores MFA, negocios, clientes y turnos creados.
- Login app_server por TLS e identidad restringida: PASS; tres denegaciones de tabla.
- Restauración desde archivos del keyring y ajustes cifrados: PASS.
- Descifrado de canario con claves recuperadas y rotación reteniendo la anterior: PASS.
- Rechazo de clave de recuperación incorrecta: PASS.
- Recuperación del respaldo cifrado de conexión, rechazo de AAD/clave incorrectos y
  conexión real de sólo lectura con la credencial recuperada: PASS.
- Exigencia SSL verificada en el panel y reconexión TLS posterior: PASS.

La copia externa de las claves productivas sigue pendiente: esta custodia está en
una sola computadora. El respaldo de staging existente en Drive no sustituye un
respaldo productivo ni contiene estas claves nuevas. No se instaló scheduler.

No se ejecutaron fixtures ni pruebas que escriban datos de negocio en producción.
No se repitieron unitarios, pgTAP, HTTP/E2E o build por esta activación operativa;
sus ejecuciones previas están identificadas en
[PR-01](PRODUCTION_PREPARATION_IMPLEMENTATION_REPORT.md), sin presentarlas como
validaciones nuevas de la aplicación alojada.

## Configuración preparada y pendientes

La siguiente sección registra el cierre de la activación de base, antes de la
configuración de hosting. Data API, vínculo Git y variables se resolvieron después;
su estado actualizado está en
[el informe de hosting](PRODUCTION_HOSTING_CONFIGURATION_REPORT.md).

La selección de Data API public y api, sin graphql_public ni autoexposición,
está preparada en el panel pero todavía sin guardar, pendiente de confirmación
específica para esta superficie de acceso. app y app_internal no se seleccionan.
No se habilitan tablas o funciones mediante grants amplios del panel.

El vínculo del sitio Netlify merivo-turnos con el repositorio y la rama
codex/production-readiness sigue sin aplicar: la revisión automática requirió
aprobación específica, solicitada al propietario. No se intenta otra vía para
eludirla. No hubo nuevo commit, push, deploy o cambio de plan en este bloque.

Antes de abrir clientes faltan: guardar y verificar Data API por HTTP; resolver el
vínculo Git; configurar secretos productivos sólo en el destino permitido y
respaldarlos fuera de la PC; Turnstile para el hostname real; SMTP del personal,
alta/MFA/recuperación; aviso final y carga del negocio; pruebas alojadas de seguridad,
reservas/cancelación/replay/concurrencia y medición del presupuesto gratuito.

El sitio permanece privado y sin apertura pública. No se habilitan reservas reales
por haber terminado las migraciones. No se modificaron cuentas o MFA existentes,
Google Apps Script ni los entornos anteriores.
