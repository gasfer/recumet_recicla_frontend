import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import {  Component, EventEmitter, Input, Output, inject, signal  } from '@angular/core';
import { CajaAccountSummary, CajaService } from '../../../services/caja.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { ValidatorsService } from 'src/app/services/validators.service';
import { GetAllTotalesMovements } from '../../../interfaces/adm-caja.interface';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-modal-open-close-edit-apertura-caja',
  templateUrl: './modal-open-close-edit-apertura-caja.component.html',
  styleUrls: ['./modal-open-close-edit-apertura-caja.component.scss']
})
export class ModalOpenCloseEditAperturaCajaComponent {
  readonly decimalFormat = inject(DecimalFormatService);
  cajaService      = inject( CajaService );
  validatorsService= inject( ValidatorsService );
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  fb               = inject( FormBuilder );
  decimalLength = this.decimalFormat.moneyDecimals;
  loading          = signal(false);
  accountsLoading  = signal(false);
  accountsLoadError = signal(false);
  form: FormGroup = this.fb.group({
    monto: [ '', [ Validators.required,Validators.min(0), Validators.max(100000000)]],
    id_sucursal: [this.validatorsService.id_sucursal(), [ Validators.required]],
    observations: ['', [Validators.maxLength(1000)]],
  });
  @Output() save$ = new EventEmitter<boolean>();
  @Input() totalMovements: GetAllTotalesMovements | undefined = undefined;
  accounts: CajaAccountSummary[] = [];
  accountAmounts: Record<number, number> = {};
  branchInfo: {name: string; city: string} | null = null;
  selectedBankAccountId: number | null = null;
  useTransfers = false;
  selectedOpenCashboxType: 'CHICA' | 'MAYOR' = 'CHICA';
  private cashboxTypeBeforeOpen: 'CHICA' | 'MAYOR' = 'CHICA';
  private openingCompleted = false;
  private accountsRequestVersion = 0;
  get cashboxType(): 'CHICA' | 'MAYOR' { return this.cajaService.cashboxType; }
  get allowedOpenCashboxTypes(): Array<'CHICA' | 'MAYOR'> {
    const role = this.validatorsService.user()?.role;
    if (role === 'ADMINISTRADOR') return ['CHICA', 'MAYOR'];
    const allowed: Array<'CHICA' | 'MAYOR'> = [];
    if (['CAJA', 'CAJA_CHICA', 'CAJA CHICA'].some(module => this.validatorsService.withPermission(module, 'create'))) allowed.push('CHICA');
    if (this.validatorsService.withPermission('CAJA_MAYOR', 'create')) allowed.push('MAYOR');
    return allowed;
  }
  get branchLabel(): string {
    return [this.branchInfo?.city, this.branchInfo?.name].filter(value => !!value?.trim()).join(' - ');
  }
  get bankAccounts(): CajaAccountSummary[] {
    return this.accounts.filter(account => account.type === 'BANK' && account.currency === 'BOB');
  }
  get transferAccounts(): CajaAccountSummary[] {
    return this.bankAccounts.filter(account => Boolean(account.id_bank && account.account_reference?.trim()));
  }
  get selectedTransferAccount(): CajaAccountSummary | undefined {
    return this.transferAccounts.find(account => account.id_cuenta === this.selectedBankAccountId);
  }
  get visibleAccounts(): CajaAccountSummary[] {
    if (this.cajaService.type_event !== 'OPEN_CAJA' || this.cajaService.cashboxType === 'MAYOR') return this.accounts;
    const cash = this.accounts.filter(account => account.type === 'CASH');
    const bank = this.selectedTransferAccount;
    return this.useTransfers && bank ? [...cash, bank] : cash;
  }
  get cashOpeningAccount(): CajaAccountSummary | undefined {
    return this.visibleAccounts.find(account => account.type === 'CASH' && account.currency === 'BOB')
      || this.visibleAccounts.find(account => account.type === 'CASH');
  }
  hasCloseDifference(): boolean {
    return this.accounts.some(account => Math.abs(Number(this.accountAmounts[account.id_cuenta] ?? account.expected_amount) - Number(account.expected_amount || 0)) > 0.0001);
  }
  accountDifference(account: CajaAccountSummary): number {
    return Number((Number(this.accountAmounts[account.id_cuenta] ?? account.expected_amount) - Number(account.expected_amount || 0)).toFixed(this.decimalLength()));
  }

