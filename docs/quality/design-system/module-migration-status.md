# Migración visual por módulos

La migración sigue el orden de riesgo acordado. En cada grupo se normalizan botones, campos y tablas como patrones separados; se conservan layout, contenido, densidad y flujo funcional.

| Orden | Módulo | Botones | Campos | Tablas / modales | Estado |
|---:|---|---|---|---|---|
| 1 | Compras | Tokens RECUMET y estados explícitos para guardar, cancelar, configuración y quitar | Alturas locales de campo/stepper migradas a tokens; campos PrimeNG ya usan el tema compartido | Tabla operacional usa encabezado y texto por tokens | Primera pasada aplicada |
| 1 | Ventas | Tokens RECUMET y estados explícitos para guardar, cancelar, configuración y quitar | Campos PrimeNG usan el tema compartido; no se encontraron colores locales de control | Tabla operacional usa encabezado y texto por tokens | Primera pasada aplicada |
| 1 | Traslados | Tokens RECUMET y estados explícitos para guardar, cancelar, configuración y quitar | Campos PrimeNG usan el tema compartido; no se encontraron colores locales de control | Tabla operacional usa encabezado y texto por tokens | Primera pasada aplicada |
| 2 | Recepciones | Estados semánticos; textos de confirmación ajustados al contraste | Campos y controles PrimeNG heredan el tema de tokens | Encabezados usan tokens; tabla de aprobación tiene scroll interno | Primera pasada aplicada |
| 3 | Caja, gastos y personal | Acciones y botones con estados semánticos; SweetAlert toma el color de peligro del token | Filtros de gastos y campos de personal consumen alturas/tokens oficiales donde ya coincide la medida | Encabezados de tablas y cuadre de cierre usan la pareja de contraste claro/oscuro oficial; scroll horizontal local preservado | Primera pasada aplicada |
| 4 | Kardex físico e inventario | Botones PrimeNG y botones ERP alineados con tokens RECUMET; etiquetas de movimiento y filtros usan estados semánticos | Filtros PrimeNG usan alturas, bordes y colores oficiales | Tablas de kardex, stock total, diagnóstico y stock valorizado comparten encabezado/texto por tema; scroll local se mantiene | Primera pasada aplicada |
| 5 | Cuentas y proveedores | Botones de consulta y reporte usan las clases `erp-btn`; acciones de tabla quedan bajo el tema compartido | Filtros usan `--field-height` y superficie/bordes oficiales | `app-table` y tabla administrativa conservan tema global; estados y pestañas de proveedor usan tokens semánticos | Primera pasada aplicada |
| 6 | Dashboard, menú y reportes | Acciones del dashboard y elemento activo del menú usan tokens de acción; botones informativos conservan estados secundarios | Filtros heredan controles globales; no se detectaron formularios locales de reportes | Tablas del dashboard/reportes heredan encabezado y texto del tema común; contraste de iconos/estados del dashboard usa tokens semánticos | Primera pasada aplicada |

## Primera pasada: Compras, Ventas y Traslados

- Guardar usa el verde RECUMET principal; cancelar y configurar usan el estilo secundario; quitar usa el estado de peligro suave.
- Las reglas nuevas se limitan a las tres pantallas operativas y sus modales. Los demás módulos no reciben el cambio de botones de forma global.
- Se reemplazaron en los estilos locales de compras las alturas de campos y controles numéricos por `--field-height-table`, `--field-height-compact` y `--button-height-stepper`, manteniendo los mismos valores renderizados.
- Las tres tablas de detalle comparten `erp-operational-table`; sus encabezados ya consumen `--color-table-header` y `--color-table-header-text`.
- No se alteraron grillas, tamaños de columnas, espaciados, densidad ni flujos de operación.

## Segunda pasada: Recepciones

- La consulta, los filtros, las tablas y el modal de aprobación ya consumen el tema operacional compartido y los tokens del encabezado.
- La tabla de productos mantiene su ancho de lectura con desplazamiento horizontal local; el encabezado y los totales quedan fijos dentro de la tabla.
- El contenido del modal tiene scroll vertical propio, y en móvil los controles del pie se apilan para seguir siendo accesibles.
- Se ajustaron los botones de revisión y confirmación: advertencia usa texto oscuro sobre ámbar, secundario conserva texto legible en hover y confirmar usa el texto de alto contraste para el verde principal, también en tema oscuro.

