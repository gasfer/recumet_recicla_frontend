import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CajaPlantPersonnel, CajaPlantPersonnelPayload, CajaService } from '../../../services/caja.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { SucursalesService } from 'src/app/pages/managements/services/sucursales.service';
import { Sucursal } from 'src/app/pages/managements/interfaces/sucursales.interface';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-modal-new-detail-caja',
  templateUrl: './modal-new-detail-caja.component.html',
  styleUrls: ['./modal-new-detail-caja.component.css']
})
export class ModalNewDetailCajaComponent {

  cajaService       = inject(CajaService);
  validatorsService = inject(ValidatorsService);
  private sucursalesService = inject(SucursalesService);
  fb                = inject(FormBuilder);
  decimalLength     = signal(this.validatorsService.decimalLength());
  loading           = signal(false);

  @Output() save$ = new EventEmitter<boolean>();

  // ─── Fecha máxima ──────────────────────────────────────────────────────────
  today: Date = new Date();

  // ─── Opciones de pago ──────────────────────────────────────────────────────
  tipoPagoOptions = [
    { label: 'Efectivo',        value: 'EFECTIVO',        icon: 'fa-money-bill-wave' },
    { label: 'Cuenta bancaria', value: 'CUENTA_BANCARIA', icon: 'fa-building-columns' },
  ];

  // ─── Tipo registro ─────────────────────────────────────────────────────────
  tipoRegistroOptions = [
    { label: 'Gasto',  value: 'GASTO',  icon: 'fa-receipt' },
    { label: 'Activo', value: 'ACTIVO', icon: 'fa-boxes-stacked' },
  ];

  // ─── Catálogo de clasificaciones ───────────────────────────────────────────
  clasificacionOptions = [
    { label: 'Insumos consumibles',      value: 'INSUMOS_CONSUMIBLES',  tipoRegistro: 'GASTO'  },
    { label: 'Lubricantes y aceites',    value: 'LUBRICANTES',          tipoRegistro: 'GASTO'  },
    { label: 'Repuestos vehículos',      value: 'REPUESTOS_VEHICULOS',  tipoRegistro: 'GASTO'  },
    { label: 'Repuestos maquinaria',     value: 'REPUESTOS_MAQUINARIA', tipoRegistro: 'GASTO'  },
    { label: 'Mantenimiento preventivo', value: 'MANT_PREVENTIVO',      tipoRegistro: 'GASTO'  },
    { label: 'Mantenimiento correctivo', value: 'MANT_CORRECTIVO',      tipoRegistro: 'GASTO'  },
    { label: 'Servicios técnicos ext.',  value: 'SERV_TECNICOS',        tipoRegistro: 'GASTO'  },
    { label: 'Servicios básicos',        value: 'SERVICIOS_BASICOS',    tipoRegistro: 'GASTO'  },
    { label: 'Gastos administrativos',   value: 'GASTOS_ADMIN',         tipoRegistro: 'GASTO'  },
    { label: 'Refrigerios',              value: 'REFRIGERIOS',          tipoRegistro: 'GASTO'  },
    { label: 'Viáticos y transporte',    value: 'VIATICOS',             tipoRegistro: 'GASTO'  },
    { label: 'Otros gastos operativos',  value: 'OTROS_GASTOS',         tipoRegistro: 'GASTO'  },
    { label: 'Compra maquinaria',        value: 'COMPRA_MAQUINARIA',    tipoRegistro: 'ACTIVO' },
    { label: 'Compra vehículo',          value: 'COMPRA_VEHICULO',      tipoRegistro: 'ACTIVO' },
    { label: 'Herramientas',             value: 'HERRAMIENTAS',         tipoRegistro: 'ACTIVO' },
    { label: 'Muebles y equipos',        value: 'MUEBLES_EQUIPOS',      tipoRegistro: 'ACTIVO' },
  ];

  // ─── Tipo de uso (lubricantes) ─────────────────────────────────────────────
  tipoUsoOptions = [
    { label: 'Vehículo',   value: 'VEHICULO'   },
    { label: 'Maquinaria', value: 'MAQUINARIA' },
    { label: 'General',    value: 'GENERAL'    },
  ];