  get closeTotalsByCurrency(): Array<{currency: string; opening: number; inflows: number; outflows: number; expected: number; counted: number; difference: number}> {
    const totals = new Map<string, {currency: string; opening: number; inflows: number; outflows: number; expected: number; counted: number; difference: number}>();
    for (const account of this.accounts) {
      const row = totals.get(account.currency) || { currency: account.currency, opening: 0, inflows: 0, outflows: 0, expected: 0, counted: 0, difference: 0 };
      const counted = Number(this.accountAmounts[account.id_cuenta] ?? account.expected_amount ?? 0);
      row.opening += Number(account.opening_amount || 0);
      row.inflows += Number(account.inflows || 0);
      row.outflows += Number(account.outflows || 0);
      row.expected += Number(account.expected_amount || 0);
      row.counted += counted;
      row.difference += counted - Number(account.expected_amount || 0);
      totals.set(account.currency, row);
    }
    return [...totals.values()].map(row => ({
      ...row,
      opening: Number(row.opening.toFixed(this.decimalLength())),
      inflows: Number(row.inflows.toFixed(this.decimalLength())),
      outflows: Number(row.outflows.toFixed(this.decimalLength())),
      expected: Number(row.expected.toFixed(this.decimalLength())),
      counted: Number(row.counted.toFixed(this.decimalLength())),
      difference: Number(row.difference.toFixed(this.decimalLength())),
    }));
  }

  differenceStatus(amount: number): string {
    if (Math.abs(amount) <= 0.0001) return 'Cuadrado';
    return amount < 0 ? 'Faltante' : 'Sobrante';
  }

  absoluteAmount(amount: number): number { return Math.abs(amount); }
showModal() {
    this.openingCompleted = false;
    if (this.cajaService.type_event === 'OPEN_CAJA') this.cashboxTypeBeforeOpen = this.cajaService.cashboxType;
    this.selectedBankAccountId = null;
    this.useTransfers = false;
    this.accounts = [];
    this.accountAmounts = {};
    this.branchInfo = null;
    this.accountsLoadError.set(false);
    if (this.cajaService.type_event === 'OPEN_CAJA') {
      const allowed = this.allowedOpenCashboxTypes;
      if (!allowed.length) {
        this.cajaService.showModalOpenCaja = false;
        Swal.fire({ title: 'Sin permiso para abrir Caja', text: 'Tu usuario no tiene permiso para abrir Caja Chica ni Caja Mayor.', icon: 'warning', customClass: { container: 'swal-alert' } });
        return;
      }
      if (!allowed.includes(this.cajaService.cashboxType)) this.cajaService.cashboxType = allowed[0];
      this.selectedOpenCashboxType = this.cajaService.cashboxType;
    }
    this.loadAccountsForCurrentCashbox();
    switch (this.cajaService.type_event) {
      case 'OPEN_CAJA': this.form.patchValue({monto: 0}); break;
      case 'UPDATE_CAJA': this.form.patchValue({monto: this.totalMovements?.monto_apertura}); break;
      case 'CLOSE_CAJA': this.form.patchValue({monto: this.totalMovements?.monto_apertura_mas_saldo}); break;
      default: break;
    }
  }

