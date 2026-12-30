import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { ValidatorsService } from 'src/app/services/validators.service';
import { CajaService } from '../services/caja.service';
import { cashboxAccessGuard } from './cashbox-access.guard';
import { cashboxOperationGuard } from './cashbox-operation.guard';
import { ModalOpenCloseEditAperturaCajaComponent } from '../adm-caja/components/modal-open-close-edit-apertura-caja/modal-open-close-edit-apertura-caja.component';

describe('Caja: permisos, contexto y arqueo por cuenta', () => {
  let role: string;
  let api: any;
  beforeEach(() => {
    role = 'ADMINISTRADOR';
    api = { cashboxType: 'CHICA', acknowledgedOperationSessions: new Set(), getOperationContext: jasmine.createSpy().and.returnValue(of({ can_open: true, cashbox_type: 'CHICA', session: null })) };
    TestBed.configureTestingModule({ providers: [provideRouter([]), FormBuilder,
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
      { provide: CajaService, useValue: api },
      { provide: ValidatorsService, useValue: { id_sucursal: () => 7, user: () => ({ id: 2, role }), withPermission: () => true } },
    ] });
  });

  it('administrador puede abrir ambos tipos; cajera sólo CHICA aunque tenga permiso MAYOR', () => {
    const component = TestBed.runInInjectionContext(() => new ModalOpenCloseEditAperturaCajaComponent());
    expect(component.allowedOpenCashboxTypes).toEqual(['CHICA', 'MAYOR']);
    role = 'LIQUIDACION_CAJA';
    expect(component.allowedOpenCashboxTypes).toEqual(['CHICA']);
    const result = TestBed.runInInjectionContext(() => cashboxAccessGuard({ data: { cashboxType: 'MAYOR' } } as any, {} as any));
    expect(TestBed.inject(Router).serializeUrl(result as any)).toBe('/dashboard/home');
  });

  it('arqueo calcula diferencias sin sumar BOB con USD', () => {
    const component = TestBed.runInInjectionContext(() => new ModalOpenCloseEditAperturaCajaComponent());
    component.accounts = [
      { id_cuenta: 1, currency: 'BOB', opening_amount: 100, inflows: 20, outflows: 10, expected_amount: 110 },
      { id_cuenta: 2, currency: 'USD', opening_amount: 30, inflows: 0, outflows: 5, expected_amount: 25 },
    ] as any;
    component.accountAmounts = { 1: 110, 2: 24 };
    expect(component.hasCloseDifference()).toBeTrue();
    expect(component.closeTotalsByCurrency.map(row => [row.currency, row.expected, row.difference])).toEqual([['BOB', 110, 0], ['USD', 25, -1]]);
  });

  it('apertura contextual conserva sucursal y URL del formulario comercial', async () => {
    role = 'LIQUIDACION_CAJA';
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    const result = await TestBed.runInInjectionContext(() => cashboxOperationGuard({} as any, { url: '/inputs/new?draft=123' } as any));
    const tree = result as any;
    expect(tree.queryParams.returnUrl).toBe('/inputs/new?draft=123');
    expect(tree.queryParams.startOpening).toBe('1');
    expect(tree.queryParams.cashbox_type).toBe('CHICA');
    expect(api.getOperationContext).toHaveBeenCalledWith(7, 'COMPRAS', 'CHICA');
  });

  it('una sesión compartida abierta permite continuar sin reabrir ni perder parámetros', async () => {
    role = 'LIQUIDACION_CAJA';
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    api.getOperationContext.and.returnValue(of({ cashbox_type: 'CHICA', can_open: true, session: { id: 45, is_owner: false, opened_by: 'Cajera de ensayo' } }));
    const result = await TestBed.runInInjectionContext(() => cashboxOperationGuard({} as any, { url: '/inputs/new?draft=123&cashbox_type=CHICA' } as any));
    expect(result).toBeTrue();
  });

  it('advierte quién abrió la caja y conserva el actor al entrar con usuario balanza', async () => {
    role = 'OPERADOR_BALANZA';
    api.getOperationContext.and.returnValue(of({ cashbox_type: 'CHICA', can_open: false, session: { id: 533, opened_by: 'Responsable 533', is_owner: false } }));
    const warning = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    const result = await TestBed.runInInjectionContext(() => cashboxOperationGuard({} as any, { url: '/inputs/new?cashbox_type=CHICA' } as any));
    expect(result).toBeTrue();
    expect(warning.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ text: jasmine.stringMatching(/Responsable 533.*tu nombre/) }));
  });

  it('duplicidad o error de consulta bloquea la entrada sin ofrecer abrir otra caja', async () => {
    role = 'OPERADOR_BALANZA';
    api.getOperationContext.and.returnValue(throwError(() => ({ error: { code: 'CASHBOX_MULTIPLE_OPEN_SESSIONS', errors: [{ msg: 'Cajas 533 y 534 duplicadas' }] } })));
    const alert = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    const result = await TestBed.runInInjectionContext(() => cashboxOperationGuard({} as any, { url: '/inputs/new' } as any));
    expect(result).toBeFalse();expect(alert.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ text: 'Cajas 533 y 534 duplicadas' }));
  });

  it('sin caja y sin permiso de apertura pide a un autorizado iniciarla', async () => {
    role = 'OPERADOR_BALANZA';api.getOperationContext.and.returnValue(of({ cashbox_type: 'CHICA', can_open: false, session: null }));
    const alert = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    const result = await TestBed.runInInjectionContext(() => cashboxOperationGuard({} as any, { url: '/inputs/new' } as any));
    expect(result).toBeFalse();expect(alert.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ title: 'Aún no se inició Caja' }));
  });
});
