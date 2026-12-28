import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { FormBuilder } from '@angular/forms';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { AuthService } from 'src/app/auth/auth.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { Sucursal } from 'src/app/pages/managements/interfaces/sucursales.interface';
import { SucursalesService } from 'src/app/pages/managements/services/sucursales.service';
import { KardexService } from '../services/kardex.service';

@Component({ selector: 'app-stock-diagnostic', templateUrl: './stock-diagnostic.component.html', styleUrls: ['./stock-diagnostic.component.scss'] })
export class StockDiagnosticComponent implements OnInit {
  readonly decimalFormat = inject(DecimalFormatService);
  private readonly fb = inject(FormBuilder);
  private readonly kardexService = inject(KardexService);
  private readonly sucursalService = inject(SucursalesService);
  private readonly validatorsService = inject(ValidatorsService);
  readonly authService = inject(AuthService);
  readonly rows = signal<any[]>([]);
  readonly loading = signal(false);
  readonly branches = signal<Sucursal[]>([]);
  readonly storages = signal<any[]>([]);
  readonly filters = this.fb.group({
    id_sucursal: [this.validatorsSucursal()],
    id_storage: [this.validatorsStorage()],
  });

  ngOnInit(): void {
    this.loadBranches();
    this.loadDiagnostic();
  }

  private validatorsSucursal(): string | number {
    return this.validatorsService.id_sucursal() || '';
  }

  private validatorsStorage(): string | number {
    return this.validatorsService.id_storage() || '';
  }

  get differencesCount(): number {
    return this.rows().filter((row) => Number(row.physical_kardex_difference) !== 0).length;
  }

  hasDifference(row: any): boolean {
    return Number(row.physical_kardex_difference) !== 0;
  }

  loadBranches(): void {
    this.sucursalService.getAllAndSearch(1, 100, true).subscribe(({ sucursales }) => {
      let branches = sucursales.data;
      if (this.authService.getUser?.role !== 'ADMINISTRADOR') {
        branches = branches.filter((branch: Sucursal) => this.authService.getUser?.assign_sucursales?.some((item) => item.id_sucursal === branch.id));
      }
      this.branches.set(branches);
      this.updateStorages();
    });
  }

  updateStorages(): void {
    const branch = this.branches().find((item) => item.id === Number(this.filters.value.id_sucursal));
    this.storages.set(branch?.storage || []);
  }

  loadDiagnostic(): void {
    const { id_sucursal, id_storage } = this.filters.getRawValue();
    if (!id_sucursal) {
      this.rows.set([]);
      return;
    }
    this.loading.set(true);
    this.kardexService.getStockDiagnostic({ id_sucursal: id_sucursal || undefined, id_storage: id_storage || undefined })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ diagnostic }) => this.rows.set(diagnostic || []),
        error: (error) => Swal.fire('No se pudo consultar', error.error?.errors?.[0]?.msg || 'Revise los filtros e intente nuevamente.', 'error'),
      });
  }

  branchChanged(): void {
    this.updateStorages();
    this.filters.patchValue({ id_storage: '' });
  }
}
