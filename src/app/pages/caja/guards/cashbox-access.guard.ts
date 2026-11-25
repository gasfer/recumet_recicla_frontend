import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ValidatorsService } from 'src/app/services/validators.service';

export const cashboxAccessGuard: CanActivateFn = (route) => {
  const validators = inject(ValidatorsService);
  const router = inject(Router);
  const type = route.data['cashboxType'] as 'CHICA' | 'MAYOR' | 'PERSONNEL';
  const role = validators.user()?.role;
  const allowed = role === 'ADMINISTRADOR'
    || (type === 'PERSONNEL'
      ? role === 'LIQUIDACION_CAJA' || ['CAJA', 'CAJA_CHICA', 'CAJA CHICA', 'CAJA_MAYOR'].some(module =>
        validators.withPermission(module, 'view') || validators.withPermission(module, 'create'))
      : type === 'MAYOR'
      ? validators.withPermission('CAJA_MAYOR', 'view') || validators.withPermission('CAJA_MAYOR', 'create')
      : role === 'LIQUIDACION_CAJA'
        || validators.withPermission('CAJA_CHICA', 'view')
        || validators.withPermission('CAJA CHICA', 'view')
        || validators.withPermission('CAJA', 'view')
        || validators.withPermission('CAJA', 'create'));
  return allowed ? true : router.parseUrl('/caja/adm-caja');
};