  // ─── Área solicitante (insumos consumibles) ────────────────────────────────
  areaSolicitanteOptions = [
    { label: 'Producción Aluminio', value: 'PROD_ALUMINIO'   },
    { label: 'Producción Cobre',    value: 'PROD_COBRE'      },
    { label: 'Producción RAEES',    value: 'PROD_RAEES'      },
    { label: 'Chatarra Fierro',     value: 'CHATARRA_FIERRO' },
    { label: 'Uso Recumet',         value: 'USO_RECUMET'     },
  ];

  // ─── Lista de vehículos ────────────────────────────────────────────────────
  vehiculosOptions = [
    { id: 'VH1', nombre: 'Vehículo 1',    tipo: 'VEHICULO', icono: 'fa-car'           },
    { id: 'VH2', nombre: 'Vehículo 2',    tipo: 'VEHICULO', icono: 'fa-car'           },
    { id: 'VH3', nombre: 'Vehículo 3',    tipo: 'VEHICULO', icono: 'fa-car'           },
    { id: 'VH4', nombre: 'Vehículo 4',    tipo: 'VEHICULO', icono: 'fa-car'           },
    { id: 'VH5', nombre: 'Vehículo 5',    tipo: 'VEHICULO', icono: 'fa-car'           },
    { id: 'GR1', nombre: 'Grúa 1',        tipo: 'VEHICULO', icono: 'fa-truck-moving'  },
    { id: 'GR2', nombre: 'Grúa 2',        tipo: 'VEHICULO', icono: 'fa-truck-moving'  },
    { id: 'MC1', nombre: 'Montacargas 1', tipo: 'VEHICULO', icono: 'fa-truck-ramp-box'},
    { id: 'MC2', nombre: 'Montacargas 2', tipo: 'VEHICULO', icono: 'fa-truck-ramp-box'},
  ];

  // ─── Lista de maquinaria ───────────────────────────────────────────────────
  maquinariasOptions = [
    { id: 'MQ1', nombre: 'Enfardadora UBC',      tipo: 'MAQUINARIA', icono: 'fa-gears' },
    { id: 'MQ2', nombre: 'Enfardadora Perfil',   tipo: 'MAQUINARIA', icono: 'fa-gears' },
    { id: 'MQ3', nombre: 'Enfardadora Plásticos',tipo: 'MAQUINARIA', icono: 'fa-gears' },
  ];


  /**
   * Lista unificada vehículos + maquinaria para mantenimiento.
   * Se usa en MANT_PREVENTIVO y MANT_CORRECTIVO.
   * Incluye un separador visual mediante la propiedad `separador`.
   */
  get equipoUnificadoOptions(): any[] {
    return [
      { id: '_SEP_VH', nombre: '── Vehículos ──',  tipo: 'SEPARADOR', disabled: true  },
      ...this.vehiculosOptions,
      { id: '_SEP_MQ', nombre: '── Maquinaria ──', tipo: 'SEPARADOR', disabled: true  },
      ...this.maquinariasOptions,
    ];
  }

  // ─── Tipo comprobante ──────────────────────────────────────────────────────
  tipoComprobanteOptions = [
    { label: 'Factura',         value: 'FACTURA'         },
    { label: 'Recibo',          value: 'RECIBO'          },
    { label: 'Nota de débito',  value: 'NOTA_DEBITO'     },
    { label: 'Ticket',          value: 'TICKET'          },
    { label: 'Sin comprobante', value: 'SIN_COMPROBANTE' },
  ];

  // ─── Opciones dinámicas ────────────────────────────────────────────────────
  clasificacionGastoOptions: any[] = [];
  cuentasBancarias:          any[] = [];   // TODO: cargar desde servicio
  expenseCategories: {id:number; name:string}[] = [];
  cashAccountId: number | null = null;
  //usuariosOptions:           any[] = [];   // TODO: cargar desde servicio
  archivoAdjunto:            File | null = null;
  isDraggingAttachment = false;
  attachmentError: string | null = null;
  personnelOptions: CajaPlantPersonnel[] = [];
  personnelBranchOptions: Sucursal[] = [];
  showPersonnelDialog = false;
  loadingPersonnel = signal(false);
  savingPersonnel = signal(false);
  personnelDocumentItems = [
    { key: 'doc_photos', label: 'Dos fotografías 4x4, fondo rojo' },
    { key: 'doc_police', label: 'Certificado de antecedentes penales' },
    { key: 'doc_cv', label: 'Currículum documentado y certificados' },
    { key: 'doc_guarantee', label: 'Fotocopias de garantía real y CI del garante' },
    { key: 'doc_guarantee_bill', label: 'Factura de luz del inmueble en garantía' },
    { key: 'doc_authorization', label: 'Carta de autorización del garante' },
    { key: 'doc_guarantee_sketch', label: 'Croquis del domicilio de la garantía' },
    { key: 'doc_ci', label: 'Fotocopia de CI del postulante' },
    { key: 'doc_home_bill', label: 'Factura de luz del postulante' },
    { key: 'doc_additional_bill', label: 'Comprobante adicional de servicio básico' },
    { key: 'doc_home_sketch', label: 'Croquis del domicilio actual' },
    { key: 'doc_references', label: 'Dos números de referencia para emergencias' },
    { key: 'doc_additional', label: 'Documentación adicional revisada' },
  ];

