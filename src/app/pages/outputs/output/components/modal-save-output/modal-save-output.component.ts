import {
  Component,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { OutputService } from '../../../services/output.service';
import { BankService } from 'src/app/pages/managements/services/bank.service';
import { ScalesService } from 'src/app/pages/inventories/services/scales.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { FormBuilder, FormGroup, UntypedFormGroup, Validators } from '@angular/forms';
import { AuthService } from 'src/app/auth/auth.service';
import { Scale } from 'src/app/pages/inventories/interfaces/scale.interface';
import { Bank } from 'src/app/pages/managements/interfaces/bank.interface';
import { CajaPaymentAccount, CajaService } from 'src/app/pages/caja/services/caja.service';
import { NewOutputForm } from '../../../interfaces/output.interface';
import Swal from 'sweetalert2';
import { TransportCompanyService } from 'src/app/pages/managements/services/trasport-company.service';
import {
  CargoTruck,
  Chauffeur,
  TransportCompany,
} from 'src/app/pages/managements/interfaces/trasport_company.interfaces';
import { ComponentsService } from 'src/app/core/services/components.service';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { RegistryNumberApiService } from 'src/app/core/services/registry-number-api.service';
import { registryNumberAvailabilityValidator } from 'src/app/core/validators/registry-number-availability.validator';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-modal-save-output',
  templateUrl: './modal-save-output.component.html',
  styleUrls: ['./modal-save-output.component.scss'],
})
export class ModalSaveOutputComponent implements OnInit {
  outputService = inject(OutputService);
  bankService = inject(BankService);
  cajaService = inject(CajaService);
  scalesService = inject(ScalesService);
  validatorsService = inject(ValidatorsService);
  decimalFormat = inject(DecimalFormatService);
  fb = inject(FormBuilder);
  authService = inject(AuthService);
  transportCompanyService = inject(TransportCompanyService);
  componentService = inject(ComponentsService);
  private registryNumberApi = inject(RegistryNumberApiService);
  private route = inject(ActivatedRoute);
  types_pay = signal([
    { name: 'EFECTIVO' },
    { name: 'CHEQUE' },
    { name: 'TRANSFERENCIA' },
  ]);
  types_comprobante = signal([{ name: 'FACTURA' }, { name: 'PREVENTA' }]);
  types_origin = signal([
    { name: 'RECUMET BOLIVIA SRL' },
    { name: 'PRODMETAL FUNDICION' },
    { name: 'COBOCE IRPA IRPA' },
    { name: 'FANACIM' },
    { name: 'ICE INGENIEROS' },
    { name: 'CIASA - SAN AURELIO' },
  ]);
  transportCompanies = signal<TransportCompany[]>([]);
  selectedTransportCompany = signal<TransportCompany | null>(null);
  quickCompanyVisible = signal(false);
  quickChauffeurVisible = signal(false);
  quickTruckVisible = signal(false);
  quickCompanyForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(174), this.validatorsService.isSpacesInDynamicTxt]],
    nit: [''], cellphone: [''], city: [''], address: [''],
  });
  quickChauffeurForm = this.fb.group({
    full_names: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(174), this.validatorsService.isSpacesInDynamicTxt]],
    number_document: [''],
  });
  quickTruckForm = this.fb.group({
    placa: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(25), this.validatorsService.isSpacesInDynamicTxt]],
  });
  types_destination = signal([
    { name: 'ARICA CHILE' },
    { name: 'IQUIQUE CHILE' },
    { name: 'AREQUIPA CHILE' },
    { name: 'LIMA PERU' },
    { name: 'PIZCO PERU' },
    { name: 'COCHABAMBA' },
    { name: 'LA PAZ' },
    { name: 'SUCRE' },
    { name: 'SANTA CRUZ' },
    { name: 'ORURO' },
  ]);
  types_agencia = signal([{ name: 'IMES LTDA.' }, { name: 'NAVITRANES' }]);
  types_trans_mariti = signal([
    { name: 'MSC' },
    { name: 'CMA CGM' },
    { name: 'MAERSK' },
    { name: 'COSCOQ' },
    { name: 'GRENN PEACE' },
    { name: 'ONE' },
  ]);
  types_containers = signal([
    { name: '20 PIES' },
    { name: '40 PIES ESTANDAR' },
    { name: '40 PIES HIGH CUBE' },
  ]);
  scalas = signal<Scale[]>([]);
  chauffeurs = signal<Chauffeur[]>([]);
  allCargoTrucks = signal<CargoTruck[]>([]);
  cargoTrucksSelect = signal<CargoTruck[]>([]);
  banks = signal<Bank[]>([]);
  cashboxAccounts = signal<CajaPaymentAccount[]>([]);
  blockedOutputCredit = signal(false);
  loading = signal(false);
  types_registry = computed(() => this.outputService.types_registry());
  clientSelect = computed(() => this.outputService.clientSelect());
  totalSummary = computed(() =>
    this.decimalFormat.total(this.outputService
      .detailSale().map(product => product.import)),
  );
  types_output = computed(() => this.outputService.types_output());

  @Input({ required: true }) id_sucursal: number | null = null;
  @Input({ required: true }) id_storage: number | null = null;
  formOutput: UntypedFormGroup = this.fb.group({
    output_data: this.fb.group({
      date_output: [new Date(), [Validators.required]],
      voucher: ['MENOR', [Validators.required]],
      open_truck: [false, [Validators.required]],
      id_client: [null, []],
      id_scale: [1, [Validators.required]],

      id_sucursal: ['', [Validators.required]],
      id_storage: ['', [Validators.required]],
      type_voucher: ['PREVENTA', [Validators.required]],
      type_registry: ['BOLETA', [Validators.required]],
      number_registry: ['', [Validators.maxLength(50)]],
      pay_to_credit: [false, [Validators.required]], //TRUE:CREDITO  FALSE:CONTADO
      on_account: [0, [Validators.min(0), Validators.required]],
      sub_total: [0, [Validators.min(0), Validators.required]],
      discount: [0, [Validators.min(0), Validators.required]],
      total: [0, [Validators.min(0), Validators.required]],
      type_payment: ['EFECTIVO', [Validators.required]],
      comments: [null, []],
      id_bank: [null, []],
      id_cashbox_account: [null, []],
      account_output: [null, []],
      status: ['ACTIVE'],
    }),
    output_big: this.fb.group({
      id_transport_company: [null],
      origin: ['RECUMET BOLIVIA SRL', []],
      destination: ['ARICA CHILE', []],
      chauffeur: [null, []],
      id_cargo_truck: [null, []],
      agencia: ['IMES LTDA.', []],
      trans_mariti: ['MSC', []],
      number_factura: [null, []],
      number_precinto: [null, []],
      poliza_seguro: [null, []],
      type_container: ['20 PIES', []],
      number_contenedor: [null, []],
    }),
  });

  ngOnInit(): void {
    this.formOutput.get('output_data.number_registry')?.setAsyncValidators(
      registryNumberAvailabilityValidator(this.registryNumberApi, () => ({
        operation: 'output',
        branchId: Number(this.id_sucursal || this.formOutput.get('output_data.id_sucursal')?.value),
        typeRegistry: this.formOutput.get('output_data.type_registry')?.value,
        excludeId: this.outputService.isEdit ? this.outputService.dataOutputForEdit()?.id : null,
        originalNumber: this.outputService.isEdit ? this.outputService.dataOutputForEdit()?.number_registry : null,
        originalBranchId: this.outputService.isEdit ? this.outputService.dataOutputForEdit()?.id_sucursal : null,
        originalTypeRegistry: this.outputService.isEdit ? this.outputService.dataOutputForEdit()?.type_registry : null,
      })),
    );
    this.getAllScales();
    this.getAllBanks();
    this.loadCashboxAccounts();
    this.getAllTrasportCompanies();
  }
