import {
  Component,
  DestroyRef,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InputsService } from '../../../services/inputs.service';
import { ProvidersService } from '../../../services/providers.service';
import { Provider } from '../../../interfaces/provider.interface';
import { FormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ValidatorsService } from 'src/app/services/validators.service';
import { ScalesService } from 'src/app/pages/inventories/services/scales.service';
import { Scale } from 'src/app/pages/inventories/interfaces/scale.interface';
import { BankService } from 'src/app/pages/managements/services/bank.service';
import { Bank } from 'src/app/pages/managements/interfaces/bank.interface';
import { CajaPaymentAccount, CajaService } from 'src/app/pages/caja/services/caja.service';
import { NewInputForm } from '../../../interfaces/input.interface';
import Swal from 'sweetalert2';
import { ComponentsService } from 'src/app/core/services/components.service';
import { PurchaseTraceabilityApiService } from 'src/app/core/services/purchase-traceability-api.service';
import { ActivatedRoute, Router } from '@angular/router';
import { isPurchaseEditPermissionDenied } from 'src/app/core/utils/purchase-edit-access';
import {
  isPurchaseEditAuthorizationRequired,
  purchaseEditAuthorizationMessage,
  resolvePurchasePricingDecision,
} from 'src/app/core/utils/purchase-pricing-authorization';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { RegistryNumberApiService } from 'src/app/core/services/registry-number-api.service';
import { registryNumberAvailabilityValidator } from 'src/app/core/validators/registry-number-availability.validator';
import { Subject, catchError, debounceTime, distinctUntilChanged, filter, map, of, switchMap, take, tap, timeout } from 'rxjs';
import { normalizePurchasePaymentData, resetPaymentFieldsForCondition } from '../../../utils/purchase-payment.util';

