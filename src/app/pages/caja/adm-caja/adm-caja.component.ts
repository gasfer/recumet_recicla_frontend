import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { DecimalPipe } from '@angular/common';
import {  Component, OnInit, OnDestroy, inject, signal  } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { MenuItem } from 'primeng/api';
import { ColsTable, SearchFor } from 'src/app/core/components/interfaces/OptionsTable.interface';
import { ValidatorsService } from 'src/app/services/validators.service';
import { ActivatedRoute } from '@angular/router';
import { CurrencyMovementSummary, Detail, ExpenseSummaryRow, GetAllTotalesMovements } from '../interfaces/adm-caja.interface';
import { CajaAccountSummary, CajaCurrencySummary, CajaService } from '../services/caja.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-adm-caja',
  templateUrl: './adm-caja.component.html',
  styleUrls: ['./adm-caja.component.css']
})
export class AdmCajaComponent implements OnInit, OnDestroy {
  readonly decimalFormat = inject(DecimalFormatService);

  // ── Servicios ────────────────────────────────────────────
  validatorsService = inject(ValidatorsService);
  private route = inject(ActivatedRoute);
  cajaService       = inject(CajaService);
  private fb        = inject(FormBuilder);
  pipeNumber        = new DecimalPipe('en-US');

  // ── Estado ───────────────────────────────────────────────
  loading       = signal(false);
  sessionChecking = signal(true);
  sessionCheckError = signal(false);
  cashboxType: 'CHICA' | 'MAYOR' = 'CHICA';
  date          = signal(new Date());
  decimalLength = this.decimalFormat.moneyDecimals;
  decimal       = signal(`1.${this.decimalLength()}-${this.decimalLength()}`);

