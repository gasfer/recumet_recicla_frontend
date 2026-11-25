import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AdmCajaComponent } from './adm-caja/adm-caja.component';
import { QueryCajaComponent } from './query-caja/query-caja.component';
import { CajaExpensesComponent } from './expenses/caja-expenses.component';
import { CajaPersonnelComponent } from './personnel/caja-personnel.component';
import { cashboxAccessGuard } from './guards/cashbox-access.guard';
import {
  NAVIGATION_DESTINATIONS as NAV,
  childPath,
  routeData,
} from 'src/app/core/constants/application-navigation.constants';

const breadcrumb = (title: string) => [
  { title: 'Adm. Caja' },
  { title: 'Caja' },
  { title, active: true },
];

export const CAJA_ROUTES: Routes = [
  {
    path: childPath(NAV.cashDashboard, '/caja'),
    redirectTo: childPath(NAV.cashSmallDashboard, '/caja'),
    pathMatch: 'full',
  },
  {
    path: childPath(NAV.cashSmallDashboard, '/caja'),
    component: AdmCajaComponent,
    canActivate: [cashboxAccessGuard],
    data: routeData(NAV.cashSmallDashboard, breadcrumb('Caja Chica'), { cashboxType: 'CHICA' }),
  },
  {
    path: childPath(NAV.cashMajorDashboard, '/caja'),
    component: AdmCajaComponent,
    canActivate: [cashboxAccessGuard],
    data: routeData(NAV.cashMajorDashboard, breadcrumb('Caja Mayor'), { cashboxType: 'MAYOR' }),
  },
  {
    path: childPath(NAV.cashQuery, '/caja'),
    component: QueryCajaComponent,
    canActivate: [cashboxAccessGuard],
    data: routeData(NAV.cashQuery, breadcrumb('Historial de Caja Chica'), { cashboxType: 'CHICA' }),
  },
  {
    path: childPath(NAV.cashMajorQuery, '/caja'),
    component: QueryCajaComponent,
    canActivate: [cashboxAccessGuard],
    data: routeData(NAV.cashMajorQuery, breadcrumb('Historial de Caja Mayor'), { cashboxType: 'MAYOR' }),
  },
  {
    path: childPath(NAV.cashExpenses, '/caja'),
    component: CajaExpensesComponent,
    canActivate: [cashboxAccessGuard],
    data: routeData(NAV.cashExpenses, breadcrumb('Gestión de gastos'), { cashboxType: 'CHICA' }),
  },
  {
    path: childPath(NAV.cashMajorExpenses, '/caja'),
    component: CajaExpensesComponent,
    canActivate: [cashboxAccessGuard],
    data: routeData(NAV.cashMajorExpenses, breadcrumb('Gastos Caja Mayor'), { cashboxType: 'MAYOR' }),
  },
  {
    path: childPath(NAV.cashPersonnel, '/caja'),
    component: CajaPersonnelComponent,
    canActivate: [cashboxAccessGuard],
    data: routeData(NAV.cashPersonnel, breadcrumb('Gestión personal'), { cashboxType: 'PERSONNEL' }),
  },
  { path: '**', redirectTo: 'adm-caja'},
];

@NgModule({
  imports: [RouterModule.forChild(CAJA_ROUTES)],
  exports: [RouterModule]
})
export class CajaRoutingModule { }
