import { Component, OnInit, computed, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from 'src/app/auth/auth.service';
import { User, AssignPermission } from 'src/app/auth/auth.interface';
import { PERMISSION_MODULE_LABELS, permissionModuleLabel } from 'src/app/core/constants/permission-presentation.constants';
import Swal from 'sweetalert2';
import { userRolePresentation } from 'src/app/core/constants/user-role.constants';
import { NotificationsService, AppNotification } from 'src/app/services/notifications.service';
import { Router } from '@angular/router';

export interface ReadonlyPermissionGroup {
  name: string;
  icon: string;
  permissions: AssignPermission[];
}

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss']
})
export class ProfileComponent implements OnInit {
  readonly rolePresentation = userRolePresentation;
  activeTab = signal<'general' | 'security' | 'assignments' | 'sessions' | 'notifications'>('assignments');
  loading = signal(false);
  savingProfile = signal(false);
  savingPassword = signal(false);
  activeSessions = signal<any[]>([]);
  loadingSessions = signal(false);
  notificationHistory = signal<AppNotification[]>([]);
  loadingNotificationHistory = signal(false);
  notificationQuery = signal('');
  notificationStatus = signal('');
  notificationPage = signal(1);
  notificationTotal = signal(0);
  readonly notificationPageSize = 8;

  user = signal<User | undefined>(undefined);
  readonly permissionSearch = signal('');
  readonly permissionActions = [
    { key: 'view', label: 'Ver' }, { key: 'create', label: 'Crear' },
    { key: 'update', label: 'Modificar' }, { key: 'delete', label: 'Eliminar' },
    { key: 'reports', label: 'Reportes' },
  ] as const;
  readonly permissionGroups = computed(() => this.getActivePermissionGroups(this.user()));
  readonly permissionCount = computed(() => this.permissionGroups().reduce((total, group) => total + group.permissions.length, 0));
  readonly filteredPermissionGroups = computed(() => {
    const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const search = normalize(this.permissionSearch().trim());
    return this.permissionGroups().map(group => ({ ...group, permissions: group.permissions.filter(permission =>
      normalize(group.name + ' ' + this.permissionLabel(permission.module)).includes(search)) })).filter(group => group.permissions.length > 0);
  });

  profileForm!: FormGroup;
  passwordForm!: FormGroup;

  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  defaultAvatar = 'assets/img/not-user.jpg';

  constructor(
    public authService: AuthService,
    private fb: FormBuilder,
    public notificationsService: NotificationsService,
    private router: Router
  ) {
    this.initForms();
  }

  ngOnInit(): void {
    this.loadProfile();
  }

  private initForms(): void {
    this.profileForm = this.fb.group({
      cellphone: ['', [Validators.pattern('^[0-9]{7,10}$')]],
      photo: ['']
    });

    this.passwordForm = this.fb.group({
      current_password: ['', [Validators.required]],
      new_password: ['', [Validators.required, Validators.minLength(6)]],
      confirm_password: ['', [Validators.required]]
    }, {
      validators: this.passwordMatchValidator
    });
  }

  private passwordMatchValidator(form: FormGroup) {
    const newPass = form.get('new_password')?.value;
    const confirmPass = form.get('confirm_password')?.value;
    if (newPass && confirmPass && newPass !== confirmPass) {
      form.get('confirm_password')?.setErrors({ mismatch: true });
    } else if (form.get('confirm_password')?.hasError('mismatch')) {
      form.get('confirm_password')?.setErrors(null);
    }
    return null;
  }

  loadProfile(): void {
    this.loading.set(true);
    this.authService.getProfile().subscribe({
      next: (resp) => {
        this.loading.set(false);
        if (resp?.ok && resp.user) {
          this.user.set(resp.user);
          if (['ADMINISTRADOR', 'DESARROLLADOR'].includes(resp.user.role)) this.loadActiveSessions();
          this.profileForm.patchValue({
            cellphone: resp.user.cellphone || '',
            photo: resp.user.photo || ''
          });
        }
      },
      error: () => {
        this.loading.set(false);
        const currentUser = this.authService.getUser;
        if (currentUser?.id) {
          this.user.set(currentUser as User);
          this.profileForm.patchValue({
            cellphone: currentUser.cellphone || '',
            photo: currentUser.photo || ''
          });
        }
      }
    });
  }

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    if (target) {
      target.src = this.defaultAvatar;
    }
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.savingProfile.set(true);
    const { cellphone, photo } = this.profileForm.value;

