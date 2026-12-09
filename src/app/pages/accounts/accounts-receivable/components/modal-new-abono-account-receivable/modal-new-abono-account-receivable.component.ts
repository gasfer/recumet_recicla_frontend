import { Component, OnInit, inject, signal } from '@angular/core';
import { AccountsReceivableService } from '../../../services/accounts-receivable.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { AccountReceivable } from '../../../interfaces/accounts-receivable.interface';
import Swal from 'sweetalert2';
import { Bank } from 'src/app/pages/managements/interfaces/bank.interface';
import { BankService } from 'src/app/pages/managements/services/bank.service';
import { CajaPaymentAccount, CajaService } from 'src/app/pages/caja/services/caja.service';

@Component({
  selector: 'app-modal-new-abono-account-receivable',
  templateUrl: './modal-new-abono-account-receivable.component.html',
  styles: [
  ]
})
export class ModalNewAbonoAccountReceivableComponent implements OnInit {
  accountsReceivableService = inject(AccountsReceivableService);
  validatorsService         = inject( ValidatorsService );
  fb                        = inject( FormBuilder );
  loading                   = signal(false);
  types_pay              = signal([{name: 'EFECTIVO', code: 'EFECTIVO'},{name: 'CHEQUE', code: 'CHEQUE'},{name: 'TRANSFERENCIA', code: 'TRANSFERENCIA'}]);
  cashboxOptions = [{ name: 'Caja Chica', code: 'CHICA' }, { name: 'Caja Mayor', code: 'MAYOR' }];
  get canChooseMajorCashbox(): boolean { return this.validatorsService.user()?.role === 'ADMINISTRADOR'; }
  viewDetailsSub$!          : Subscription;
  accountReceivable         = signal<AccountReceivable|undefined>(undefined);
  decimalLength             = signal(this.validatorsService.decimalLength());
  banks                     = signal<Bank[]>([]);
  cashboxAccounts           = signal<CajaPaymentAccount[]>([]);
  bankService               = inject( BankService );
  cajaService               = inject(CajaService);
  
  abonoForm: FormGroup = this.fb.group({
    id_account_receivable: [],
    date_abono: [new Date(), [ Validators.required]],
    monto_abono: [0],
    type_payment: ['EFECTIVO',[Validators.required]],
    cashbox_type: ['CHICA', [Validators.required]],
    comments: [null,[]],
    account_input: [null,[]],
    id_bank: [null,[]],
    id_cashbox_account: [null,[]],
  });

  ngOnInit(): void {
    this.viewDetailsSub$ = this.accountsReceivableService.detailsSubs$.subscribe(accountReceivable => {
      this.accountReceivable.set(accountReceivable);
      this.loadCashboxAccounts();
      this.abonoForm.get('monto_abono')?.clearValidators();
      this.abonoForm.get('monto_abono')?.addValidators([Validators.min(0),Validators.max(accountReceivable.monto_restante)]);
      this.abonoForm.patchValue({
        id_account_receivable: accountReceivable.id,
        monto_abono:accountReceivable.monto_restante,
      })
    });
    this.getAllBanks();
  }

  newAbono() {
    this.abonoForm.markAllAsTouched();
    if(!this.abonoForm.valid) return;
    this.loading.set(true);
    const releaseWriteLoader = this.validatorsService.beginWriteLoading();
    this.accountsReceivableService.postNewAbonoAccountReceivable(this.abonoForm.value).subscribe({
      next: (resp) => {
        this.accountsReceivableService.reloadAccountsReceivable$.next(this.abonoForm.get('id_account_receivable')?.value);
        this.loading.set(false);
        releaseWriteLoader();
        this.accountsReceivableService.showModalNewAbono = false;
        //si paga todo cerramos el modal de detalle
        if(this.accountReceivable()?.monto_restante == this.abonoForm.get('monto_abono')?.value) {
          this.accountsReceivableService.showModalDetailsAccountReceivable = false;
        }
        Swal.fire({ 
          title: 'Éxito!', 
          text: `Abono nuevo agregado correctamente`,
          icon: 'success', 
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        }).then(() => this.accountsReceivableService.printVoucherAbonoAccountReceivablePdf(resp.abonosAccountsReceivable.id));
      },
      error: (error) => {
        Swal.fire({ 
          title: 'Advertencia!', 
          text: error?.error?.errors[0]?.msg ? error?.error?.errors[0]?.msg : 'Los datos no son validos, Intenta nuevamente',
          icon: 'warning', 
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
        this.loading.set(false); 
        releaseWriteLoader();
      }
    });
  }

  resetModal() { 
    this.abonoForm.reset({
      id_account_receivable: null,
      date_abono: new Date(),
      monto_abono: 0,
      comments: null,
      account_input: null,
      type_payment: 'EFECTIVO',
      cashbox_type: 'CHICA',
      id_bank:null,
      id_cashbox_account: null,
    });
  }

  selectTypePay() {
    const type_pay = this.abonoForm.get('type_payment')?.value;
    this.abonoForm.patchValue({
      account_input: null, id_bank: null, id_cashbox_account: null
    });
    if(type_pay != 'EFECTIVO') {
      this.abonoForm.get('account_input')?.setValidators([Validators.required]);
      this.abonoForm.get('id_bank')?.setValidators([Validators.required]);
      this.abonoForm.get('id_cashbox_account')?.setValidators([Validators.required]);
    } else {
      this.abonoForm.get('account_input')?.clearValidators();
      this.abonoForm.get('id_bank')?.clearValidators();
      this.abonoForm.get('id_cashbox_account')?.clearValidators();
    }
    this.abonoForm.get('account_input')?.updateValueAndValidity();
    this.abonoForm.get('id_bank')?.updateValueAndValidity();
    this.abonoForm.get('id_cashbox_account')?.updateValueAndValidity();
  }

  getAllBanks() {
    this.bankService.getAllAndSearch(1,10000,true).subscribe({
      next: (resp) => this.banks.set(resp.banks.data),
      error: () => this.banks.set([])
    });
  }

  cashboxBankOptions(): Array<CajaPaymentAccount & { label: string }> {
    return this.cashboxAccounts().filter(account => account.type === 'BANK').map(account => ({
      ...account,
      label: `${account.name}${account.account_reference ? ` · ${account.account_reference}` : ''}`,
    }));
  }

  loadCashboxAccounts(): void {
    const branchId = Number((this.accountReceivable() as any)?.id_sucursal || this.validatorsService.id_sucursal());
    const cashboxType = this.abonoForm.get('cashbox_type')?.value === 'MAYOR' ? 'MAYOR' : 'CHICA';
    if (!Number.isInteger(branchId) || branchId < 1) { this.cashboxAccounts.set([]); return; }
    this.cajaService.getCajaPaymentAccounts(branchId, cashboxType).subscribe({
      next: response => this.cashboxAccounts.set((response.accounts || []).filter(account => account.currency === 'BOB')),
      error: () => this.cashboxAccounts.set([]),
    });
  }

  onCashboxTypeChange(): void {
    this.abonoForm.patchValue({ id_cashbox_account: null, id_bank: null, account_input: null }, { emitEvent: false });
    this.loadCashboxAccounts();
  }

  selectCashboxBankAccount(): void {
    const account = this.cashboxAccounts().find(item => Number(item.id_cuenta) === Number(this.abonoForm.get('id_cashbox_account')?.value));
    if (!account) return;
    const patch: Record<string, unknown> = { id_bank: account.id_bank };
    if (this.abonoForm.get('type_payment')?.value !== 'CHEQUE') patch['account_input'] = account.account_reference || '';
    this.abonoForm.patchValue(patch);
  }
}
