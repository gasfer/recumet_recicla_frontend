import { Component, inject, signal } from '@angular/core';
import { AccountsPayableService } from '../../../services/accounts-payable.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { Subscription } from 'rxjs';
import { AccountPayable } from '../../../interfaces/accounts-payable.interface';
import Swal from 'sweetalert2';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-modal-view-abonos-account-payable',
  templateUrl: './modal-view-abonos-account-payable.component.html',
  styles: [`
    :host ::ng-deep .accounts-payable-dialog--statement { width:min(1120px, calc(100vw - 32px)); max-height:calc(100vh - 32px); }
    :host ::ng-deep .accounts-payable-dialog--statement .p-dialog-content { overflow:auto; }
    .payable-statement { display:grid; gap:18px; min-width:0; }
    .payable-overview { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:14px 18px; padding:16px; border:1px solid var(--color-border); border-radius:var(--radius-lg); background:var(--color-surface-subtle, var(--color-surface)); }
    .payable-eyebrow { color:var(--color-primary); font-size:.7rem; font-weight:700; letter-spacing:.07em; }
    .payable-overview__identity h2 { margin:4px 0; color:var(--color-text); font-size:1.05rem; font-weight:700; }
    .payable-overview__identity p,.payable-payments-heading p { margin:0; color:var(--color-text-secondary); font-size:.82rem; }
    .payable-overview__document { grid-column:1/-1; display:flex; flex-wrap:wrap; gap:6px 12px; padding-top:10px; border-top:1px solid var(--color-border); font-size:.82rem; }
    .payable-overview__document span,.payable-metrics article span { color:var(--color-text-secondary); }
    .payable-metrics { grid-column:1/-1; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; }
    .payable-metrics article { display:grid; gap:5px; min-width:0; padding:10px 12px; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); }
    .payable-metrics article span { font-size:.72rem; }
    .payable-metrics article strong { color:var(--color-text); font-variant-numeric:tabular-nums; font-size:.95rem; }
    .payable-metrics .payable-metrics__balance { border-color:color-mix(in srgb, var(--color-primary) 35%, var(--color-border)); }
    .payable-metrics__balance strong { color:var(--color-primary) !important; }
    .payable-payments-heading { display:flex; justify-content:space-between; align-items:center; gap:12px; }
    .payable-payments-heading h3 { margin:3px 0; color:var(--color-text); font-size:1rem; font-weight:700; }
    .payable-payments-table { min-width:850px; margin:0; }
    .payable-payments-table th { position:sticky; top:0; z-index:1; padding:9px 10px; white-space:nowrap; }
    .payable-payments-table td { padding:9px 10px; vertical-align:middle; }
    .payable-payments-table tbody tr:hover { background:var(--color-surface-hover, var(--color-surface-subtle)); }
    .payable-payments-table td:nth-child(2) { font-variant-numeric:tabular-nums; font-weight:700; white-space:nowrap; }
    .payable-payments-table td:last-child { min-width:150px; white-space:nowrap; }
    @media(max-width:640px) {
      :host ::ng-deep .accounts-payable-dialog--statement { width:calc(100vw - 16px); max-height:calc(100dvh - 16px); }
      .payable-statement { gap:12px; }
      .payable-overview { grid-template-columns:minmax(0,1fr); padding:12px; gap:10px; }
      .payable-overview p-tag { justify-self:start; }
      .payable-metrics { gap:6px; }
      .payable-metrics article { padding:8px; }
      .payable-metrics article strong { font-size:.8rem; overflow-wrap:anywhere; }
      .payable-payments-heading { align-items:flex-start; }
      .payable-payments-heading p-button { flex:0 0 auto; }
    }
  `]
})
export class ModalViewAbonosAccountPayableComponent {
  accountsPayableService = inject(AccountsPayableService);
  validatorsService      = inject(ValidatorsService);
  accountPayable         = signal<AccountPayable|undefined>(undefined);
  decimalLength          = signal(this.validatorsService.decimalLength());
  decimal                = signal(`1.${this.decimalLength()}-${this.decimalLength()}`);
  viewDetailsSub$!: Subscription;
  
  ngOnInit(): void {
    this.viewDetailsSub$ = this.accountsPayableService.detailsSubs$.subscribe(accountPayable => {
      this.accountPayable.set(accountPayable);
      this.accountPayable.update((accountPayable) => {
        if (!accountPayable) return accountPayable;
        return {
          ...accountPayable,
          abonosAccountsPayable: accountPayable.abonosAccountsPayable.sort((a, b) => a.id - b.id),
        };
      });
    });
  }

  ngOnDestroy(): void {
    this.viewDetailsSub$.unsubscribe();
  }

  deleteAbono(id_abono:number, monto:number):void {
    Swal.fire({
      title: `¿Esta seguro de anular Abono?`,
      text: `Esta apunto de anular el abono de: ${monto}`,
      icon: `warning`,
      input: 'textarea',
      inputLabel: 'Motivo obligatorio',
      inputPlaceholder: 'Explique por qué se anula este abono',
      inputValidator: value => String(value || '').trim().length < 5 ? 'Ingrese un motivo de al menos 5 caracteres.' : undefined,
      confirmButtonText: `Si, Anular!`,
      showLoaderOnConfirm: true,
      showCancelButton: true,
      backdrop:true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      cancelButtonText: 'Cancelar',
      customClass: { container: 'sweetalert2'},
      preConfirm: (reason) => {
        return new Promise((resolve, reject) => {
          this.accountsPayableService.deleteAbonoAccountPayable(id_abono, String(reason).trim()).subscribe({
            complete: () => resolve(true),
            error: (err) => {
              resolve(false);
            }
          });
        });
      },
      allowOutsideClick: () => !Swal.isLoading()
    }).then((result) => {
      if(!result.isConfirmed) return;
      if(result.value) {
        this.accountsPayableService.showModalDetailsAccountPayable = false;
        this.accountsPayableService.reloadAccountsPayable$.next(0);
        Swal.fire({ 
          title: 'Éxito!', 
          text: `El abono fue anulado correctamente`,
          icon: 'success', 
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'sweetalert2'},
        });
      }
    });
  }

  triggerFileUpload(abonoId: number) {
    const fileInput = document.getElementById('file-upload-' + abonoId) as HTMLInputElement;
    if (fileInput) {
      fileInput.click();
    }
  }

  onFileSelected(event: any, abonoId: number) {
    if (event.target.files && event.target.files.length > 0) {
      const file = event.target.files[0];
      this.uploadVoucher(abonoId, file);
    }
  }

  uploadVoucher(abonoId: number, file: File) {
    Swal.fire({
      title: 'Subiendo comprobante...',
      didOpen: () => {
        Swal.showLoading();
      },
      allowOutsideClick: false
    });
    
    this.accountsPayableService.uploadVoucherAbono(abonoId, file, false).subscribe({
      next: (resp) => {
        Swal.fire({
          title: 'Éxito!',
          text: 'Comprobante subido correctamente.',
          icon: 'success',
          customClass: { container: 'swal-alert' }
        });
        
        this.accountsPayableService.reloadAccountsPayable$.next(this.accountPayable()?.id || 0);
      },
      error: (err) => {
        Swal.fire({
          title: 'Error',
          text: err?.error?.errors?.[0]?.msg || 'No se pudo subir el comprobante.',
          icon: 'error',
          customClass: { container: 'swal-alert' }
        });
      }
    });
  }

  viewAttachedVoucher(payment_voucher?: string) {
    if (!payment_voucher) return;
    const url = `${environment.base_url}/file/vouchers/${payment_voucher}`;
    window.open(url, '_blank');
  }
}