## Tercera pasada: Caja, gastos y personal

- Las acciones de personal, filtros, selección y confirmación de baja usan colores semánticos y contraste consistente; SweetAlert lee el color de peligro desde los tokens.
- El formulario de gastos conserva su distribución, pero sus controles y botones de 36/38 px se vinculan a las alturas oficiales equivalentes.
- El listado de gastos y las tablas de arqueo/cierre comparten `--color-table-header` y `--color-table-header-text`, incluidos encabezados de confirmación.
- El arqueo mantiene desplazamiento horizontal dentro de su contenedor en pantallas estrechas; no se cambió la estructura ni el flujo de apertura/cierre.

## Cuarta pasada: Kardex físico e inventario

- Los botones de búsqueda, exportación y limpieza conservan sus acciones y dimensiones; los estados de entrada, salida, saldo, diferencia y filtros usan tokens semánticos.
- Los encabezados de kardex físico, stock total, stock valorizado y diagnóstico usan `--color-table-header` con `--color-table-header-text`, por lo que el tema claro/oscuro define juntos fondo y texto.
- Se mantiene el ancho de lectura de las tablas largas, el desplazamiento horizontal y la presentación en tarjetas compactas del kardex valorizado en móvil.

## Quinta pasada: Cuentas y proveedores

- Cuentas por cobrar y pagar ya usan los estilos compartidos `erp-btn` para buscar, limpiar y reportar, además del componente común de tabla.
- En proveedores, pestañas activas, estados, filtros y etiquetas usan contraste semántico; se retiró la regla local que convertía acciones de distintos tipos en botones verdes, dejando que el tema compartido conserve sus estados de acción.
- Se conservan las grillas adaptables de filtros y ficha, y el layout de lista y detalle.

## Sexta pasada: Dashboard, menú y reportes

- El dashboard conserva sus KPI, atajos y layout adaptable; los iconos de módulos usan los tonos de texto semánticos compatibles con sus superficies claras.
- Las tarjetas verdes interactivas y el elemento activo del menú usan el token oficial de texto sobre acción primaria para evitar depender del alias heredado de blanco.
- Las tablas de actividad y reportes utilizan los tokens de encabezado compartidos; las páginas de reportes existentes usan el componente común de tablas y botones.

## Reglas responsive aplicadas

- Regla para formularios nuevos: continuar con CSS Grid o el grid Bootstrap ya usado por el módulo; no introducir una tercera grilla. Aplicar `min-width: 0` y `width: 100%` a controles dentro de columnas, hacer que las columnas reduzcan de forma explícita por breakpoint y usar Flexbox con `flex-wrap` para alinear acciones.
- Las pantallas existentes conservan su maquetación hasta su turno de migración; solo se corrigen límites del viewport, overflow y distribución de acciones cuando el módulo ya está bajo revisión.
- Los formularios conservan sus grillas actuales y reducen columnas por breakpoint: gastos 12 a 6 a 1, ficha de personal 3 a 2 a 1, filtros de stock 3 a 1 y proveedor 3 a 2 a 1.
- Los diálogos ERP en móvil quedan limitados al ancho de pantalla menos 1 rem, conservan scroll vertical interno y apilan los botones del pie al ancho disponible.
- Las tablas largas mantienen desplazamiento horizontal dentro de su contenedor: recepción, gastos, arqueo de cierre, historial de cuentas de proveedor, diagnóstico de stock y kardex valorizado. El kardex valorizado cambia a tarjetas en móvil.
- Se preservan las distribuciones de cada pantalla; no se sustituyó Bootstrap/Grid existente por un patrón distinto.
- Revisión estática de reglas aplicada. El proyecto conserva una matriz automatizada previa de 336 combinaciones aprobadas; estas modificaciones responsive no se volvieron a ejecutar ni se aprobaron visualmente en capturas. La revisión de los nuevos pies de diálogo y scroll local queda pendiente.

## Validación de cada grupo

Revisar primero la diferencia de código y luego comparar la pantalla de referencia en escritorio, tablet y móvil, tema claro y oscuro. La matriz de capturas está en [`../visual-scope-freeze.md`](../visual-scope-freeze.md); no marcar un grupo visualmente aprobado sin esas capturas.
