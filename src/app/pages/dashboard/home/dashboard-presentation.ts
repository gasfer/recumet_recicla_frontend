import { User } from 'src/app/auth/auth.interface';
import { NAVIGATION_DESTINATIONS, NavigationDestination, PermissionAction } from 'src/app/core/constants/application-navigation.constants';

export const DASHBOARD_PROFILES: Record<string, { title: string; description: string; priority: string[] }> = {
  ADMINISTRADOR: { title: 'Administración', description: 'Actividad del sistema, trazabilidad y gestión de tus módulos.', priority: ['users', 'branches', 'storages', 'company', 'products', 'stockDiagnostic', 'cashDashboard', 'purchaseReport'] },
  GERENTE_GENERAL: { title: 'Gerencia general', description: 'Una visión del negocio y de las operaciones de las sucursales autorizadas.', priority: ['purchaseReport', 'querySales', 'totalStock', 'queryPurchases', 'reconciliations', 'cashMajorQuery', 'accountsPayable', 'accountsReceivable'] },
  GERENTE_FINANCIERO: { title: 'Gerencia financiera', description: 'Movimientos financieros, compras y ventas dentro de tu alcance autorizado.', priority: ['cashMajorQuery', 'cashQuery', 'accountsPayable', 'accountsReceivable', 'cashExpenses', 'purchaseReport', 'querySales', 'cashMajorExpenses'] },
  ENCARGADO: { title: 'Control de sucursal', description: 'Supervisa las operaciones y la actividad de tu equipo.', priority: ['createPurchase', 'createSale', 'queryReceptions', 'createTransfer', 'rawMaterialKardex', 'reconciliations', 'cashDashboard', 'stockDiagnostic'] },
  OPERADOR: { title: 'Mi operación diaria', description: 'Tus movimientos y accesos para continuar el trabajo del día.', priority: ['createPurchase', 'createClassified', 'createSale', 'createTransfer', 'queryReceptions', 'rawMaterialKardex'] },
  COMERCIAL: { title: 'Gestión comercial', description: 'Proveedores, consultas y actividad comercial a tu alcance.', priority: ['providers', 'providerList', 'commercialReport', 'queryPurchases', 'clients', 'querySales', 'purchaseReport'] },
  OPERADOR_BALANZA: { title: 'Centro de pesaje', description: 'Accede a balanzas, consulta tickets y revisa tus operaciones registradas.', priority: ['truckScaleRegister', 'manualScaleRegister', 'scaleServiceRegister', 'truckScaleQuery', 'manualScaleQuery', 'scaleServiceQuery', 'providerList', 'createPurchase'] },
  LIQUIDACION_CAJA: { title: 'Liquidación y caja', description: 'Accesos de caja y movimientos financieros de tus sesiones.', priority: ['cashSmallDashboard', 'queryPurchases', 'cashQuery', 'cashExpenses', 'accountsPayable', 'accountsReceivable', 'providerList', 'financeReport'] },
};
const ICONS: Record<string, string> = {
  users: 'fa-user-shield', company: 'fa-building', branches: 'fa-location-dot', storages: 'fa-warehouse', products: 'fa-tags',
  createPurchase: 'fa-truck-ramp-box', queryPurchases: 'fa-receipt', purchaseReport: 'fa-chart-column', createSale: 'fa-cart-shopping', querySales: 'fa-file-invoice', clients: 'fa-users',
  createClassified: 'fa-boxes-stacked', queryClassifieds: 'fa-layer-group', providers: 'fa-handshake', providerList: 'fa-address-book',
  commercialReport: 'fa-chart-line', managementReport: 'fa-chart-pie', financeReport: 'fa-money-bill-transfer', accountingReport: 'fa-calculator',
  createTransfer: 'fa-truck-fast', queryTransfers: 'fa-route', queryReceptions: 'fa-truck-ramp-box', reconciliations: 'fa-code-compare',
  truckScaleRegister: 'fa-scale-balanced', truckScaleQuery: 'fa-clipboard-list', manualScaleRegister: 'fa-weight-scale', manualScaleQuery: 'fa-list-check', scaleServiceRegister: 'fa-gauge-high', scaleServiceQuery: 'fa-clock-rotate-left',
  accountsPayable: 'fa-money-bill-transfer', accountsReceivable: 'fa-hand-holding-dollar', cashDashboard: 'fa-cash-register', cashSmallDashboard: 'fa-cash-register', cashMajorDashboard: 'fa-vault', cashMajorQuery: 'fa-vault', cashQuery: 'fa-clock-rotate-left', cashExpenses: 'fa-wallet',
  cashPersonnel: 'fa-id-card', cashMajorExpenses: 'fa-wallet', allProductKardex: 'fa-boxes-stacked', finishedProductKardex: 'fa-boxes-stacked', resaleItemKardex: 'fa-boxes-stacked', rawMaterialKardex: 'fa-boxes-stacked', totalStock: 'fa-warehouse', stockDiagnostic: 'fa-magnifying-glass-chart',
};
type ShortcutTone = 'info' | 'warning' | 'danger' | 'violet';
const SHORTCUT_TONES: Partial<Record<keyof typeof NAVIGATION_DESTINATIONS, ShortcutTone>> = {
  cashSmallDashboard: 'violet', cashMajorDashboard: 'violet', cashPersonnel: 'violet',
  accountsPayable: 'warning', accountsReceivable: 'violet', cashExpenses: 'danger', cashMajorExpenses: 'danger',
  createPurchase: 'info', createSale: 'warning', createClassified: 'violet', createTransfer: 'warning',
  queryReceptions: 'violet', reconciliations: 'warning', stockDiagnostic: 'warning', manualKardexMovement: 'warning',
  users: 'violet', company: 'violet', branches: 'violet', storages: 'violet',
  truckScaleRegister: 'warning', manualScaleRegister: 'warning', scaleServiceRegister: 'warning',
};
export function dashboardPermission(user: Partial<User>, destination: NavigationDestination): boolean {
  if (destination.menuOnly || !destination.permission) return false;
  if (user.role === 'ADMINISTRADOR') return true;
  if (destination.path === NAVIGATION_DESTINATIONS.users.path) return false;
  const { name, action } = destination.permission;
  const permissions = user.assign_permission || [];
  const allowed = (modules: string[], actions: PermissionAction[]) => permissions.some(permission =>
    modules.includes(permission.module) && permission.status !== false
      && actions.some(action => permission[action] === true));
  if (name === 'CAJA' || name === 'CAJA_MAYOR') {
    const modules = destination.path === NAVIGATION_DESTINATIONS.cashPersonnel.path
      ? ['CAJA', 'CAJA_CHICA', 'CAJA CHICA', 'CAJA_MAYOR']
      : name === 'CAJA_MAYOR' ? ['CAJA_MAYOR'] : ['CAJA', 'CAJA_CHICA', 'CAJA CHICA'];
    return allowed(modules, ['view', 'create']);
  }
  return permissions.some(permission => permission.module === name && permission.status !== false && permission[action] === true);
}
export function dashboardLinks(user: Partial<User>) {
  const profile = DASHBOARD_PROFILES[user.role || ''] || DASHBOARD_PROFILES['OPERADOR'];
  const priority = (key: string) => { const rank = profile.priority.indexOf(key); return rank < 0 ? 100 : rank; };
  // These catalog entries do not have an operational route yet; the cash
  // selector redirects to a create-only route, so expose its explicit targets.
  const unavailable = new Set(['commercialReport', 'financeReport', 'managementReport', 'accountingReport', 'kardexReport', 'dispatches', 'cashDashboard']);
  return Object.entries(NAVIGATION_DESTINATIONS).filter(([key, destination]) => !unavailable.has(key) && dashboardPermission(user, destination))
    .sort(([a], [b]) => priority(a) - priority(b) || a.localeCompare(b))
    .map(([key, destination]) => ({ ...destination, key, tone: SHORTCUT_TONES[key as keyof typeof NAVIGATION_DESTINATIONS] || 'info', icon: `fa-solid ${ICONS[key] || 'fa-folder-open'}` }));
}
export const HISTORY_DESTINATIONS: Record<string, string[]> = {
  INPUT: ['queryPurchases', 'createPurchase', 'purchaseReport'], OUTPUT: ['querySales', 'createSale'], CLASSIFIED: ['queryClassifieds', 'createClassified'], TRANSFER: ['queryTransfers', 'queryReceptions', 'createTransfer'],
  TRANSFER_REVIEW: ['reconciliations'], CAJA: ['cashQuery', 'cashMajorQuery'], 'CAJA CHICA': ['cashQuery'], 'CAJA MAYOR': ['cashMajorQuery'], ACCOUNTS_PAYABLE: ['accountsPayable'], ACCOUNTS_RECEIVABLE: ['accountsReceivable'], KARDEX: ['manualKardexMovement'], STOCK_RECONCILIATION: ['stockDiagnostic'], EMPRESA: ['company'], AUTENTICACION: ['users'],
};
