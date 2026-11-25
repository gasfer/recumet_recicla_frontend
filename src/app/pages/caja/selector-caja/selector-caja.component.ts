import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ValidatorsService } from 'src/app/services/validators.service';

@Component({
  selector: 'app-selector-caja',
  templateUrl: './selector-caja.component.html',
  styleUrls: ['./selector-caja.component.scss'],
})
export class SelectorCajaComponent {
  private router = inject(Router);
  validators = inject(ValidatorsService);

  get canAccessChica(): boolean {
    return this.validators.user()?.role === 'ADMINISTRADOR'
      || this.validators.user()?.role === 'LIQUIDACION_CAJA'
      || this.validators.withPermission('CAJA_CHICA', 'view')
      || this.validators.withPermission('CAJA CHICA', 'view')
      || this.validators.withPermission('CAJA', 'view')
      || this.validators.withPermission('CAJA', 'create');
  }

  get canAccessMayor(): boolean { return this.validators.user()?.role === 'ADMINISTRADOR'; }

  open(type: 'CHICA' | 'MAYOR'): void {
    if (type === 'CHICA' && this.canAccessChica) void this.router.navigate(['/caja/chica']);
    if (type === 'MAYOR' && this.canAccessMayor) void this.router.navigate(['/caja/mayor']);
  }
}
