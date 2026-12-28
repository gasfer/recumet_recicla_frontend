# Dashboard por perfil y permisos

Fecha: 28/12/2026.

## Cambios

- Ocho perfiles: Administrador, Gerente General, Gerente Financiero, Encargado, Operador, Comercial, Operador de Balanza y Liquidación/Caja.
- Gerencias se guardan como `GERENTE_GENERAL` y `GERENTE_FINANCIERO` en el campo `users.role` existente (STRING). No requieren migración ni conceden permisos administrativos implícitos. Se asignan desde el formulario de usuarios y siguen requiriendo permisos, sucursales y turnos del sistema.
- Cabecera y accesos prioritarios por perfil. Solo se ofrecen destinos con permiso activo y ruta operacional existente. Usuarios sigue siendo exclusivo de Administración.
- Accesos directos con tarjetas neutras en ambos temas, iconos semánticos (azul info, violeta, ámbar warning y rojo danger) con fondo suave del mismo tono en normal/hover/foco. El foco tiene contorno explícito. La preferencia de movimiento reducido elimina transiciones.
- Cabecera verde «Accesos directos / Operación diaria» con texto oscuro legible. Todas las tarjetas usan el mismo tratamiento visual. El contador reactivo muestra los accesos visibles y el total autorizado (8 de N en la lista resumida); cambia al actualizar permisos y al expandir/contraer. Caja reconoce los alias existentes y view/create conforme al guard del módulo, sin incluir permisos deshabilitados.
- Los accesos son el primer bloque del dashboard y permanecen disponibles durante carga, filtros inválidos o errores de estadísticas. Indicadores, documentos y gráficos se agrupan en el componente independiente `DashboardStatisticsComponent`, debajo de los filtros de mes y sucursal. Este componente recibe únicamente el resumen autorizado; no consulta otra fuente ni modifica permisos.
- Periodo mensual; se usa la sucursal activa de la sesión y se actualiza al cambiar el contexto desde la cabecera. No se duplica el selector de sucursal en el dashboard. Actividad completa del mes y comparación con el anterior, sin el límite anterior de 5.000 eventos.
- Gráficos de actividad diaria, distribución por módulo e ingresos/egresos por moneda. El bloque financiero se prioriza para Gerencia Financiera y Liquidación/Caja.
- Historial con búsqueda, páginas de 20 registros, nombres de responsables y navegación a módulos habilitados.
- CSV del mes y búsqueda, limitado adicionalmente a módulos con permiso `reports`; no se limita a la página visible. Se conserva el formato CSV existente, con celdas protegidas contra interpretación de fórmulas.
- Se consumen los tokens y fuentes corporativas existentes, FontAwesome y Chart.js/PrimeNG ya instalados. No se modificaron dependencias ni estilos del shell.

## Fuentes y alcance de datos

- Actividad: `histories`, filtrada en el servidor por sucursal, módulos, categorías y usuario. Administrador conserva su alcance existente; gerencias/encargados ven actividad del equipo únicamente en módulos consultables; perfiles operativos ven su propia actividad.
- Compras/ventas: importes y conteos de documentos `ACTIVE`, por fecha del documento, con permiso de consulta o reporte correspondiente. No se infieren importes a partir del historial.
- Caja: `cj_ledger` unido a `caja_smalls`, por fecha de contabilización, caja autorizada y moneda; perfiles operativos se limitan a sus sesiones. Los importes son flujos del periodo, no saldos actuales, utilidad ni rentabilidad.
- Se usa `America/La_Paz` y límites de mes inclusivo/exclusivo. Los agregados se ejecutan en una transacción de lectura con aislamiento REPEATABLE READ.
- El endpoint anterior `/history` también aplica las restricciones del servidor. El dashboard no depende de parámetros `id_user` enviados por el navegador para decidir el alcance.
- Los gráficos de actividad representan únicamente eventos auditados existentes. No equivalen a tickets ni incorporan pesajes manuales/servicios que actualmente no estén persistidos como eventos. No se inventaron series históricas de existencias ni indicadores de utilidad.

## Verificación ejecutada