saveOutput() {
  if (this.loading()) return;
  this.formOutput.markAllAsTouched();

  // 🔹 Set datos necesarios
  this.formOutput.patchValue({
    output_data: {
      id_client: this.clientSelect()?.id ?? null,
      id_sucursal: this.id_sucursal,
      id_storage: this.id_storage,
    },
  });

  // 🔹 Validación: crédito requiere cliente
  if (
    !this.clientSelect() &&
    this.formOutput.get('output_data.pay_to_credit')!.value
  ) {
    return;
  }

  // 🔹 Obtener valores
  const typeRegistry =
    this.formOutput.get('output_data.type_registry')?.value;

  const numberRegistry =
    this.formOutput.get('output_data.number_registry')?.value;

  const numberControl =
    this.formOutput.get('output_data.number_registry');

  // 🔹 Validación MANUAL primero (ANTES del .valid)
  if (typeRegistry !== 'SIN FICHA') {
    if (!numberRegistry || !numberRegistry.toString().trim()) {
      numberControl?.setErrors({ required: true });
      numberControl?.markAsTouched();
      return;
    }
  } else {
    // ✅ Asegurar que NO tenga errores si es SIN FICHA
    numberControl?.setErrors(null);
  }

  // 🔥 Recién aquí validación global
  if (!this.formOutput.valid) return;
  if (!this.validateSaleDetails()) return;

  this.loading.set(true);
  const releaseWriteLoader = this.validatorsService.beginWriteLoading();

  // 🔹 Detalle
  const outputDetail = this.outputService.detailSale().map((prod) => ({
    quantity: prod.quantity,
    cost: prod.costo,
    price: prod.price_select!,
    total: prod.import,
    id_product: prod.id,
    status: 'ACTIVE',
  }));

  const { output_data, output_big } = this.formOutput.getRawValue();
  const selectedCashbox = String(this.route.snapshot.queryParamMap.get('cashbox_type') || 'CHICA').toUpperCase();
  output_data.cashbox_type = selectedCashbox === 'MAYOR' ? 'MAYOR' : 'CHICA';
  delete output_big.id_transport_company;

  // 🔹 SIN FICHA → eliminar número
  if (output_data.type_registry === 'SIN FICHA') {
    delete output_data.number_registry;
  }

  // 🔹 Chauffeur
  output_big.id_chauffeur = this.formOutput.get(
    'output_big.chauffeur'
  )?.value?.id;

  const data: NewOutputForm = {
    output_data,
    output_big,
    output_details: outputDetail,
  };

  this.outputService.postNewOutput(data).subscribe({
    next: (resp) => {
      Swal.fire({
        title: 'Éxito!',
        text: `Venta registrada exitosamente`,
        icon: 'success',
        showClass: { popup: 'animated animate fadeInDown' },
        customClass: { container: 'swal-alert' },
      });

      this.outputService.showModalSaveInput = false;
      this.outputService.resetOutput();

      if (
        this.outputService._outputConfig.printAfter &&
        this.canPrintAfterSave()
      ) {
        this.outputService.printPdfReport(resp.id_output);
      }

      this.componentService.clearInputSearch$.next(true);
    },
    error: (error) => {
      this.loading.set(false);
      releaseWriteLoader();
      this.showSaveError(error, 'No se pudo registrar la venta');
    },
    complete: () => { this.loading.set(false); releaseWriteLoader(); },
  });
}

  selectTypeRegistry(value?: string) {
  const group = this.formOutput.get('output_data') as FormGroup;
  const control = group.get('number_registry');

  if (!control) return;

  const type = value ?? group.get('type_registry')?.value;

  if (type === 'SIN FICHA') {
    control.clearValidators();
    control.setErrors(null); // ✅ ESTA ES LA CLAVE
    control.setValue(null);
    control.disable();
  } else {
    control.setValidators([Validators.required]);
    control.enable();
  }

  control.updateValueAndValidity();
}

  editOutput() {
  if (this.loading()) return;
  this.formOutput.markAllAsTouched();

  // 🔹 Set datos necesarios
  this.formOutput.patchValue({
    output_data: {
      id_client: this.clientSelect()?.id ?? null,
      id_sucursal: this.id_sucursal,
      id_storage: this.id_storage,
    },
  });

  // 🔹 Validación: crédito requiere cliente
  if (
    !this.clientSelect() &&
    this.formOutput.get('output_data.pay_to_credit')!.value
  ) {
    return;
  }

  // 🔹 Obtener valores
  const typeRegistry =
    this.formOutput.get('output_data.type_registry')?.value;

  const numberRegistry =
    this.formOutput.get('output_data.number_registry')?.value;

  const numberControl =
    this.formOutput.get('output_data.number_registry');

  // 🔥 VALIDACIÓN MANUAL PRIMERO
  if (typeRegistry !== 'SIN FICHA') {
    if (!numberRegistry || !numberRegistry.toString().trim()) {
      numberControl?.setErrors({ required: true });
      numberControl?.markAsTouched();
      return;
    }
  } else {
    // ✅ limpiar errores si es SIN FICHA
    numberControl?.setErrors(null);
  }

  // 🔥 VALIDACIÓN GLOBAL DESPUÉS
  if (!this.formOutput.valid) return;
  if (!this.validateSaleDetails()) return;

  this.loading.set(true);

  const inputDetail = this.outputService.detailSale().map((prod) => ({
    quantity: prod.quantity,
    cost: prod.costo,
    price: prod.price_select!,
    total: prod.import,
    id_product: prod.id,
    status: 'ACTIVE',
  }));

  const { output_data, output_big } = this.formOutput.getRawValue();
  const selectedCashbox = String(this.route.snapshot.queryParamMap.get('cashbox_type') || 'CHICA').toUpperCase();
  output_data.cashbox_type = selectedCashbox === 'MAYOR' ? 'MAYOR' : 'CHICA';
  delete output_big.id_transport_company;

  // 🔹 SIN FICHA → eliminar número
  if (output_data.type_registry === 'SIN FICHA') {
    delete output_data.number_registry;
  }

  // 🔹 Chauffeur seguro (evita errores si viene null)
  output_big.id_chauffeur = this.formOutput.get(
    'output_big.chauffeur'
  )?.value?.id ?? null;

  const data: NewOutputForm = {
    output_data,
    output_big,
    output_details: inputDetail,
  };

  this.outputService
    .putUpdateOutput(this.outputService.dataOutputForEdit()!.id, data)
    .subscribe({
      next: (resp) => {
        Swal.fire({
          title: 'Éxito!',
          text: `Venta Modificada exitosamente`,
          icon: 'success',
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert' },
        });

        this.outputService.showModalSaveInput = false;
        this.outputService.isEdit = false;
        this.outputService.resetOutput();

        if (
          this.outputService._outputConfig.printAfter &&
          this.canPrintAfterSave()
        ) {
          this.outputService.printPdfReport(resp.id_output);
        }

        this.componentService.clearInputSearch$.next(true);
      },
      error: (error) => {
        this.loading.set(false);
        this.showSaveError(error, 'No se pudo modificar la venta');
      },
      complete: () => this.loading.set(false),
    });
}