  selectOpenCashbox(type: 'CHICA' | 'MAYOR'): void {
    if (this.cajaService.type_event !== 'OPEN_CAJA' || !this.allowedOpenCashboxTypes.includes(type)) return;
    if (type === this.selectedOpenCashboxType) return;
    this.selectedOpenCashboxType = type;
    this.cajaService.cashboxType = type;
    this.selectedBankAccountId = null;
    this.useTransfers = false;
    this.accounts = [];
    this.accountAmounts = {};
    this.loadAccountsForCurrentCashbox();
  }

  onTransferToggle(enabled: boolean): void {
    this.useTransfers = enabled;
    if (!enabled) this.selectedBankAccountId = null;
  }

  private loadAccountsForCurrentCashbox(): void {
    const requestVersion = ++this.accountsRequestVersion;
    const requestedType = this.cajaService.cashboxType;
    this.accountsLoading.set(true);
    this.accountsLoadError.set(false);
    this.cajaService.getCajaAccounts(this.validatorsService.id_sucursal(), requestedType).subscribe({
      next: response => {
        if (requestVersion !== this.accountsRequestVersion || requestedType !== this.cajaService.cashboxType) return;
        this.accountsLoading.set(false);
        this.accounts = response.accounts || [];
        this.branchInfo = response.branch || null;
        // Caja Chica inicia solo con efectivo. La cuenta bancaria se incorpora
        // a la apertura únicamente cuando el usuario la selecciona.
        this.selectedBankAccountId = null;
        this.useTransfers = false;
        this.accountAmounts = Object.fromEntries(this.accounts.map(account => [account.id_cuenta,
          this.cajaService.type_event === 'CLOSE_CAJA' ? account.expected_amount : 0]));
        const cash = this.accounts.find(account => account.type === 'CASH');
        if (cash && this.cajaService.type_event === 'OPEN_CAJA') this.accountAmounts[cash.id_cuenta] = Number(this.form.get('monto')?.value || 0);
      },
      error: () => {
        if (requestVersion !== this.accountsRequestVersion || requestedType !== this.cajaService.cashboxType) return;
        this.accountsLoading.set(false); this.accountsLoadError.set(true); this.accounts = []; this.accountAmounts = {}; this.branchInfo = null;
      }
    });
  }


  saveCaja() {
    switch (this.cajaService.type_event) {
      case 'OPEN_CAJA':
        this.openCaja();
        break;
      case 'UPDATE_CAJA':
        this.updateCaja();
        break;  
      case 'CLOSE_CAJA':
        this.closeCaja();
        break;
      default:
        break;
    }
  }


  openCaja() {
    this.form.markAllAsTouched();
    if(!this.form.valid) return;
    if (this.cashboxType === 'CHICA' && this.useTransfers && !this.selectedTransferAccount) {
      Swal.fire({ title: 'Falta configurar la cuenta bancaria', text: 'Para abrir con transferencias selecciona una cuenta que tenga banco y número de cuenta registrados.', icon: 'warning', customClass: { container: 'swal-alert' } });
      return;
    }
    const cashAccount = this.visibleAccounts.find(account => account.type === 'CASH' && account.currency === 'BOB') || this.visibleAccounts.find(account => account.type === 'CASH');
    const amount = Number(cashAccount ? this.accountAmounts[cashAccount.id_cuenta] || 0 : this.form.get('monto')?.value || 0);
    const bankAccount = this.useTransfers ? this.selectedTransferAccount : undefined;
    const bankAmount = bankAccount ? Number(this.accountAmounts[bankAccount.id_cuenta] || 0) : 0;
    const transferSummary = bankAccount
      ? `<br>Transferencias iniciales (${this.escapeHtml(bankAccount.bank_name || bankAccount.name)} / ${this.escapeHtml(bankAccount.account_reference || '')}): <b>Bs ${this.decimalFormat.format(bankAmount, 'money')}</b>`
      : '';
    const branch = this.branchLabel || `Sucursal ${this.form.get('id_sucursal')?.value}`;
    Swal.fire({
      title: '¿Confirmar apertura de caja?',
      html: `Sucursal: <b>${this.escapeHtml(branch)}</b><br>Tipo: <b>Caja ${this.cajaService.cashboxType}</b><br>Efectivo inicial: <b>Bs ${this.decimalFormat.format(amount, 'money')}</b>${transferSummary}`,
      icon: 'question', showCancelButton: true, confirmButtonText: 'Abrir caja', cancelButtonText: 'Revisar',
      confirmButtonColor: 'var(--color-primary)', customClass: { container: 'swal-alert' },
    }).then(result => {
      if (result.isConfirmed) this.submitOpenCaja();
    });
  }

