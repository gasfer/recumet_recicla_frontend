import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { Company } from '../interfaces/companies.interfaces';
import { CompaniesService } from '../services/companies.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { InputsService } from '../../inputs/services/inputs.service';
import { OutputService } from '../../outputs/services/output.service';
import { ClassifiedService } from '../../classifieds/services/classified.service';
import { TransfersService } from '../../transfers/services/transfers.service';
import { CompanyBrandingService } from 'src/app/services/company-branding.service';

type PrintFormat = 'HALF_PAGE' | 'ROLL';

@Component({
  selector: 'app-company',
  templateUrl: './company.component.html',
  styleUrls: ['./company.component.scss'],
})
export class CompanyComponent implements OnInit {
  loading = signal(false);
  uploadingLogo = signal(false);
  company = signal<Company | undefined>(undefined);
  printFormat = signal<PrintFormat>(localStorage.getItem('companyPrintFormat') === 'ROLL' ? 'ROLL' : 'HALF_PAGE');
  readonly branding = inject(CompanyBrandingService);
  readonly logoUrl = this.branding.logoUrl;
  readonly draggingLogo = signal(false);
  readonly logoError = signal('');

  private companiesService = inject(CompaniesService);
  private inputsService = inject(InputsService);
  private fb = inject(FormBuilder);
  validatorsService = inject(ValidatorsService);
  decimalFormat = inject(DecimalFormatService);
  private savedDecimals = 2;
  private savedPrecision = '';
  readonly precisionFields = [{ key: 'quantity_decimals', label: 'Cantidades y kg' }, { key: 'price_decimals', label: 'Precios unitarios' }, { key: 'money_decimals', label: 'Importes y pagos' }];
  private outputService = inject(OutputService);
  private classifiedService = inject(ClassifiedService);
  private transfersService = inject(TransfersService);
  readonly moduleOptions = [
    { key: 'searchForCode', label: 'Buscar con lector de código de barras' },
    { key: 'clearInputAfterProductSearch', label: 'Limpiar buscador al agregar productos' },
    { key: 'viewCardProducts', label: 'Mostrar tarjetas de productos' },
    { key: 'printAfter', label: 'Imprimir al finalizar la operación' },
  ] as const;
  readonly moduleSettings = [
    { id: 'compras', label: 'Compras', suffix: '', config: { ...this.inputsService._inputConfig } },
    { id: 'clasificados', label: 'Clasificados', suffix: 'C', config: { ...this.classifiedService._classifiedConfig } },
    { id: 'traslados', label: 'Traslados', suffix: 'Tr', config: { ...this.transfersService._transferConfig } },
    { id: 'ventas', label: 'Ventas', suffix: 'O', config: { ...this.outputService._outputConfig } },
  ];
  private modulePreferences(index: number) {
    const config = this.moduleSettings[index].config;
    return { searchForCode: config.searchForCode, clearInputAfterProductSearch: config.clearInputAfterProductSearch, viewCardProducts: config.viewCardProducts, printAfter: config.printAfter };
  }
  saveModuleSettings(): void {
    if (!this.validatorsService.withPermission('EMPRESA', 'update')) return;
    for (const module of this.moduleSettings) {
      for (const option of this.moduleOptions) localStorage.setItem(option.key + module.suffix, String(module.config[option.key]));
    }
    this.inputsService._inputConfig = { ...this.inputsService._inputConfig, ...this.modulePreferences(0) };
    this.classifiedService._classifiedConfig = { ...this.classifiedService._classifiedConfig, ...this.modulePreferences(1) };
    this.transfersService._transferConfig = { ...this.transfersService._transferConfig, ...this.modulePreferences(2) };
    this.outputService._outputConfig = { ...this.outputService._outputConfig, ...this.modulePreferences(3) };
    void Swal.fire('Preferencias guardadas', 'Se aplicaron a cada módulo en este navegador.', 'success');
  }