canPrintAfterSave(): boolean {
  const typeRegistry = this.formOutput.get('output_data.type_registry')?.value;
  const registryNumber = this.formOutput.get('output_data.number_registry')?.value;

  if (typeRegistry === 'SIN FICHA') return true;

  return !!registryNumber?.toString().trim();
}

private validateSaleDetails(): boolean {
  const details = this.outputService.detailSale();
  if (!details.length) {
    void Swal.fire('Agregue productos a la venta', 'Seleccione al menos un producto y registre su cantidad antes de continuar.', 'warning');
    return false;
  }
  const invalid = details.find(product => !Number.isFinite(Number(product.quantity)) || Number(product.quantity) <= 0
    || !Number.isFinite(Number(product.price_select)) || Number(product.price_select) < 0);
  if (invalid) {
    void Swal.fire('Detalle de venta inválido', `${invalid.name}: la cantidad debe ser mayor que cero y el precio no puede ser negativo.`, 'warning');
    return false;
  }
  return true;
}

private showSaveError(error: any, title: string): void {
  const errors = error?.error?.errors;
  const message = Array.isArray(errors) && errors.length
    ? errors.map((item: any) => item?.msg).filter(Boolean).join('\n')
    : error?.error?.msg || error?.error?.message || 'La operación fue revertida. Revise los datos y vuelva a intentar.';
  const paths = Array.isArray(errors) ? errors : [];
  for (const item of paths) {
    const path = String(item.path || item.param || '').replace(/^body\./, '');
    const control = this.formOutput.get(path);
    if (!control || !item.msg) continue;
    control.setErrors({ ...(control.errors || {}), serverMessage: item.msg });
    control.markAsTouched();
  }
  const details = Array.isArray(error?.error?.details) ? error.error.details : [];
  const diagnostic = details.map((item: any) => {
    const product = item.product_cod || `producto ${item.product_id}`;
    return `${product}, sucursal ${item.sucursal_id}, almacén ${item.storage_id}: Stock ${item.stock ?? item.stock_before ?? 'sin dato'}, Kardex ${item.kardex ?? item.kardex_before ?? 'sin dato'}`;
  }).join('\n');
  void Swal.fire(title, diagnostic ? `${message}\n\nDiferencia Stock–Kardex:\n${diagnostic}` : message, 'error');
}