  private submitOpenCaja() {
    this.loading.set(true);
    Swal.fire({ title: 'Abriendo caja…', text: 'Guardando la apertura', allowOutsideClick: false, allowEscapeKey: false, didOpen: () => Swal.showLoading() });
    const selectedAccounts = this.visibleAccounts;
    const balances = selectedAccounts.map(account => ({ id_cuenta: account.id_cuenta, opening_amount: Number(this.accountAmounts[account.id_cuenta] || 0) }));
    const cashAmount = balances.find(row => { const account = selectedAccounts.find(item => item.id_cuenta === row.id_cuenta); return account?.type === 'CASH' && account.currency === 'BOB'; })?.opening_amount ?? Number(this.form.get('monto')?.value || 0);
    this.cajaService.postOpenCaja(this.form.get('id_sucursal')?.value, cashAmount, balances.length ? balances : undefined, this.cajaService.cashboxType, this.useTransfers).subscribe({
      next: response => {
        this.loading.set(false);
        this.openingCompleted = true;
        this.cajaService.showModalOpenCaja = false;
        Swal.fire({
          title: response.reopened ? 'Caja reabierta' : 'Caja abierta',
          text: response.reopened
            ? `Se reabrió después del cierre de la sesión #${response.previous_session_id}. Se notificó a Administración.`
            : 'La apertura se registró correctamente.',
          icon: 'success', customClass: { container: 'swal-alert' },
        }).then(() => {
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          const destination = returnUrl?.startsWith('/') && !returnUrl.startsWith('//')
            ? returnUrl
            : this.cajaService.cashboxType === 'MAYOR' ? '/caja/mayor' : '/caja/chica';
          void this.router.navigateByUrl(destination).then(() => this.save$.next(true));
        });
      },
      error: error => {
        this.loading.set(false);
        Swal.fire({ title: 'No se pudo abrir la caja', text: this.errorMessage(error), icon: 'error', confirmButtonText: 'Entendido', customClass: { container: 'swal-alert' } });
      }
    });
  }

