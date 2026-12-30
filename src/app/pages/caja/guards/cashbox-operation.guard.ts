import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';
import { CajaService } from '../services/caja.service';
import { ValidatorsService } from 'src/app/services/validators.service';

type CashboxType = 'CHICA' | 'MAYOR';

export const cashboxOperationGuard: CanActivateFn = async (_route, state) => {
  const validators = inject(ValidatorsService);
  const caja = inject(CajaService);
  const router = inject(Router);
  const operation = state.url.startsWith('/outputs') ? 'VENTAS' : 'COMPRAS';
  const isAdmin = validators.user()?.role === 'ADMINISTRADOR';
  const branch = Number(validators.id_sucursal());
  if (!Number.isSafeInteger(branch) || branch < 1) {
    await Swal.fire({ icon: 'info', title: 'Selecciona una sucursal', text: 'Elige la sucursal antes de comprobar la caja.' });
    return false;
  }
  const tree = router.parseUrl(state.url);
  const requested = String(tree.queryParams['cashbox_type'] || '').toUpperCase();
  if (requested === 'MAYOR' && !isAdmin) {
    await Swal.fire({ icon: 'warning', title: 'Sin permiso', text: 'Solo administradores pueden operar Caja Mayor.' });
    return false;
  }
  const types: CashboxType[] = requested === 'CHICA' || requested === 'MAYOR' ? [requested] : isAdmin ? ['CHICA', 'MAYOR'] : ['CHICA'];
  try {
    const contexts = await Promise.all(types.map(type => firstValueFrom(caja.getOperationContext(branch, operation, type))));
    let context = contexts.find(item => item.session);
    const openContexts = contexts.filter(item => item.session);
    if (openContexts.length > 1) {
      const choice = await Swal.fire({ title: '¿En qué caja registrarás la operación?', input: 'radio',
        inputOptions: Object.fromEntries(openContexts.map(item => [item.cashbox_type, `Caja ${item.cashbox_type} · ${item.session!.opened_by}`])),
        inputValidator: value => value ? undefined : 'Selecciona la caja.', showCancelButton: true, confirmButtonText: 'Continuar', cancelButtonText: 'Cancelar' });
      if (!choice.isConfirmed) return false;
      context = openContexts.find(item => item.cashbox_type === choice.value);
    }
    if (!context) {
      const allowed = contexts.filter(item => item.can_open);
      if (!allowed.length) {
        await Swal.fire({ icon: 'warning', title: 'Aún no se inició Caja', text: 'Solicita a un usuario con permiso de apertura que abra la caja de esta sucursal antes de registrar la operación.' });
        return false;
      }
      const choice = await Swal.fire({ icon: 'info', title: 'Aún no se inició Caja', text: '¿Quieres abrir una caja en tu sesión? Quedarás como responsable de su cierre.',
        ...(allowed.length > 1 ? { input: 'radio' as const, inputOptions: Object.fromEntries(allowed.map(item => [item.cashbox_type, `Caja ${item.cashbox_type}`])), inputValidator: (value: string) => value ? undefined : 'Selecciona el tipo de caja.' } : {}),
        showCancelButton: true, confirmButtonText: 'Abrir caja', cancelButtonText: 'Ahora no' });
      if (!choice.isConfirmed) return false;
      const type = allowed.length === 1 ? allowed[0].cashbox_type : choice.value;
      return router.createUrlTree([type === 'MAYOR' ? '/caja/mayor' : '/caja/chica'], { queryParams: { startOpening: '1', cashbox_type: type, returnUrl: state.url } });
    }
    const session = context.session!;
    if (session.is_overdue) {
      await Swal.fire({ icon: 'warning', title: 'Cierre de caja pendiente', text: `La Caja ${context.cashbox_type}, abierta por ${session.opened_by}, quedó pendiente de otro día. Su responsable debe realizar el arqueo y cerrarla antes de continuar.` });
      return false;
    }
    const key = `${branch}:${operation}:${session.id}`;
    if (!caja.acknowledgedOperationSessions.has(key)) {
      const choice = await Swal.fire({ icon: 'info', title: `Caja ${context.cashbox_type} abierta`,
        text: `Abierta por ${session.opened_by}. Los ingresos o egresos de esta operación se reflejarán en esa caja con tu nombre como usuario que realizó el registro. Solo quien abrió la caja podrá cerrarla.`,
        showCancelButton: true, confirmButtonText: 'Continuar en esta caja', cancelButtonText: 'Cancelar' });
      if (!choice.isConfirmed) return false;
      caja.acknowledgedOperationSessions.add(key);
    }
    if (requested === context.cashbox_type) return true;
    tree.queryParams = { ...tree.queryParams, cashbox_type: context.cashbox_type };
    return tree;
  } catch (error: any) {
    await Swal.fire({ icon: 'error', title: 'No se pudo comprobar la caja', text: error?.error?.errors?.[0]?.msg || 'Revisa la conexión y vuelve a intentar. No se habilitó el registro sin comprobar la caja.' });
    return false;
  }
};
