import { signal } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { of } from 'rxjs';
import Swal from 'sweetalert2';
import { LoginComponent } from './login.component';

describe('Login work context transition', () => {
  const createComponent = () => {
    const component = Object.create(LoginComponent.prototype) as LoginComponent;
    component.loading = signal(false);
    component.loadingMessage = signal('');
    component.slowLoading = signal(false);
    component.showWorkContext = signal(true);
    component.sucursales = signal([]);
    component.contextForm = new FormGroup({ id_sucursal: new FormControl(1), id_storage: new FormControl(2) });
    component.validatorsService = { setWorkContext: () => true, reload_sucursal_storages$: { next: () => {} } } as any;
    component.transferReviewService = { beginSession: () => {}, checkCurrentContext: jasmine.createSpy().and.returnValue(of([])) } as any;
    return component;
  };

  it('keeps loading until navigation completes and ignores duplicate confirmations', async () => {
    const component = createComponent();
    let resolveNavigation!: (value: boolean) => void;
    const navigate = jasmine.createSpy().and.returnValue(new Promise<boolean>(resolve => resolveNavigation = resolve));
    component.router = { navigateByUrl: navigate } as any;
    const entering = component.confirmWorkContext();
    expect(component.loading()).toBeTrue();
    expect(component.loadingMessage()).toContain('Preparando');
    expect(component.transferReviewService.checkCurrentContext).not.toHaveBeenCalled();
    await component.confirmWorkContext();
    expect(navigate).toHaveBeenCalledTimes(1);
    resolveNavigation(true);
    await entering;
    expect(component.loading()).toBeFalse();
    expect(component.loadingMessage()).toBe('');
    expect(component.transferReviewService.checkCurrentContext).toHaveBeenCalled();
  });

  it('removes the overlay and restores the selector when navigation fails', async () => {
    const component = createComponent();
    component.router = { navigateByUrl: () => Promise.reject(new Error('Navigation failed')) } as any;
    spyOn(Swal, 'fire').and.callFake(() => {
      expect(component.loadingMessage()).toBe('');
      return Promise.resolve({ isConfirmed: true } as any);
    });
    await component.confirmWorkContext();
    expect(component.showWorkContext()).toBeTrue();
    expect(component.loading()).toBeFalse();
  });

  it('clears the loading overlay when the branch response is malformed', async () => {
    const component = createComponent();
    component.loadingMessage = signal('');
    component.slowLoading = signal(false);
    component.sucursalService = { getAllAndSearch: () => of({} as any) } as any;
    const logout = jasmine.createSpy();
    component.authService = { logout } as any;
    spyOn(Swal, 'fire').and.returnValue(Promise.resolve({
      isConfirmed: false,
      dismiss: Swal.DismissReason.cancel,
    } as any));

    component.getAllSucursales();
    await Promise.resolve();

    expect(component.loading()).toBeFalse();
    expect(component.loadingMessage()).toBe('');
    expect(Swal.fire).toHaveBeenCalled();
    expect(logout).toHaveBeenCalled();
  });

  it('does not check open cashboxes for users without cashier role or active create permission', () => {
    const component = createComponent();
    const availableCashboxTypes = (role: string, assign_permission: any[] = []) => {
      component.authService = { getUser: { role, assign_permission } } as any;
      return (component as any).availableCashboxTypes();
    };

    expect(availableCashboxTypes('OPERADOR')).toEqual([]);
    expect(availableCashboxTypes('ADMINISTRADOR')).toEqual([]);
    expect(availableCashboxTypes('OPERADOR', [{ module: 'CAJA', view: true, create: false, status: true }])).toEqual([]);
    expect(availableCashboxTypes('OPERADOR', [{ module: 'CAJA', view: true, create: true, status: false }])).toEqual([]);
  });

  it('checks only the cashboxes available to cashiers and enabled cash permissions', () => {
    const component = createComponent();
    const availableCashboxTypes = (role: string, assign_permission: any[] = []) => {
      component.authService = { getUser: { role, assign_permission } } as any;
      return (component as any).availableCashboxTypes();
    };

    expect(availableCashboxTypes('LIQUIDACION_CAJA')).toEqual(['CHICA']);
    expect(availableCashboxTypes('OPERADOR', [{ module: 'CAJA', create: true, status: true }])).toEqual(['CHICA']);
    expect(availableCashboxTypes('OPERADOR', [{ module: 'CAJA_MAYOR', create: true, status: true }])).toEqual(['MAYOR']);
  });

  it('does not call the cashbox API for a regular user', async () => {
    const component = createComponent();
    const getCajaAccounts = jasmine.createSpy().and.resolveTo({ session_state: 'OPEN' });
    component.authService = { getUser: { role: 'OPERADOR', assign_permission: [] } } as any;
    component.cajaService = { getCajaAccounts } as any;

    const sessions = await (component as any).findOpenCashboxSessions(1);

    expect(sessions).toEqual([]);
    expect(getCajaAccounts).not.toHaveBeenCalled();
  });
});
