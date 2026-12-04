# Incidente de limpieza de resultados — 2026-12-03

## Hecho y alcance comprobado

Durante la implementación de asistencia se ejecutó un smoke adicional con
npm run test:e2e -- landing.spec.ts. La configuración no fijaba outputDir;
Playwright utilizó y limpió test-results antes de iniciar el servidor. Allí se
habían guardado archivos operativos que no debían compartir una carpeta de limpieza
automática. Fue un error del agente al preparar esa ejecución.

El smoke se detuvo por un aviso de seguridad de Next antes de ejecutar los tests.
La limpieza ya había eliminado las carpetas staging-activation, publication-audit
y attendance. La carpeta sólo conservaba el indicador del último run. No hay un
inventario completo previo para enumerar todos los artefactos históricos perdidos.

Ubicaciones conocidas eliminadas, sin valores:

- test-results/staging-activation/private-db-password.txt: contraseña de staging.
- test-results/staging-activation/auth-admin-key.txt: clave Secret de staging.
- test-results/staging-activation/synthetic-auth-private.json: credenciales,
  sesiones y factores de usuarios ficticios del staging.
- Evidencias, capturas, scripts auxiliares, CA pública y resultados históricos
  de staging/publicación; evidencias nuevas de asistencia y audit npm.

No se expusieron esos valores por el incidente ni se rotaron credenciales. No se
deben reconstruir archivos con claves inventadas, copiar claves del propietario
ni reemplazar una credencial de staging con otra de Ecosistema Merivo.

## Elementos preservados

El árbol de código y documentación sigue presente, incluidas la migración nueva y
las 18 migraciones anteriores. .env.local sigue presente. Se verificó por metadatos
que permanecen el respaldo cifrado DPAPI y su metadata bajo supabase/backups.
No se ejecutaron resets, migraciones ni escrituras en bases del propietario o
alojadas. No se cambiaron usuarios, MFA, contraseñas o permisos de servicios remotos.

La suite descartable anterior había terminado con éxito y retirado sus contenedores,
volúmenes y red. Sus resultados se observaron en la salida de herramientas, pero
los archivos ignorados que los respaldaban ya no están disponibles en test-results.
Los informes históricos no equivalen a evidencia cruda recuperada.

## Contención y recuperación pendiente

1. playwright.config.ts fija outputDir en test-results/playwright. Nunca apuntarlo
   a test-results ni a otro padre compartido con archivos operativos.
2. .private/ queda ignorado para futuras credenciales, fuera de los resultados de
   tests. No se agregó ningún valor secreto a archivos nuevos.
3. Se detuvieron las pruebas adicionales y las escrituras grandes mientras se
   revisaba recuperación. La consulta de Win32_ShadowCopy no pudo proporcionar
   una copia accesible; no se afirma una recuperación fallida de todas las vías.
4. Se informó al usuario y se preguntó si conserva las dos credenciales de staging
   en otro lugar. No pedir valores por chat ni alterar claves remotas sin autorización.
5. Si hay copias privadas, reponerlas en un destino fuera de resultados, con
   verificación de proyecto kuqtskhtsvpluhalxiav. Si no las hay, resolver recuperación
   o sustitución con el propietario, sin tocar aadrzawmzrstpyuluxqk ni su MFA.
6. Reproducir evidencia sintética cuando se retomen pruebas con la salida aislada.
   La CA pública puede descargarse nuevamente desde la fuente oficial verificada;
   las credenciales requieren su canal privado. No declarar recuperados los fixtures
   alojados sólo porque se puedan crear otros nuevos en una base descartable.

No hay autorización implícita para herramientas de recuperación de disco, nuevas
cuentas, rotaciones, cambios del staging, publicación o despliegue.

## Verificación posterior de la contención

Dos tests unitarios protegen la separación de outputDir respecto de la raíz
compartida y de los archivos operativos. Se ejecutó nuevamente el smoke de landing
con variables de conexión vacías: dos casos desktop/móvil pasaron y conservaron
marcadores sin secretos en test-results y .private/verification. La suite completa
descartable posterior produjo evidencia nueva: 672 pgTAP, 71 escenarios concurrentes
y recorridos HTTP/E2E, todos PASS. Sus registros están fuera de la salida limpiable.

Esto verifica contención y reproduce pruebas funcionales; no recupera credenciales,
manifiestos de usuarios alojados ni evidencia histórica. La recuperación privada
operativa continúa pendiente y no se modificaron cuentas o MFA para sustituirla.
