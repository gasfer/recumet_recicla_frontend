import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ValidatorsService } from 'src/app/services/validators.service';

export const administratorGuard: CanActivateFn = () => {
  const validators = inject(ValidatorsService);
  const router = inject(Router);
  return validators.user()?.role === 'ADMINISTRADOR' ? true : router.parseUrl('/dashboard/home');
};
