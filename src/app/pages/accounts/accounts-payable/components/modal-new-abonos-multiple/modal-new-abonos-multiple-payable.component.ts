import { Component, OnInit, inject, signal } from '@angular/core';
import { AccountsPayableService } from '../../../services/accounts-payable.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { Subscription } from 'rxjs';
import { Bank } from 'src/app/pages/managements/interfaces/bank.interface';
import { BankService } from 'src/app/pages/managements/services/bank.service';
import { AccountsPayableProvider } from '../../../interfaces/accounts-payable-provider.interface';
import { AbonosAccountPayableAllService } from '../../../services/abonos-accounts-payable-all.service';
import { CajaPaymentAccount, CajaService } from 'src/app/pages/caja/services/caja.service';

@Component({
  selector: 'app-modal-new-abonos-multiple-payable',
  templateUrl: './modal-new-abonos-multiple-payable.component.html',
  styles: [
  ]
})
export class ModalNewAbonosMultiplePayableComponent implements OnInit {
  accountsPayableService = inject(AccountsPayableService);
  AbonosAccountPayableAllService = inject(AbonosAccountPayableAllService);
  validatorsService = inject(ValidatorsService);
  fb = inject(FormBuilder);
  loading = signal(false);
  types_pay = signal([{ name: 'EFECTIVO', code: 'EFECTIVO' }, { name: 'CHEQUE', code: 'CHEQUE' }, { name: 'TRANSFERENCIA', code: 'TRANSFERENCIA' }, { name: 'QR', code: 'QR' }]);
  cashboxOptions = [{ name: 'Caja Chica', code: 'CHICA' }, { name: 'Caja Mayor', code: 'MAYOR' }];
  get canChooseMajorCashbox(): boolean { return this.validatorsService.user()?.role === 'ADMINISTRADOR'; }
  accountsPayableProvider = signal<AccountsPayableProvider | undefined>(undefined);
  decimalLength = signal(this.validatorsService.decimalLength());
  decimal = signal(`1.${this.decimalLength()}-${this.decimalLength()}`);
  banks = signal<Bank[]>([]);
  cashboxAccounts = signal<CajaPaymentAccount[]>([]);
  viewDetailsSub$!: Subscription;
  bankService = inject(BankService);
  cajaService = inject(CajaService);
  nameProvider = signal('');
  voucherFile? : File;
  isVoucherDragOver = false;
  private releaseWriteLoader?: () => void;

  abonoForm: FormGroup = this.fb.group({
    id_provider: [],
    date_abono: [new Date(), [Validators.required]],
    monto_abono: [0],
    type_payment: ['EFECTIVO', [Validators.required]],
    cashbox_type: ['CHICA', [Validators.required]],
    comments: [null, []],
    account_output: [null, []],
    id_sucursal: [null, [Validators.required]],
    id_bank: [null, []],
    id_bank_origin: [null,[]],
    id_cashbox_account: [null,[]],
    account_origin: [null,[]],
    number_transaction: [null, []]
  });

  ngOnInit(): void {
    this.viewDetailsSub$ = this.accountsPayableService.detailsSubs$.subscribe(accountPayable => {
      this.nameProvider.set(accountPayable.provider.full_names);
      this.getAccountsForProvider(accountPayable.id_provider);
    });
    this.getAllBanks();
    this.loadCashboxAccounts();
  }

  getAccountsForProvider(id_provider: number) {
    this.loading.set(true);
    this.accountsPayableService.getAccountsPayableForProvider(id_provider).subscribe(resp => {
      if(resp.accountsPayable.data.length == 0) {
        this.accountsPayableService.showModalAccountsProvider = false;
        return;
      }
      this.accountsPayableProvider.set(resp.accountsPayable);
      this.abonoForm.get('monto_abono')?.clearValidators();
      this.abonoForm.get('monto_abono')?.setValidators([Validators.required, Validators.min(0), Validators.max(resp.accountsPayable.totals.total_restante)]);
      this.abonoForm.get('monto_abono')?.updateValueAndValidity();
      this.abonoForm.patchValue({
        id_provider: id_provider,
        monto_abono: resp.accountsPayable.totals.total_restante
      })
      this.loading.set(false);
    });
  }

  newAbono() {
    this.abonoForm.patchValue({ id_sucursal: this.validatorsService.id_sucursal()});
    this.abonoForm.markAllAsTouched();
    if (!this.abonoForm.valid) return;
    this.loading.set(true);
    this.releaseWriteLoader = this.validatorsService.beginWriteLoading();
    this.AbonosAccountPayableAllService.postNewAbonoMultipleAccountPayable(this.abonoForm.value).subscribe({
      next: (resp) => {
        if (this.voucherFile) {
          this.accountsPayableService.uploadVoucherAbono(resp.id_abono_accounts_payable, this.voucherFile, true).subscribe({
            next: () => {
              this.afterSaveAbono(resp);
            },
            error: () => {
              Swal.fire({
                title: 'Aviso',
                text: 'El abono se registró pero no se pudo subir el comprobante de pago.',
                icon: 'info',
                customClass: { container: 'swal-alert' },
              });
              this.afterSaveAbono(resp);
            }
          });
        } else {
          this.afterSaveAbono(resp);
        }
      },
      error: (error) => {
        Swal.fire({
          title: 'Advertencia!',
          text: error?.error?.errors[0]?.msg ? error?.error?.errors[0]?.msg : 'Los datos no son validos, Intenta nuevamente',
          icon: 'warning',
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert' },
        });
        this.loading.set(false);
        this.releaseWriteLoader?.();
        this.releaseWriteLoader = undefined;
      }
    });
  }

