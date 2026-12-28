import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { DashboardRoutingModule } from './dashboard-routing.module';
import { HomeComponent } from './home/home.component';
import { CardHomeComponent } from './components/card-home/card-home.component';
import { NgxTypedJsModule } from 'ngx-typed-js';
import { CoreModule } from 'src/app/core/core.module';
import { FormsModule } from '@angular/forms';
import { DashboardStatisticsComponent } from './components/dashboard-statistics/dashboard-statistics.component';


@NgModule({
  declarations: [
    HomeComponent,
    CardHomeComponent
  ],
  imports: [
    CommonModule,
    DashboardRoutingModule,
    NgxTypedJsModule,
    FormsModule,
    DashboardStatisticsComponent,
    CoreModule
  ]
})
export class DashboardModule { }
