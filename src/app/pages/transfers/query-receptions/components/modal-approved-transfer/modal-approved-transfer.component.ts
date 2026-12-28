import { Component, EventEmitter, inject, Input, Output, signal } from '@angular/core';
import { TransfersService } from '../../../services/transfers.service';
import { AbstractControl, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ValidatorsService } from 'src/app/services/validators.service';
import Swal from 'sweetalert2';
import { Transfer } from '../../../interfaces/transfers.interface';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { ProductsService } from 'src/app/pages/inventories/services/products.service';
import { Product } from 'src/app/pages/inventories/interfaces/products.interface';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-modal-approved-transfer',
  templateUrl: './modal-approved-transfer.component.html',
  styles: [
  ]
})
export class ModalApprovedTransferComponent {
  transfersService  = inject( TransfersService );
  validatorsService = inject( ValidatorsService );
  fb                = inject( FormBuilder );
  decimalFormat     = inject( DecimalFormatService );
  productsService   = inject( ProductsService );
  loading           = signal( false );
  mermaProducts     = signal<Product[]>([]);

  transfer          = signal<Transfer|undefined>(undefined);
  _id_transfer = 0;

  constructor() {
    this.detailsFormArray.valueChanges.subscribe(() => this.checkObservationsRequirement());
  }

 onDialogShow() {
  this.approvedForm.patchValue({ date_received: new Date(), id_merma_product: '' });
  this.productsService.getMermaProducts('', 100).subscribe({
    next: ({ products }) => { this.mermaProducts.set(products || []); this.checkObservationsRequirement(); },
    error: () => this.mermaProducts.set([]),
  });
  if (this._id_transfer) {
    this.loadTransferDetails(this._id_transfer);
  }
}

@Input({required:true}) set id_transfer(val: number) {
  this._id_transfer = val;
  // ya no llames loadTransferDetails aquí
}
  get id_transfer() {
    return this._id_transfer;
  }

  @Output() save$ = new EventEmitter<boolean>();

