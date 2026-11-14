import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ValidatorsService } from 'src/app/services/validators.service';
import { ClientsService } from '../../../services/clients.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { AuthService } from 'src/app/auth/auth.service';

@Component({
  selector: 'app-modal-client',
  templateUrl: './modal-client.component.html',
  styleUrls: ['./modal-client.component.scss']
})
export class ModalClientComponent implements OnInit, OnDestroy {
  validatorsService = inject( ValidatorsService );
  clientsService    = inject( ClientsService );
  authService    = inject( AuthService );
  fb                = inject( FormBuilder );
  loading           = signal(false);
  isEditSub$!:   Subscription;
  types = signal([
    { name: 'NATURAL', code: 'NATURAL'},
    { name: 'JURÍDICA', code: 'JURIDICO'},
  ]);
  clientForm: FormGroup = this.fb.group({
    id: [''],
    full_names: [ '', [ Validators.required,Validators.minLength(4),Validators.maxLength(174),this.validatorsService.isSpacesInDynamicTxt]],
    number_document: [null, [Validators.required,Validators.maxLength(50)]],
    cellphone: [ null, [Validators.min(60000000),Validators.max(79999999)]],
    business_name: [ null, [Validators.maxLength(174)]],
    type: ['NATURAL', [Validators.required]],
    id_sucursal: [ null],
    status: [true]
  });

  ngOnInit(): void {
    this.isEditSub$ = this.clientsService.editSubs.subscribe(resp => {
      this.clientForm.reset({
        id: resp.id,
        full_names: resp.full_names,
        number_document: resp.number_document,
        cellphone: resp.cellphone,
        business_name: resp.business_name,
        type: resp.type,
        id_sucursal: resp.id_sucursal,
        status: resp.status,
      });
    });
  }
  
  ngOnDestroy(): void {
    this.isEditSub$.unsubscribe();
  }

  
  newClient() {
    this.clientForm.markAllAsTouched();
    if(!this.clientForm.valid) return;
    this.loading.set(true);
    this.clientsService.postNew(this.clientForm.value).subscribe({
      complete: () => {
        this.clientsService.save$.next(true);
        this.loading.set(false);
        this.clientsService.showModal = false;
        Swal.fire({ 
          title: 'Éxito!', 
          text: `Cliente nuevo agregado correctamente`,
          icon: 'success', 
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
      },
      error: (error) => {
        this.loading.set(false);
        this.applyServerErrors(error);
        Swal.fire('No se pudo registrar el cliente', this.apiError(error, 'Revise los campos e intente guardar nuevamente.'), 'error');
      }
    });
  }

  editClient() {
    this.clientForm.markAllAsTouched();
    if(!this.clientForm.valid) return;
    this.loading.set(true);
    this.clientsService.putUpdate(this.clientForm.value).subscribe({
      complete: () => {
        this.clientsService.save$.next(true);
        this.loading.set(false);
        this.clientsService.showModal = false;
        Swal.fire({ 
          title: 'Éxito!', 
          text: `Cliente modificado correctamente`,
          icon: 'success', 
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
      },
      error: (error) => {
        this.loading.set(false);
        this.applyServerErrors(error);
        Swal.fire('No se pudo modificar el cliente', this.apiError(error, 'Revise los campos e intente guardar nuevamente.'), 'error');
      }
    });
  }

  resetModal() { 
    this.clientForm.reset({
      id: '',
      full_names: '',
      number_document: null,
      cellphone: null,
      business_name: null,
      type: '',
      id_sucursal: null,
      status: true,
    });
  }

  private apiError(error: any, fallback: string): string {
    const errors = error?.error?.errors;
    if (Array.isArray(errors) && errors.length) return errors.map((item: any) => item?.msg).filter(Boolean).join('\n');
    return error?.error?.msg || error?.error?.message || fallback;
  }

  private applyServerErrors(error: any): void {
    const errors = error?.error?.errors;
    if (!Array.isArray(errors)) return;
    for (const item of errors) {
      const path = String(item?.path || item?.param || '').replace(/^body\./, '');
      const control = this.clientForm.get(path);
      if (!control || !item?.msg) continue;
      control.setErrors({ ...(control.errors || {}), serverMessage: item.msg });
      control.markAsTouched();
    }
  }

  fieldError(path: string, label: string): string {
    const control = this.clientForm.get(path);
    if (!control?.touched || !control.errors) return '';
    if (control.errors['serverMessage']) return control.errors['serverMessage'];
    if (control.errors['required']) return `Ingrese ${label.toLowerCase()}.`;
    if (control.errors['minlength']) return `${label} debe tener al menos ${control.errors['minlength'].requiredLength} caracteres.`;
    if (control.errors['maxlength']) return `${label} no puede superar ${control.errors['maxlength'].requiredLength} caracteres.`;
    if (control.errors['min']) return `${label} debe ser igual o mayor a ${control.errors['min'].min}.`;
    if (control.errors['max']) return `${label} debe ser igual o menor a ${control.errors['max'].max}.`;
    if (control.errors['isSpacesInTxt']) return `${label} no puede quedar vacío ni tener espacios al inicio o al final.`;
    return `Revise ${label.toLowerCase()}.`;
  }
}
