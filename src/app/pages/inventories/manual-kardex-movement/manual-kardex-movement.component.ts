import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { Product } from '../interfaces/products.interface';
import { ProductsService } from '../services/products.service';
import { KardexService } from '../services/kardex.service';
import { ValidatorsService } from 'src/app/services/validators.service';

@Component({ selector: 'app-manual-kardex-movement', templateUrl: './manual-kardex-movement.component.html' })
export class ManualKardexMovementComponent {
  private readonly fb = inject(FormBuilder);
  private readonly productsService = inject(ProductsService);
  private readonly kardexService = inject(KardexService);
  readonly validators = inject(ValidatorsService);
  readonly products = signal<Product[]>([]);
  readonly loading = signal(false);
  private requestKey = '';
  balance = signal<number|null>(null);
  private balanceRequest = 0;
  get adjustment() { return Number(this.form.value.physical_quantity ?? 0) - Number(this.balance() ?? 0); }
  readonly form = this.fb.group({
    id_storage: [this.validators.id_storage() || null, Validators.required],
    id_product: [null as number | null, Validators.required],
    physical_quantity: [null as number | null, [Validators.required, Validators.min(0)]],
    observations: [''],
    reason: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
  });

  constructor() {
    this.productsService.getInventorySelectProducts('', 5000).subscribe({
      next: ({ products }) => this.products.set(products || []),
      error: () => Swal.fire({ title: 'No se pudieron cargar los productos', icon: 'error' }),
    });
  }

  refreshBalance(): void {
    const token = ++this.balanceRequest;
    this.balance.set(null); this.requestKey = '';
    const {id_storage, id_product} = this.form.getRawValue();
    if (!id_storage || !id_product) return;
    this.kardexService.getManualMovementBalance({id_product, id_storage, id_sucursal:this.validators.id_sucursal()}).subscribe({
      next: r => { if (token === this.balanceRequest) this.balance.set(Number(r.physicalStock)); },
      error: () => { if (token === this.balanceRequest) Swal.fire('No se pudo verificar el saldo','Revise sus permisos y el almacén.','error'); }
    });
  }

  submit(): void {
    if (!this.validators.withPermission('MANUAL_KARDEX','create')) return;
    if (this.loading() || this.balance() === null || !this.adjustment) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    this.requestKey ||= `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.loading.set(true);
    const release = this.validators.beginWriteLoading();
    this.kardexService.createManualMovement({
      idempotency_key: this.requestKey,
      id_product: Number(value.id_product),
      id_sucursal: this.validators.id_sucursal(),
      id_storage: Number(value.id_storage),
      direction: this.adjustment > 0 ? 'INPUT' : 'OUTPUT',
      quantity: Math.abs(Number(this.adjustment.toFixed(4))),
      physical_quantity: Number(value.physical_quantity), expected_balance: this.balance()!,
      observations: value.observations || '',
      reason: String(value.reason).trim(),
    }).pipe(finalize(() => { this.loading.set(false); release(); })).subscribe({
      next: (response) => {
        this.requestKey = '';
        Swal.fire({
          title: 'Movimiento registrado',
          text: `Kardex y Stock quedaron en ${response.balance} kg.`,
          icon: 'success',
        });
        this.form.patchValue({ physical_quantity: null, reason: '', observations: '' });
        this.refreshBalance();
      },
      error: (error) => Swal.fire({
        title: 'No se registró el movimiento',
        text: error?.error?.errors?.[0]?.msg || 'Revise Stock, Kardex y las cantidades reservadas.',
        icon: 'error',
      }),
    });
  }
}