    this.authService.updateProfile({
      cellphone: cellphone ? Number(cellphone) : undefined,
      photo: photo ? photo.trim() : ''
    }).subscribe({
      next: (resp) => {
        this.savingProfile.set(false);
        if (resp?.ok) {
          this.user.set(resp.user);
          Swal.fire({
            title: '¡Perfil Actualizado!',
            text: resp.msg || 'Los datos de contacto y foto han sido guardados.',
            icon: 'success',
            confirmButtonColor: 'var(--color-primary)'
          });
        }
      },
      error: (err) => {
        this.savingProfile.set(false);
        const errorMsg = err?.error?.errors?.[0]?.msg || 'No se pudo actualizar el perfil.';
        Swal.fire({
          title: 'Error',
          text: errorMsg,
          icon: 'error',
          confirmButtonColor: '#f46a6a'
        });
      }
    });
  }

  savePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.savingPassword.set(true);
    const { current_password, new_password, confirm_password } = this.passwordForm.value;

    this.authService.changePassword({
      current_password,
      new_password,
      confirm_password
    }).subscribe({
      next: (resp) => {
        this.savingPassword.set(false);
        if (resp?.ok) {
          this.passwordForm.reset();
          Swal.fire({
            title: '¡Contraseña Actualizada!',
            text: resp.msg || 'Tu contraseña ha sido modificada con éxito.',
            icon: 'success',
            confirmButtonColor: 'var(--color-primary)'
          });
        }
      },
      error: (err) => {
        this.savingPassword.set(false);
        const errorMsg = err?.error?.errors?.[0]?.msg || 'La contraseña actual no es correcta.';
        Swal.fire({
          title: 'Error de Validación',
          text: errorMsg,
          icon: 'error',
          confirmButtonColor: '#f46a6a'
        });
      }
    });
  }

  loadActiveSessions(): void {
    this.loadingSessions.set(true);
    this.authService.getActiveSessions().subscribe({
      next: response => { this.activeSessions.set(response?.sessions || []); this.loadingSessions.set(false); },
      error: () => this.loadingSessions.set(false),
    });
  }

  loadNotificationHistory(page: number = 1): void {
    this.loadingNotificationHistory.set(true);
    this.notificationPage.set(page);
    this.notificationsService.getNotificationsHistory(
      page,
      this.notificationPageSize,
      this.notificationQuery().trim(),
      '',
      this.notificationStatus(),
      ''
    ).subscribe({
      next: response => {
        this.notificationHistory.set(response?.ok ? response.notifications?.data || [] : []);
        this.notificationTotal.set(response?.ok ? response.notifications?.total || 0 : 0);
        this.loadingNotificationHistory.set(false);
      },
      error: () => {
        this.notificationHistory.set([]);
        this.notificationTotal.set(0);
        this.loadingNotificationHistory.set(false);
        Swal.fire('No se pudo cargar', 'No fue posible consultar tu historial de notificaciones. Intenta nuevamente.', 'error');
      }
    });
  }

  markProfileNotificationRead(item: AppNotification): void {
    if (item.is_read) return;
    this.notificationsService.markAsRead([item.id]).subscribe({
      next: () => {
        item.is_read = true;
        this.notificationHistory.set([...this.notificationHistory()]);
      },
      error: () => Swal.fire('No se pudo actualizar', 'La notificación sigue pendiente de lectura.', 'error')
    });
  }

  openProfileNotification(item: AppNotification): void {
    this.markProfileNotificationRead(item);
    const destination = this.notificationsService.getNotificationDestination(item);
    if (destination) this.router.navigate([destination.path], { queryParams: destination.queryParams });
  }

  notificationPageCount(): number {
    return Math.max(1, Math.ceil(this.notificationTotal() / this.notificationPageSize));
  }

  async revokeActiveSession(session: any): Promise<void> {
    const result = await Swal.fire({
      title: 'Cerrar sesi\u00f3n remota',
      text: `Se cerrar\u00e1 la sesi\u00f3n de ${session.user?.full_names || 'este usuario'} en ${session.device_name || 'el equipo registrado'}.`,
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Cerrar sesi\u00f3n', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc3545',
    });
    if (!result.isConfirmed) return;
    this.authService.revokeSession(session.id).subscribe({
      next: () => { this.loadActiveSessions(); Swal.fire('Sesi\u00f3n cerrada', 'El acceso del equipo fue revocado.', 'success'); },
      error: error => Swal.fire('No se pudo cerrar', error?.error?.errors?.[0]?.msg || 'Intenta nuevamente.', 'error'),
    });
  }

  permissionLabel(module: string): string {
    return permissionModuleLabel(module);
  }

  getActivePermissionGroups(user?: User): ReadonlyPermissionGroup[] {
    if (!user) return [];
    const assigned = user.assign_permission || [];
    const permissions: AssignPermission[] = user.role === 'ADMINISTRADOR'
      ? [...new Set([...Object.keys(PERMISSION_MODULE_LABELS), ...assigned.map(permission => permission.module)])].map((module, index) => ({
        id: -(index + 1), module, status: true, view: true, create: true, update: true, delete: true, reports: true,
      })) : assigned;
    const activePerms = permissions.filter(p => p.status !== false && (p.view === true || p.create === true || p.update === true || p.delete === true || p.reports === true));
    if (activePerms.length === 0) return [];

    const groupDefinitions = [
      {
        name: 'COMERCIAL',
        icon: 'fa-briefcase',
        modules: ['PROVEEDORES', 'RECOJO', 'CERTIFICAR', 'CUENTAS PROVEEDOR', 'COMPRAS PROVEEDOR', 'REPORTE COMERCIAL']
      },
      {
        name: 'ENTRADAS',
        icon: 'fa-arrow-down-to-line',
        modules: ['LISTA PROVEEDORES', 'REPORTE MERMAS RECEPCION', 'COMPRAS', 'CONSULTAR COMPRAS', 'REPORTE COMPRAS', 'CLASIFICADOS', 'CONSULTAR CLASIFICADOS']
      },
      {
        name: 'BALANZA',
        icon: 'fa-scale-balanced',
        modules: ['REGISTRAR PESAJE CAMIONERA', 'CONSULTAR PESAJES CAMIONERA', 'REGISTRAR PESAJE MANUAL', 'CONSULTAR PESAJES MANUALES', 'REGISTRAR SERVICIO', 'CONSULTAR SERVICIOS', 'REGISTRAR TRANSPORTISTA', 'CONSULTAR TRANSPORTISTAS', 'REGISTRAR CAMION', 'CONSULTAR CAMIONES']
      },
      {
        name: 'SALIDAS',
        icon: 'fa-arrow-up-from-line',
        modules: ['CLIENTES', 'VENTAS', 'CONSULTAR VENTAS', 'REPORTE VENTAS', 'DESPACHOS', 'TRASLADOS', 'CONSULTAR TRASLADOS', 'RECEPCIONES', 'TRANSFER_REVIEW']
      },
      {
        name: 'ADMINISTRACIÓN DE CAJA',
        icon: 'fa-cash-register',
        modules: ['CAJA_MAYOR', 'CAJA_CHICA', 'CAJA CHICA', 'CAJA', 'CONSULTAR CAJA', 'GASTOS', 'PERSONAL GASTOS', 'CUENTAS POR PAGAR', 'CUENTAS POR COBRAR', 'REPORTE FINANZAS']
      },
      {
        name: 'INVENTARIO',
        icon: 'fa-boxes-stacked',
        modules: ['MANUAL_KARDEX', 'KARDEX-FIS', 'KARDEX-PT', 'KARDEX-AR', 'KARDEX-ALL', 'KARDEX-ALL-FILTRO', 'STOCK_RECONCILIATION', 'REPORTE KARDEX', 'INSUMOS', 'AF MAQUINARIA', 'AF VEHICULOS', 'AF MUEBLES']
      },
      {
        name: 'ADMINISTRACIÓN',
        icon: 'fa-gear',
        modules: ['UND MEDIDA', 'BALANZAS', 'CATEGORIAS', 'PRODUCTOS', 'USUARIOS', 'EMPRESA', 'SUCURSALES', 'ALMACENES', 'COMP. TRASPORTE']
      },
      {
        name: 'REPORTES',
        icon: 'fa-chart-column',
        modules: ['REPORTE GERENCIA', 'REPORTE CONTABILIDAD']
      }
    ];

    const result: ReadonlyPermissionGroup[] = [];
    const assignedModuleSet = new Set<string>();

    for (const group of groupDefinitions) {
      const matched = activePerms.filter(p => group.modules.includes(p.module));
      if (matched.length > 0) {
        matched.forEach(p => assignedModuleSet.add(p.module));
        result.push({
          name: group.name,
          icon: group.icon,
          permissions: matched
        });
      }
    }

    const remaining = activePerms.filter(p => !assignedModuleSet.has(p.module));
    if (remaining.length > 0) {
      result.push({
        name: 'OTROS MÓDULOS',
        icon: 'fa-shield-halved',
        permissions: remaining
      });
    }

    return result;
  }
}
