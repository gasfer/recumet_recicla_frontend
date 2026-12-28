import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { Product } from '../interfaces/products.interface';
import { ProductsService } from '../services/products.service';
import { KardexService } from '../services/kardex.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';

@Component({ selector: 'app-manual-kardex-movement', templateUrl: './manual-kardex-movement.component.html' })
export class ManualKardexMovementComponent {
  private readonly fb = inject(FormBuilder);
  private readonly productsService = inject(ProductsService);
  private readonly kardexService = inject(KardexService);
  private readonly decimals = inject(DecimalFormatService);
  readonly validators = inject(ValidatorsService);
  readonly products = signal<Product[]>([]);
  readonly loading = signal(false);
  private requestKey = '';
  private requestFingerprint = '';
  readonly balance = signal<string|null>(null);
  readonly available = signal<string|null>(null);
  readonly movementTypes = [
    { label: 'Ingreso (+)', value: 'INPUT' },
    { label: 'Salida / egreso (−)', value: 'OUTPUT' },
  ];
  private balanceRequest = 0;
  readonly form = this.fb.group({
    id_storage: [this.validators.id_storage() || null, Validators.required],
    id_product: [null as number | null, Validators.required],
    direction: ['INPUT' as 'INPUT' | 'OUTPUT', Validators.required],
    quantity: [null as number | null, [Validators.required, Validators.min(0.0001)]],
    observations: ['', Validators.maxLength(1000)],
    reason: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
  });

  get unitLabel(): string {
    const unit = this.products().find(product => product.id === this.form.controls.id_product.value)?.unit;
    return unit?.siglas || unit?.name || 'unidades';
  }

  get quantityDecimals(): number { return this.decimals.decimals(); }
  get minimumQuantity(): number { return this.decimals.minimumQuantity; }
  get actionLabel(): string { return this.form.controls.direction.value === 'OUTPUT' ? 'Registrar salida' : 'Registrar ingreso'; }
  get validQuantity(): boolean {
    const quantity = this.form.controls.quantity.value;
    return quantity !== null && Number.isFinite(quantity) && quantity > 0
      && this.decimals.compare(quantity, quantity.toFixed(this.quantityDecimals)) === 0;
  }

  get resultingBalance(): string | null {
    const { direction, quantity } = this.form.getRawValue();
    const balance = this.balance();
    if (balance === null || !direction || quantity === null || !Number.isFinite(quantity) || quantity <= 0) return null;
    return direction === 'INPUT' ? this.decimals.sum([balance, quantity]) : this.decimals.subtract(balance, quantity);
  }

  get exceedsAvailable(): boolean {
    const { direction, quantity } = this.form.getRawValue();
    return direction === 'OUTPUT' && quantity !== null && Number.isFinite(quantity) && this.available() !== null
      && this.decimals.compare(quantity, this.available()) > 0;
  }

  get canSubmit(): boolean {
    const result = this.resultingBalance;
    return !this.loading() && this.form.valid && this.validQuantity && result !== null && this.decimals.compare(result, 0) >= 0 && !this.exceedsAvailable;
  }

  constructor() {
    this.productsService.getInventorySelectProducts('', 5000).subscribe({
      next: ({ products }) => this.products.set(products || []),
      error: () => Swal.fire({ title: 'No se pudieron cargar los productos', icon: 'error' }),
    });
  }

  refreshBalance(): void {
    const token = ++this.balanceRequest;
    this.balance.set(null); this.available.set(null); this.requestKey = ''; this.requestFingerprint = '';
    const {id_storage, id_product} = this.form.getRawValue();
    if (!id_storage || !id_product) return;
    this.kardexService.getManualMovementBalance({id_product, id_storage, id_sucursal:this.validators.id_sucursal()}).subscribe({
      next: r => {
        if (token !== this.balanceRequest) return;
        this.balance.set(String(r.physicalStock));
        this.available.set(String(r.availableQuantity ?? r.physicalStock));
      },
      error: () => { if (token === this.balanceRequest) Swal.fire('No se pudo verificar el saldo','Revise sus permisos y el almacén.','error'); }
    });
  }

  submit(): void {
    if (!this.validators.withPermission('MANUAL_KARDEX','create')) return;
    this.form.markAllAsTouched();
    if (!this.canSubmit) return;
    const value = this.form.getRawValue();
    const payload = {
      id_product: Number(value.id_product), id_sucursal: this.validators.id_sucursal(), id_storage: Number(value.id_storage),
      direction: value.direction!, quantity: Number(value.quantity), physical_quantity: this.resultingBalance!, expected_balance: this.balance()!,
      observations: value.observations || '', reason: String(value.reason).trim(),
    };
    const fingerprint = JSON.stringify(payload);
    if (fingerprint !== this.requestFingerprint) {
      this.requestKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      this.requestFingerprint = fingerprint;
    }
    this.loading.set(true);
    this.form.disable({ emitEvent: false });
    const release = this.validators.beginWriteLoading();
    this.kardexService.createManualMovement({
      idempotency_key: this.requestKey,
      ...payload,
    }).pipe(finalize(() => { this.loading.set(false); this.form.enable({ emitEvent: false }); release(); })).subscribe({
      next: (response) => {
        this.requestKey = '';
        Swal.fire({
          title: 'Movimiento registrado',
          text: `Kardex y Stock quedaron en ${response.balance} ${this.unitLabel}.`,
          icon: 'success',
        });
        this.form.patchValue({ quantity: null, reason: '', observations: '' });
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