  onDialogShow(): void {
    const now = new Date();
    const currentDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    this.today = currentDate;
    this.form.get('fecha')?.setValue(currentDate);
    this.form.get('fecha')?.markAsPristine();
    this.loadCajaCatalogs();
  }

  loadCajaCatalogs(): void {
    const branchId = this.validatorsService.id_sucursal();
    this.cajaService.getCajaAccounts(branchId, this.cajaService.cashboxType).subscribe({ next: response => {
      this.cashAccountId = response.accounts.find(account => account.type === 'CASH')?.id_cuenta || null;
      this.cuentasBancarias = response.accounts.filter(account => account.type !== 'CASH').map(account => ({ id: account.id_cuenta, nombre: account.name }));
    }});
    if (!this.isIncome) {
      this.cajaService.getExpenseCategories().subscribe({ next: response => this.expenseCategories = response.categories || [] });
      this.loadPersonnel(branchId);
    }
  }

  private loadPersonnel(branchId: number): void {
    if (!branchId) { this.personnelOptions = []; return; }
    this.loadingPersonnel.set(true);
    this.cajaService.getCajaPersonnel(branchId).subscribe({
      next: response => { this.personnelOptions = response.personnel || []; this.loadingPersonnel.set(false); },
      error: () => { this.personnelOptions = []; this.loadingPersonnel.set(false); },
    });
  }