  approvedForm: FormGroup = this.fb.group({
    id_transfer: ['',[Validators.required]],
    id_storage_received: [ '', [Validators.required]],
    date_received: [new Date(), [Validators.required]],
    received_responsible: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(160)]],
    observations_received: ['', [ Validators.maxLength(500)]],
    id_merma_product: [''],
    details: this.fb.array([])
  });

  get detailsFormArray(): FormArray {
    return this.approvedForm.get('details') as FormArray;
  }

  loadTransferDetails(id: number) {
    this.transfersService.getTransferById(id.toString()).subscribe({
      next: (resp) => {
        this.transfer.set(resp.transfer);
        const draft = resp.transfer.weighing;
        if (draft) this.approvedForm.patchValue({
          id_storage_received: draft.id_storage_received, received_responsible: draft.received_responsible,
          observations_received: draft.observations_received, id_merma_product: draft.id_merma_product ?? ''
        });
        const detailsArray = this.detailsFormArray;
        detailsArray.clear();
        if (resp.transfer?.detailsTransfers) {
          resp.transfer.detailsTransfers.forEach(detail => {
            const saved = draft?.details.find(row => row.id_detail === detail.id);
            detailsArray.push(this.fb.group({
              rule: [detail.receipt_rule],
              confirmed: [saved?.confirmed ?? false],
              id_detail: [detail.id, [Validators.required]],
              id_product: [detail.id_product],
              product_name: [detail.product.name],
              product_cod: [detail.product.cod],
              quantity_sent: [Number(detail.quantity)],
              quantity_received: [Number(saved?.quantity_received ?? detail.quantity), [Validators.required, Validators.min(0)]],
              observation: [saved?.observation ?? '', [Validators.maxLength(500)]]
            }));
          });
        }
        this.checkObservationsRequirement();
      },
      error: (error) => Swal.fire({
        title: 'No se pudo cargar el traslado',
        text: this.apiError(error, 'Actualice la lista y vuelva a abrir la recepción.'),
        icon: 'error',
        customClass: { container: 'swal-alert' },
      }),
    });
  }

  checkObservationsRequirement() {
    const detailsArray = this.detailsFormArray;
    for (let i = 0; i < detailsArray.length; i++) {
      const group = detailsArray.at(i) as FormGroup;
      const obsControl = group.get('observation');
      if (this.isProductObservationRequired(group)) {
        obsControl?.setValidators([Validators.required, Validators.maxLength(500)]);
      } else {
        obsControl?.setValidators([Validators.maxLength(500)]);
      }
      obsControl?.updateValueAndValidity({ emitEvent: false });
    }
    const mermaControl = this.approvedForm.get('id_merma_product');
    if (this.hasShortage()) {
      mermaControl?.setValidators([Validators.required]);
      if (!mermaControl?.value && this.mermaProducts().length === 1) mermaControl?.setValue(this.mermaProducts()[0].id, { emitEvent: false });
    }
    else mermaControl?.clearValidators();
    mermaControl?.updateValueAndValidity({ emitEvent: false });
  }

  hasShortage(): boolean {
    return this.getTotalFaltante() > 0;
  }

  toleranceDescription(group: any): string {
    const sent = Number(group.get('quantity_sent')?.value || 0);
    const received = Number(group.get('quantity_received')?.value || 0);
    const rule = group.get('rule')?.value;
    const percent = Number((received < sent ? rule?.shortage : rule?.surplus) ?? 1);
    const allowed = Math.min(rule?.maximum ?? Infinity, Math.max(rule?.minimum ?? 0, sent * percent / 100));
    const range = rule?.applied_range;
    const rangeLabel = range ? (range.from === 0 ? 'Desde 0' : 'Más de ' + range.from) + ' hasta ' + (range.to ?? 'sin límite') + ' ' + rule.unit + ' · ' : '';
    return rangeLabel + percent + '% · Permitido: ' + allowed.toFixed(4) + ' · Diferencia: ' + (received-sent).toFixed(4) + ' · ' + (this.isProductObservationRequired(group) ? 'Requiere revisión' : 'Dentro de tolerancia');
  }

  isProductObservationRequired(group: any): boolean {
    const sent = Number(group.get('quantity_sent')?.value);
    const received = Number(group.get('quantity_received')?.value);
    const rule = group.get('rule')?.value;
    const percent = received < sent ? rule?.shortage : rule?.surplus;
    const exceeds = (a: number, b: number) => {
      const limit = Math.min(rule?.maximum ?? Infinity, Math.max(rule?.minimum ?? 0, a * (percent ?? 1) / 100));
      return Math.abs(b - a) > limit + Number.EPSILON * Math.max(a, b) * 2;
    };
    if (!sent || !received || exceeds(sent, received)) return true;
    if (sent === received) return false;
    const rows = this.detailsFormArray.controls.filter(row =>
      row.get('id_product')?.value === group.get('id_product')?.value &&
      Math.sign(row.get('quantity_received')?.value - row.get('quantity_sent')?.value) === Math.sign(received - sent));
    return rows.length > 1 && exceeds(
      rows.reduce((sum, row) => sum + Number(row.get('quantity_sent')?.value), 0),
      rows.reduce((sum, row) => sum + Number(row.get('quantity_received')?.value), 0)
    );
  }

  getDiffPercentage(group: any): number {
    const sent = group.get('quantity_sent')?.value || 0;
    const received = group.get('quantity_received')?.value || 0;
    if (sent === 0) return 0;
    return ((received - sent) / sent) * 100;
  }

  getDiffClass(group: any): string {
    if (this.isProductObservationRequired(group)) {
      return 'text-danger fw-bold';
    }
    return 'text-success';
  }

  getExcedente(group: any): number {
    const sent = Number(group.get('quantity_sent')?.value) || 0;
    const received = Number(group.get('quantity_received')?.value) || 0;
    return Math.max(0, received - sent);
  }

  getFaltante(group: any): number {
    const sent = Number(group.get('quantity_sent')?.value) || 0;
    const received = Number(group.get('quantity_received')?.value) || 0;
    return Math.max(0, sent - received);
  }

  getTotalExcedente(): number {
    return this.detailsFormArray.controls.reduce((sum, group) => {
      return sum + this.getExcedente(group);
    }, 0);
  }

  getTotalFaltante(): number {
    return this.detailsFormArray.controls.reduce((sum, group) => {
      return sum + this.getFaltante(group);
    }, 0);
  }

/********* */
getTotalSent(): number {
  return this.detailsFormArray.controls.reduce((sum, group) => {
    return sum + (Number(group.get('quantity_sent')?.value) || 0);
  }, 0);
}

getTotalReceived(): number {
  return this.detailsFormArray.controls.reduce((sum, group) => {
    return sum + (Number(group.get('quantity_received')?.value) || 0);
  }, 0);
}

getTotalDiffPercentage(): number {
  const totalSent = this.getTotalSent();
  const totalReceived = this.getTotalReceived();
  if (totalSent === 0) return 0;
  return ((totalReceived - totalSent) / totalSent) * 100;
}

