import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { ClassifiedService } from '../../../services/classified.service';
import { ScalesService } from 'src/app/pages/inventories/services/scales.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { FormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Scale } from 'src/app/pages/inventories/interfaces/scale.interface';
import { NewClassifiedForm } from '../../../interfaces/classified.interface';
import Swal from 'sweetalert2';
import { ComponentsService } from 'src/app/core/services/components.service';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { RegistryNumberApiService } from 'src/app/core/services/registry-number-api.service';
import { registryNumberAvailabilityValidator } from 'src/app/core/validators/registry-number-availability.validator';

@Component({
  selector: 'app-modal-save-classified',
  templateUrl: './modal-save-classified.component.html',
  styleUrls: ['./modal-save-classified.component.scss']
})
export class ModalSaveClassifiedComponent implements OnInit {
  classifiedService = inject( ClassifiedService );
  componentService  = inject( ComponentsService );
  scalesService     = inject( ScalesService );
  validatorsService = inject( ValidatorsService );
  decimalFormat     = inject( DecimalFormatService );
  fb                = inject( FormBuilder );
  private registryNumberApi = inject(RegistryNumberApiService);
  types_registry    = computed(() => this.classifiedService.types_registry());
  scales            = signal<Scale[]>([]);
  loading           = signal(false);
  productSelect     = computed(() => this.classifiedService.productSelect());
  totalQuantityItems= computed(() => Number(this.decimalFormat.sum(this.classifiedService.detailSale().map(product => product.quantity))));
  @Input({required: true}) id_sucursal : number | null = null;
  @Input({required: true}) id_storage : number | null = null;

  formClassified: UntypedFormGroup  = this.fb.group({
    id_scale: [1,[Validators.required]],
    id_sucursal: ['',[Validators.required]],
    id_storage: ['',[Validators.required]],
    id_product: ['',[Validators.required]],
    cost_product: ['',[Validators.required]],
    date_classified: [new Date(),[Validators.required]],
    quantity_product: ['',[Validators.required, Validators.min(0.1)]],
    type_registry: ['FICHA',[Validators.required]],
    number_registry: ['',[Validators.required]],
    comments: [null,[]],
    status: ['ACTIVE',[Validators.required]],
  });

  ngOnInit(): void {
    this.formClassified.get('number_registry')?.setAsyncValidators(
      registryNumberAvailabilityValidator(this.registryNumberApi, () => ({
        operation: 'classified',
        branchId: Number(this.id_sucursal || this.formClassified.get('id_sucursal')?.value),
        typeRegistry: this.formClassified.get('type_registry')?.value,
      })),
    );
    this.getAllScales();
  }

