import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ValidatorsService } from 'src/app/services/validators.service';

export const cashboxAccessGuard: CanActivateFn = (route) => {
  const validators = inject(ValidatorsService);
  const router = inject(Router);
  const type = route.data['cashboxType'] as 'CHICA' | 'MAYOR' | 'PERSONNEL';
  const role = validators.user()?.role;
  const isAdmin = role === 'ADMINISTRADOR';
  const hasCashPermission = (modules: string[]) => modules.some(module =>
    validators.withPermission(module, 'view') || validators.withPermission(module, 'create'));
  const allowed = isAdmin
    || (type === 'PERSONNEL'
      ? hasCashPermission(['CAJA', 'CAJA_CHICA', 'CAJA CHICA', 'CAJA_MAYOR'])
      : type === 'MAYOR'
      ? hasCashPermission(['CAJA_MAYOR'])
      : hasCashPermission(['CAJA_CHICA', 'CAJA CHICA', 'CAJA']));
  return allowed ? true : router.parseUrl('/dashboard/home');
};