getTotalDiffClass(): string {
  const diff = this.getTotalDiffPercentage();
  if (diff < 0) return 'text-danger fw-bold';
  if (diff > 0) return 'text-warning fw-bold';
  return 'text-success fw-bold';
}
/******** */
  async postApprovedTransfer(action: 'ARRIVE' | 'DRAFT' | 'CONFIRM' | 'DISCARD') {
    if (!this.transfer() || this.loading()) return;
    const final = action === 'CONFIRM';
    if (action === 'DISCARD' && !(await Swal.fire({
      title: '¿Descartar la llegada y el borrador?', text: 'El traslado volverá a estar en tránsito.',
      showCancelButton: true, confirmButtonText: 'Descartar', cancelButtonText: 'Volver', icon: 'warning'
    })).isConfirmed) return;
  const registeredAt = new Date();
  this.approvedForm.patchValue({ date_received: registeredAt });
    this.roundReceivedQuantitiesUp();
    this.approvedForm.markAllAsTouched();
    this.approvedForm.patchValue({id_transfer:this.id_transfer})
    this.checkObservationsRequirement();

    if (!final) {
      this.approvedForm.get('id_merma_product')?.setErrors(null);
      this.detailsFormArray.controls.forEach(group => {
        const obs = group.get('observation');
        if (obs?.hasError('required')) obs.setErrors(null);
      });
    }
    if (!this.approvedForm.valid) return;
    if (final && this.detailsFormArray.controls.some(group => !group.get('confirmed')?.value)) {
      await Swal.fire('Pesaje pendiente', 'Marque cada producto como pesado antes de confirmar.', 'warning');
      return;
    }

    const invalidDetail = this.detailsFormArray.controls.find((group) => {
      const quantity = Number(group.get('quantity_received')?.value);
      return !Number.isFinite(quantity) || quantity < 0;
    });
    if (invalidDetail) {
      Swal.fire({
        title: 'Cantidad recibida inválida',
        text: `Ingrese un número mayor o igual a cero, con hasta ${this.decimalFormat.decimals()} decimales, según la configuración de Empresa.`,
        icon: 'warning',
        customClass: { container: 'swal-alert' },
      });
      return;
    }
    this.loading.set(true);
    const releaseWriteLoader = this.validatorsService.beginWriteLoading();

    const formValue = this.approvedForm.value;
    const payload = {
      action, version: this.transfer()?.weighing?.version,
      id_transfer: formValue.id_transfer,
      id_storage_received: formValue.id_storage_received,
    date_received: registeredAt.toISOString(),
      received_responsible: formValue.received_responsible,
      observations_received: formValue.observations_received,
      id_merma_product: this.hasShortage() ? Number(formValue.id_merma_product) : null,
      details: formValue.details.map((d: any) => ({
        confirmed: d.confirmed, id_detail: d.id_detail,
        quantity_received: d.quantity_received,
        observation: d.observation
      }))
    };

    this.transfersService.putTransferToReceived(payload).pipe(finalize(() => {
      this.loading.set(false);
      releaseWriteLoader();
    })).subscribe({
      next: (resp) => {
        Swal.fire({
          title: 'Éxito!',
          text: action === 'ARRIVE' ? 'Llegada registrada. Abra el traslado para registrar el pesaje.' : resp.msg,
          icon: 'success',
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        }).then(() => { if (final) this.transfersService.printReceptionPdfReport(resp.id_transfer); });
        this.transfersService.showModalConfirmationReception = false;
        this.resetModal();
        this.save$.next(action === 'ARRIVE' || action === 'DRAFT');
      },
      error: (error) => Swal.fire({
        title: 'No se pudo confirmar la recepción',
        text: this.apiError(error, 'La recepción no se guardó. Revise los datos e intente nuevamente.'),
        icon: 'error',
        customClass: { container: 'swal-alert' },
      }),
    })

  }

  private roundReceivedQuantitiesUp(): void {
    this.detailsFormArray.controls.forEach((group) => {
      const control = group.get('quantity_received');
      const value = control?.value;
      if (value === null || value === undefined || value === '') return;
      const quantity = Number(value);
      if (!Number.isFinite(quantity) || quantity < 0) return;
      control?.setValue(this.decimalFormat.ceilToConfiguredDecimals(quantity), { emitEvent: false });
    });
  }

  resetModal() {
    this.approvedForm.reset({
      id_transfer: '',
      date_received: new Date(),
      received_responsible: '',
      id_storage_received: '',
      observations_received: '',
      id_merma_product: '',
    });
    this.detailsFormArray.clear();
    this.transfer.set(undefined);
  }

  private apiError(error: any, fallback: string): string {
    const errors = error?.error?.errors;
    const message = Array.isArray(errors) && errors.length
      ? errors.map((item: any) => item?.msg).filter(Boolean).join(' ')
      : error?.error?.msg || error?.error?.message || fallback;
    const diagnostics = errors?.flatMap((item: any) => Array.isArray(item?.details) ? item.details : []) || [];
    const detailText = diagnostics.map((item: any) => {
      const product = item.product_cod || `producto ${item.product_id}`;
      return `${product}, sucursal ${item.sucursal_id}, almacén ${item.storage_id}: Stock ${item.stock ?? 'sin dato'}, Kardex ${item.kardex ?? 'sin dato'}`;
    }).join('; ');
    const trackingId = error?.error?.tracking_id;
    return `${message}${detailText ? ` Diferencias Stock–Kardex: ${detailText}. No se confirmó la recepción.` : ''}${trackingId ? ` Código de seguimiento: ${trackingId}.` : ''}`;
  }

  fieldError(control: AbstractControl | null, label: string): string {
    if (!control?.touched || !control.errors) return '';
    if (control.errors['required']) return `Debe completar ${label.toLowerCase()}.`;
    if (control.errors['min'] && label === 'La cantidad recibida') return 'La cantidad recibida no puede ser negativa.';
    if (control.errors['maxlength']) return `${label} no puede superar ${label.includes('responsable') ? 160 : 500} caracteres.`;
    if (control.errors['minlength']) return `${label} debe tener al menos 3 caracteres.`;
    return `Revise ${label.toLowerCase()}.`;
  }
}