  afterSaveAbono(resp: any) {
    this.loading.set(false);
    this.releaseWriteLoader?.();
    this.releaseWriteLoader = undefined;
    // The optional voucher upload is part of this same write flow.
    //si paga todo cerramos el modal de detalle
    this.accountsPayableService.reloadAccountsPayable$.next(0);
    Swal.fire({
      title: 'Éxito!',
      text: `Abono nuevo agregado correctamente`,
      icon: 'success',
      showClass: { popup: 'animated animate fadeInDown' },
      customClass: { container: 'swal-alert' },
    });
    this.getAccountsForProvider(this.abonoForm.get('id_provider')?.value);
    this.AbonosAccountPayableAllService.printAbonoMultipleAccountPayablePdf(resp.id_abono_accounts_payable);
  }

  resetModal() {
    this.abonoForm.reset({
      id_provider: null,
      date_abono: new Date(),
      monto_abono: 0,
      comments: null,
      type_payment: 'EFECTIVO',
      cashbox_type: 'CHICA',
      account_output: null,
      id_bank: null,
      id_bank_origin: null,
      id_cashbox_account: null,
      account_origin: null,
      number_transaction: null
    });
    this.voucherFile = undefined;
    this.isVoucherDragOver = false;
    this.clearPaymentValidators();
  }

  selectTypePay() {
    const type = this.abonoForm.get('type_payment')?.value;
    this.abonoForm.patchValue({ id_cashbox_account: null, id_bank_origin: null, account_origin: null }, { emitEvent: false });
    this.clearPaymentValidators();

    if (type == 'CHEQUE') {
      this.setRequired('account_output');
      this.setRequired('id_bank');
      this.setRequired('id_cashbox_account');
    }

    if (type == 'TRANSFERENCIA' || type == 'QR') {
      this.setRequired('account_output');
      this.setRequired('id_bank');
      this.setRequired('id_cashbox_account');
      this.setRequired('account_origin');
      this.setRequired('number_transaction');
      if (type === 'TRANSFERENCIA') this.setRequired('id_bank_origin');
    }
  }

  setRequired(field: string) {
    const control = this.abonoForm.get(field);
    if (control) {
      control.setValidators([Validators.required]);
      control.updateValueAndValidity();
    }
  }

  clearPaymentValidators() {
    const fields = ['account_output', 'id_bank', 'id_bank_origin', 'id_cashbox_account', 'account_origin', 'number_transaction'];

    fields.forEach(f => {
      const control = this.abonoForm.get(f);
      control?.clearValidators();
      control?.updateValueAndValidity();
    });
  }

  getAllBanks() {
    this.bankService.getAllAndSearch(1, 10000, true).subscribe({
      next: (resp) => this.banks.set(resp.banks.data),
      error: () => this.banks.set([])
    });
  }

  cashboxBankOptions(): Array<CajaPaymentAccount & { label: string }> {
    const requiredType = this.abonoForm.get('type_payment')?.value === 'QR' ? 'QR' : 'BANK';
    return this.cashboxAccounts().filter(account => account.type === requiredType).map(account => ({
      ...account,
      label: `${account.name}${account.account_reference ? ` · ${account.account_reference}` : ''}`,
    }));
  }

  loadCashboxAccounts(): void {
    const branchId = Number(this.validatorsService.id_sucursal());
    const cashboxType = this.abonoForm.get('cashbox_type')?.value === 'MAYOR' ? 'MAYOR' : 'CHICA';
    if (!Number.isInteger(branchId) || branchId < 1) { this.cashboxAccounts.set([]); return; }
    this.cajaService.getCajaPaymentAccounts(branchId, cashboxType).subscribe({
      next: response => this.cashboxAccounts.set(response.accounts || []),
      error: () => this.cashboxAccounts.set([]),
    });
  }

  onCashboxTypeChange(): void {
    this.abonoForm.patchValue({ id_cashbox_account: null, id_bank_origin: null, id_bank: null, account_origin: null }, { emitEvent: false });
    this.loadCashboxAccounts();
  }

  selectCashboxBankAccount(): void {
    const account = this.cashboxAccounts().find(item => Number(item.id_cuenta) === Number(this.abonoForm.get('id_cashbox_account')?.value));
    if (!account) return;
    if (this.abonoForm.get('type_payment')?.value === 'CHEQUE') this.abonoForm.patchValue({ id_bank: account.id_bank });
    else this.abonoForm.patchValue({ id_bank_origin: account.id_bank, account_origin: account.account_reference || '' });
  }

  onVoucherFileChange(event: any) {
    const file = event.target.files?.[0];
    if (file) this.setVoucherFile(file);
    event.target.value = '';
  }

  onVoucherDragOver(event: DragEvent) {
    event.preventDefault();
    this.isVoucherDragOver = true;
  }

  onVoucherDragLeave(event: DragEvent) {
    event.preventDefault();
    this.isVoucherDragOver = false;
  }

  onVoucherDrop(event: DragEvent) {
    event.preventDefault();
    this.isVoucherDragOver = false;
    const file = event.dataTransfer?.files?.[0];
    if (file) this.setVoucherFile(file);
  }

  private setVoucherFile(file: File) {
    const validType = file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!validType) {
      void Swal.fire({ title: 'Formato no permitido', text: 'Adjunte una imagen o un archivo PDF.', icon: 'warning', customClass: { container: 'swal-alert' } });
      return;
    }
    this.voucherFile = file;
  }

  removeVoucherFile() {
    this.voucherFile = undefined;
    this.isVoucherDragOver = false;
  }
}