fieldError(path: string, label: string): string {
  const control = this.formOutput.get(path);
  if (!control?.touched || !control.errors) return '';
  if (control.errors['serverMessage']) return control.errors['serverMessage'];
  if (control.errors['required']) return `Complete ${label.toLowerCase()}.`;
  if (control.errors['min']) return `${label} no puede ser menor que ${control.errors['min'].min}.`;
  if (control.errors['max']) return `${label} no puede superar ${control.errors['max'].max}.`;
  if (control.errors['registryNumberTaken']) return 'Este número ya está registrado para el tipo de pesaje y sucursal seleccionados.';
  if (control.errors['registryNumberCheckFailed']) return 'No se pudo comprobar si el número de pesaje está repetido. Revise la conexión y vuelva a verificar.';
  if (control.errors['minlength']) return `${label} debe tener al menos ${control.errors['minlength'].requiredLength} caracteres.`;
  if (control.errors['maxlength']) return `${label} no puede superar ${control.errors['maxlength'].requiredLength} caracteres.`;
  return `Revise ${label.toLowerCase()}.`;
}

  selectTypePay() {
    const type_pay = this.formOutput.get('output_data.type_payment')?.value;
    this.formOutput.patchValue({
      output_data: { account_output: null, id_bank: null, id_cashbox_account: null },
    });
    if (type_pay != 'EFECTIVO') {
      this.formOutput
        .get('output_data.account_output')
        ?.setValidators([Validators.required]);
      this.formOutput
        .get('output_data.id_bank')
        ?.setValidators([Validators.required]);
      this.formOutput.get('output_data.id_cashbox_account')?.setValidators([Validators.required]);
    } else {
      this.formOutput.get('output_data.account_output')?.clearValidators();
      this.formOutput.get('output_data.id_bank')?.clearValidators();
      this.formOutput.get('output_data.id_cashbox_account')?.clearValidators();
    }
    this.formOutput.get('output_data.account_output')?.updateValueAndValidity();
    this.formOutput.get('output_data.id_bank')?.updateValueAndValidity();
    this.formOutput.get('output_data.id_cashbox_account')?.updateValueAndValidity();
  }

  selectTypeOutput() {
    const type_output = this.formOutput.get('output_data.voucher')?.value;
    const companyControl = this.formOutput.get('output_big.id_transport_company');
    if (this.showTransportFields()) {
      companyControl?.setValidators([Validators.required]);
      this.formOutput
        .get('output_big.chauffeur')
        ?.setValidators([Validators.required]);
      this.formOutput
        .get('output_big.id_cargo_truck')
        ?.setValidators([Validators.required]);
    } else {
      companyControl?.clearValidators();
      this.formOutput.get('output_big.chauffeur')?.clearValidators();
      this.formOutput.get('output_big.id_cargo_truck')?.clearValidators();
    }
    this.formOutput.get('output_big.chauffeur')?.updateValueAndValidity();
    this.formOutput.get('output_big.id_cargo_truck')?.updateValueAndValidity();
    companyControl?.updateValueAndValidity();
  }

  selectCargoTrucks() {
    const id_trasport_company = this.formOutput.get(
      'output_big.chauffeur',
    )?.value?.id_trasport_company ?? this.selectedTransportCompany()?.id;
    const cargoTrucksSelect = id_trasport_company
      ? this.allCargoTrucks().filter((truck) => truck.id_trasport_company === id_trasport_company)
      : [];
    this.cargoTrucksSelect.set(cargoTrucksSelect);
  }

  showTransportFields(): boolean {
    const voucher = this.formOutput.get('output_data.voucher')?.value;
    return voucher === 'MAYOR. NACIONAL' || voucher === 'MAYOR. EXTERIOR';
  }

  onChangeTransportCompany(id: number | string | null): void {
    const company = this.transportCompanies().find((item) => item.id === Number(id)) ?? null;
    this.selectedTransportCompany.set(company);
    this.chauffeurs.set(company?.chauffeurs ?? []);
    this.cargoTrucksSelect.set(company?.cargo_trucks ?? []);
    this.formOutput.patchValue({ output_big: { chauffeur: null, id_cargo_truck: null } });
  }

  openQuickCompany(): void {
    this.quickCompanyForm.reset({ name: '', nit: '', cellphone: '', city: '', address: '' });
    this.quickCompanyVisible.set(true);
  }

  openQuickChauffeur(): void {
    this.quickChauffeurForm.reset({ full_names: '', number_document: '' });
    this.quickChauffeurVisible.set(true);
  }

  openQuickTruck(): void {
    this.quickTruckForm.reset({ placa: '' });
    this.quickTruckVisible.set(true);
  }

  createQuickCompany(): void {
    this.quickCompanyForm.markAllAsTouched();
    if (this.quickCompanyForm.invalid) return;
    const companyData = this.quickCompanyForm.getRawValue();
    this.transportCompanyService.postNew({
      ...companyData,
      name: companyData.name!.trim(),
      cellphone: companyData.cellphone ? Number(companyData.cellphone) : null,
      status: true,
    }).subscribe({
      next: (response: any) => {
        const company: TransportCompany = response.trasport_company;
        this.transportCompanies.update((items) => [...items, { ...company, chauffeurs: [], cargo_trucks: [] }]);
        this.onChangeTransportCompany(company.id);
        this.quickCompanyVisible.set(false);
      },
    });
  }

  createQuickChauffeur(): void {
    const company = this.selectedTransportCompany();
    if (!company) return;
    this.quickChauffeurForm.markAllAsTouched();
    if (this.quickChauffeurForm.invalid) return;
    this.transportCompanyService.postNewChauffeur({ ...this.quickChauffeurForm.getRawValue(), id_trasport_company: company.id, status: true } as any).subscribe({
      next: (response: any) => {
        const chauffeur: Chauffeur = response.chauffeur;
        this.chauffeurs.update((items) => [...items, chauffeur]);
        this.transportCompanies.update((items) => items.map((item) => item.id === company.id ? { ...item, chauffeurs: [...item.chauffeurs, chauffeur] } : item));
        this.formOutput.get('output_big.chauffeur')?.setValue(chauffeur);
        this.selectCargoTrucks();
        this.quickChauffeurVisible.set(false);
      },
    });
  }

  createQuickTruck(): void {
    const company = this.selectedTransportCompany();
    if (!company) return;
    this.quickTruckForm.markAllAsTouched();
    if (this.quickTruckForm.invalid) return;
    this.transportCompanyService.postNewCargoTruck({ ...this.quickTruckForm.getRawValue(), id_trasport_company: company.id, status: true } as any).subscribe({
      next: (response: any) => {
        const truck: CargoTruck = response.cargo_truck;
        this.allCargoTrucks.update((items) => [...items, truck]);
        this.cargoTrucksSelect.update((items) => [...items, truck]);
        this.transportCompanies.update((items) => items.map((item) => item.id === company.id ? { ...item, cargo_trucks: [...item.cargo_trucks, truck] } : item));
        this.formOutput.get('output_big.id_cargo_truck')?.setValue(truck.id);
        this.quickTruckVisible.set(false);
      },
    });
  }

  getAllScales() {
    this.scalesService.getAllAndSearch(1, 1000, true).subscribe({
      next: (resp) => this.scalas.set(resp.scales.data),
      error: () => this.scalas.set([]),
    });
  }

  getAllTrasportCompanies() {
    this.transportCompanyService.getAllAndSearch(1, 1000, true).subscribe({
      next: (resp) => {
        const companies = resp.trasport_company.data;
        this.transportCompanies.set(companies);
        this.chauffeurs.set(companies.flatMap((company) => company.chauffeurs));
        this.allCargoTrucks.set(companies.flatMap((company) => company.cargo_trucks));
        if (this.outputService.isEdit) this.syncTransportCompanyForEdit();
      },
      error: () => {
        this.transportCompanies.set([]);
        this.chauffeurs.set([]);
        this.allCargoTrucks.set([]);
        this.cargoTrucksSelect.set([]);
      },
    });
  }

  getAllBanks() {
    this.bankService.getAllAndSearch(1, 1000, true).subscribe({
      next: (resp) => this.banks.set(resp.banks.data),
      error: () => this.banks.set([]),
    });
  }

  cashboxBankOptions(): Array<CajaPaymentAccount & { label: string }> {
    return this.cashboxAccounts().filter(account => account.type === 'BANK').map(account => ({
      ...account,
      label: `${account.name}${account.account_reference ? ` · ${account.account_reference}` : ''}`,
    }));
  }

  loadCashboxAccounts(): void {
    const branchId = Number(this.id_sucursal || this.validatorsService.id_sucursal());
    const requestedType = String(this.route.snapshot.queryParamMap.get('cashbox_type') || 'CHICA').toUpperCase();
    const cashboxType = requestedType === 'MAYOR' ? 'MAYOR' : 'CHICA';
    if (!Number.isInteger(branchId) || branchId < 1) { this.cashboxAccounts.set([]); return; }
    this.cajaService.getCajaPaymentAccounts(branchId, cashboxType).subscribe({
      next: response => this.cashboxAccounts.set(response.accounts || []),
      error: () => this.cashboxAccounts.set([]),
    });
  }

  selectCashboxBankAccount(): void {
    const account = this.cashboxAccounts().find(item => Number(item.id_cuenta) === Number(this.formOutput.get('output_data.id_cashbox_account')?.value));
    if (!account) return;
    const patch: Record<string, unknown> = { id_bank: account.id_bank };
    if (this.formOutput.get('output_data.type_payment')?.value !== 'CHEQUE') patch['account_output'] = account.account_reference || '';
    this.formOutput.patchValue({ output_data: patch });
  }

  onChangeDescuento() {
    /* This code is calculating the total value based on the values of three form inputs: 'sub_total',
    'discount', and 'on_account'. */
    const sumas_total = this.formOutput.get('output_data.sub_total')?.value;
    const descuento = this.formOutput.get('output_data.discount')?.value;
    const total = this.decimalFormat.roundToConfiguredDecimals(this.decimalFormat.subtract(sumas_total, descuento), 'money');
    this.formOutput.get('output_data.total')?.setValue(total);
    /* The code is checking if the value of the 'on_account' form input is greater than the calculated 'total'
    value. If it is, then it sets the value of the 'on_account' form input to be equal to the
    'total' value. This ensures that the 'on_account' value does not exceed the total value. */
    const on_account = this.formOutput.get('output_data.on_account')?.value;
    if (on_account > total) {
      this.formOutput.get('output_data.on_account')?.setValue(total);
    }
  }

  onShowModal() {
    this.formOutput.patchValue({
      output_data: {
        sub_total: this.totalSummary(),
        total: this.totalSummary(),
      },
    });


    if (this.outputService.isEdit) {
      const output_edit = this.outputService.dataOutputForEdit();
      const on_account = output_edit?.accounts_receivable?.monto_abonado ?? 0;
      const abonos = output_edit?.accounts_receivable?.abonosAccountsReceivable;
      if (abonos && abonos.length > 1) {
        //no podemos editar el monto abonado. asi que bloquear
        this.blockedOutputCredit.set(true);
      }
      this.formOutput.patchValue({
        output_data: {
          voucher: output_edit?.voucher,
          open_truck: output_edit?.outputBig?.poliza_seguro ? true : false,
          id_client: output_edit?.id_client,
          date_output: new Date(output_edit!.date_output),
          id_scale: output_edit?.id_scale,
          id_sucursal: output_edit?.id_sucursal,
          id_storage: output_edit?.id_storage,
          type_voucher: output_edit?.type_voucher,
          type_registry: output_edit?.type_registry,
          number_registry: output_edit?.number_registry,
          pay_to_credit: output_edit?.type_output == 'CONTADO' ? false : true, //TRUE:CREDITO  FALSE:CONTADO
          on_account: on_account,
          //sub_total: output_edit?.sub_total,
          discount: output_edit?.discount,
          //total: output_edit?.total,
          type_payment: output_edit?.type_payment,
          comments: output_edit?.comments,
          id_bank: output_edit?.id_bank,
          account_output: output_edit?.account_output,
          status: output_edit?.status,
        },
        output_big: {
          origin: output_edit?.outputBig?.origin,
          destination: output_edit?.outputBig?.destination,
          chauffeur: null,
          agencia: output_edit?.outputBig?.agencia,
          trans_mariti: output_edit?.outputBig?.trans_mariti,
          number_factura: output_edit?.outputBig?.number_factura,
          number_precinto: output_edit?.outputBig?.number_precinto,
          poliza_seguro: output_edit?.outputBig?.poliza_seguro,
          type_container: output_edit?.outputBig?.type_container,
          number_contenedor: output_edit?.outputBig?.number_contenedor,
        },
      });
      this.syncTransportCompanyForEdit();
      this.selectCargoTrucks();
      this.formOutput
        .get('output_big.id_cargo_truck')
        ?.setValue(output_edit?.outputBig?.id_cargo_truck);
      this.onChangeDescuento();
      this.selectTypeRegistry();
      this.selectTypeOutput();
    }
  }

  resetModal() {
    this.formOutput.patchValue({
      output_data: {
        voucher: 'MENOR',
        open_truck: false,
        id_client: null,
        id_scale: 1,
        id_sucursal: '',
        id_storage: '',
        type_voucher: '',
        type_registry: 'BOLETA',
        number_registry: '',
        pay_to_credit: false,
        on_account: 0,
        date_output: new Date(),
        sub_total: 0,
        discount: 0,
        total: 0,
        type_payment: 'EFECTIVO',
        comments: null,
        id_bank: null,
        account_output: null,
        status: 'ACTIVE',

      },
      output_big: {
        id_transport_company: null,
        origin: 'RECUMET BOLIVIA SRL',
        destination: 'ARICA CHILE',
        chauffeur: null,
        id_cargo_truck: null,
        agencia: 'IMES LTDA.',
        trans_mariti: 'MSC',
        number_factura: null,
        number_precinto: null,
        poliza_seguro: null,
        type_container: '20 PIES',
        number_contenedor: null,
      },
    });
  // ✅ Habilitar nuevamente por defecto
this.formOutput.get('output_data.number_registry')?.enable();

this.selectTypeRegistry(
  this.formOutput.get('output_data.type_registry')?.value
);
this.selectTypeOutput();
  }

  private syncTransportCompanyForEdit(): void {
    const output = this.outputService.dataOutputForEdit();
    const companyId = output?.outputBig?.chauffeur?.id_trasport_company;
    if (!companyId) return;
    const company = this.transportCompanies().find((item) => item.id === companyId);
    if (!company) return;
    const driver = company.chauffeurs.find((item) => item.id === output?.outputBig?.id_chauffeur)
      ?? company.chauffeurs.find((item) => item.id === output?.outputBig?.chauffeur?.id);
    this.selectedTransportCompany.set(company);
    this.chauffeurs.set(company.chauffeurs);
    this.cargoTrucksSelect.set(company.cargo_trucks);
    this.formOutput.get('output_big.id_transport_company')?.setValue(company.id);
    if (driver) this.formOutput.get('output_big.chauffeur')?.setValue(driver);
  }



}