- `npm run build -- --configuration development`: correcto. Persiste una advertencia anterior de Autoprefixer en `notifications.component.scss`, fuera del cambio.
- Backend: `node --test app/tests/dashboard.test.js app/tests/user-operational-roles.test.js app/tests/user-authorization.test.js`: 13 pruebas correctas. Incluyen permisos inactivos, gerencias sin privilegios implícitos, sucursales manipuladas, alcance personal, categorías, febrero bisiesto, cambios de año, conteos superiores a 5.000, exportación y protección del endpoint anterior.
- PostgreSQL local: lecturas del servicio para los ocho roles, gerencia sin permisos, filtros operativos por categoría y exportación CSV. No se crearon usuarios ni se modificaron datos de negocio.
- `node scripts/verify-dashboard.mjs`: correcto. Ejecuta el componente, plantilla, estilos y gráficos reales en un entorno aislado con datos ficticios; bloquea servicios externos.
- Matriz automática del perfil financiero en claro y oscuro: 320, 375, 390, 768, 1024, 1280, 1440 y 1920 px, con alturas 568, 600 y 900 px (48 combinaciones). Sin scroll horizontal del documento; las tablas conservan scroll interno.
- Prueba de los ocho perfiles, filtros de mes/sucursal, año bisiesto, búsqueda sin pérdida de foco, paginación, cambio de moneda, descarga CSV y destinos con rutas registradas.
- Hover verificado en claro y oscuro: cambio efectivo del color del icono, elevación de tarjeta y expansión del fondo; captura `shortcut-hover-light.png` / `shortcut-hover-dark.png`. Comprobada la ausencia de desplazamiento con movimiento reducido.
- Verificado el orden de los accesos antes de filtros/estadísticas, su permanencia ante un error y la actualización del componente estadístico al cambiar el periodo (incluido febrero de 29 días).
- Estados sin datos/error, navegación por teclado y ampliación mediante CSS zoom al 200 %. La ampliación comprobada es CSS zoom, no la configuración de zoom del navegador.
- Contraste de muestras representativas de texto y controles: mínimo 4,76:1 en claro y 6,20:1 en oscuro para las muestras de texto normal; iconos de indicador: 3,30:1 y 4,23:1. No constituye una auditoría integral de accesibilidad de toda la aplicación.
- Capturas de escritorio y móvil en ambos temas en `tmp/dashboard-audit/`; revisión visual de escritorio claro y móvil oscuro. Resultados detallados y mediciones en `tmp/dashboard-audit/results.json`.

La revisión visual aislada no sustituye una sesión de aceptación del sistema completo con usuarios reales. No se desplegó el cambio, no se cambiaron roles de cuentas existentes ni se modificó el shell. El área nueva no introduce clases de grilla Bootstrap; el shell conserva sus dependencias previas.

## Archivos principales

- Frontend: `src/app/pages/dashboard/home/`, `components/dashboard-statistics/`, `_dashboard-shared.scss`, `interfaces/overview.interface.ts`, `services/dashboard.service.ts`, `dashboard.module.ts`, constantes de roles y formulario de usuario.
- Backend: `app/routes/dashboard.js`, `app/controllers/dashboard.controller.js`, `app/services/dashboard.service.js`, `app/services/dashboard-access.service.js`, controlador de historial, validación de roles y pruebas de dashboard/usuarios.

## Validación de accesos directos

- Harness local con el componente y template reales, datos simulados y tokens actuales. Matriz de 48 combinaciones: 320, 375, 390, 768, 1024, 1280, 1440 y 1920 px; alturas 568, 600 y 900; light y dark. Sin desbordamiento horizontal.
- Revisión de capturas de hover light/dark. Contraste automatizado de iconos, cabecera y contador. Se comprueban altas/bajas de permisos, 0 y 1 acceso, lista resumida/completa y alias de Caja.
- Bootstrap existente sigue presente en el shell; no se añadieron dependencias. Esta prueba aislada no reemplaza una sesión conectada al servidor.

- Ajuste de paleta de iconos: contraste mínimo 3:1 comprobado para los ocho accesos visibles en normal, hover y foco, en light/dark. Matriz responsive e interacciones completas: 48 combinaciones, ocho roles, cero errores. TypeScript sin errores.

- Estadísticas: iconos info (eventos), warning (días), violeta (módulos) y naranja (accesos/usuarios), con superficies y bordes suaves de su tono en light/dark. Contraste de cada variante comprobado por el harness.
- Sucursal: se prueba contexto inicial, cambio desde el selector superior mediante el evento existente y exportación con la sucursal actual; el selector local no existe.

- Hover/foco actualizado: relleno completo #00b875, texto y flecha oscuros, icono cambia de neutro a su tono semántico sobre superficie sólida adaptada al tema. Excepciones específicas al override global de iconos del dashboard; estadísticas conservan la paleta definida.

## Periodo diario y mensual

- Inicio en Día actual (America/La_Paz), selector Día/Mes, calendario y flechas acotados a fechas transcurridas del año vigente. Botones Día actual y Mes actual. La sucursal sigue siendo la del contexto de sesión.
- API: period=day con date=AAAA-MM-DD; period=month con month=AAAA-MM. Se conservan las peticiones mensuales antiguas sin period. Historial, documentos, comparaciones, finanzas y CSV usan el mismo intervalo exclusivo. Día compara con ayer y mes con el mes anterior.
- Pruebas backend: 11 casos, incluidos fecha inválida, futuro, año anterior, medianoche boliviana, cambio de año, bisiesto, límites diarios de documentos/historial y CSV.
- Verificación frontend: TypeScript, template real en harness aislado, modo diario y mensual, botones de restablecimiento, límites de navegación, CSV por día/mes y cambio del contexto de sucursal.

Resultado final: compilación Angular development correcta, 11 pruebas backend aprobadas y 96 combinaciones visuales (diario/mensual, light/dark, ocho anchos y tres alturas), sin desbordamiento horizontal ni errores de ejecución. Capturas revisadas: diario móvil claro y escritorio oscuro; mensual móvil oscuro. Datos del harness simulados; sin validación contra una base de producción.