  closeCaja() {
    this.form.markAllAsTouched();
    if (!this.form.valid) return;
    if (this.accountsLoading() || !this.accounts.length) {
      Swal.fire({ title: 'No se puede completar el arqueo', text: 'No se cargaron las cuentas de efectivo y banco. Actualiza la información antes de cerrar.', icon: 'error', customClass: { container: 'swal-alert' } });
      return;
    }
    const accountRows = this.accounts.map(account => {
      const counted = Number(this.accountAmounts[account.id_cuenta] ?? account.expected_amount);
      const delta = counted - Number(account.expected_amount || 0);
      return `<div><b>${account.name} (${account.currency})</b>: esperado ${this.formatAmount(Number(account.expected_amount || 0))} · contado ${this.formatAmount(counted)} · diferencia ${this.formatAmount(delta)}</div>`;
    }).join('');
    const hasDifference = this.hasCloseDifference();
    const summary = `Sucursal <b>${this.form.get('id_sucursal')?.value}</b><br>Tipo: <b>Caja ${this.cashboxType}</b><hr>${accountRows}`;
    Swal.fire({
      title: 'Confirmar arqueo y cierre',
      html: summary,
      icon: hasDifference ? 'warning' : 'question', showCancelButton: true, confirmButtonText: 'Cerrar caja', cancelButtonText: 'Revisar',
      confirmButtonColor: 'var(--color-primary)', customClass: { container: 'swal-alert' },
    }).then(result => {
      if (result.isConfirmed) this.submitCloseCaja();
    });
  }
  private submitCloseCaja() {
    this.loading.set(true);
    Swal.fire({ title: 'Cerrando caja…', text: 'Guardando el cierre', allowOutsideClick: false, allowEscapeKey: false, didOpen: () => Swal.showLoading() });
    const balances = this.accounts.map(account => ({ id_cuenta: account.id_cuenta, counted_amount: Number(this.accountAmounts[account.id_cuenta] ?? account.expected_amount) }));
    const cashAmount = balances.find(row => { const account = this.accounts.find(item => item.id_cuenta === row.id_cuenta); return account?.type === 'CASH' && account.currency === 'BOB'; })?.counted_amount ?? Number(this.form.get('monto')?.value || 0);
    const hasDifference = this.hasCloseDifference();
    const observations = String(this.form.get('observations')?.value || '').trim();
    if (hasDifference && !observations) {
      this.loading.set(false);
      Swal.fire({ title: 'Falta la observación', text: 'Explica la diferencia de caja antes de cerrar.', icon: 'warning', customClass: { container: 'swal-alert' } });
      return;
    }
    const submit = () => this.cajaService.putCierreCaja(this.form.get('id_sucursal')?.value, cashAmount, balances.length ? balances : undefined, observations).subscribe({
      next: () => {
        this.loading.set(false);
        this.cajaService.showModalOpenCaja = false;
        Swal.fire({ title: 'Caja cerrada', text: 'El cierre se registró correctamente.', icon: 'success', customClass: { container: 'swal-alert' } }).then(() => {
          if (this.totalMovements?.id_caja_small) this.cajaService.printPdfArqueoCaja(this.totalMovements.id_caja_small);
          this.save$.next(true);
        });
      },
      error: error => {
        this.loading.set(false);
        Swal.fire({ title: 'No se pudo cerrar la caja', text: this.errorMessage(error), icon: 'error', confirmButtonText: 'Entendido', customClass: { container: 'swal-alert' } });
      }
    });
    submit();
    return;
  }

  private formatAmount(value: number): string {
    return value.toLocaleString('es-BO', { minimumFractionDigits: this.decimalLength(), maximumFractionDigits: this.decimalLength() });
  }

  private errorMessage(error: any): string {
    return error?.error?.errors?.[0]?.msg || error?.error?.msg || 'Ocurrió un error al comunicarse con el servidor. Revise los datos e inténtelo nuevamente.';
  }

  private escapeHtml(value: string): string {
    const escaped: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return value.replace(/[&<>"']/g, character => escaped[character] || character);
  }

  updateCaja() {
    this.form.markAllAsTouched();
    if(!this.form.valid) return;
    this.loading.set(true);
    this.cajaService.putUpdateMontoCaja(this.form.get('id_sucursal')?.value,this.form.get('monto')?.value).subscribe({
      complete: () => {
        this.loading.set(false);
        this.cajaService.showModalOpenCaja = false;
        Swal.fire({ 
          title: 'Éxito!', 
          text: `Monto modificado correctamente`,
          icon: 'success', 
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
        this.save$.next(true);
      },
      error: () => this.loading.set(false) 
    });
  }

  resetModal() { 
    if (this.cajaService.type_event === 'OPEN_CAJA' && !this.openingCompleted) {
      this.cajaService.cashboxType = this.cashboxTypeBeforeOpen;
    }
    this.openingCompleted = false;
    this.form.reset({
      id_sucursal: this.validatorsService.id_sucursal(),
      monto: '',
      observations: '',
    });
    this.selectedBankAccountId = null;
    this.useTransfers = false;
  }
}
