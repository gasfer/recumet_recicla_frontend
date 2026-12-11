import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CajaPlantPersonnel, CajaPlantPersonnelPayload, CajaService, CompanyEquipment, CompanyEquipmentType } from '../../../services/caja.service';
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
    { label: 'Efectivo', value: 'EFECTIVO', icon: 'fa-money-bill-wave' },
    { label: 'Transferencia', value: 'TRANSFERENCIA', icon: 'fa-building-columns' },
    { label: 'QR', value: 'QR', icon: 'fa-qrcode' },
  ];

  // ─── Tipo registro ─────────────────────────────────────────────────────────
  tipoRegistroOptions = [
    { label: 'Gasto',  value: 'GASTO',  icon: 'fa-receipt' },
    { label: 'Activo', value: 'ACTIVO', icon: 'fa-boxes-stacked' },
  ];

  // ─── Catálogo de clasificaciones ───────────────────────────────────────────
  clasificacionOptions = [
    { label: 'Insumos consumibles y producción', value: 'OPERACION_PLANTA', tipoRegistro: 'GASTO' },
    { label: 'Transporte y logística', value: 'TRANSPORTE_LOGISTICA', tipoRegistro: 'GASTO' },
    { label: 'Mantenimiento e infraestructura', value: 'MANTENIMIENTO_INFRAESTRUCTURA', tipoRegistro: 'GASTO' },
    { label: 'Repuestos de vehículos', value: 'REPUESTOS_VEHICULOS', tipoRegistro: 'GASTO' },
    { label: 'Repuestos de maquinaria', value: 'REPUESTOS_MAQUINARIA', tipoRegistro: 'GASTO' },
    { label: 'Lubricantes y combustible', value: 'LUBRICANTES', tipoRegistro: 'GASTO' },
    { label: 'Personal y cargas laborales', value: 'PERSONAL_Y_CARGAS', tipoRegistro: 'GASTO' },
    { label: 'Servicios básicos', value: 'SERVICIOS_BASICOS', tipoRegistro: 'GASTO' },
    { label: 'Servicios técnicos y externos', value: 'SERV_TECNICOS', tipoRegistro: 'GASTO' },
    { label: 'Administración', value: 'GASTOS_ADMIN', tipoRegistro: 'GASTO' },
    { label: 'Impuestos y tasas', value: 'IMPUESTOS_TASAS', tipoRegistro: 'GASTO' },
    { label: 'Otros gastos', value: 'OTROS_GASTOS', tipoRegistro: 'GASTO' },
    { label: 'Maquinaria de proceso', value: 'COMPRA_MAQUINARIA', tipoRegistro: 'ACTIVO' },
    { label: 'Vehículos y transporte', value: 'COMPRA_VEHICULO', tipoRegistro: 'ACTIVO' },
    { label: 'Montacargas y equipos de carga', value: 'EQUIPOS_CARGA', tipoRegistro: 'ACTIVO' },
    { label: 'Herramientas industriales', value: 'HERRAMIENTAS', tipoRegistro: 'ACTIVO' },
    { label: 'Infraestructura de planta', value: 'INFRAESTRUCTURA', tipoRegistro: 'ACTIVO' },
    { label: 'Tecnología y comunicaciones', value: 'TECNOLOGIA_COMUNICACIONES', tipoRegistro: 'ACTIVO' },
    { label: 'Muebles y equipos', value: 'MUEBLES_EQUIPOS', tipoRegistro: 'ACTIVO' },
  ];

  subcategoriasPorCategoria: Record<string, { label: string; value: string }[]> = {
    OPERACION_PLANTA: [
      { label: 'Limpieza y preparación de material', value: 'LIMPIEZA_PREPARACION' }, { label: 'Clasificación y producción', value: 'MATERIALES_PRODUCCION' },
      { label: 'Enfardado y empaque', value: 'EMPAQUE_ENFARDADO' }, { label: 'Protección personal', value: 'EPP' },
      { label: 'Herramientas menores y consumibles', value: 'HERRAMIENTAS_CONSUMIBLES' },
    ],
    TRANSPORTE_LOGISTICA: [
      { label: 'Flete contratado / camión externo', value: 'FLETE_TERCEROS' }, { label: 'Combustible de flota propia', value: 'COMBUSTIBLE_FLOTA' },
      { label: 'Mantenimiento de transporte propio', value: 'MANTENIMIENTO_FLOTA' }, { label: 'Peajes, permisos y documentación', value: 'PEAJES_PERMISOS' },
      { label: 'Carga, descarga y manipulación', value: 'CARGA_DESCARGA' }, { label: 'Flete local, nacional o de exportación', value: 'FLETE_EXPORTACION' },
    ],
    MANTENIMIENTO_INFRAESTRUCTURA: [
      { label: 'Trituradora y molino', value: 'TRITURADORA' }, { label: 'Enfardadora y prensa', value: 'ENFARDADORA' },
      { label: 'Montacargas y equipo de carga', value: 'MONTACARGAS' }, { label: 'Vehículos de la empresa', value: 'VEHICULOS_EMPRESA' },
      { label: 'Mantenimiento preventivo', value: 'PREVENTIVO_GENERAL' }, { label: 'Mantenimiento correctivo', value: 'CORRECTIVO' },
      { label: 'Instalaciones de planta', value: 'INSTALACIONES_PLANTA' },
    ],
    REPUESTOS_VEHICULOS: [
      { label: 'Motor y transmisión', value: 'VEH_MOTOR' }, { label: 'Llantas y neumáticos', value: 'VEH_LLANTAS' },
      { label: 'Frenos y suspensión', value: 'VEH_FRENOS' }, { label: 'Repuestos varios', value: 'VEH_VARIOS' },
    ],
    REPUESTOS_MAQUINARIA: [
      { label: 'Trituradora y molino', value: 'MAQ_TRITURADORA' }, { label: 'Enfardadora y prensa', value: 'MAQ_ENFARDADORA' },
      { label: 'Montacargas', value: 'MAQ_MONTACARGAS' }, { label: 'Repuestos varios', value: 'MAQ_VARIOS' },
    ],
    LUBRICANTES: [
      { label: 'Vehículos propios', value: 'LUB_VEHICULO' }, { label: 'Maquinaria industrial', value: 'LUB_MAQUINARIA' },
      { label: 'Montacargas y grúas', value: 'LUB_CARGA' }, { label: 'Uso general', value: 'LUB_GENERAL' },
    ],
    PERSONAL_Y_CARGAS: [
      { label: 'Alimentación de personal', value: 'ALIMENTACION_PERSONAL' }, { label: 'Viáticos y alojamiento', value: 'VIATICOS' },
      { label: 'Personal eventual y cargadores', value: 'PERSONAL_EVENTUAL' }, { label: 'Cargas laborales', value: 'CARGAS_LABORALES' },
    ],
    SERVICIOS_BASICOS: [
      { label: 'Electricidad', value: 'ELECTRICIDAD' }, { label: 'Agua', value: 'AGUA' },
      { label: 'Internet y telefonía', value: 'INTERNET_TELEFONIA' }, { label: 'Otros servicios', value: 'OTROS_SERVICIOS' },
    ],
    SERV_TECNICOS: [
      { label: 'Reparación técnica externa', value: 'REPARACION_EXTERNA' }, { label: 'Calibración y pesaje', value: 'CALIBRACION' },
      { label: 'Servicios de aduana y exportación', value: 'SERVICIO_ADUANA' }, { label: 'Otros servicios contratados', value: 'SERVICIO_OTRO' },
    ],
    GASTOS_ADMIN: [
      { label: 'Papelería y suministros', value: 'PAPELERIA' }, { label: 'Software y licencias', value: 'SOFTWARE' },
      { label: 'Gastos bancarios', value: 'GASTOS_BANCARIOS' }, { label: 'Otros administrativos', value: 'ADMIN_OTROS' },
    ],
    IMPUESTOS_TASAS: [
      { label: 'Impuestos nacionales', value: 'IMPUESTOS_NACIONALES' }, { label: 'Tasas municipales', value: 'TASAS_MUNICIPALES' },
      { label: 'Aduana y exportación', value: 'TASAS_ADUANA' }, { label: 'Licencias y permisos', value: 'LICENCIAS' },
    ],
    OTROS_GASTOS: [{ label: 'No clasificado en otra categoría', value: 'OTRO' }],
    COMPRA_MAQUINARIA: [
      { label: 'Trituradora o molino', value: 'ACT_TRITURADORA' }, { label: 'Enfardadora o prensa', value: 'ACT_ENFARDADORA' },
      { label: 'Línea de limpieza y procesamiento', value: 'ACT_PROCESO' }, { label: 'Otra maquinaria industrial', value: 'ACT_MAQUINARIA' },
    ],
    COMPRA_VEHICULO: [
      { label: 'Camión', value: 'ACT_CAMION' }, { label: 'Camioneta / utilitario', value: 'ACT_CAMIONETA' },
      { label: 'Acoplado / remolque', value: 'ACT_REMOLQUE' }, { label: 'Otro vehículo', value: 'ACT_VEHICULO' },
    ],
    EQUIPOS_CARGA: [
      { label: 'Montacargas', value: 'ACT_MONTACARGAS' }, { label: 'Grúa / elevación', value: 'ACT_GRUA' },
      { label: 'Balanza industrial', value: 'ACT_BALANZA' }, { label: 'Accesorios de carga', value: 'ACT_CARGA' },
    ],
    HERRAMIENTAS: [
      { label: 'Herramientas industriales', value: 'ACT_HERRAMIENTA' }, { label: 'Herramienta eléctrica', value: 'ACT_HERRAMIENTA_ELECTRICA' },
      { label: 'Equipo de taller', value: 'ACT_TALLER' },
    ],
    INFRAESTRUCTURA: [
      { label: 'Obra civil', value: 'ACT_OBRA_CIVIL' }, { label: 'Instalación eléctrica', value: 'ACT_INSTALACION_ELECTRICA' },
      { label: 'Adecuación de patio o galpón', value: 'ACT_ADECUACION' },
    ],
    TECNOLOGIA_COMUNICACIONES: [
      { label: 'Computadoras e impresoras', value: 'ACT_COMPUTACION' }, { label: 'Comunicación y redes', value: 'ACT_COMUNICACION' },
      { label: 'Software y equipos tecnológicos', value: 'ACT_TECNOLOGIA' },
    ],
    MUEBLES_EQUIPOS: [
      { label: 'Mobiliario de oficina', value: 'ACT_MOBILIARIO' }, { label: 'Equipamiento administrativo', value: 'ACT_EQUIPO_ADMIN' },
    ],
  };
  tipoUsoOptions = [
    { label: 'Vehículo',   value: 'VEHICULO'   },
    { label: 'Maquinaria', value: 'MAQUINARIA' },
    { label: 'General',    value: 'GENERAL'    },
  ];

  // ─── Área solicitante (insumos consumibles) ────────────────────────────────
  areaSolicitanteOptions = [
    { label: 'Producción · Aluminio', value: 'PROD_ALUMINIO'   },
    { label: 'Producción · Cobre',    value: 'PROD_COBRE'      },
    { label: 'Producción · RAEES',    value: 'PROD_RAEES'      },
    { label: 'Producción · Fierro',   value: 'CHATARRA_FIERRO' },
    { label: 'Uso general · RECUMET', value: 'USO_RECUMET'     },
  ];

  companyEquipment: CompanyEquipment[] = [];
  showEquipmentDialog = false;
  equipmentSaving = signal(false);
  equipmentForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(140)]],
    asset_type: ['MAQUINARIA' as CompanyEquipmentType, Validators.required],
    code: ['', Validators.maxLength(80)],
    description: ['', Validators.maxLength(500)],
  });
  equipmentTypeOptions: {label:string; value:CompanyEquipmentType; icon:string}[] = [
    { label: 'Vehículo', value: 'VEHICULO', icon: 'fa-car' },
    { label: 'Maquinaria', value: 'MAQUINARIA', icon: 'fa-gears' },
    { label: 'Montacargas', value: 'MONTACARGAS', icon: 'fa-truck-ramp-box' },
    { label: 'Herramienta industrial', value: 'HERRAMIENTA', icon: 'fa-screwdriver-wrench' },
  ];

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
  subcategoriaOptions: {label:string; value:string}[] = [];
  cuentasBancarias:          any[] = [];   // TODO: cargar desde servicio
  cuentasIngreso:            any[] = [];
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
      this.cuentasBancarias = response.accounts.filter(account => account.type !== 'CASH').map(account => ({ id: account.id_cuenta, nombre: account.name, type: account.type }));
      this.cuentasIngreso = response.accounts.filter(account => ['CASH', 'BANK'].includes(account.type)).map(account => ({
        id: account.id_cuenta,
        type: account.type,
        currency: account.currency,
        name: account.name,
        label: `${account.type === 'CASH' ? 'Efectivo' : 'Banco'} · ${account.name} · ${account.currency}`,
      }));
      const defaultIncomeAccount = this.cuentasIngreso.find(account => account.type === 'CASH') || this.cuentasIngreso[0];
      this.form.patchValue({ cuentaIngreso: defaultIncomeAccount?.id || null });
    }});
    if (!this.isIncome) {
      this.cajaService.getExpenseCategories().subscribe({ next: response => this.expenseCategories = response.categories || [] });
      this.cajaService.getCompanyEquipment(branchId, this.cajaService.cashboxType).subscribe({ next: response => this.companyEquipment = response.equipment || [], error: () => this.companyEquipment = [] });
      this.loadPersonnel(branchId);
    }
  }

  private loadPersonnel(branchId: number): void {
    if (!branchId) { this.personnelOptions = []; return; }
    this.loadingPersonnel.set(true);
    this.cajaService.getCajaPersonnel(branchId).subscribe({
      next: response => {
        this.personnelOptions = response.personnel || [];
        this.loadingPersonnel.set(false);
      },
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
    cuentaIngreso:  [null, [Validators.required]],
    referenciaPago: [null],

    // clasificación
    tipoRegistro:       [null, [Validators.required]],
    clasificacionGasto: [{ value: null, disabled: true }, [Validators.required]],
    subcategoria:       [{ value: null, disabled: true }, [Validators.required]],
    assetName:          [null],
    assetQuantity:      [null],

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
    return this.form.get('type_payment')?.value !== 'EFECTIVO';
  }

  get cuentasPago(): any[] {
    const expectedType = this.form.get('type_payment')?.value === 'QR' ? 'QR' : 'BANK';
    return this.cuentasBancarias.filter(account => account.type === expectedType);
  }

  get esActivo(): boolean { return this.form.get('tipoRegistro')?.value === 'ACTIVO'; }
  get tieneDatosComprobante(): boolean { return this.form.get('tipoComprobante')?.value !== 'SIN_COMPROBANTE'; }

  onReceiptTypeChange(event: any): void {
    if (event.value !== 'SIN_COMPROBANTE') return;
    this.form.patchValue({ proveedorNombre: '', proveedorNit: '', numeroFactura: '', fechaFactura: null });
  }

  get isIncome(): boolean {
    return this.cajaService.type_movement === 'INGRESO';
  }

  get esLubricante(): boolean {
    return this.form.get('clasificacionGasto')?.value === 'LUBRICANTES';
  }

  get esInsumosConsumibles(): boolean {
    return ['INSUMOS_CONSUMIBLES', 'OPERACION_PLANTA'].includes(this.form.get('clasificacionGasto')?.value);
  }

  get equipmentTypesForSelection(): CompanyEquipmentType[] {
    const category = this.form.get('clasificacionGasto')?.value;
    const subcategory = this.form.get('subcategoria')?.value;
    if (category === 'LUBRICANTES') {
      if (subcategory === 'LUB_VEHICULO') return ['VEHICULO'];
      if (subcategory === 'LUB_MAQUINARIA') return ['MAQUINARIA'];
      if (subcategory === 'LUB_CARGA') return ['MONTACARGAS'];
    }
    if (category === 'REPUESTOS_VEHICULOS') return ['VEHICULO', 'MONTACARGAS'];
    if (category === 'REPUESTOS_MAQUINARIA') return subcategory === 'MAQ_MONTACARGAS' ? ['MONTACARGAS'] : ['MAQUINARIA'];
    if (category === 'TRANSPORTE_LOGISTICA' && ['COMBUSTIBLE_FLOTA', 'MANTENIMIENTO_FLOTA', 'PEAJES_PERMISOS'].includes(subcategory)) return ['VEHICULO'];
    if (category === 'MANTENIMIENTO_INFRAESTRUCTURA') {
      if (subcategory === 'TRITURADORA' || subcategory === 'ENFARDADORA') return ['MAQUINARIA'];
      if (subcategory === 'MONTACARGAS') return ['MONTACARGAS'];
      if (subcategory === 'VEHICULOS_EMPRESA') return ['VEHICULO'];
      if (subcategory === 'PREVENTIVO_GENERAL' || subcategory === 'CORRECTIVO') return ['VEHICULO', 'MONTACARGAS', 'MAQUINARIA', 'HERRAMIENTA'];
    }
    return [];
  }

  get equipmentOptions(): CompanyEquipment[] {
    const allowedTypes = this.equipmentTypesForSelection;
    return this.companyEquipment.filter(item => allowedTypes.includes(item.asset_type));
  }

  get showEquipmentSelector(): boolean { return this.equipmentTypesForSelection.length > 0; }

  get equipmentSelectorLabel(): string {
    const types = this.equipmentTypesForSelection;
    return types.length === 1 ? this.equipmentTypeLabel(types[0]) : 'Equipo de empresa';
  }

  get equipmentCreateTypeOptions() {
    return this.equipmentTypeOptions.filter(item => this.equipmentTypesForSelection.includes(item.value));
  }

  equipmentTypeLabel(type: CompanyEquipmentType): string {
    return this.equipmentTypeOptions.find(item => item.value === type)?.label || type;
  }

  equipmentTypeIcon(type: CompanyEquipmentType): string {
    return this.equipmentTypeOptions.find(item => item.value === type)?.icon || 'fa-gears';
  }

  openEquipmentDialog(): void {
    this.equipmentForm.reset({ name: '', asset_type: this.equipmentTypesForSelection[0] || 'MAQUINARIA', code: '', description: '' });
    this.equipmentForm.markAsPristine();
    this.equipmentForm.markAsUntouched();
    this.showEquipmentDialog = true;
  }

  saveCompanyEquipment(): void {
    this.equipmentForm.markAllAsTouched();
    if (this.equipmentForm.invalid || !this.showEquipmentSelector) return;
    const value = this.equipmentForm.getRawValue();
    this.equipmentSaving.set(true);
    this.cajaService.createCompanyEquipment({
      id_sucursal: this.validatorsService.id_sucursal(),
      cashbox_type: this.cajaService.cashboxType,
      name: String(value.name || '').trim(),
      asset_type: value.asset_type as CompanyEquipmentType,
      code: String(value.code || '').trim() || null,
      description: String(value.description || '').trim() || null,
    }).subscribe({
      next: response => {
        this.companyEquipment = [...this.companyEquipment, response.equipment].sort((a, b) => a.name.localeCompare(b.name));
        this.form.patchValue({ equipoAsignado: response.equipment.id });
        this.form.get('equipoAsignado')?.markAsTouched();
        this.showEquipmentDialog = false;
        this.equipmentSaving.set(false);
        Swal.fire({ title: 'Equipo registrado', text: 'Quedó disponible en el catálogo de la empresa.', icon: 'success', customClass: { container: 'swal-alert' } });
      },
      error: error => {
        this.equipmentSaving.set(false);
        Swal.fire({ title: 'No se pudo registrar', text: error?.error?.errors?.[0]?.msg || 'Revisa los datos e inténtalo de nuevo.', icon: 'error' });
      },
    });
  }

  // ─── Lógica tipo de pago ──────────────────────────────────────────────────
  onTipoPagoChange(event: any): void {
    const ctrl = this.form.get('cuentaBancaria')!;
    const reference = this.form.get('referenciaPago')!;
    ctrl.reset();
    reference.reset();
    if (event.value === 'EFECTIVO') { ctrl.reset(); ctrl.clearValidators(); reference.reset(); reference.clearValidators(); }
    else { ctrl.setValidators([Validators.required]); reference.setValidators([Validators.required, Validators.maxLength(80)]); }
    ctrl.updateValueAndValidity();
    reference.updateValueAndValidity();
  }

  // ─── Lógica tipo registro → filtra clasificación ──────────────────────────
  onTipoRegistroChange(event: any): void {
    this.clasificacionGastoOptions = this.clasificacionOptions.filter(
      c => c.tipoRegistro === event.value
    );
    this.form.get('clasificacionGasto')?.enable({ emitEvent: false });
    this.form.patchValue({ clasificacionGasto: null, subcategoria: null });
    this.subcategoriaOptions = [];
    this.form.get('subcategoria')?.disable({ emitEvent: false });
    const assetName = this.form.get('assetName')!;
    const assetQuantity = this.form.get('assetQuantity')!;
    if (event.value === 'ACTIVO') {
      assetName.setValidators([Validators.required, Validators.minLength(2), Validators.maxLength(160)]);
      assetQuantity.setValidators([Validators.required, Validators.min(0.001)]);
    } else {
      assetName.reset(); assetName.clearValidators();
      assetQuantity.reset(); assetQuantity.clearValidators();
    }
    assetName.updateValueAndValidity(); assetQuantity.updateValueAndValidity();
    this._resetCondicionales();
  }

  // ─── Lógica clasificación → activa campos dependientes ────────────────────
  onClasificacionChange(event: any): void {
    this._resetCondicionales();
    this.subcategoriaOptions = this.subcategoriasPorCategoria[event.value as string] || [];
    const subcategory = this.form.get('subcategoria')!;
    if (!event.value) {
      subcategory.reset(); subcategory.clearValidators(); subcategory.disable({ emitEvent: false });
      subcategory.updateValueAndValidity();
      return;
    }
    subcategory.reset(); subcategory.setValidators([Validators.required]);
    subcategory.enable({ emitEvent: false }); subcategory.updateValueAndValidity();

    switch (event.value as string) {
      case 'INSUMOS_CONSUMIBLES':
      case 'OPERACION_PLANTA':
        this._setRequired('areaSolicitante');
        break;
    }
  }

  onSubcategoriaChange(): void {
    const equipment = this.form.get('equipoAsignado')!;
    equipment.reset();
    equipment.setValidators(this.showEquipmentSelector ? [Validators.required] : []);
    equipment.updateValueAndValidity();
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
    const validType = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      || ['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(extension || '');
    if (!validType) {
      this.attachmentError = 'Formato no válido. Adjunta PDF, JPG, PNG o WEBP.';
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
      this.form.get('cuentaIngreso')?.markAsTouched();
      if (this.form.get('monto')?.invalid || this.form.get('description')?.invalid || this.form.get('cuentaIngreso')?.invalid) {
        if (!this.cuentasIngreso.length) Swal.fire({ title: 'No hay cuenta habilitada', text: 'Asigna una cuenta de efectivo o bancaria activa a esta caja antes de registrar ingresos.', icon: 'warning' });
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
      const selectedEquipment = this.companyEquipment.find(item => Number(item.id) === Number(values.equipoAsignado));
      const expenseDetails = Object.fromEntries(['tipoUso', 'areaSolicitante', 'vehiculo', 'maquinaria', 'equipoAsignado']
        .map(key => [key, values[key]]).filter(([, value]) => value != null && value !== ''));
      Object.assign(expenseDetails, {
        subcategory: this.subcategoriaOptions.find(item => item.value === values.subcategoria)?.label || null,
        subcategory_code: values.subcategoria || null,
        asset_name: values.assetName || null,
        asset_quantity: values.assetQuantity == null || values.assetQuantity === '' ? null : Number(values.assetQuantity),
        equipment_id: selectedEquipment?.id || null,
        equipment_name: selectedEquipment?.name || null,
        equipment_type: selectedEquipment?.asset_type || null,
        equipment_code: selectedEquipment?.code || null,
      });
      this.cajaService.createCajaExpense({ id_sucursal: this.validatorsService.id_sucursal(), id_cuenta: accountId, id_categoria: category.id,
        description: values.description, amount: Number(values.monto), register_type: values.tipoRegistro,
        payment_method: values.type_payment, payment_reference: values.referenciaPago,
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

    const selectedIncomeAccountId = Number(this.form.get('cuentaIngreso')?.value);
    const selectedIncomeAccount = this.cuentasIngreso.find(account => Number(account.id) === selectedIncomeAccountId);
    if (!selectedIncomeAccount) {
      this.loading.set(false);
      Swal.fire({ title: 'Selecciona una cuenta', text: 'Elige una cuenta activa de esta caja para registrar el ingreso.', icon: 'warning' });
      return;
    }
    const payload = {
      type: 'INGRESO',
      type_payment: selectedIncomeAccount.type === 'CASH' ? 'EFECTIVO' : 'TRANSFERENCIA',
      id_cuenta: selectedIncomeAccount.id,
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
    this.showEquipmentDialog = false;
    this.equipmentForm.reset({ name: '', asset_type: 'MAQUINARIA', code: '', description: '' });
    this.archivoAdjunto            = null;
    this.attachmentError           = null;
    this.isDraggingAttachment      = false;
    this.clasificacionGastoOptions = [];
    this.subcategoriaOptions = [];

    this.form.reset({
      type:               '',
      id_sucursal:        this.validatorsService.id_sucursal(),
      type_payment:       'EFECTIVO',
      cuentaIngreso:      null,
      cuentaBancaria:     null,
      referenciaPago:     null,
      tipoRegistro:       null,
      clasificacionGasto: null,
      subcategoria:       null,
      assetName:          null,
      assetQuantity:      null,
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
    this.form.get('subcategoria')?.disable({ emitEvent: false });
    this.form.get('subcategoria')?.clearValidators();
    this.form.get('subcategoria')?.updateValueAndValidity();
    this.form.get('cuentaBancaria')?.clearValidators();
    this.form.get('cuentaBancaria')?.updateValueAndValidity();
    this.form.get('referenciaPago')?.clearValidators();
    this.form.get('referenciaPago')?.updateValueAndValidity();
    this._resetCondicionales();
  }
}