  companyForm: FormGroup = this.fb.group({
    id: [''], name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120), this.validatorsService.isSpacesInDynamicTxt]],
    nit: ['', Validators.minLength(3)], razon_social: [''], activity: [''],
    email: ['', Validators.pattern(this.validatorsService.emailPattern())], cellphone: [''], address: [''],
    decimals: [2, [Validators.required, Validators.min(0), Validators.max(4)]],
    quantity_decimals: [null, [Validators.min(0), Validators.max(4)]], price_decimals: [null, [Validators.min(0), Validators.max(4)]], money_decimals: [null, [Validators.min(0), Validators.max(4)]], status: [true],
  });

  ngOnInit(): void { this.loadCompany(); }

  loadCompany(): void {
    this.loading.set(true);
    this.companiesService.getAllAndSearch(1, 1, true).subscribe({
      next: response => {
        const current = response.companies.data[0];
        this.company.set(current);
        if (!current) return;
        this.companyForm.patchValue(current);
        this.savedDecimals = current.decimals;
        this.savedPrecision = JSON.stringify(this.precisionFields.map(field => (current as any)[field.key] ?? null));
        this.decimalFormat.setCompanyPolicy(current);
      }, complete: () => this.loading.set(false), error: () => this.loading.set(false),
    });
  }

  selectPrintFormat(format: PrintFormat): void { this.printFormat.set(format); }

  async save(): Promise<void> {
    this.companyForm.markAllAsTouched();
    if (!this.companyForm.valid || !this.validatorsService.withPermission('EMPRESA', 'update')) return;
    if (this.companyForm.value.decimals !== this.savedDecimals || JSON.stringify(this.precisionFields.map(field => this.companyForm.value[field.key] ?? null)) !== this.savedPrecision) {
      const confirmation = await Swal.fire({ title: '¿Cambiar precisión operativa?', text: 'Afectará operaciones y vistas posteriores; los movimientos históricos no se modificarán.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Guardar cambio', cancelButtonText: 'Cancelar' });
      if (!confirmation.isConfirmed) return;
    }
    this.loading.set(true);
    this.companiesService.putUpdate(this.companyForm.value).subscribe({
      next: () => {
        const format = this.printFormat();
        localStorage.setItem('companyPrintFormat', format);
        localStorage.setItem('printRoll', String(format === 'ROLL'));
        localStorage.setItem('printHalfPage', String(format === 'HALF_PAGE'));
        this.inputsService._inputConfig = { ...this.inputsService._inputConfig, printRoll: format === 'ROLL', printHalfPage: format === 'HALF_PAGE' };
        this.decimalFormat.setCompanyPolicy(this.companyForm.value);
        this.validatorsService.decimalLength.set(this.decimalFormat.decimals());
        this.savedPrecision = JSON.stringify(this.precisionFields.map(field => this.companyForm.value[field.key] ?? null));
        this.savedDecimals = this.companyForm.value.decimals;
        this.companiesService.save$.next(true);
        void Swal.fire('Configuración guardada', 'Los datos y preferencias de impresión fueron actualizados.', 'success');
      }, complete: () => this.loading.set(false), error: () => this.loading.set(false),
    });
  }

  changeLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.uploadLogo(file);
    input.value = '';
  }
  dragLogo(event: DragEvent): void { event.preventDefault(); this.draggingLogo.set(true); }
  dropLogo(event: DragEvent): void {
    event.preventDefault(); this.draggingLogo.set(false);
    const files = event.dataTransfer?.files;
    if (files?.length === 1) this.uploadLogo(files[0]);
    else this.logoError.set('Seleccione un solo archivo PNG.');
  }
  private uploadLogo(file: File): void {
    const id = this.companyForm.value.id;
    if (!id || this.uploadingLogo() || !this.validatorsService.withPermission('EMPRESA', 'update')) return;
    this.logoError.set('');
    if (file.type !== 'image/png' || file.size > 8033987) { this.logoError.set('Seleccione una imagen PNG de hasta 8 MB.'); return; }
    this.uploadingLogo.set(true);
    this.companiesService.uploadLogo(id, file).subscribe({
      next: () => {
        this.branding.refresh(); this.uploadingLogo.set(false); this.companiesService.save$.next(true);
        this.company.update(current => current ? { ...current, logo: 'logo.png' } : current);
      },
      error: () => { this.uploadingLogo.set(false); this.logoError.set('No se pudo subir el logo. Intente nuevamente.'); },
    });
  }
}