@Component({
  selector: 'app-modal-save-input',
  templateUrl: './modal-save-input.component.html',
  styleUrls: ['./modal-save-input.component.scss'],
})
export class ModalSaveInputComponent implements OnInit {
  inputsService = inject(InputsService);
  providerService = inject(ProvidersService);
  bankService = inject(BankService);
  cajaService = inject(CajaService);
  scalesService = inject(ScalesService);
  validatorsService = inject(ValidatorsService);
  decimalFormat = inject(DecimalFormatService);
  componentService = inject(ComponentsService);
  fb = inject(FormBuilder);
  private authorizationApi = inject(PurchaseTraceabilityApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private registryNumberApi = inject(RegistryNumberApiService);
  private providerSearchRequests = new Subject<string>();
  private policyRefreshEnabled = false;
  private authorizersLoaded = false;
  private serverRequiresAuthorization = false;
  private pendingCreateSubmission: { signature: string; key: string } | null = null;
  private waitingForPurchaseValidation = false;
  private pendingUpdateSubmission: { signature: string; key: string } | null = null;
  private editRegistrySnapshot: { type: string; number: string | null } | null = null;
  authorizers = signal<{ id: number; label: string }[]>([]);
  loadingAuthorizers = signal(false);
  authorizersError = signal('');
  editAuthorizationRequired = signal(false);
  latePriceCorrection = signal(false);
  types_pay = signal([
    { name: 'EFECTIVO', code: 'EFECTIVO' },
    { name: 'CHEQUE', code: 'CHEQUE' },
    { name: 'TRANSFERENCIA', code: 'TRANSFERENCIA' },
    { name: 'QR', code: 'QR' },
  ]);
  types_registry = computed(() => this.inputsService.types_registry());
  scalas = signal<Scale[]>([]);
  banks = signal<Bank[]>([]);
  cashboxAccounts = signal<CajaPaymentAccount[]>([]);
  blockedInputCredit = signal(false);
  loading = signal(false);
  voucherFile?: File;
  private pendingVoucherUpload: { id_input: number; operation: 'create' | 'update' } | null = null;
  providerSelect = computed(() => this.inputsService.providerSelect());
  providerSearch = signal('');
  providerSuggestions = signal<Provider[]>([]);
  loadingProviderSearch = signal(false);
  totalSummary = computed(() =>
    this.decimalFormat.total(this.inputsService
      .detailShopping().map(product => product.import)),
  );
  @Input({ required: true }) id_storage: number | null = null;

  referral_sources = computed(this.inputsService.referral_sources);

  formInput: UntypedFormGroup = this.fb.group({
    id_provider: ['', [Validators.required]],
    id_scales: [1, [Validators.required]],
    id_sucursal: ['', [Validators.required]],
    id_storage: ['', [Validators.required]],
    date_voucher: [new Date(), [Validators.required]],
    registry_number: [''], // solo informativo
    discount: [0, [Validators.min(0), Validators.required]],
    pay_to_credit: [true, [Validators.required]], //TRUE:CREDITO  FALSE:CONTADO
    on_account: [0, [Validators.min(0), Validators.required]],
    sumas: [0, [Validators.min(0), Validators.required]],
    total: [0, [Validators.min(0), Validators.required]],
    type_payment: ['EFECTIVO', [Validators.required]],
    comments: [null, []],
    account_input: [null, []],
    id_bank: [null, []],
    id_cashbox_account: [null, []],
    number_transaction: [null, []],
    type_registry: ['BOLETA', [Validators.required]],
    is_paid: [false, [Validators.required]], //si es con factura
    status: ['ACTIVE'],
    referral_sources: ['', [Validators.required]],
    old_customer: [false],
    with_pickup: [false],
    audit_reason: ['', [Validators.minLength(5)]],
    id_authorizer_user: [null],
  });

  ngOnInit(): void {
    this.providerSearchRequests.pipe(
      map(query => query.trim()),
      debounceTime(250),
      distinctUntilChanged(),
      tap(query => {
        this.providerSearch.set(query);
        this.loadingProviderSearch.set(Boolean(query));
        this.providerSuggestions.set([]);
      }),
      switchMap(query => query
        ? this.providerService.getAvailableProvidersForPurchase(
          query,
          Number(this.formInput.get('id_sucursal')?.value || this.validatorsService.id_sucursal()),
        ).pipe(catchError(() => of({ ok: false, providers: [] as Provider[] })))
        : of({ ok: true, providers: [] as Provider[] })),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(response => {
      this.providerSuggestions.set(response.providers || []);
      this.loadingProviderSearch.set(false);
    });
    this.formInput.get('registry_number')?.setAsyncValidators(
      registryNumberAvailabilityValidator(this.registryNumberApi, () => ({
        operation: 'input',
        branchId: Number(this.formInput.get('id_sucursal')?.value || this.validatorsService.id_sucursal()),
        typeRegistry: this.formInput.get('type_registry')?.value,
        excludeId: this.inputsService.isEdit ? this.inputsService.dataInputForEdit()?.id : null,
        originalNumber: this.inputsService.isEdit ? this.inputsService.dataInputForEdit()?.registry_number : null,
        originalBranchId: this.inputsService.isEdit ? this.inputsService.dataInputForEdit()?.id_sucursal : null,
        originalTypeRegistry: this.inputsService.isEdit ? this.inputsService.dataInputForEdit()?.type_registry : null,
      })),
    );
    this.getAllScalas();
    this.getAllBanks();
    this.loadCashboxAccounts();
    this.onOldCustomerChange();
    this.formInput.get('pay_to_credit')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.onPaymentConditionChange());
    this.formInput.get('on_account')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updatePaymentValidators());
    this.formInput.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.policyRefreshEnabled && this.inputsService.isEdit) {
          this.refreshEditAuthorizationPolicy();
        }
      });
  }

  saveInput() {
    if (this.loading()) return;
    if (this.pendingVoucherUpload) {
      this.uploadPendingVoucher();
      return;
    }

    const hasZeroQuantity = this.inputsService.detailShopping().some(product => !product.quantity || Number(product.quantity) <= 0);
    if (hasZeroQuantity) {
      Swal.fire({
        title: 'Error de validación',
        text: 'No se puede registrar compras con cantidad 0 o menor.',
        icon: 'error',
        customClass: { container: 'swal-alert' }
      });
      return;
    }

    this.formInput.patchValue({
      id_provider: this.providerSelect()?.id,
      id_sucursal: this.validatorsService.id_sucursal(),
      id_storage: this.id_storage,
    });

    this.updatePurchaseAmountValidators();
    this.updatePaymentValidators();
    this.formInput.markAllAsTouched();
    if (this.formInput.pending) {
      if (!this.waitingForPurchaseValidation) {
        this.waitingForPurchaseValidation = true;
        this.formInput.statusChanges.pipe(
          filter(status => status !== 'PENDING'),
          take(1),
          takeUntilDestroyed(this.destroyRef),
        ).subscribe(() => {
          this.waitingForPurchaseValidation = false;
          this.saveInput();
        });
      }
      return;
    }
    if (!this.formInput.valid) return;

    this.loading.set(true);
    const releaseWriteLoader = this.validatorsService.beginWriteLoading();

    const inputDetail = this.inputsService.detailShopping().map((prod) => ({
      quantity: prod.quantity,
      cost: prod.costo,
      total: prod.import,
      id_product: prod.id,
      status: 'ACTIVE',
    }));

    // ✅ Usar getRawValue() para incluir campos deshabilitados
    const inputData = normalizePurchasePaymentData({ ...this.formInput.getRawValue() });
    const selectedCashbox = String(this.route.snapshot.queryParamMap.get('cashbox_type') || 'CHICA').toUpperCase();
    inputData.cashbox_type = selectedCashbox === 'MAYOR' ? 'MAYOR' : 'CHICA';

    // ✅ Solo eliminar registry_number si es SIN FICHA (el backend lo genera)
    if (inputData.type_registry === 'SIN FICHA') {
      delete inputData.registry_number;
    }

    const data: NewInputForm = {
      input_data: inputData,
      input_details: inputDetail,
    };
    const signature = JSON.stringify(data);
    if (!this.pendingCreateSubmission || this.pendingCreateSubmission.signature !== signature) {
      this.pendingCreateSubmission = { signature, key: this.inputsService.createMutationKey() };
    }

    let voucherUploadStarted = false;
    this.inputsService.postNewInput(data, this.pendingCreateSubmission.key).pipe(
      // Evita dejar bloqueado indefinidamente el formulario si el API no responde.
      // En un timeout se conserva la clave idempotente para permitir un reintento seguro.
      timeout({ first: 60_000 }),
    ).subscribe({
      next: (resp) => {
        this.pendingCreateSubmission = null;
        if (this.voucherFile) {
          voucherUploadStarted = true;
          this.pendingVoucherUpload = { id_input: resp.id_input, operation: 'create' };
          this.uploadPendingVoucher();
        } else {
          this.afterSaveInput(resp.id_input);
        }
      },
      complete: () => { if (!voucherUploadStarted) this.loading.set(false); releaseWriteLoader(); },
      error: (err) => {
        this.loading.set(false);
        releaseWriteLoader();
        if (err?.status > 0 && err.status < 500) this.pendingCreateSubmission = null;
        this.showPurchaseSaveError(err);
      },
    });
  }

  searchProvider(query: string): void {
    this.providerSearchRequests.next(query || '');
  }

  selectProvider(provider: Provider): void {
    this.inputsService.providerSelect.set(provider);
    this.formInput.patchValue({ id_provider: provider.id });
    this.providerSearch.set('');
    this.providerSuggestions.set([]);
    this.loadingProviderSearch.set(false);
  }

  clearSelectedProvider(): void {
    this.inputsService.providerSelect.set(undefined);
    this.formInput.patchValue({ id_provider: '' });
  }

  afterSaveInput(id_input: number) {
    this.inputsService.showModalSaveInput = false;
    this.inputsService.isEdit = false;
    this.inputsService.resetInput();
    this.componentService.clearInputSearch$.next(true);

    const shouldPrint = this.inputsService._inputConfig.printAfter && this.canPrintAfterSave();
    if (shouldPrint) {
      this.inputsService.printPdfReport(id_input);
    } else {
      void Swal.fire({
        title: 'Éxito!',
        text: `Compra registrada exitosamente`,
        icon: 'success',
        showClass: { popup: 'animated animate fadeInDown' },
        customClass: { container: 'swal-alert' },
      });
    }
  }

  editInput() {
    if (this.loading()) return;
    if (this.pendingVoucherUpload) {
      this.uploadPendingVoucher();
      return;
    }

    this.formInput.patchValue({
      id_provider: this.providerSelect()?.id,
      id_storage: this.id_storage,
    }, { emitEvent: false });
    this.refreshEditAuthorizationPolicy();
    if (this.editAuthorizationRequired()) {
      const authorization = this.formInput.get('id_authorizer_user');
      if (!authorization?.value) {
        authorization?.setErrors({ required: true });
        authorization?.markAsTouched();
        return;
      }
      const auditReason = String(this.formInput.get('audit_reason')?.value || '').trim();
      if (auditReason.length < 5) {
        this.formInput.get('audit_reason')?.setErrors({ minlength: true });
        this.formInput.get('audit_reason')?.markAsTouched();
        Swal.fire('Motivo requerido', 'Explique en al menos 5 caracteres por qué se modifica la compra.', 'warning');
        return;
      }
    }
    const hasZeroQuantity = this.inputsService.detailShopping().some(product => !product.quantity || Number(product.quantity) <= 0);
    if (hasZeroQuantity) {
      Swal.fire({
        title: 'Error de validación',
        text: 'No se puede registrar compras con cantidad 0 o menor.',
        icon: 'error',
        customClass: { container: 'swal-alert' }
      });
      return;
    }

    this.formInput.markAllAsTouched();
    if (!this.formInput.valid) return;
    this.loading.set(true);
    const releaseWriteLoader = this.validatorsService.beginWriteLoading();
    const inputDetail = this.inputsService.detailShopping().map((prod) => ({
      quantity: prod.quantity,
      cost: prod.costo,
      total: prod.import,
      id_product: prod.id,
      status: 'ACTIVE',
    }));
    const inputData = normalizePurchasePaymentData({ ...this.formInput.getRawValue() });
    const selectedCashbox = String(this.route.snapshot.queryParamMap.get('cashbox_type') || 'CHICA').toUpperCase();
    inputData.cashbox_type = selectedCashbox === 'MAYOR' ? 'MAYOR' : 'CHICA';
    if (inputData.type_registry === 'SIN FICHA') {
      delete inputData.registry_number;
    }

    const data: NewInputForm = {
      input_data: inputData,
      input_details: inputDetail,
    };
    const signature = JSON.stringify({ id_input: this.inputsService.dataInputForEdit()!.id, data });
    if (!this.pendingUpdateSubmission || this.pendingUpdateSubmission.signature !== signature) {
      this.pendingUpdateSubmission = { signature, key: this.inputsService.createMutationKey() };
    }

    let voucherUploadStarted = false;
    this.inputsService
      .putUpdateInput(this.inputsService.dataInputForEdit()!.id, data, this.pendingUpdateSubmission.key)
      .subscribe({
        next: (resp) => {
          this.pendingUpdateSubmission = null;
          if (this.voucherFile) {
            voucherUploadStarted = true;
            this.pendingVoucherUpload = { id_input: resp.id_input, operation: 'update' };
            this.uploadPendingVoucher();
          } else {
            this.afterEditInput(resp.id_input);
          }
        },
        complete: () => { if (!voucherUploadStarted) this.loading.set(false); releaseWriteLoader(); },
        error: (error) => {
          this.loading.set(false);
          releaseWriteLoader();
          if (isPurchaseEditAuthorizationRequired(error)) {
            this.handlePurchaseEditAuthorizationError(error);
          } else {
            if (error?.status > 0 && error.status < 500) this.pendingUpdateSubmission = null;
            this.showPurchaseSaveError(error);
          }
        },
      });
  }

  afterEditInput(id_input: number) {
    this.inputsService.showModalSaveInput = false;
    this.inputsService.isEdit = false;
    this.inputsService.resetInput();
    this.componentService.clearInputSearch$.next(true);
    Swal.fire({
      title: 'Éxito!',
      text: `Compra Modificada exitosamente`,
      icon: 'success',
      showClass: { popup: 'animated animate fadeInDown' },
      customClass: { container: 'swal-alert' },
    });
    if (
      this.inputsService._inputConfig.printAfter &&
      this.canPrintAfterSave()
    ) {
      this.inputsService.printPdfReport(id_input);
    }
  }

  private uploadPendingVoucher(): void {
    const pending = this.pendingVoucherUpload;
    if (!pending) return;
    if (!this.voucherFile) {
      void Swal.fire('Seleccione el comprobante', 'La compra ya se guardó. Seleccione el archivo para completar el adjunto.', 'info');
      return;
    }

    this.loading.set(true);
    const releaseWriteLoader = this.validatorsService.beginWriteLoading();
    this.inputsService.uploadVoucher(pending.id_input, this.voucherFile).subscribe({
      next: () => {
        this.pendingVoucherUpload = null;
        if (pending.operation === 'update') this.afterEditInput(pending.id_input);
        else this.afterSaveInput(pending.id_input);
      },
      error: (error) => {
        this.loading.set(false);
        releaseWriteLoader();
        const detail = error?.error?.errors?.[0]?.msg || error?.error?.msg;
        void Swal.fire({
          title: 'La compra se guardó; falta el comprobante',
          text: `${detail ? `${detail}. ` : ''}Presione “Guardar y continuar” para reintentar el adjunto sin duplicar la compra.`,
          icon: 'warning',
          customClass: { container: 'swal-alert' },
        });
      },
      complete: () => {
        this.loading.set(false);
        releaseWriteLoader();
      },
    });
  }

  canPrintAfterSave(): boolean {
    const typeRegistry = this.formInput.get('type_registry')?.value;
    const registryNumber = this.formInput.get('registry_number')?.value;

    // SIN FICHA → backend genera número → sí se puede imprimir
    if (typeRegistry === 'SIN FICHA') return true;

    // BOLETA / FICHA → requiere número válido
    return !!registryNumber;
  }

  selectTypePay() {
    this.formInput.patchValue({
      account_input: null,
      id_bank: null,
      id_cashbox_account: null,
      number_transaction: null,
    });
    this.updatePaymentValidators();
  }

  private onPaymentConditionChange(): void {
    this.formInput.patchValue(resetPaymentFieldsForCondition(), { emitEvent: false });
    this.voucherFile = undefined;
    this.updatePurchaseAmountValidators();
    this.updatePaymentValidators();
  }

  shouldCollectPaymentDetails(): boolean {
    return !this.formInput.get('pay_to_credit')?.value || Number(this.formInput.get('on_account')?.value || 0) > 0;
  }

  updatePaymentValidators() {
    const type_pay = this.formInput.get('type_payment')?.value;
    const collectPaymentDetails = this.shouldCollectPaymentDetails();
    if (collectPaymentDetails && type_pay != 'EFECTIVO') {
      this.formInput.get('id_cashbox_account')?.setValidators([Validators.required]);
      if (type_pay === 'QR') {
        this.formInput.get('account_input')?.clearValidators();
        this.formInput.get('id_bank')?.clearValidators();
      } else {
        this.formInput.get('account_input')?.setValidators([Validators.required]);
        this.formInput.get('id_bank')?.setValidators([Validators.required]);
      }
    } else {
      this.formInput.get('account_input')?.clearValidators();
      this.formInput.get('id_bank')?.clearValidators();
      this.formInput.get('id_cashbox_account')?.clearValidators();
    }

    if (collectPaymentDetails && (type_pay == 'TRANSFERENCIA' || type_pay == 'QR')) {
      this.formInput.get('number_transaction')?.setValidators([Validators.required]);
    } else {
      this.formInput.get('number_transaction')?.clearValidators();
    }

    this.formInput.get('account_input')?.updateValueAndValidity();
    this.formInput.get('id_bank')?.updateValueAndValidity();
    this.formInput.get('id_cashbox_account')?.updateValueAndValidity();
    this.formInput.get('number_transaction')?.updateValueAndValidity();
  }

  getAllScalas() {
    this.scalesService.getAllAndSearch(1, 10000, true).subscribe({
      next: (resp) => this.scalas.set(resp.scales.data),
      error: () => this.scalas.set([]),
    });
  }

  getAllBanks() {
    this.bankService.getAllAndSearch(1, 10000, true).subscribe({
      next: (resp) => this.banks.set(resp.banks.data),
      error: () => this.banks.set([]),
    });
  }

  cashboxBankOptions(): Array<CajaPaymentAccount & { label: string }> {
    const requiredType = this.formInput.get('type_payment')?.value === 'QR' ? 'QR' : 'BANK';
    return this.cashboxAccounts().filter(account => account.type === requiredType).map(account => ({
      ...account,
      label: `${account.name}${account.account_reference ? ` · ${account.account_reference}` : ''}`,
    }));
  }

  loadCashboxAccounts(): void {
    const branchId = Number(this.formInput.get('id_sucursal')?.value || this.validatorsService.id_sucursal());
    const requestedType = String(this.route.snapshot.queryParamMap.get('cashbox_type') || 'CHICA').toUpperCase();
    const cashboxType = requestedType === 'MAYOR' ? 'MAYOR' : 'CHICA';
    if (!Number.isInteger(branchId) || branchId < 1) { this.cashboxAccounts.set([]); return; }
    this.cajaService.getCajaPaymentAccounts(branchId, cashboxType).subscribe({
      next: response => this.cashboxAccounts.set(response.accounts || []),
      error: () => this.cashboxAccounts.set([]),
    });
  }

  selectCashboxBankAccount(): void {
    const account = this.cashboxAccounts().find(item => Number(item.id_cuenta) === Number(this.formInput.get('id_cashbox_account')?.value));
    if (!account) return;
    this.formInput.patchValue({
      id_bank: account.id_bank,
      ...(this.formInput.get('type_payment')?.value === 'CHEQUE' ? {} : { account_input: account.account_reference || '' }),
    });
  }

  onChangeDescuento() {
    /* This code is calculating the total value based on the values of three form inputs: 'sumas',
    'discount', and 'on_account'. */
    const sumas_total = this.formInput.get('sumas')?.value;
    const descuento = this.formInput.get('discount')?.value;
    const total = this.decimalFormat.roundToConfiguredDecimals(this.decimalFormat.subtract(sumas_total, descuento), 'money');
    this.formInput.get('total')?.setValue(total);
    /* The code is checking if the value of the 'on_account' form input is greater than the calculated 'total'
    value. If it is, then it sets the value of the 'on_account' form input to be equal to the
    'total' value. This ensures that the 'on_account' value does not exceed the total value. */
    const on_account = this.formInput.get('on_account')?.value;
    if (on_account > total) {
      this.formInput.get('on_account')?.setValue(total);
    }
    this.updatePurchaseAmountValidators();
  }

  private updatePurchaseAmountValidators(): void {
    const subtotal = Number(this.formInput.get('sumas')?.value || 0);
    const total = Number(this.formInput.get('total')?.value || 0);
    this.formInput.get('discount')?.setValidators([Validators.required, Validators.min(0), Validators.max(subtotal)]);
    const onAccount = this.formInput.get('on_account');
    if (this.formInput.get('pay_to_credit')?.value) {
      onAccount?.setValidators([Validators.required, Validators.min(0), Validators.max(total)]);
    } else {
      onAccount?.clearValidators();
      onAccount?.setValue(0, { emitEvent: false });
    }
    this.formInput.get('discount')?.updateValueAndValidity({ emitEvent: false });
    this.formInput.get('on_account')?.updateValueAndValidity({ emitEvent: false });
  }

  private showPurchaseSaveError(error: any): void {
    const errors = error?.error?.errors || [];
    for (const item of errors) {
      const path = String(item.path || item.param || '').replace(/^input_data\./, '');
      const control = this.formInput.get(path);
      if (control) {
        control.setErrors({ ...(control.errors || {}), server: true });
        control.markAsTouched();
      }
    }
    const serverMessage = errors.map((item: any) => item.msg).filter(Boolean).join('\n')
      || error?.error?.msg
      || '';
    const status = Number(error?.status || 0);
    const integrityIssue = error?.error?.code === 'STOCK_KARDEX_PARITY_VIOLATION'
      ? error.error.details?.[0]
      : null;
    const databaseWaitTimeout = error?.error?.code === 'PURCHASE_DATABASE_WAIT_TIMEOUT';
    const inventoryMessage = integrityIssue
      ? `Compra no registrada. Producto ${integrityIssue.product_id}, sucursal ${integrityIssue.sucursal_id}, almacén ${integrityIssue.storage_id}: Stock ${integrityIssue.stock}; Kardex ${integrityIssue.kardex}; diferencia ${integrityIssue.difference}. Revise Inventarios > Ajuste diferencia Stock–Kardex y regularice con un conteo físico verificado antes de reintentar.`
      : serverMessage;
    const message = status === 0
      ? 'No se recibió respuesta del servidor. Compruebe su conexión y revise si la compra aparece en el listado antes de volver a guardarla.'
      : status === 403
        ? inventoryMessage || 'Su usuario no tiene acceso a la sucursal seleccionada para registrar esta compra.'
        : status === 422
          ? inventoryMessage || 'La sucursal, el almacén o alguno de los datos operativos no es válido. Revise la compra e intente nuevamente.'
          : status === 409
            ? inventoryMessage || 'La compra entra en conflicto con el estado actual del inventario. Revise el detalle e intente nuevamente.'
          : status >= 500
            ? databaseWaitTimeout
              ? serverMessage || 'La base de datos demoró demasiado por un bloqueo. Revise si se registró la compra antes de reintentar.'
              : 'El servidor encontró un error al procesar la compra. Revise si se registró antes de volver a intentarlo.'
            : inventoryMessage || 'No se pudo guardar la compra. Revise los datos e intente nuevamente.';
    void Swal.fire({
      title: status === 0 || status >= 500 ? 'No se confirmó la respuesta' : 'No se pudo guardar la compra',
      text: status === 0 || status >= 500
        ? `${message} Si reintenta sin cambiar los datos, se conservará la protección contra duplicados.`
        : message,
      icon: status === 0 || status >= 500 ? 'warning' : 'error',
      customClass: { container: 'swal-alert' },
    });
  }

  onShowModal() {
    Swal.close();
    this.policyRefreshEnabled = false;
    const inputEdit = this.inputsService.isEdit ? this.inputsService.dataInputForEdit() : null;
    this.editRegistrySnapshot = inputEdit ? {
      type: String(inputEdit.type_registry || ''),
      number: inputEdit.registry_number ? String(inputEdit.registry_number) : null,
    } : null;
    this.formInput.patchValue({
      sumas: this.totalSummary(),
      total: this.totalSummary(),
    });
    this.updatePurchaseAmountValidators();
    if (this.inputsService.isEdit) {
      const input_edit = this.inputsService.dataInputForEdit();
      const on_account = input_edit?.accounts_payable?.monto_abonado;
      const abonos = input_edit?.accounts_payable?.abonosAccountsPayable;
      if (abonos && abonos.length > 1) {
        //no podemos editar el monto abonado. asi que bloquear
        this.blockedInputCredit.set(true);
      }
      this.formInput.patchValue({
        id_scales: input_edit?.id_scales,
        id_sucursal: input_edit?.id_sucursal,
        id_storage: input_edit?.id_storage, //new
        date_voucher: new Date(input_edit!.date_voucher),
        registry_number: input_edit?.registry_number,
        discount: input_edit?.discount,
        type_payment: input_edit?.type_payment,
        on_account: on_account ? on_account : 0,
        pay_to_credit: input_edit?.type == 'CONTADO' ? false : true,
        comments: input_edit?.comments,
        account_input: input_edit?.account_input,
        id_bank: input_edit?.id_bank,
        number_transaction: input_edit?.number_transaction,
        type_registry: input_edit?.type_registry,
        is_paid: input_edit?.is_paid == 'true' ? true : false,
        status: 'ACTIVE',
        referral_sources: input_edit?.referral_sources,
        old_customer: input_edit?.old_customer,
        with_pickup: input_edit?.with_pickup,
      }, { emitEvent: false });
      //this.setStoragesBySucursal(input_edit?.id_storage);
      this.onChangeDescuento();
      this.onOldCustomerChange();
      this.updatePaymentValidators();
      this.updatePurchaseAmountValidators();
    }
    this.selectTypeRegistry();
    this.policyRefreshEnabled = true;
    this.refreshEditAuthorizationPolicy();
  }

  selectTypeRegistry() {
    const typeRegistry = this.formInput.get('type_registry')?.value;
    const registryNumber = this.formInput.get('registry_number');
    if (typeRegistry === 'SIN FICHA') {
      registryNumber?.removeValidators(Validators.required);
    } else {
      registryNumber?.addValidators(Validators.required);
    }
    registryNumber?.updateValueAndValidity({ emitEvent: false });

    if (this.inputsService.isEdit && this.editRegistrySnapshot) {
      if (typeRegistry === this.editRegistrySnapshot.type) {
        registryNumber?.setValue(this.editRegistrySnapshot.number || '', { emitEvent: false });
        registryNumber?.disable({ emitEvent: false });
        return;
      }
      registryNumber?.setValue('', { emitEvent: false });
      if (typeRegistry === 'SIN FICHA') registryNumber?.disable({ emitEvent: false });
      else registryNumber?.enable({ emitEvent: false });
      return;
    }

    this.formInput.patchValue({ registry_number: '' }, { emitEvent: false });

    if (typeRegistry === 'SIN FICHA') {
      // ✅ El backend genera el número → deshabilitar (no es necesario ingresarlo)
      this.formInput.get('registry_number')?.disable();
    } else {
      // ✅ FICHA o BOLETA → el usuario debe ingresarlo
      this.formInput.get('registry_number')?.enable();
    }
  }
  resetModal() {
    this.editRegistrySnapshot = null;
    this.pendingVoucherUpload = null;
    this.policyRefreshEnabled = false;
    this.serverRequiresAuthorization = false;
    this.authorizersLoaded = false;
    this.editAuthorizationRequired.set(false);
    this.authorizers.set([]);
    this.authorizersError.set('');
    this.formInput.reset({
      id_provider: '',
      id_scales: 1,
      id_sucursal: '',
      id_storage: '',
      date_voucher: new Date(),
      registry_number: '',
      discount: 0,
      type_payment: 'EFECTIVO',
      on_account: 0,
      sumas: 0,
      total: 0,
      pay_to_credit: true,
      comments: null,
      account_input: null,
      id_bank: null,
      number_transaction: null,
      type_registry: 'BOLETA',
      is_paid: false,
      status: 'ACTIVE',
      referral_sources: '',
      old_customer: false,
      with_pickup: false,
      audit_reason: '',
      id_authorizer_user: null,
    });

    this.voucherFile = undefined;

    // ✅ BOLETA por defecto → habilitar registry_number
    this.formInput.get('registry_number')?.enable();

    this.blockedInputCredit.set(false);

    setTimeout(() => {
      this.onOldCustomerChange();
      this.selectTypePay();
    });
  }

  onOldCustomerChange(): void {
    const isOldCustomer = this.formInput.get('old_customer')?.value;
    const referralSourcesControl = this.formInput.get('referral_sources');

    if (isOldCustomer) {
      referralSourcesControl?.clearValidators();
      referralSourcesControl?.setValue('');
    } else {
      referralSourcesControl?.setValidators([Validators.required]);
    }
    referralSourcesControl?.updateValueAndValidity();
  }

  refreshEditAuthorizationPolicy(): void {
    if (!this.inputsService.isEdit) {
      for (const control of Object.values(this.formInput.controls)) control.enable({ emitEvent: false });
      this.latePriceCorrection.set(false);
      this.configureAuthorizationFields(false);
      return;
    }
    const currentInput = {
      ...this.formInput.getRawValue(),
      id_provider: this.providerSelect()?.id,
      id_storage: this.id_storage ?? this.formInput.get('id_storage')?.value,
    };
    const decision = resolvePurchasePricingDecision(
      this.inputsService.dataInputForEdit(),
      currentInput,
      this.inputsService.detailShopping(),
      this.validatorsService.user()?.role || '',
    );
    if (this.validatorsService.user()?.role === 'OPERADOR_BALANZA') {
      for (const control of Object.values(this.formInput.controls)) control.disable({ emitEvent: false });
    }
    if (decision.editWindowExpired && this.validatorsService.user()?.role !== 'OPERADOR_BALANZA' && !this.latePriceCorrection()) {
      this.latePriceCorrection.set(true);
      for (const [name, control] of Object.entries(this.formInput.controls)) {
        if (name !== 'audit_reason' && name !== 'id_authorizer_user') control.disable({ emitEvent: false });
      }
      this.formInput.get('audit_reason')?.enable({ emitEvent: false });
      this.formInput.get('id_authorizer_user')?.enable({ emitEvent: false });
    }
    const required = this.serverRequiresAuthorization || decision.requiresAuthorization;
    this.configureAuthorizationFields(required);
    if (required) this.loadAuthorizers();
  }

  private configureAuthorizationFields(required: boolean): void {
    this.editAuthorizationRequired.set(required);
    const reason = this.formInput.get('audit_reason');
    const authorization = this.formInput.get('id_authorizer_user');
    reason?.setValidators(required ? [Validators.required, Validators.minLength(5)] : []);
    authorization?.setValidators(required ? [Validators.required] : []);
    if (!required) {
      reason?.setValue('', { emitEvent: false });
      authorization?.setValue(null, { emitEvent: false });
    }
    reason?.updateValueAndValidity({ emitEvent: false });
    authorization?.updateValueAndValidity({ emitEvent: false });
  }

  handlePurchaseEditAuthorizationError(error: unknown): void {
    this.serverRequiresAuthorization = true;
    this.configureAuthorizationFields(true);
    this.loadAuthorizers();
    void Swal.fire({
      title: 'Autorización requerida',
      text: purchaseEditAuthorizationMessage(error),
      icon: 'warning',
      customClass: { container: 'swal-alert' },
    });
  }

  loadAuthorizers(): void {
    if (this.authorizersLoaded || this.loadingAuthorizers()) return;
    this.loadingAuthorizers.set(true);
    this.authorizersError.set('');
    this.authorizers.set([]);
    this.authorizationApi.getAuthorizers().subscribe({
      next: ({ users }) => {
        this.authorizersLoaded = true;
        this.authorizers.set(users.map(user => ({
          id: user.id, label: user.full_names + ' · ' + (user.role === 'ADMINISTRADOR' ? 'Administrador' : 'Encargado')
        })));
        if (!users.length) this.authorizersError.set('No hay administradores o encargados activos disponibles.');
        this.loadingAuthorizers.set(false);
      },
      error: (error) => {
        this.authorizersLoaded = false;
        if (isPurchaseEditPermissionDenied(error)) {
          this.loadingAuthorizers.set(false);
          this.inputsService.showModalSaveInput = false;
          this.inputsService.isEdit = false;
          this.inputsService.resetInput();
          void this.router.navigateByUrl('/inputs/query-inputs');
          return;
        }
        this.authorizersError.set('No se pudo cargar la lista de responsables. Intente nuevamente.');
        this.loadingAuthorizers.set(false);
      }
    });
  }

  onVoucherFileChange(event: any) {
    const file: File | undefined = event.target.files?.[0];
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['png', 'jpg', 'jpeg', 'webp', 'pdf'].includes(extension || '')) {
      void Swal.fire('Formato no permitido', 'Adjunte un archivo PNG, JPG, JPEG, WEBP o PDF.', 'warning');
      event.target.value = '';
      return;
    }
    if (file.size > 8033987) {
      void Swal.fire('Archivo muy grande', 'El comprobante no puede superar los 8 MB.', 'warning');
      event.target.value = '';
      return;
    }

    this.voucherFile = file;
  }

  removeVoucherFile() {
    this.voucherFile = undefined;
  }
}
