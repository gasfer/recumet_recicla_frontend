import { inject as injectBranding } from '@angular/core';
import { CompanyBrandingService } from 'src/app/services/company-branding.service';
import { Component, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ValidatorsService } from 'src/app/services/validators.service';
import { AuthService } from '../auth.service';
import { Router } from '@angular/router';
import Swal from 'sweetalert2';
import { Sucursal } from 'src/app/pages/managements/interfaces/sucursales.interface';
import { SucursalesService } from 'src/app/pages/managements/services/sucursales.service';
import { TransferReviewService } from 'src/app/services/transfer-review.service';
import { firstValueFrom, timeout } from 'rxjs';
import { CajaService } from 'src/app/pages/caja/services/caja.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit, OnDestroy {
  readonly branding = injectBranding(CompanyBrandingService);
  loadingMessage = signal('');
  slowLoading = signal(false);
  private slowLoadingTimer?: ReturnType<typeof setTimeout>;
  fb                = inject( FormBuilder );
  validatorsService = inject( ValidatorsService );
  authService       = inject( AuthService );
  router            = inject( Router );
  typeInputPassword = signal('password');
  loading           = signal(false);
  year              = signal(new Date().getFullYear()); 
  sucursales  = signal<Sucursal[]>([]);
  showWorkContext = signal(false);
  sucursalService   = inject(SucursalesService);
  transferReviewService = inject(TransferReviewService);
  cajaService = inject(CajaService);

  loginForm: FormGroup = this.fb.group({
    email: [localStorage.getItem('email') || '', [ Validators.required, Validators.pattern(this.validatorsService.emailPattern())]],
    password: ['', [ Validators.required]],
    remember: [localStorage.getItem('saveEmail') || false]
  });
  contextForm: FormGroup = this.fb.group({
    id_sucursal: [null, [Validators.required]],
    id_storage: [null, [Validators.required]]
  });

  ngOnInit(): void {
  }

  ngOnDestroy(): void {
    clearTimeout(this.slowLoadingTimer);
  }

  private startLoading(message: string): void {
    clearTimeout(this.slowLoadingTimer);
    this.loading.set(true);
    this.loadingMessage.set(message);
    this.slowLoading.set(false);
    this.slowLoadingTimer = setTimeout(() => this.slowLoading.set(true), 6000);
  }

  private finishLoading(): void {
    clearTimeout(this.slowLoadingTimer);
    this.loading.set(false);
    this.loadingMessage.set('');
    this.slowLoading.set(false);
  }
  
  login(): void {
    if (this.loading()) return;
    this.loginForm.markAllAsTouched();
    if (this.loginForm.invalid) return;
    this.submitLogin();
  }

  private submitLogin(sessionAction?: 'resume' | 'replace'): void {
    this.loading.set(true);
    this.authService.login({ ...this.loginForm.value, ...(sessionAction ? { session_action: sessionAction } : {}) })
      .pipe(timeout({ first: 20000 }))
      .subscribe({
      next: () => {
        if (this.loginForm.get('remember')?.value) {
          localStorage.setItem('email', this.loginForm.get('email')?.value);
          localStorage.setItem('saveEmail', this.loginForm.get('remember')?.value);
        } else {
          localStorage.removeItem('email');
          localStorage.removeItem('saveEmail');
        }
        this.getAllSucursales();
      },
      error: (err) => {
        this.loading.set(false);
        if (err?.status === 409 && err?.error?.session_conflict) {
          void this.resolveActiveSession(err.error.active_session);
          return;
        }
        const message = err?.name === 'TimeoutError'
          ? 'El servidor tardó demasiado en responder. Revisa tu conexión e intenta nuevamente.'
          : err?.error?.errors?.[0]?.msg;
        Swal.fire('Oops...!!', message || 'Ocurri\u00f3 un imprevisto | Revisa tu conexi\u00f3n a internet', message ? 'info' : 'warning');
      },
    });
  }

  private async resolveActiveSession(session?: { device_name?: string; id_sucursal?: number; started_at?: string }): Promise<void> {
    const detail = [session?.device_name, session?.id_sucursal ? `Sucursal ${session.id_sucursal}` : null]
      .filter(Boolean).join(' · ');
    const choice = await Swal.fire({
      icon: 'question',
      title: 'Ya tienes una sesi\u00f3n abierta',
      text: [detail, '¿Deseas continuar esta sesión o cerrar la anterior e ingresar?', 'Tu Caja abierta se conservará.'].filter(Boolean).join(' '),
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: 'Continuar sesi\u00f3n',
      denyButtonText: 'Cerrar sesión anterior',
      cancelButtonText: 'Cancelar',
      allowOutsideClick: false,
      customClass: { container: 'swal-alert' },
    });
    if (choice.isConfirmed) this.submitLogin('resume');
    else if (choice.isDenied) this.submitLogin('replace');
  }

  updateTypeInputPassword() {
    if(this.typeInputPassword() === 'password'){
      this.typeInputPassword.set('text');
    } else {
      this.typeInputPassword.set('password');
    }
  }

  getAllSucursales() {
      this.startLoading('Cargando sucursales y almacenes…');
      this.sucursalService.getAllAndSearch(1,100,true).pipe(timeout({ first: 20000 })).subscribe({
        next: (resp) => {
          try {
          const availableBranches = resp?.sucursales?.data;
          if (!Array.isArray(availableBranches)) throw new Error('Invalid branch response');
          this.sucursales.set(availableBranches);
          if (this.authService.getUser.role !== 'ADMINISTRADOR') {
            const assignedBranches = this.authService.getUser?.assign_sucursales || [];
            this.sucursales.set(this.sucursales().filter((sucursal: Sucursal) =>
              assignedBranches.some(assignment => Number(sucursal.id) === Number(assignment.id_sucursal))
            ));
          }
          this.sucursales.set(this.sucursales().filter((sucursal: Sucursal) =>
            (sucursal.storage || []).some(storage => storage.status)
          ));
          const sucursales = this.sucursales();
          if (!sucursales.length) {
            this.finishLoading();
            void Swal.fire({
              title: 'No hay una sucursal disponible',
              text: 'Tu usuario necesita una sucursal asignada con un almacén activo. Solicita la habilitación a Administración.',
              icon: 'warning',
              confirmButtonText: 'Volver al login',
              allowOutsideClick: false,
            }).then(() => this.authService.logout());
            return;
          }
          const idSucursalOld = Number(localStorage.getItem('id_sucursal'));
          const idStorageOld = Number(localStorage.getItem('id_storage'));
          const initialSucursal = sucursales.find(s => s.id === idSucursalOld) || sucursales[0];
          const initialStorages = this.getStorages(initialSucursal?.id);
          if (!initialStorages.length) throw new Error('No active storage for branch');
          const idStorage = initialStorages.some(storage => storage.id === idStorageOld)
            ? idStorageOld
            : initialStorages[0]?.id ?? null;
          this.contextForm.patchValue({ id_sucursal: initialSucursal.id, id_storage: idStorage });
          this.showWorkContext.set(true);
          this.finishLoading();
          } catch {
            this.handleBranchLoadFailure('No se pudo preparar una sucursal y un almacén para el ingreso.');
          }
        },
        error: (error) => {
          this.handleBranchLoadFailure(error?.name === 'TimeoutError'
            ? 'La carga de sucursales y almacenes superó el tiempo de espera.'
            : 'El usuario se autenticó, pero no se pudieron cargar sus sucursales y almacenes.');
        },
      });
    }

  private handleBranchLoadFailure(message: string): void {
    this.finishLoading();
    void Swal.fire({
      title: 'No se pudo completar el ingreso',
      text: `${message} Puedes reintentar sin volver a ingresar tu contraseña.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Reintentar carga',
      cancelButtonText: 'Cerrar sesión',
      allowOutsideClick: false,
    }).then(result => {
      if (result.isConfirmed) this.getAllSucursales();
      else if (result.dismiss === Swal.DismissReason.cancel) this.authService.logout();
    });
  }

  getStorages(idSucursal?: number) {
    return [...(this.sucursales().find(sucursal => sucursal.id === idSucursal)?.storage || [])]
      .filter(storage => storage.status)
      .sort((first, second) => first.name.localeCompare(second.name));
  }

  onSucursalChange() {
    const storages = this.getStorages(Number(this.contextForm.get('id_sucursal')?.value));
    this.contextForm.patchValue({ id_storage: storages[0]?.id ?? null });
  }

  async confirmWorkContext() {
    if (this.loading()) return;
    this.contextForm.markAllAsTouched();
    if (this.contextForm.invalid) return;
    const { id_sucursal, id_storage } = this.contextForm.value;
    if (!this.validatorsService.setWorkContext(this.sucursales(), id_sucursal, id_storage)) return;
    this.startLoading('Preparando tu espacio de trabajo…');
    this.showWorkContext.set(false);
    try {
      await firstValueFrom(this.authService.updateSessionContext(Number(id_sucursal)).pipe(timeout({ first: 8000 })));
      this.validatorsService.reload_sucursal_storages$.next(true);
      this.transferReviewService.beginSession();
      const openedSessions = await this.findOpenCashboxSessions(Number(id_sucursal));
      const overdueSession = openedSessions.find(session => session.is_overdue);
      let destination = '/';

      if (overdueSession) {
        await Swal.fire({
          icon: 'warning',
          title: 'Tienes un cierre de Caja pendiente',
          text: `La Caja ${overdueSession.cashbox_type} de esta sucursal sigue abierta desde ${this.formatOpenedDay(overdueSession.opened_day)}. Debes realizar el arqueo y cerrarla antes de comenzar a operar.`,
          confirmButtonText: 'Ir a cerrar Caja',
          allowOutsideClick: false,
          allowEscapeKey: false,
          customClass: { container: 'swal-alert' },
        });
        destination = overdueSession.cashbox_type === 'MAYOR' ? '/caja/mayor' : '/caja/chica';
      } else if (openedSessions.length) {
        const details = openedSessions.map(session =>
          `Caja ${session.cashbox_type}: abierta el ${this.formatOpenedDay(session.opened_day)}`
        ).join('<br>');
        const choice = await Swal.fire({
          icon: 'info',
          title: 'Tienes una Caja abierta',
          html: `${details}<br><br>¿Deseas revisar tus saldos y movimientos?`,
          confirmButtonText: 'Ir a mi Caja',
          denyButtonText: 'Continuar al sistema',
          showDenyButton: true,
          allowOutsideClick: false,
          customClass: { container: 'swal-alert' },
        });
        if (choice.isConfirmed) destination = openedSessions[0].cashbox_type === 'MAYOR' ? '/caja/mayor' : '/caja/chica';
      }

      const entered = await this.router.navigateByUrl(destination);
      if (!entered) {
        this.finishLoading();
        this.showWorkContext.set(true);
        await Swal.fire('No se pudo completar el ingreso', 'Vuelve a intentar con la sucursal y el almacén seleccionados.', 'warning');
        return;
      }
      // Las alertas operativas se consultan después de completar el ingreso.
      this.transferReviewService.checkCurrentContext(true).subscribe({ error: () => {} });
    } catch {
      this.finishLoading();
      this.showWorkContext.set(true);
      await Swal.fire('No se pudo cargar el sistema', 'Revisa tu conexión y vuelve a intentar.', 'warning');
    } finally {
      this.finishLoading();
    }
  }

  private async findOpenCashboxSessions(branchId: number): Promise<Array<{ cashbox_type: 'CHICA' | 'MAYOR'; is_overdue: boolean; opened_day: string }>> {
    const types = this.availableCashboxTypes();
    if (!types.length || !this.cajaService) return [];
    const responses = await Promise.all(types.map(type =>
      this.cajaService.getCajaAccounts(branchId, type).pipe(timeout({ first: 8000 })).toPromise().catch(() => null)
    ));
    return responses.flatMap((response, index) => response?.session_state === 'OPEN' && response.session
      ? [{ cashbox_type: types[index], is_overdue: response.session.is_overdue, opened_day: response.session.opened_day }]
      : []);
  }

  private availableCashboxTypes(): Array<'CHICA' | 'MAYOR'> {
    const user = this.authService?.getUser;
    if (!user) return [];
    const modules = (user.assign_permission || [])
      .filter(permission => permission.status !== false && permission.create === true)
      .map(permission => String(permission.module || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, ''));
    const types: Array<'CHICA' | 'MAYOR'> = [];
    if (user.role === 'LIQUIDACION_CAJA' || modules.some(module => ['CAJA', 'CAJACHICA'].includes(module))) types.push('CHICA');
    if (modules.includes('CAJAMAYOR')) types.push('MAYOR');
    return types;
  }

  private formatOpenedDay(day?: string): string {
    return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day.split('-').reverse().join('-') : 'un día anterior';
  }

  cancelWorkContext() {
    this.showWorkContext.set(false);
    this.authService.logout();
  }
}
