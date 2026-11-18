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
  readonly form = this.fb.group({
    id_storage: [this.validators.id_storage() || null, Validators.required],
    id_product: [null as number | null, Validators.required],
    direction: ['INPUT' as 'INPUT' | 'OUTPUT', Validators.required],
    quantity: [null as number | null, [Validators.required, Validators.min(0.0001)]],
    reason: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
  });

  constructor() {
    this.productsService.getInventorySelectProducts('', 5000).subscribe({
      next: ({ products }) => this.products.set(products || []),
      error: () => Swal.fire({ title: 'No se pudieron cargar los productos', icon: 'error' }),
    });
  }

  submit(): void {
    if (this.validators.user()?.role !== 'ADMINISTRADOR') return;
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
      direction: value.direction!,
      quantity: Number(value.quantity),
      reason: String(value.reason).trim(),
    }).pipe(finalize(() => { this.loading.set(false); release(); })).subscribe({
      next: (response) => {
        this.requestKey = '';
        Swal.fire({
          title: 'Movimiento registrado',
          text: `Kardex y Stock quedaron en ${response.balance} kg.`,
          icon: 'success',
        });
        this.form.patchValue({ quantity: null, reason: '' });
      },
      error: (error) => Swal.fire({
        title: 'No se registró el movimiento',
        text: error?.error?.errors?.[0]?.msg || 'Revise Stock, Kardex y las cantidades reservadas.',
        icon: 'error',
      }),
    });
  }
}