  // ── Datos ────────────────────────────────────────────────
  totalMovements = signal<GetAllTotalesMovements | undefined>(undefined);
  movementsTable = signal<{ data: Detail[] } | undefined>(undefined);
  ingresos       = signal<Detail[] | undefined>(undefined);
  gastos         = signal<Detail[] | undefined>(undefined);
  accountSummary = signal<CajaAccountSummary[]>([]);
  currencyTotals = signal<CajaCurrencySummary[]>([]);
  currencyCodes = signal<string[]>(['BOB']);
  selectedCurrency = signal('BOB');
  activeSession = signal<{id:number; id_user:number; is_owner:boolean; date_apertura:string; opened_by:string | null; is_overdue:boolean; opened_day:string} | null>(null);
  branchOpenSession = signal<{id:number; id_user:number; is_owner:boolean; date_apertura:string; opened_by:string | null; cashbox_type:string; is_overdue:boolean; opened_day:string} | null>(null);
  readonly duplicateSessionConflict = signal(false);
  showAccountDialog = signal(false);
  accountError = signal<string | null>(null);
  accountCodeMode: 'auto' | 'manual' = 'auto';
  private accountCodeSuffix = this.createAccountCodeSuffix();
  private autoOpeningStarted = false;
  accountForm = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(80)]],
    name: ['', [Validators.required, Validators.maxLength(160)]],
    type: ['CASH' as 'CASH'|'BANK'|'QR', Validators.required],
    currency: ['BOB', [Validators.required, Validators.pattern(/^(BOB|USD)$/)]],
    id_bank: [null as number | null],
    account_reference: ['', Validators.maxLength(160)],
  });

  rows  = signal(50);
  page  = signal(1);
  type  = signal('');
  query = signal('');

  // ── Toggle gráfica ───────────────────────────────────────
  chartMode: 'efectivo' | 'banco' = 'efectivo';
  animating = false;

  // ── Chart data ───────────────────────────────────────────
  dataEfectivo: any = { labels: [], datasets: [] };
  dataBanco:    any = { labels: [], datasets: [] };

  chartOptions = {
    cutout: '72%',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx: any) =>
            ` ${ctx.label}: ${this.selectedCurrency()} ${this.decimalFormat.format(ctx.parsed, 'money')}`
        },
        backgroundColor: 'rgba(15,23,42,0.85)',
        titleColor: '#e2e8f0',
        bodyColor: '#cbd5e1',
        padding: 12,
        cornerRadius: 10,
        borderColor: 'rgba(255,255,255,0.08)',
        borderWidth: 1,
      }
    },
    animation: {
      animateRotate: true,
      animateScale: true,
      duration: 900,
      easing: 'easeInOutQuart'
    }
  };

  accountBrand(account: CajaAccountSummary): string {
    if (account.type === 'CASH') return 'cash';
    if (account.type === 'QR') return 'qr';
    const bank = `${account.name} ${account.code}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    if (bank.includes('BISA')) return 'bisa';
    if (bank.includes('ECONOMICO')) return 'economico';
    if (bank.includes('GANADERO')) return 'ganadero';
    if (bank.includes('SOLIDARIO') || bank.includes('BANCOSOL')) return 'solidario';
    if (bank.includes('CREDITO') || bank.includes('BCP')) return 'credito';
    if (bank.includes('NACIONAL') || bank.includes('BNB')) return 'bnb';
    return 'bank';
  }

  accountMark(account: CajaAccountSummary): string {
    const marks: Record<string, string> = {
      cash: 'Bs', qr: 'QR', bisa: 'BISA', economico: 'BEC', ganadero: 'BGA',
      solidario: 'BSO', credito: 'BCP', bnb: 'BNB', bank: 'B'
    };
    return marks[this.accountBrand(account)] || 'B';
  }

  accountAccent(account: CajaAccountSummary): string {
    const accents: Record<string, string> = {
      cash: '#00b875', qr: '#7c3aed', bisa: '#2563eb', economico: '#d97706',
      ganadero: '#15803d', solidario: '#db2777', credito: '#1d4ed8', bnb: '#ea580c', bank: '#475569'
    };
    return accents[this.accountBrand(account)] || accents['bank'];
  }

  // ── Totales para el centro del donut ────────────────────────────
  get totalEfectivo(): string {
    const total = (this.dataEfectivo.datasets[0]?.data as number[] ?? []).reduce((a: number, b: number) => a + b, 0);
    return this.decimalFormat.format(total, 'money');
  }

  get totalBanco(): string {
    const total = (this.dataBanco.datasets[0]?.data as number[] ?? []).reduce((a: number, b: number) => a + b, 0);
    return this.decimalFormat.format(total, 'money');
  }

  // ── Menús ────────────────────────────────────────────────
  searchItems = signal<MenuItem[]>([
    {
      label: 'Ingresos',
      icon: 'fa-solid fa-cash-register',
      iconStyle: { 'color': 'var(--color-primary)' },
      command: () => this.movementsTable.set({ data: this.ingresos()! })
    },
    {
      label: 'Egresos',
      icon: 'fa-solid fa-cash-register',
      iconStyle: { 'color': '#e8630a' },
      command: () => this.movementsTable.set({ data: this.gastos()! })
    },
    {
      label: 'Gastos',
      icon: 'fa-solid fa-comment-dollar',
      iconStyle: { 'color': '#dc2626' },
      command: () => this.movementsTable.set({ data: this.gastos()! })
    }
  ]);

  optionsList = signal<MenuItem[]>([
    {
      label: 'Imprimir Caja',
      icon: 'fas fa-print',
      iconStyle: { 'color': '#DC4C64' },
      command: () => {
        this.cajaService.printPdfArqueoCaja(this.totalMovements()!.id_caja_small);
      }
    },
    {
      label: 'Exportar a Excel',
      icon: 'fa-solid fa-file-excel',
      iconStyle: { 'color': 'var(--color-primary)' },
      command: () => {
        const id = this.totalMovements()?.id_caja_small;
        if (id) this.cajaService.exportCajaExcel(id);
      }
    },
    {
      label: 'Monto Inicial',
      icon: 'fa-solid fa-pencil',
      iconStyle: { 'color': '#e8630a' },
      command: () => {
        this.cajaService.showModalOpenCaja = true;
        this.cajaService.type_event = 'UPDATE_CAJA';
      }
    },
    {
      label: 'Cerrar Caja',
      icon: 'fa-solid fa-shop-lock',
      iconStyle: { 'color': 'var(--color-primary)' },
      command: () => {
        this.cajaService.showModalOpenCaja = true;
        this.cajaService.type_event = 'CLOSE_CAJA';
      }
    }
  ]);

  moveList = signal<MenuItem[]>([
    {
      label: 'Nuevo Gasto',
      icon: 'fa-solid fa-money-bill-1-wave',
      iconStyle: { 'color': '#3b82f6' },
      command: () => {
        this.cajaService.showModalMovementCaja = true;
        this.cajaService.type_movement = 'GASTO';
      }
    },
    {
      label: 'Nuevo Ingreso',
      icon: 'fa-solid fa-reply',
      iconStyle: { 'color': 'var(--color-primary)' },
      command: () => {
        this.cajaService.showModalMovementCaja = true;
        this.cajaService.type_movement = 'INGRESO';
      }
    }
  ]);

  // ── Columnas ─────────────────────────────────────────────
  cols = signal<ColsTable[]>([
    { field: 'registeredBy.full_names', header: 'REGISTRADO POR', style: 'min-width:180px;', tooltip: true },
    {
      field: 'date',
      header: 'FECHA Y HORA',
      style: 'min-width:155px; white-space:nowrap;',
      isDate: true,
      activeSortable: true
    },
    {
      field: 'type',
      header: 'MOVIMIENTO',
      style: 'min-width:115px;',
      isTag: true,
      tagValue: (value: string) => value === 'INGRESO' ? 'INGRESO' : 'EGRESO',
      tagColor: (value: string) => value === 'INGRESO' ? 'success' : 'danger',
      tagIcon: (value: string) => value === 'INGRESO' ? 'fa-solid fa-arrow-down' : 'fa-solid fa-arrow-up',
      activeSortable: true
    },
    {
      field: 'account.name',
      header: 'CUENTA',
      style: 'min-width:150px;',
      tooltip: true
    },
    {
      field: 'type_payment',
      header: 'MEDIO',
      style: 'min-width:115px;',
      tooltip: true
    },
    {
      field: 'description',
      header: 'DESCRIPCIÓN',
      style: 'min-width:220px;',
      tooltip: true
    },
    {
      field: 'monto',
      header: 'MONTO',
      style: 'min-width:135px; text-align:right;',
      isTag: true,
      tagValue: (val: number) => this.pipeNumber.transform(val, this.decimal()),
      tagColor: (_val: number) => 'info',
      tagIcon:  (_val: number) => 'fa-solid fa-sack-dollar',
      activeSortable: true
    }
  ]);

  searchFor = signal<SearchFor[]>([
    { name: 'CÓDIGO',      code: 'cod' },
    { name: 'NUMBER DOC.', code: 'registry_number' },
    { name: 'COMENTARIOS', code: 'comments' },
    { name: 'BALANZA',     code: 'scale.name' },
    { name: 'USUARIO',     code: 'user.full_names' }
  ]);

  // ── Lifecycle ────────────────────────────────────────────
  ngOnInit(): void {
    this.cashboxType = this.route.snapshot.data['cashboxType'] === 'MAYOR' ? 'MAYOR' : 'CHICA';
    this.cajaService.cashboxType = this.cashboxType;
    this._resetCharts();
    this.getAllTotalesMovements();
  }

  ngOnDestroy(): void {}

  // ── Métodos públicos ──────────────────────────────────────
  getAllTotalesMovements(): void {
    this.loading.set(true);
    this.date.set(new Date());
    this.totalMovements.set(undefined);
    this.movementsTable.set({ data: [] });
    this.ingresos.set([]);
    this.gastos.set([]);
    this.accountSummary.set([]);
    this.currencyTotals.set([]);
    this.currencyCodes.set(['BOB']);
    this.activeSession.set(null);
    this.branchOpenSession.set(null);
    this.sessionChecking.set(true);
    this.sessionCheckError.set(false);
    this._resetCharts();

    this.cajaService.getTotalesAndMovements(this.validatorsService.id_sucursal(), this.cashboxType).subscribe({
      next: (resp) => {
        this.totalMovements.set(resp);
        const codes = (resp.amounts_by_currency || []).map(item => item.currency);
        this.currencyCodes.set(codes.length ? codes : ['BOB']);
        if (!codes.includes(this.selectedCurrency())) this.selectedCurrency.set(codes.includes('BOB') ? 'BOB' : (codes[0] || 'BOB'));
        this.movementsTable.set({ data: resp.ingresos });
        this.ingresos.set(resp.ingresos);
        this.gastos.set(resp.gastos);
        this._buildCharts(resp);
      },
      complete: () => this.loading.set(false),
      error:    () => this.loading.set(false)
    });
    this.cajaService.getCajaAccounts(this.validatorsService.id_sucursal(), this.cashboxType).subscribe({
      next: response => {
        this.accountSummary.set(response.accounts || []);
        this.currencyTotals.set(response.totalsByCurrency || []);
        this.activeSession.set(response.session);
        this.duplicateSessionConflict.set(Boolean(response.session?.requires_duplicate_resolution));
        this.branchOpenSession.set(response.branchSession || null);
        this.sessionChecking.set(false);
        if (response.session?.is_overdue && response.session?.is_owner) {
          this.cajaService.type_event = 'CLOSE_CAJA';
          this.cajaService.showModalOpenCaja = true;
        }
        if (!this.autoOpeningStarted && this.route.snapshot.queryParamMap.get('startOpening') === '1' && response.session_state !== 'OPEN' && !response.branchSession) {
          this.autoOpeningStarted = true;
          this.cajaService.type_event = 'OPEN_CAJA';
          this.cajaService.showModalOpenCaja = true;
        }
      },
      error: () => {
        this.accountSummary.set([]);
        this.currencyTotals.set([]);
        this.activeSession.set(null);
        this.branchOpenSession.set(null);
        this.sessionChecking.set(false);
        this.sessionCheckError.set(true);
      }
    });
  }

  postOpenCaja(type: 'cash' | 'bank' = 'cash'): void {
    this.cajaService.showModalOpenCaja = true;
    this.cajaService.type_event = 'OPEN_CAJA';
  }

  isCajaOpen(): boolean {
    return this.activeSession() !== null;
  }

  isBranchOccupied(): boolean {
    return Boolean(this.branchOpenSession() && !this.isCajaOpen());
  }

  isSessionOverdue(): boolean {
    return Boolean(this.activeSession()?.is_overdue);
  }

  formatOpenedDay(day?: string): string {
    return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day.split('-').reverse().join('-') : 'un día anterior';
  }

  closeOverdueSession(): void {
    if (!this.isSessionOverdue() || !this.canCloseSession()) return;
    this.cajaService.type_event = 'CLOSE_CAJA';
    this.cajaService.showModalOpenCaja = true;
  }

  canCloseSession(): boolean {
    const session = this.activeSession();
    const userId = Number(this.validatorsService.user()?.id);
    return Boolean(session && session.is_owner && Number(session.id_user) === userId);
  }

  canCreateCashbox(): boolean {
    const role = this.validatorsService.user()?.role;
    if (role === 'ADMINISTRADOR') return true;
    const modules = this.cashboxType === 'MAYOR'
      ? ['CAJA_MAYOR']
      : ['CAJA', 'CAJA_CHICA', 'CAJA CHICA'];
    return modules.some(module =>
      this.validatorsService.withPermission(module, 'create'),
    );
  }

  canUpdateCashbox(): boolean {
    if (!this.canCloseSession()) return false;
    const role = this.validatorsService.user()?.role;
    if (role === 'ADMINISTRADOR') return true;
    const modules = this.cashboxType === 'MAYOR' ? ['CAJA_MAYOR'] : ['CAJA', 'CAJA_CHICA', 'CAJA CHICA'];
    return modules.some(module => this.validatorsService.withPermission(module, 'update'));
  }

  canCreateExpense(): boolean {
    return this.isCajaOpen() && !this.duplicateSessionConflict() && !this.isSessionOverdue() && this.canCreateCashbox();
  }

  canCreateIncome(): boolean {
    return this.isCajaOpen() && !this.duplicateSessionConflict() && !this.isSessionOverdue() && this.canCreateCashbox() && this.accountSummary().some(account => account.type === 'CASH');
  }

  openCajaAction(action: 'UPDATE_CAJA' | 'CLOSE_CAJA'): void {
    if (!this.canCloseSession()) {
      Swal.fire({ title: 'Sesión de otro usuario', text: 'Solo quien abrió esta sesión puede cerrarla o modificar su saldo inicial.', icon: 'warning' });
      return;
    }
    if (this.isSessionOverdue() && action === 'UPDATE_CAJA') {
      Swal.fire({ title: 'Cierre pendiente', text: 'Cierra la sesión anterior antes de modificar su saldo inicial.', icon: 'warning' });
      return;
    }
    this.cajaService.showModalOpenCaja = true;
    this.cajaService.type_event = action;
  }

  openMovement(type: 'INGRESO' | 'GASTO'): void {
    if (this.isSessionOverdue()) {
      Swal.fire({ title: 'Debes cerrar la caja anterior', text: `La sesión abierta desde ${this.activeSession()?.opened_day || 'un día anterior'} debe cerrarse antes de registrar movimientos.`, icon: 'warning' });
      return;
    }
    if (!this.isCajaOpen()) {
      Swal.fire({ title: 'No tienes una sesión abierta', text: 'Abre tu propia sesión de Caja en esta sucursal antes de registrar movimientos.', icon: 'warning' });
      return;
    }
    if (type === 'GASTO' && !this.canCreateExpense()) {
      Swal.fire({ title: 'Sin permiso', text: 'Tu usuario no tiene permiso para registrar gastos en esta caja.', icon: 'warning' });
      return;
    }
    if (type === 'INGRESO' && !this.canCreateCashbox()) {
      Swal.fire({ title: 'Sin permiso', text: 'Tu usuario no tiene permiso para registrar ingresos en esta caja.', icon: 'warning' });
      return;
    }
    if (type === 'INGRESO' && !this.accountSummary().some(account => account.type === 'CASH')) {
      Swal.fire({ title: 'Cuenta de efectivo no disponible', text: 'No hay una cuenta de efectivo asignada a esta caja para registrar el aumento.', icon: 'info' });
      return;
    }
    this.cajaService.showModalMovementCaja = true;
    this.cajaService.type_movement = type;
  }

  printCajaReport(): void {
    const id = this.totalMovements()?.id_caja_small;
    if (id) this.cajaService.printPdfArqueoCaja(id);
  }

  exportCajaReport(): void {
    const id = this.totalMovements()?.id_caja_small;
    if (id) this.cajaService.exportCajaExcel(id);
  }

  configureCajaAccount(): void {
    this.accountCodeMode = 'auto';
    this.accountCodeSuffix = this.createAccountCodeSuffix();
    this.accountForm.reset({ code: '', name: '', type: 'CASH', currency: 'BOB', id_bank: null, account_reference: '' });
    this.accountError.set(null);
    this.showAccountDialog.set(true);
  }

  setAccountCodeMode(mode: 'auto' | 'manual'): void {
    this.accountCodeMode = mode;
    if (mode === 'auto') this.updateSuggestedAccountCode();
  }

  updateSuggestedAccountCode(): void {
    if (this.accountCodeMode !== 'auto') return;
    const name = String(this.accountForm.get('name')?.value || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 42);
    const type = this.accountForm.get('type')?.value || 'CASH';
    const branchId = this.validatorsService.id_sucursal();
    const code = name ? `${type}-${branchId}-${name}-${this.accountCodeSuffix}` : '';
    this.accountForm.get('code')?.setValue(code, { emitEvent: false });
  }

  private createAccountCodeSuffix(): string {
    return Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  }

  saveAccountConfiguration(): void {
    this.accountForm.markAllAsTouched();
    if (this.accountForm.invalid) return;
    const value = this.accountForm.getRawValue();
    this.cajaService.saveCajaAccount({ ...value, id_sucursal: this.validatorsService.id_sucursal(), cashbox_type: this.cashboxType, code: value.code!, name: value.name!, type: value.type!, currency: value.currency!.toUpperCase(), id_bank: value.id_bank, account_reference: value.account_reference || undefined })
      .subscribe({
        next: () => { this.showAccountDialog.set(false); Swal.fire({ title: 'Cuenta guardada', icon: 'success' }); this.getAllTotalesMovements(); },
        error: error => this.accountError.set(error?.error?.errors?.[0]?.msg || 'No se pudo guardar la cuenta. Verifica los datos y tus permisos.')
      });
  }

  switchMode(mode: 'efectivo' | 'banco'): void {
    if (mode === this.chartMode) return;
    this.animating = true;
    this.loading.set(true);
    setTimeout(() => {
      this.chartMode = mode;
      this.loading.set(false);
      this.animating = false;
    }, 500);
  }

  reload(): void {
    this.getAllTotalesMovements();
  }

  // ── Métodos privados ──────────────────────────────────────
  private _buildCharts(m: GetAllTotalesMovements): void {
    const theme = getComputedStyle(document.body);
    const token = (name: string, fallback: string) => theme.getPropertyValue(name).trim() || getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    const chartColors = {
      initial: token('--color-info', '#3B82F6'),
      income: token('--color-success', '#00B875'),
      expense: token('--color-danger', '#EF4444'),
      warning: token('--color-warning', '#F59E0B'),
      surface: token('--color-surface', '#ffffff'),
    };
    const summary = this.selectedCurrencySummary(m);
    this.dataEfectivo = {
      labels: ['Monto Inicial', 'Ingresos', 'Gastos'],
      datasets: [{
        data: [summary.monto_apertura, summary.total_ingresos - summary.total_ingresos_transferencia, summary.total_gastos - summary.total_gastos_transferencia],
        backgroundColor:      [chartColors.initial, chartColors.income, chartColors.expense],
        hoverBackgroundColor: [chartColors.initial, chartColors.income, chartColors.expense],
        borderWidth: 2,
        borderColor: chartColors.surface,
        hoverOffset: 6
      }]
    };
    this.dataBanco = {
      labels: ['Ingresos Transf.', 'Gastos Transf.'],
      datasets: [{
        data: [summary.total_ingresos_transferencia, summary.total_gastos_transferencia],
        backgroundColor:      [chartColors.income, chartColors.warning],
        hoverBackgroundColor: [chartColors.income, chartColors.warning],
        borderWidth: 2,
        borderColor: chartColors.surface,
        hoverOffset: 6
      }]
    };
  }

  summaryAmount(key: keyof CurrencyMovementSummary): number {
    return Number(this.selectedCurrencySummary(this.totalMovements())[key] || 0);
  }

  expenseSummary(): ExpenseSummaryRow[] {
    return (this.totalMovements()?.expense_summary || []).filter(row => row.currency === this.selectedCurrency());
  }

  expenseSummaryTotal(key: 'cash_amount' | 'digital_amount' | 'total'): number {
    return this.expenseSummary().reduce((total, row) => total + Number(row[key] || 0), 0);
  }

  expenseCategoryLabel(code: string): string {
    const labels: Record<string, string> = {
      OPERACION_PLANTA: 'Operación de planta y producción', TRANSPORTE_LOGISTICA: 'Transporte y logística',
      MANTENIMIENTO_INFRAESTRUCTURA: 'Mantenimiento e infraestructura', REPUESTOS_VEHICULOS: 'Repuestos de vehículos',
      REPUESTOS_MAQUINARIA: 'Repuestos de maquinaria', LUBRICANTES: 'Lubricantes y combustible',
      PERSONAL_Y_CARGAS: 'Personal y cargas laborales', SERVICIOS_BASICOS: 'Servicios básicos',
      SERV_TECNICOS: 'Servicios técnicos y externos', GASTOS_ADMIN: 'Administración', IMPUESTOS_TASAS: 'Impuestos y tasas',
      OTROS_GASTOS: 'Otros gastos', COMPRA_MAQUINARIA: 'Maquinaria de proceso', COMPRA_VEHICULO: 'Vehículos y transporte',
      EQUIPOS_CARGA: 'Montacargas y equipos de carga', HERRAMIENTAS: 'Herramientas industriales',
      INFRAESTRUCTURA: 'Infraestructura de planta', TECNOLOGIA_COMUNICACIONES: 'Tecnología y comunicaciones',
      MUEBLES_EQUIPOS: 'Muebles y equipos',
    };
    return labels[code] || String(code || 'Sin categoría').replace(/_/g, ' ').toLocaleLowerCase();
  }

  selectSummaryCurrency(currency: string): void {
    this.selectedCurrency.set(currency);
    const movements = this.totalMovements();
    if (movements) this._buildCharts(movements);
  }

  private selectedCurrencySummary(movement?: GetAllTotalesMovements): CurrencyMovementSummary {
    const found = movement?.amounts_by_currency?.find(item => item.currency === this.selectedCurrency());
    if (found) return found;
    return {
      currency: this.selectedCurrency(), total_ingresos: 0, total_gastos: 0,
      total_ventas_efectivo: 0, total_ventas_transferencia: 0,
      total_compras_efectivo: 0, total_compras_transferencia: 0,
      total_pagos_dia: 0, total_pagos_dia_transferencia: 0,
      total_pagos_atrasados: 0, total_pagos_atrasados_transferencia: 0,
      total_ingresos_transferencia: 0, total_gastos_transferencia: 0,
      saldo: 0, saldo_transferencia: 0, monto_apertura: 0,
      apertura_transferencia: 0, monto_apertura_mas_saldo: 0, total_transferencia: 0,
    };
  }

  private _resetCharts(): void {
    const theme = getComputedStyle(document.body);
    const token = (name: string, fallback: string) => theme.getPropertyValue(name).trim() || getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    const colors = [token('--color-info', '#3B82F6'), token('--color-success', '#00B875'), token('--color-danger', '#EF4444')];
    this.dataEfectivo = {
      labels: ['Monto Inicial', 'Ingresos', 'Gastos'],
      datasets: [{ data: [0, 0, 0], backgroundColor: colors, borderColor: token('--color-surface', '#ffffff'), borderWidth: 2 }]
    };
    this.dataBanco = {
      labels: ['Ingresos Transf.', 'Gastos Transf.'],
      datasets: [{ data: [0, 0], backgroundColor: [colors[1], token('--color-warning', '#b45309')], borderColor: token('--color-surface', '#ffffff'), borderWidth: 2 }]
    };
  }

// ── Nuevas propiedades estáticas del modal (solo UI) ──
selectedCash = false;
selectedBank = false;
activeTab: 'cash' | 'bank' = 'cash';

cashAmount = 0;
cashObservacion = '';
bankAmount = 0;
numeroCuenta = '64645';
estadoCuenta: 'activa' | 'inactiva' | 'pendiente' = 'activa';

bancoOptions = [
  { label: 'BNB — Banco Nacional Bolivia', value: 'bnb' },
  { label: 'BCB — Banco Unión', value: 'bcb' },
  { label: 'BCP — Banco Crédito', value: 'bcp' },
];
selectedBanco = this.bancoOptions[0];

// Toggle selección de tarjetas
toggleType(type: 'cash' | 'bank') {
  if (type === 'cash') {
    this.selectedCash = !this.selectedCash;
    if (!this.selectedBank) this.activeTab = 'cash';
  } else {
    this.selectedBank = !this.selectedBank;
    if (!this.selectedCash) this.activeTab = 'bank';
    else this.activeTab = 'bank';
  }
}

// Método combinado (llama al existente dos veces)
postOpenCajaBoth() {
  this.postOpenCaja('cash');
  // El segundo se puede encadenar según tu lógica existente
  this.postOpenCaja('bank');
}

}
