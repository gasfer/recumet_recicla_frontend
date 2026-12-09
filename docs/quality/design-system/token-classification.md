# Clasificación de tokens RECUMET

`src/assets/scss/design-system/form-tokens.css` es la fuente oficial de valores visuales compartidos. Los estilos de aplicación deben consumir sus tokens; Bootstrap, PrimeNG y los componentes heredados reciben aliases de compatibilidad definidos a partir de ellos.

## Tokens oficiales

Se conservan como vocabulario canónico para nuevos estilos y migraciones:

| Grupo | Prefijo / nombres | Uso |
|---|---|---|
| Marca y color | `--color-primary*`, `--color-info*`, `--color-warning*`, `--color-danger*`, `--color-accent-violet*`, `--color-accent-orange*`, `--color-accent-cyan*` | Verde RECUMET principal `#00B875`; éxito deriva de ese verde. Azul `#3B82F6`, ámbar `#F59E0B` y rojo `#EF4444` quedan reservados para información, advertencia y error. El token `--color-primary-deep` (`#006B49`) se limita a texto verde sobre fondos suaves y al encabezado oscuro de tabla. |
| Superficies y contenido | `--color-bg*`, `--color-surface*`, `--color-text*`, `--color-border*`, `--color-overlay-mask` | Fondo, superficies, texto, bordes, foco y capas. Los valores que dependen del tema se sobrescriben en los bloques claro/oscuro. |
| Estados y acciones | `--color-success-*`, `--color-info-*`, `--color-warning-*`, `--color-danger-*`, `--color-action-*` | Acciones y sus estados hover/active/texto, además de tonos suaves, texto y bordes de estado. |
| Áreas funcionales | `--color-sidebar-*`, `--color-table-*`, `--color-code-*`, `--color-field-filled*` | Elementos de shell, tablas, código y campos resaltados. El encabezado de tabla claro usa `#00B875` con texto `#003D2B` (4.77:1); en oscuro usa `#006B49` con blanco (6.56:1). Los nombres `--color-header-modal*` son aliases dinámicos del encabezado, no tokens canónicos. |
| Tipografía | `--font-family-base`, `--font-family-mono`, `--font-size-*`, `--font-weight-*`, `--erp-font-*` | Familias de texto/código, escala tipográfica y densidad ERP. Tailwind y los estilos globales consumen las familias oficiales. `--font-size-base` controla el tamaño raíz de 15 px; `--font-size-body` conserva la escala pequeña usada en texto general. |
| Espaciado y forma | `--spacing-*`, `--radius-*`, `--radius-control*`, `--radius-pill`, `--shadow-*` | Escala común de espacios, radios y sombras; controles y chips tienen radios oficiales explícitos. |
| Controles y shell | `--field-height*`, `--button-height*`, `--erp-control-compact`, `--erp-shell-*`, `--erp-surface-gap` | Alturas de campo/botón y dimensiones del shell, incluidos controles de tabla, stepper, sidebar y topbar. |
| Movimiento | `--transition-*` | Duraciones compartidas de transición. |

Los cambios de modo claro/oscuro pueden volver a declarar un token oficial cuando su valor realmente cambia por tema. Una repetición con el mismo valor y el mismo alcance se considera duplicada y debe consolidarse.

## Aliases temporales: conservar mientras haya consumidores

Estos nombres apuntan a tokens oficiales. Se mantienen durante la migración y no deben recibir valores de color independientes.