  saveClassified() {
    if (this.loading()) return;
    this.formClassified.markAllAsTouched();
    this.formClassified.patchValue({
      id_product: this.productSelect()?.id,
      id_sucursal: this.id_sucursal,
      id_storage: this.id_storage,
      cost_product: this.productSelect()?.costo,
    });
    if(!this.formClassified.valid) return;

    const quantity = this.formClassified.get('quantity_product')?.value;
    const stockAvailable = this.productSelect()?.total_stock ?? 0;
    if (quantity > stockAvailable) {
      Swal.fire({
        title: 'Error de validación',
        text: `El stock a reducir (${quantity}) no puede superar el stock disponible (${stockAvailable}).`,
        icon: 'error',
        customClass: { container: 'swal-alert' }
      });
      return;
    }

    this.loading.set(true);
    const releaseWriteLoader = this.validatorsService.beginWriteLoading();
    const classifiedDetail = this.classifiedService.detailSale().map(prod=> ({
      quantity: prod.quantity,
      cost: prod.costo,
      id_product: prod.id,
      status: "ACTIVE"
    }));
    const data:NewClassifiedForm = {
      classified_data: this.formClassified.value,
      classified_details: classifiedDetail
    }
    this.classifiedService.postNewClassified(data).subscribe({
      next: (resp) => {
        Swal.fire({
          title: 'Éxito!',
          text: `Clasificación registrada exitosamente`,
          icon: 'success',
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
        this.classifiedService.showModalSaveClassified = false;
        this.classifiedService.resetClassified();
        if(this.classifiedService._classifiedConfig.printAfter) {
          this.classifiedService.printPdfReport(resp.id_classified);
        }
        this.componentService.clearInputSearch$.next(true);
      },
      complete: () => { this.loading.set(false); releaseWriteLoader(); },
      error: (error) => {
        this.loading.set(false);
        releaseWriteLoader();
        const errors = error?.error?.errors || [];
        for (const item of errors) {
          const path = String(item.path || item.param || '')
            .replace(/^classified_data\./, '')
            .replace(/^body\./, '');
          const control = this.formClassified.get(path);
          if (control) {
            control.setErrors({ ...(control.errors || {}), serverMessage: item.msg || 'El servidor rechazó este dato; revíselo antes de guardar.' });
            control.markAsTouched();
          }
        }
        const message = errors.map((item: any) => item.msg).filter(Boolean).join('\n')
          || 'No se guardó la clasificación. Actualice los datos e inténtelo nuevamente.';
        const diagnostics = Array.isArray(error?.error?.details) ? error.error.details : [];
        const integrity = diagnostics.map((item: any) => {
          const location = `producto ${item.product_cod || item.product_id}, sucursal ${item.sucursal_id}, almacén ${item.storage_id}`;
          return `${location}: Stock ${item.stock ?? item.stock_before ?? 'sin dato'}, Kardex ${item.kardex ?? item.kardex_before ?? 'sin dato'}`;
        }).join('\n');
        void Swal.fire({ title: 'No se pudo guardar', text: integrity ? `${message}\n\nDiferencias Stock–Kardex:\n${integrity}\nNo se aplicó la clasificación.` : message, icon: 'error', customClass: { container: 'swal-alert' } });
      }
    });
  }


  getAllScales() {
    this.scalesService.getAllAndSearch(1,10000,true).subscribe({
      next: (resp) => this.scales.set(resp.scales.data),
      error: () => this.scales.set([])
    });
  }

  showModal() {
    const source = this.productSelect();
    const units = this.decimalFormat.quantityGroups([...this.classifiedService.detailSale(), { ...source, quantity: 0 }]);
    if (Object.keys(units).length !== 1) {
      void Swal.fire('Unidades incompatibles', 'El origen y los productos clasificados deben usar la misma unidad.', 'warning');
      return;
    }
    if(this.productSelect()!.total_stock! < this.totalQuantityItems()) {
      this.formClassified.get('quantity_product')?.setValue(this.productSelect()!.total_stock);
    } else {
      this.formClassified.get('quantity_product')?.setValue(this.totalQuantityItems());
    }
  }

  resetModal() {
    this.formClassified.reset({
      id_scale: '',
      id_sucursal: '',
      id_storage: '',
      id_product: '',
      cost_product: '',
      quantity_product: '',
      type_registry: 'FICHA',
      number_registry: '',
      date_classified: new Date(),
      comments: null,
      status: 'ACTIVE',
    });
  }

  selectTypeRegistry() {
    const type_registry = this.formClassified.get('type_registry')?.value;
    this.formClassified.patchValue({number_registry: ''});
    if(type_registry == 'SIN FICHA') {
      this.formClassified.get('number_registry')?.setValidators([]);
    } else {
      this.formClassified.get('number_registry')?.setValidators([Validators.required]);
    }
    this.formClassified.get('number_registry')?.updateValueAndValidity();
  }

  fieldError(controlName: string): string {
    const control = this.formClassified.get(controlName);
    if (!control?.touched || !control.errors) return '';
    if (control.errors['serverMessage']) return control.errors['serverMessage'];
    if (control.errors['required']) {
      const labels: Record<string, string> = {
        quantity_product: 'Ingrese la cantidad de stock que se reducirá.',
        type_registry: 'Seleccione el tipo de pesaje.',
        number_registry: 'Ingrese el número de pesaje o seleccione “SIN FICHA”.',
        id_scale: 'Seleccione la balanza usada para el pesaje.',
        date_classified: 'Indique la fecha y hora del registro.',
      };
      return labels[controlName] || 'Complete este campo obligatorio.';
    }
    if (control.errors['min'] && controlName === 'quantity_product') return 'La cantidad a reducir debe ser mayor que cero en la unidad del producto.';
    if (control.errors['registryNumberTaken']) return 'Este número de pesaje ya está registrado para el tipo y la sucursal seleccionados.';
    if (control.errors['registryNumberCheckFailed']) return 'No se pudo comprobar si el número está repetido. Revise la conexión y vuelva a verificarlo.';
    return 'Revise el valor ingresado para este campo.';
  }

}