  openPlantPersonnelForm(): void {
    const now = new Date();
    this.personnelForm.reset({ full_name: '', ci: '', cellphone: '', job_title: '', area: '', email: '', address: '', branch_ids: [this.validatorsService.id_sucursal()], emergency_name: '', emergency_phone: '', emergency_relationship: '', notes: '', registration_date: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`, has_children: false, has_company_family: false, studying: false });
    this.personnelForm.markAsPristine();
    this.personnelForm.markAsUntouched();
    this.personnelBranchOptions = [];
    this.sucursalesService.getAllAndSearch(1, 500, true).subscribe({
      next: response => {
        const user = this.validatorsService.user();
        const all = response.sucursales.data || [];
        const permitted = ['ADMINISTRADOR', 'DESARROLLADOR'].includes(user?.role || '')
          ? all
          : all.filter(branch => user?.assign_sucursales?.some(assignment => assignment.id_sucursal === branch.id));
        this.personnelBranchOptions = permitted;
        const current = this.validatorsService.id_sucursal();
        const selected = permitted.some(branch => branch.id === current) ? current : permitted[0]?.id;
        this.personnelForm.patchValue({ branch_ids: selected ? [selected] : [] });
        this.showPersonnelDialog = true;
      },
      error: () => Swal.fire({ title: 'No se cargaron las sucursales', text: 'Vuelve a intentarlo antes de registrar a la persona.', icon: 'warning', customClass: { container: 'swal-alert' } }),
    });
  }

  savePlantPersonnel(): void {
    this.personnelForm.markAllAsTouched();
    if (this.personnelForm.invalid || this.savingPersonnel()) return;
    const values: any = this.personnelForm.getRawValue();
    const branchIds = (values.branch_ids || []).map(Number).filter((id: number) => Number.isInteger(id) && id > 0);
    if (!branchIds.length) { this.personnelForm.get('branch_ids')?.setErrors({ required: true }); return; }
    const payload: CajaPlantPersonnelPayload = {
      ...values,
      full_name: String(values.full_name).trim().replace(/\s+/g, ' '),
      ci: String(values.ci).trim().toUpperCase(),
      cellphone: String(values.cellphone).trim(),
      branch_ids: branchIds,
      children: values.has_children ? [1,2,3,4,5].map(i => ({ name: String(values[`child_${i}_name`] || '').trim(), age: values[`child_${i}_age`] === '' || values[`child_${i}_age`] == null ? null : Number(values[`child_${i}_age`]) })).filter(child => child.name).slice(0,5) : [],
      company_family: values.has_company_family ? [1,2].map(i => ({ name: String(values[`family_${i}_name`] || '').trim(), job_title: String(values[`family_${i}_job`] || '').trim() })).filter(relative => relative.name).slice(0,2) : [],
      document_checklist: this.personnelDocumentItems.filter(item => values[item.key]).map(item => item.label),
      observations: values.observations || values.notes || '',
    };
    this.savingPersonnel.set(true);
    this.cajaService.createCajaPersonnel(payload).subscribe({
      next: response => {
        const person = response.personnel;
        const currentBranch = this.validatorsService.id_sucursal();
        if (branchIds.includes(currentBranch)) {
          this.personnelOptions = [...this.personnelOptions.filter(item => item.id !== person.id), person]
            .sort((a, b) => a.full_name.localeCompare(b.full_name));
          this.form.patchValue({ responsable: person.full_name });
          this.form.get('responsable')?.markAsDirty();
        }
        this.savingPersonnel.set(false);
        this.showPersonnelDialog = false;
        Swal.fire({ title: 'Persona registrada', text: branchIds.includes(currentBranch)
          ? 'Quedó asignada a la sucursal y seleccionada como responsable del gasto.'
          : 'La persona quedó registrada y asignada a las sucursales seleccionadas.',
          icon: 'success', customClass: { container: 'swal-alert' } });
      },
      error: error => {
        this.savingPersonnel.set(false);
        Swal.fire({ title: 'No se pudo registrar', text: error?.error?.errors?.[0]?.msg || 'Revisa los datos e inténtalo nuevamente.', icon: 'error', customClass: { container: 'swal-alert' } });
      },
    });
  }

  // ─── Formulario ───────────────────────────────────────────────────────────
  form: FormGroup = this.fb.group({
    type:        ['', [Validators.required]],
    id_sucursal: [this.validatorsService.id_sucursal(), [Validators.required]],

    // pago
    type_payment:   ['EFECTIVO', [Validators.required]],
    cuentaBancaria: [null],

    // clasificación
    tipoRegistro:       [null, [Validators.required]],
    clasificacionGasto: [{ value: null, disabled: true }, [Validators.required]],

    // condicionales de clasificación
    tipoUso:         [null],   // LUBRICANTES
    areaSolicitante: [null],   // INSUMOS_CONSUMIBLES
    vehiculo:        [null],   // REPUESTOS_VEHICULOS
    maquinaria:      [null],   // REPUESTOS_MAQUINARIA
    equipoAsignado:  [null],   // MANT_PREVENTIVO | MANT_CORRECTIVO (lista unificada)

    // monto
    monto: ['', [Validators.required, Validators.min(0.50), Validators.max(100000000)]],

    // fecha y responsable
    fecha:       [new Date(), [Validators.required]],
    responsable: [null,       [Validators.required]],

    // proveedor
    proveedorNombre: [''],
    proveedorNit:    [''],

    // comprobante
    tipoComprobante: ['FACTURA', [Validators.required]],
    numeroFactura:   [''],
    fechaFactura:    [null],

    // detalle
    conceptoGasto: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    description:   ['', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(500),
      this.validatorsService.isSpacesInDynamicTxt,
    ]],

    comprobante: [null],
  });

  personnelForm: FormGroup = this.fb.group({
    full_name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(160)]],
    ci: ['', [Validators.required, Validators.maxLength(32), Validators.pattern(/^[a-zA-Z0-9][a-zA-Z0-9./ -]{2,31}$/)]],
    cellphone: ['', [Validators.required, Validators.maxLength(24), Validators.pattern(/^\+?[0-9][0-9 ()-]{6,22}$/)]],
    job_title: ['', [Validators.maxLength(120)]], area: ['', [Validators.maxLength(120)]],
    email: ['', [Validators.email, Validators.maxLength(160)]], address: ['', [Validators.maxLength(240)]],
    branch_ids: [[this.validatorsService.id_sucursal()], [Validators.required]],
    emergency_name: ['', [Validators.maxLength(160)]], emergency_phone: ['', [Validators.maxLength(24)]],
    emergency_relationship: ['', [Validators.maxLength(80)]], notes: ['', [Validators.maxLength(2000)]],
    record_number: [''], registration_date: [''], birth_date: [''], nationality: [''],
    corporate_phone: [''], home_phone: [''], marital_status: [''], corporate_email: ['', [Validators.email]],
    city: [''], province: [''], zone: [''], has_children: [false], has_company_family: [false],
    child_1_name: [''], child_1_age: [null], child_2_name: [''], child_2_age: [null], child_3_name: [''], child_3_age: [null], child_4_name: [''], child_4_age: [null], child_5_name: [''], child_5_age: [null],
    family_1_name: [''], family_1_job: [''], family_2_name: [''], family_2_job: [''],
    emergency2_name: [''], emergency2_phone: [''], profession: [''], academic_institution: [''], graduation_year: [''], studying: [false], study_nationality: [''], general_experience_years: [null], specific_experience_years: [null],
    hire_date: [''], retirement_date: [''], salary: [null], contract_type: [''], bank_account: [''], bank_name: [''],
    guarantor_name: [''], guarantor_ci: [''], guarantor_address: [''], guarantor_phone: [''], observations: [''],
    doc_photos: [false], doc_police: [false], doc_cv: [false], doc_guarantee: [false], doc_guarantee_bill: [false], doc_authorization: [false], doc_guarantee_sketch: [false], doc_ci: [false], doc_home_bill: [false], doc_additional_bill: [false], doc_home_sketch: [false], doc_references: [false], doc_additional: [false],
  });

  // ─── Getters de visibilidad ────────────────────────────────────────────────

  get esCuentaBancaria(): boolean {
    return this.form.get('type_payment')?.value === 'CUENTA_BANCARIA';
  }

  get isIncome(): boolean {
    return this.cajaService.type_movement === 'INGRESO';
  }

  get esLubricante(): boolean {
    return this.form.get('clasificacionGasto')?.value === 'LUBRICANTES';
  }

  get esInsumosConsumibles(): boolean {
    return this.form.get('clasificacionGasto')?.value === 'INSUMOS_CONSUMIBLES';
  }

  /** Solo lista de vehículos (repuestos exclusivos de vehículo) */
  get soloVehiculo(): boolean {
    return this.form.get('clasificacionGasto')?.value === 'REPUESTOS_VEHICULOS';
  }

  /** Solo lista de maquinaria (repuestos exclusivos de maquinaria) */
  get soloMaquinaria(): boolean {
    return this.form.get('clasificacionGasto')?.value === 'REPUESTOS_MAQUINARIA';
  }

  /** Lista unificada: mantenimiento preventivo O correctivo */
  get esMantenimiento(): boolean {
    const v = this.form.get('clasificacionGasto')?.value;
    return v === 'MANT_PREVENTIVO' || v === 'MANT_CORRECTIVO';
  }

  // ─── Lógica tipo de pago ──────────────────────────────────────────────────
  onTipoPagoChange(event: any): void {
    const ctrl = this.form.get('cuentaBancaria')!;
    if (event.value === 'CUENTA_BANCARIA') {
      ctrl.setValidators([Validators.required]);
    } else {
      ctrl.reset();
      ctrl.clearValidators();
    }
    ctrl.updateValueAndValidity();
  }

  // ─── Lógica tipo registro → filtra clasificación ──────────────────────────
  onTipoRegistroChange(event: any): void {
    this.clasificacionGastoOptions = this.clasificacionOptions.filter(
      c => c.tipoRegistro === event.value
    );
    this.form.get('clasificacionGasto')?.enable({ emitEvent: false });
    this.form.patchValue({ clasificacionGasto: null });
    this._resetCondicionales();
  }

  // ─── Lógica clasificación → activa campos dependientes ────────────────────
  onClasificacionChange(event: any): void {
    this._resetCondicionales();

    switch (event.value as string) {
      case 'LUBRICANTES':
        this._setRequired('tipoUso');
        break;
      case 'INSUMOS_CONSUMIBLES':
        this._setRequired('areaSolicitante');
        break;
      case 'REPUESTOS_VEHICULOS':
        this._setRequired('vehiculo');
        break;
      case 'REPUESTOS_MAQUINARIA':
        this._setRequired('maquinaria');
        break;
      case 'MANT_PREVENTIVO':
      case 'MANT_CORRECTIVO':
        this._setRequired('equipoAsignado');
        break;
    }
  }

  // ─── Helpers privados ──────────────────────────────────────────────────────
  private _setRequired(controlName: string): void {
    const ctrl = this.form.get(controlName)!;
    ctrl.setValidators([Validators.required]);
    ctrl.updateValueAndValidity();
  }

  private _resetCondicionales(): void {
    ['tipoUso', 'areaSolicitante', 'vehiculo', 'maquinaria', 'equipoAsignado'].forEach(name => {
      const ctrl = this.form.get(name)!;
      ctrl.reset();
      ctrl.clearValidators();
      ctrl.updateValueAndValidity();
    });
  }

  // ─── Archivo adjunto ──────────────────────────────────────────────────────
  onAttachmentInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.setAttachment(file);
    input.value = '';
  }

  onAttachmentDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingAttachment = false;
    this.setAttachment(event.dataTransfer?.files?.[0] ?? null);
  }

  removeAttachment(event?: Event): void {
    event?.stopPropagation();
    this.archivoAdjunto = null;
    this.attachmentError = null;
    this.form.patchValue({ comprobante: null });
  }

  private setAttachment(file: File | null): void {
    this.attachmentError = null;
    if (!file) return;
    this.archivoAdjunto = null;
    this.form.patchValue({ comprobante: null });
    const extension = file.name.split('.').pop()?.toLowerCase();
    const validType = file.type === 'application/pdf' || file.type.startsWith('image/')
      || ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(extension || '');
    if (!validType) {
      this.attachmentError = 'Formato no válido. Adjunta un PDF o una imagen.';
      return;
    }
    if (file.size > 5_000_000) {
      this.attachmentError = 'El archivo supera el límite de 5 MB.';
      return;
    }
    this.archivoAdjunto = file;
    this.form.patchValue({ comprobante: file.name });
    this.form.get('comprobante')?.markAsDirty();
  }

  // ─── Guardar ──────────────────────────────────────────────────────────────
  newDetailCaja(): void {
    const isIncome = this.isIncome;
    this.form.patchValue({ type: this.cajaService.type_movement, ...(isIncome ? { type_payment: 'EFECTIVO', cuentaBancaria: null } : {}) });
    if (isIncome) {
      this.form.get('monto')?.markAsTouched();
      this.form.get('description')?.markAsTouched();
      if (this.form.get('monto')?.invalid || this.form.get('description')?.invalid || !this.cashAccountId) {
        if (!this.cashAccountId) Swal.fire({ title: 'Cuenta de efectivo no disponible', text: 'Asigna una cuenta de efectivo a esta caja antes de registrar ingresos.', icon: 'warning' });
        return;
      }
    } else {
      this.form.markAllAsTouched();
      if (!this.form.valid) return;
    }

    this.loading.set(true);

    if (this.cajaService.type_movement === 'GASTO') {
      const category = this.expenseCategories.find(item => item.name === this.form.get('clasificacionGasto')?.value);
      const accountId = this.esCuentaBancaria ? Number(this.form.get('cuentaBancaria')?.value) : Number(this.cashAccountId);
      if (!category || !accountId) {
        this.loading.set(false);
        Swal.fire({ title: 'Falta configurar Caja', text: 'Verifica que haya una cuenta asignada y una categoría activa.', icon: 'error' });
        return;
      }
      const values = this.form.getRawValue();
      const expenseDetails = Object.fromEntries(['tipoUso', 'areaSolicitante', 'vehiculo', 'maquinaria', 'equipoAsignado']
        .map(key => [key, values[key]]).filter(([, value]) => value != null && value !== ''));
      this.cajaService.createCajaExpense({ id_sucursal: this.validatorsService.id_sucursal(), id_cuenta: accountId, id_categoria: category.id,
        description: values.description, amount: Number(values.monto), register_type: values.tipoRegistro,
        expense_date: values.fecha instanceof Date
          ? `${values.fecha.getFullYear()}-${String(values.fecha.getMonth() + 1).padStart(2, '0')}-${String(values.fecha.getDate()).padStart(2, '0')}`
          : values.fecha,
        responsible: values.responsable, concept: values.conceptoGasto, provider_name: values.proveedorNombre,
        provider_tax_id: values.proveedorNit, receipt_type: values.tipoComprobante,
        receipt_number: values.numeroFactura, receipt_date: values.fechaFactura instanceof Date ? values.fechaFactura.toISOString().slice(0, 10) : values.fechaFactura,
        expense_details: expenseDetails }).subscribe({
        next: response => {
          const finish = (attachmentId?: number) => {
            this.save$.next(true); this.loading.set(false); this.cajaService.showModalMovementCaja = false;
            if (attachmentId && response.expense?.id) {
              this.cajaService.getExpenseAttachment(response.expense.id, attachmentId).subscribe({ next: blob => {
                const url = URL.createObjectURL(blob);
                Swal.fire({ title: 'Gasto registrado', html: `El egreso quedó vinculado a Caja. <a href="${url}" target="_blank" rel="noopener">Abrir comprobante adjunto</a>`, icon: 'success', customClass: { container: 'swal-alert' } }).then(() => URL.revokeObjectURL(url));
              }, error: () => Swal.fire({ title: 'Gasto registrado', text: 'El egreso quedó guardado, pero no se pudo recuperar el comprobante.', icon: 'warning' }) });
            } else Swal.fire({ title: 'Gasto registrado', text: 'El egreso y su categoría quedaron vinculados a Caja.', icon: 'success', customClass: { container: 'swal-alert' } });
          };
          if (response.expense?.id && this.archivoAdjunto) this.cajaService.uploadExpenseAttachment(response.expense.id, this.archivoAdjunto).subscribe({ next: upload => finish(upload.attachment?.id), error: error => {
            this.loading.set(false); Swal.fire({ title: 'Gasto registrado; falta el adjunto', text: error?.error?.errors?.[0]?.msg || 'Vuelve a adjuntar el comprobante desde el gasto.', icon: 'warning' });
          }}); else finish();
        }, error: error => {
          this.loading.set(false); Swal.fire({ title: 'No se registró el gasto', text: error?.error?.errors?.[0]?.msg || 'Revisa los datos e inténtalo nuevamente.', icon: 'error' });
        }
      });
      return;
    }

    const payload = {
      type: 'INGRESO',
      type_payment: 'EFECTIVO',
      id_cuenta: this.cashAccountId,
      id_sucursal: this.validatorsService.id_sucursal(),
      account_payment: null,
      monto: Number(this.form.get('monto')?.value),
      description: this.form.get('description')?.value,
    };

    this.cajaService.postNewDetailCaja(payload).subscribe({
      complete: () => {
        this.save$.next(true);
        this.loading.set(false);
        this.cajaService.showModalMovementCaja = false;
        Swal.fire({
          title: '¡Éxito!',
          text: `${this.cajaService.type_movement} registrado correctamente`,
          icon: 'success',
          showClass:   { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert' },
        });
      },
      error: () => this.loading.set(false),
    });
  }

  private buildFormData(): FormData {
    const fd = new FormData();
    Object.entries(this.form.value).forEach(([key, val]) => {
      if (val !== null && val !== undefined) {
        fd.append(key, val instanceof Date ? val.toISOString() : String(val));
      }
    });
    if (this.archivoAdjunto) {
      fd.append('comprobante', this.archivoAdjunto, this.archivoAdjunto.name);
    }
    return fd;
  }

  // ─── Reset ────────────────────────────────────────────────────────────────
  resetModal(): void {
    this.showPersonnelDialog = false;
    this.archivoAdjunto            = null;
    this.attachmentError           = null;
    this.isDraggingAttachment      = false;
    this.clasificacionGastoOptions = [];

    this.form.reset({
      type:               '',
      id_sucursal:        this.validatorsService.id_sucursal(),
      type_payment:       'EFECTIVO',
      cuentaBancaria:     null,
      tipoRegistro:       null,
      clasificacionGasto: null,
      tipoUso:            null,
      areaSolicitante:    null,
      vehiculo:           null,
      maquinaria:         null,
      equipoAsignado:     null,
      monto:              '',
      fecha:              new Date(),
      responsable:        null,
      proveedorNombre:    '',
      proveedorNit:       '',
      tipoComprobante:    'FACTURA',
      numeroFactura:      '',
      fechaFactura:       null,
      conceptoGasto:      '',
      description:        '',
      comprobante:        null,
    });

    this.form.get('cuentaBancaria')!.clearValidators();
    this.form.get('cuentaBancaria')!.updateValueAndValidity();
    this.form.get('clasificacionGasto')?.disable({ emitEvent: false });
    this._resetCondicionales();
  }
}
