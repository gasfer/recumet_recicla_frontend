import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription, Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { AuthService } from 'src/app/auth/auth.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { userRolePresentation } from 'src/app/core/constants/user-role.constants';
import { DashboardService } from '../services/dashboard.service';
import { DashboardOverview } from '../interfaces/overview.interface';
import { History } from '../interfaces/history.interface';
import { DASHBOARD_PROFILES, HISTORY_DESTINATIONS, dashboardLinks } from './dashboard-presentation';

@Component({ selector: 'app-home', templateUrl: './home.component.html', styleUrls: ['./home.component.scss'] })
export class HomeComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly validators = inject(ValidatorsService);
  private readonly api = inject(DashboardService);
  private readonly router = inject(Router);
  readonly overview = signal<DashboardOverview | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly exportError = signal('');
  readonly exporting = signal(false);
  readonly canExport = computed(() => this.auth.getUser.role === 'ADMINISTRADOR' || (this.auth.getUser.assign_permission || []).some(permission => permission.status !== false && permission.reports === true));
  readonly showAllLinks = signal(false);
  readonly profile = computed(() => DASHBOARD_PROFILES[this.auth.getUser.role || ''] || DASHBOARD_PROFILES['OPERADOR']);
  readonly role = computed(() => userRolePresentation(this.auth.getUser.role));
  readonly links = computed(() => dashboardLinks(this.auth.getUser));
  readonly accessCount = computed(() => this.links().length);
  readonly visibleLinks = computed(() => this.showAllLinks() ? this.links() : this.links().slice(0, 8));
  readonly branches = signal<Array<{ id: number; name: string }>>([]);
  readonly financialFirst = computed(() => ['GERENTE_FINANCIERO', 'LIQUIDACION_CAJA'].includes(this.auth.getUser.role || ''));
  period: 'day' | 'month' = 'day';
  date = this.currentDate();
  month = this.date.slice(0, 7);
  get minimumDate(): string { return this.currentDate().slice(0, 4) + '-01-01'; }
  get maximumDate(): string { return this.currentDate(); }
  get minimumMonth(): string { return this.minimumDate.slice(0, 7); }
  get maximumMonth(): string { return this.maximumDate.slice(0, 7); }
  branch = '';
  search = '';
  page = 1;
  private request?: Subscription;
  private readonly subscriptions = new Subscription();
  private readonly searches = new Subject<string>();

  ngOnInit(): void {
    this.branch = this.validators.id_sucursal() ? String(this.validators.id_sucursal()) : '';
    this.subscriptions.add(this.searches.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => { this.page = 1; this.load(true); }));
    this.subscriptions.add(this.validators.reload_sucursal_storages$.subscribe(() => {
      this.branch = this.validators.id_sucursal() ? String(this.validators.id_sucursal()) : '';
      this.filtersChanged();
    }));
    this.load();
  }
  ngOnDestroy(): void { this.request?.unsubscribe(); this.subscriptions.unsubscribe(); this.searches.complete(); }
  load(preserveData = false): void {
    this.branch = this.validators.id_sucursal() ? String(this.validators.id_sucursal()) : '';
    this.request?.unsubscribe();
    this.loading.set(true); this.error.set('');
    if (!preserveData) this.overview.set(null);
    this.request = this.api.getOverview(this.month, this.branch, this.page, this.search.trim(), this.period, this.date).subscribe({
      next: response => {
        this.overview.set(response); this.branches.set(response.branches);
        this.loading.set(false);
      },
      error: response => { this.overview.set(null); this.loading.set(false); this.error.set(response.error?.errors?.[0]?.msg || 'No se pudo cargar el dashboard. Intenta nuevamente.'); },
    });
  }
  filtersChanged(): void {
    const valid = this.period === 'day'
      ? /^\d{4}-\d{2}-\d{2}$/.test(this.date) && this.date >= this.minimumDate && this.date <= this.maximumDate
        && !Number.isNaN(Date.parse(this.date)) && new Date(this.date).toISOString().slice(0, 10) === this.date
      : /^\d{4}-(0[1-9]|1[0-2])$/.test(this.month) && this.month >= this.minimumMonth && this.month <= this.maximumMonth;
    if (!valid) { this.request?.unsubscribe(); this.loading.set(false); this.error.set('Selecciona un día o mes transcurrido del año en curso.'); this.overview.set(null); return; }
    if (this.period === 'day') this.month = this.date.slice(0, 7);
    this.page = 1; this.load();
  }
  shiftPeriod(offset: number): void {
    if (this.period === 'month') {
      const [year, month] = this.month.split('-').map(Number);
      const next = new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
      if (next < this.minimumMonth || next > this.maximumMonth) return;
      this.month = next;
    } else {
      const next = new Date(Date.parse(this.date + 'T12:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
      if (next < this.minimumDate || next > this.maximumDate) return;
      this.date = next;
    }
    this.filtersChanged();
  }
  resetToday(): void { this.period = 'day'; this.date = this.currentDate(); this.filtersChanged(); }
  resetMonth(): void { this.period = 'month'; this.month = this.currentDate().slice(0, 7); this.filtersChanged(); }
  searchChanged(): void { this.searches.next(this.search); }
  changePage(offset: number): void { if (!this.loading()) { this.page += offset; this.load(true); } }
  get lastPage(): number { const value = this.overview()?.histories; return Math.max(1, Math.ceil((value?.total || 0) / (value?.perPage || 20))); }
  get scopeLabel(): string { return this.overview()?.scope === 'team' ? 'Actividad autorizada del equipo' : 'Mi actividad'; }
  get branchLabel(): string { return this.branch ? this.branches().find(branch => String(branch.id) === this.branch)?.name || 'Sucursal seleccionada' : 'Sucursales autorizadas'; }
  get monthLabel(): string { return new Intl.DateTimeFormat('es-BO', { ...(this.period === 'day' ? { day: 'numeric' as const } : {}), month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date((this.period === 'day' ? this.date : this.month + '-01') + 'T12:00:00Z')); }
  destination(history: History): string | null {
    const keys = HISTORY_DESTINATIONS[history.module] || [];
    return keys.map(key => this.links().find(link => link.key === key)?.path).find(Boolean) || null;
  }
  openHistory(history: History): void { const destination = this.destination(history); if (destination) this.router.navigate([destination]); }
  exportHistory(): void {
    if (this.exporting()) return;
    this.exporting.set(true); this.exportError.set('');
    const month = this.month;
    const filenamePeriod = this.period === 'day' ? this.date : month;
    this.subscriptions.add(this.api.exportHistory(month, this.branch, this.search.trim(), this.period, this.date).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url; anchor.download = `recumet-historial-${filenamePeriod}.csv`; anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.exporting.set(false);
      },
      error: () => { this.exporting.set(false); this.exportError.set('No se pudo exportar el historial. Revisa tus permisos e intenta nuevamente.'); },
    }));
  }
  moduleLabel(module: string): string { return this.overview()?.modules.find(row => row.module === module)?.label || module; }
  private currentDate(): string {
    const parts = new Intl.DateTimeFormat('en', { timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    return `${parts.find(part => part.type === 'year')!.value}-${parts.find(part => part.type === 'month')!.value}-${parts.find(part => part.type === 'day')!.value}`;
  }
}
