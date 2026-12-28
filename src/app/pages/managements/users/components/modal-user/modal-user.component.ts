import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ValidatorsService } from 'src/app/services/validators.service';
import { UsersService } from '../../../services/users.service';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { Subscription } from 'rxjs';
import { USER_ROLE_OPTIONS, userRolePresentation } from 'src/app/core/constants/user-role.constants';
import { Bank } from '../../../interfaces/bank.interface';
import { BankService } from '../../../services/bank.service';

@Component({
  selector: 'app-modal-user',
  templateUrl: './modal-user.component.html',
  styleUrls: ['./modal-user.component.scss'],
})
export class ModalUserComponent implements OnInit, OnDestroy {
  validatorsService = inject( ValidatorsService );
  userService       = inject( UsersService );
  bankService       = inject( BankService );
  fb                = inject( FormBuilder );
  loading           = signal(false);
  changePassword    = signal(false);
  banks             = signal<Bank[]>([]);
  roles = signal(USER_ROLE_OPTIONS);
  readonly rolePresentation = userRolePresentation;
  sex = signal([
    { name: 'MASCULINO', code: 'MASCULINO'},
    { name: 'FEMENINO', code: 'FEMENINO'},
  ]);
  userForm: FormGroup = this.fb.group({
    id: [''],
    full_names: [ '', [ Validators.required,this.validatorsService.isSpacesInDynamicTxt]],
    number_document: ['', [ Validators.required,this.validatorsService.isSpacesInDynamicTxt]],
    cellphone: [null, [ Validators.required,Validators.min(60000000), Validators.max(79999999)]],
    sex: ['', [ Validators.required]],
    photo: ['NONE', [ Validators.required]],
    position: ['', [ Validators.required,this.validatorsService.isSpacesInDynamicTxt]],
    email: ['', [ Validators.required,Validators.pattern(this.validatorsService.emailPattern())]],
    password: ['', [ Validators.required, Validators.minLength(8),this.validatorsService.isSpacesInPassword]],
    role: ['', [ Validators.required,this.validatorsService.isSpacesInDynamicTxt]],
    status: [true],
    bank_accounts: this.fb.array([]),
  });
  isEditSub$!: Subscription;

  ngOnInit(): void {
    if (this.canAssignUserBankAccounts()) {
      this.bankService.getAllAndSearch(1, 500, true).subscribe({ next: response => this.banks.set(response.banks?.data || []) });
    }
    this.isEditSub$ = this.userService.editSubs.subscribe(resp => {
      this.changePassword.set(false);
      this.userForm.reset({
        id: resp.id,
        full_names: resp.full_names,
        number_document: resp.number_document,
        cellphone: resp.cellphone,
        sex: resp.sex,
        photo: resp.photo,
        position: resp.position,
        email: resp.email,
        password: '',
        role: resp.role,
        status: resp.status,
        bank_accounts: [],
      });
      this.setBankAccounts(resp.bank_accounts || []);
      this.configurePasswordControl(false);
    });
  }

  get bankAccountsArray(): FormArray {
    return this.userForm.get('bank_accounts') as FormArray;
  }

  canHaveMultipleBankAccounts(): boolean {
    if (['GERENTE_GENERAL', 'GERENTE_FINANCIERO'].includes(this.userForm.get('role')?.value)) return true;
    const value = `${this.userForm.get('role')?.value || ''} ${this.userForm.get('position')?.value || ''}`
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    return /\b(GERENTE|GERENTA|GERENCIA|CONTABILIDAD|CONTADOR(?:A)?|ACCOUNTING)\b/.test(value);
  }

  canAssignUserBankAccounts(): boolean {
    return this.validatorsService.user()?.role === 'ADMINISTRADOR';
  }

  addBankAccount(account?: { id_bank?: number; account_number?: string }): void {
    const limit = this.canHaveMultipleBankAccounts() ? Number.POSITIVE_INFINITY : 1;
    if (this.bankAccountsArray.length >= limit) return;
    this.bankAccountsArray.push(this.fb.group({
      id_bank: [account?.id_bank || null, Validators.required],
      account_number: [account?.account_number || '', [Validators.required, Validators.minLength(3), Validators.maxLength(64)]],
    }));
  }

  removeBankAccount(index: number): void {
    this.bankAccountsArray.removeAt(index);
  }

  private setBankAccounts(accounts: Array<{ id_bank: number; account_number: string }>): void {
    this.bankAccountsArray.clear();
    accounts.forEach(account => this.addBankAccount(account));
  }
  ngOnDestroy(): void {
    this.isEditSub$.unsubscribe();
  }
  
  newUser() {
    if (this.loading()) return;
    this.userForm.markAllAsTouched();
    if(!this.userForm.valid) return;
    this.loading.set(true);
    const payload = { ...this.userForm.value };
    if (!this.canAssignUserBankAccounts()) delete payload.bank_accounts;
    this.userService.postNew(payload).subscribe({
      complete: () => {
        this.userService.save$.next(true);
        this.loading.set(false);
        this.userService.showModal = false;
        Swal.fire({ 
          title: 'Éxito!', 
          text: `Usuario nuevo agregado correctamente`,
          icon: 'success', 
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
      },
      error: () => this.loading.set(false) 
    });
  }

  editUser() {
    if (this.loading()) return;
    this.userForm.markAllAsTouched();
    if(!this.userForm.valid) return;
    this.loading.set(true);
    const payload = { ...this.userForm.value };
    if (!this.canAssignUserBankAccounts()) delete payload.bank_accounts;
    this.userService.putUpdate(payload).subscribe({
      complete: () => {
        this.userService.save$.next(true);
        this.loading.set(false);
        this.userService.showModal = false;
        Swal.fire({ 
          title: 'Éxito!', 
          text: `Usuario modificado correctamente`,
          icon: 'success', 
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
      },
      error: () => this.loading.set(false) 
    });
  }

  togglePasswordChange(changePassword: boolean) {
    this.changePassword.set(changePassword);
    this.configurePasswordControl(changePassword);
  }

  private configurePasswordControl(required: boolean) {
    const passwordControl = this.userForm.get('password');
    if (!passwordControl) return;

    passwordControl.reset('');
    if (required) {
      passwordControl.setValidators([
        Validators.required,
        Validators.minLength(8),
        this.validatorsService.isSpacesInPassword,
      ]);
      passwordControl.enable();
    } else {
      passwordControl.clearValidators();
      passwordControl.disable();
    }
    passwordControl.updateValueAndValidity();
  }

  resetModal() { 
    this.changePassword.set(false);
    this.userForm.reset({
      full_names: '',
      number_document: '',
      cellphone: null,
      sex: '',
      photo: 'NONE',
      position: '',
      email: '',
      password: '',
      role: '',
      status: true,
      bank_accounts: [],
    });
    this.bankAccountsArray.clear();
    this.configurePasswordControl(true);
  }
}
