import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  { path: 'reports/reception-differences', data: { name: 'REPORTE MERMAS RECEPCION', action: 'reports' }, loadComponent: () => import('./reports/reception-differences.component').then(m => m.ReceptionDifferencesComponent) },
  { path: 'reports', loadComponent: () => import('./reports/reports.component').then(m => m.ReportsComponent) },
  { path: 'dashboard' ,loadChildren: () => import('./dashboard/dashboard.module').then(m => m.DashboardModule) },
  { path: 'inputs', loadChildren: () => import('./inputs/inputs.module').then(m => m.InputsModule) },
  { path: 'outputs', loadChildren: () => import('./outputs/outputs.module').then(m => m.OutputsModule) },
  { path: 'classifieds', loadChildren: () => import('./classifieds/classifieds.module').then(m => m.ClassifiedsModule) },
  { path: 'transfers', loadChildren: () => import('./transfers/transfers.module').then(m => m.TransfersModule) },
  { path: 'inventories',loadChildren: () => import('./inventories/inventories.module').then(m => m.InventoriesModule) },
  { path: 'managements',loadChildren: () => import('./managements/managements.module').then(m => m.ManagementsModule) },
  { path: 'accounts',loadChildren: () => import('./accounts/accounts.module').then(m => m.AccountsModule) },
  { path: 'caja',loadChildren: () => import('./caja/caja.module').then(m => m.CajaModule) },
  { path: 'providers', loadChildren: () => import('./providers/providers.module').then(m => m.ProvidersModule) },
  { path: 'assets', loadChildren: () => import('./assets/assets.module').then(m => m.AssetsModule) },
  { path: 'scale', loadChildren: () => import('./balanza/balanza.module').then(m => m.BalanzaModule) },
  { path: 'notifications', loadChildren: () => import('./notifications/notifications.module').then(m => m.NotificationsModule) },
  { path: 'profile', loadChildren: () => import('./profile/profile.module').then(m => m.ProfileModule) },
  { path: '**', redirectTo: 'dashboard'}
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PagesRoutingModule { }
