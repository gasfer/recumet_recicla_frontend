import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import Swal from 'sweetalert2';
import { CajaService } from '../services/caja.service';
import { ValidatorsService } from 'src/app/services/validators.service';

type CashboxType = 'CHICA' | 'MAYOR';

export const cashboxOperationGuard: CanActivateFn = async (_route, state) => {
  const validators = inject(ValidatorsService);
  const caja = inject(CajaService);
  const router = inject(Router);
  const role = validators.user()?.role;
  const isAdmin = role === 'ADMINISTRADOR';
  const isCashboxOperator = isAdmin || role === 'LIQUIDACION_CAJA'
    || validators.withPermission('CAJA_CHICA', 'create')
    || validators.withPermission('CAJA CHICA', 'create')
    || validators.withPermission('CAJA', 'create');
  if (!isCashboxOperator) return true;

  const branchId = Number(validators.id_sucursal());
  if (!Number.isInteger(branchId) || branchId < 1) {
    await Swal.fire({ icon: 'info', title: 'Selecciona una sucursal', text: 'Elige la sucursal para comprobar la caja disponible.' });
    return false;
  }

  const tree = router.parseUrl(state.url);
  const requested = String(tree.queryParams['cashbox_type'] || '').toUpperCase();
  const requestedType: CashboxType | null = requested === 'CHICA' || requested === 'MAYOR' ? requested : null;
  const types: CashboxType[] = isAdmin ? ['CHICA', 'MAYOR'] : ['CHICA'];
  const states = await Promise.all(types.map(async type => {
    try {
      const response = await caja.getCajaAccounts(branchId, type).toPromise();
      return { type, open: response?.session_state === 'OPEN', overdue: Boolean(response?.session?.is_overdue) };
    } catch {
      return { type, open: false, overdue: false };
    }
  }));

  const overdueSession = states.find(item => item.overdue);
  if (overdueSession) {
    await Swal.fire({
      icon: 'warning',
      title: 'Cierre de caja pendiente',
      text: `Tu Caja ${overdueSession.type} quedó abierta desde otro día. Debes realizar el arqueo y cerrarla antes de continuar.`,
      confirmButtonText: 'Ir al cierre',
      customClass: { container: 'swal-alert' },
    });
    return router.createUrlTree([overdueSession.type === 'MAYOR' ? '/caja/mayor' : '/caja/chica']);
  }

  let selected: CashboxType | null = requestedType;
  if (!isAdmin) selected = 'CHICA';
  if (!selected) {
    const openTypes = states.filter(item => item.open).map(item => item.type);
    if (openTypes.length === 1) selected = openTypes[0];
    else if (openTypes.length > 1) {
      const choice = await Swal.fire({
        title: '¿A qué caja registrarás el pago?',
        input: 'radio',
        inputOptions: { CHICA: 'Caja Chica', MAYOR: 'Caja Mayor' },
        inputValidator: value => value ? undefined : 'Selecciona la caja que recibirá este movimiento.',
        showCancelButton: true,
        confirmButtonText: 'Continuar',
        cancelButtonText: 'Cancelar',
        customClass: { container: 'swal-alert' },
      });
      if (!choice.isConfirmed) return false;
      selected = choice.value as CashboxType;
    }
  }

  if (!selected) {
    const choice = isAdmin ? await Swal.fire({
      title: 'No hay una caja abierta',
      text: 'Elige qué caja deseas abrir antes de continuar con la operación.',
      input: 'radio',
      inputOptions: { CHICA: 'Caja Chica', MAYOR: 'Caja Mayor' },
      inputValidator: value => value ? undefined : 'Selecciona Caja Chica o Caja Mayor.',
      showCancelButton: true,
      confirmButtonText: 'Abrir caja',
      cancelButtonText: 'Ahora no',
      customClass: { container: 'swal-alert' },
    }) : await Swal.fire({
      title: 'Caja Chica cerrada',
      text: 'Debes abrir Caja Chica antes de continuar con la operación.',
      icon: 'info',
      showCancelButton: true,
      confirmButtonText: 'Abrir Caja Chica',
      cancelButtonText: 'Ahora no',
      customClass: { container: 'swal-alert' },
    });
    if (!choice.isConfirmed) return false;
    selected = isAdmin ? choice.value as CashboxType : 'CHICA';
    return router.createUrlTree([selected === 'MAYOR' ? '/caja/mayor' : '/caja/chica'], {
      queryParams: { startOpening: '1', cashbox_type: selected, returnUrl: state.url },
    });
  }

  if (!states.find(item => item.type === selected)?.open) {
    const result = await Swal.fire({
      title: `Caja ${selected} cerrada`,
      text: 'Abre esta caja para registrar el movimiento de la operación.',
      icon: 'info',
      showCancelButton: true,
      confirmButtonText: `Abrir Caja ${selected}`,
      cancelButtonText: 'Cancelar',
      customClass: { container: 'swal-alert' },
    });
    if (!result.isConfirmed) return false;
    return router.createUrlTree([selected === 'MAYOR' ? '/caja/mayor' : '/caja/chica'], {
      queryParams: { startOpening: '1', cashbox_type: selected, returnUrl: state.url },
    });
  }

  // El guard puede ejecutarse de nuevo tras agregar el tipo de caja a la URL.
  // Si ya coincide, autoriza directamente para evitar una redirección circular.
  if (String(tree.queryParams['cashbox_type'] || '').toUpperCase() === selected) {
    return true;
  }

  tree.queryParams = { ...tree.queryParams, cashbox_type: selected };
  return tree;
};