| Familia | Variables | Estado / consumidores |
|---|---|---|
| Compatibilidad de componentes | `--color-primary-on`, `--color-header-modal`, `--color-header-modal-text`, `--color-field-filled-rgb` | Alias RECUMET. Encabezado modal y `color-primary-on` tienen usos activos; `color-field-filled-rgb` queda como compatibilidad hasta revisar consumidores indirectos. |
| Sidebar y estructura | `--sidebar-*`, `--erp-shell-sidebar*`, `--erp-shell-canvas` | Puentes usados por el shell y sus estilos. Migrar consumidores al grupo `--color-sidebar-*` o a los tokens oficiales de shell antes de retirar. |
| Bootstrap | `--bs-*` | Puente para variables de Bootstrap. Mantener mientras Bootstrap/Sass siga cargado. |
| Sass `$green` | Valor de compilaciÃ³n de Bootstrap en `_variables.scss`; mantenerlo sincronizado con `--color-primary` mientras Sass no pueda consumir variables CSS en compilaciÃ³n. |
| PrimeNG | `--surface-*`, `--text-color*`, `--primary-color`, `--primary-50` | Puente para el tema y componentes PrimeNG. Mantener mientras sus estilos los consuman. |
| Nombres funcionales heredados | `--color-info-card*`, `--color-classified-icon`, `--color-client-icon`, `--color-sale-operation-*`, `--color-accent-teal*` | Alias por contexto funcional. Deben referenciar los tokens semánticos; no introducir tonos separados si el rol puede derivarse de la paleta oficial. |

## Candidatos por retirar

El barrido estático de `src/` no encontró consumidores `var(...)` para estas familias. Se clasifican para limpieza, pero **no se borran en este paso**: antes de retirar cada alias se debe confirmar que tampoco lo consume contenido generado, una plantilla dinámica o una dependencia externa.

- `--recumet-green`, `--recumet-green-hover`, `--recumet-green-active`, `--recumet-green-soft`, `--recumet-green-subtle`, `--recumet-green-border`, `--recumet-green-focus`.
- Alias genéricos `--success*`, `--info*`, `--warning*`, `--danger*` y `--default*` sin el prefijo `--color-`.
- Alias genéricos `--bg-*`, `--text-*`, `--border-strong`, `--sidebar-active-text`, `--table-header-bg`, `--table-row-hover`, `--table-row-selected` y `--overlay-bg` que no estén usados por el shell.

No retirar `--bs-*`, `--surface-*`, `--text-color*`, `--primary-color` ni `--erp-shell-sidebar*` mientras sus frameworks o estilos comunes sigan cargados.

## Ajustes aplicados en esta fase

- Bootstrap Sass (`$primary`, `$success`, `$info`, `$warning`, `$danger`) y los puentes CSS de Bootstrap/PrimeNG derivan de la misma paleta oficial; PrimeNG y RECUMET usan `--color-primary` para acciones principales.
- El encabezado claro/oscuro ahora resuelve fondo y texto como pareja; los encabezados de tabla y modal revisados consumen `--color-table-header-text` o su alias semántico.
- El tamaño raíz de la tipografía se define una vez con `--font-size-base: 15px`; el `html` consume ese token en vez de competir entre `form-tokens.css` y `styles.scss`.
- Texto general, familia tipográfica y controles compactos de `styles.scss` ahora consumen tokens compartidos.
- Tailwind toma las familias tipográficas desde los tokens; los controles globales PrimeNG consumen los radios oficiales sin cambiar su forma actual.
- Los colores informativos de tarjeta, texto inverso y sidebar derivan de tokens oficiales, evitando repetir valores equivalentes.
- Se retiraron declaraciones redundantes de aliases que se repetían entre el bloque base y el bloque de compatibilidad, y las repeticiones idénticas de `--color-border-focus` en los temas.
- Los aliases siguen presentes cuando todavía hay consumidores o falta confirmar consumo indirecto.

## Regla para migraciones

1. Al crear o modificar un estilo, usar primero el token oficial de su rol.
2. Si un componente usa un alias temporal, migrar ese componente y conservar el alias mientras existan otros consumidores.
3. Antes de retirar un alias, buscar referencias en TypeScript, HTML, CSS/SCSS, contenido dinámico y estilos de dependencias.
4. No crear otra variable para el mismo color, tamaño, espacio, radio o sombra. Si falta un rol real, añadir un token oficial y documentarlo aquí.
