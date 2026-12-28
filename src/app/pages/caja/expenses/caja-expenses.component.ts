import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import {  Component, OnInit, inject, signal  } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import Swal from 'sweetalert2';
import { ValidatorsService } from 'src/app/services/validators.service';
import { CajaService } from '../services/caja.service';

@Component({
  selector: 'app-caja-expenses',
  templateUrl: './caja-expenses.component.html',
  styleUrls: ['./caja-expenses.component.scss'],
})
export class CajaExpensesComponent implements OnInit {
  readonly decimalFormat = inject(DecimalFormatService);
  private route = inject(ActivatedRoute);
  cajaService = inject(CajaService);
  validatorsService = inject(ValidatorsService);
  cashboxType: 'CHICA' | 'MAYOR' = 'CHICA';
  loading = signal(false);
  expenses = signal<any[]>([]);
  categories = signal<any[]>([]);
  page = signal({ current: 1, limit: 25, total: 0, pages: 0 });
  filters = { search: '', date_from: '', date_to: '', status: '' as '' | 'ACTIVE' | 'REVERSED', id_categoria: '', session_state: '' };

  ngOnInit(): void {
    this.cashboxType = this.route.snapshot.data['cashboxType'] === 'MAYOR' ? 'MAYOR' : 'CHICA';
    this.cajaService.cashboxType = this.cashboxType;
    this.cajaService.getExpenseCategories().subscribe({ next: result => this.categories.set(result.categories || []) });
    this.loadExpenses();
  }

  loadExpenses(page = 1): void {
    this.loading.set(true);
    this.cajaService.getCajaExpenses({
      page, limit: this.page().limit, id_sucursal: this.validatorsService.id_sucursal(),
      cashbox_type: this.cashboxType, search: this.filters.search.trim() || undefined,
      date_from: this.filters.date_from || undefined, date_to: this.filters.date_to || undefined,
      session_state: this.filters.session_state || undefined, status: this.filters.status || undefined, id_categoria: this.filters.id_categoria ? Number(this.filters.id_categoria) : undefined,
    }).subscribe({
      next: result => { this.expenses.set(result.data || []); this.page.set(result.page); },
      error: error => { this.loading.set(false); Swal.fire({ title: 'No se pudieron consultar los gastos', text: error?.error?.errors?.[0]?.msg || 'Verifica tu permiso y la sucursal seleccionada.', icon: 'error', customClass: { container: 'swal-alert' } }); },
      complete: () => this.loading.set(false),
    });
  }

  canCreateExpense(): boolean {
    const role = this.validatorsService.user()?.role;
    if (this.cashboxType === 'MAYOR') return role === 'ADMINISTRADOR';
    if (role === 'ADMINISTRADOR') return true;
    return ['CAJA', 'CAJA_CHICA', 'CAJA CHICA'].some(module =>
      this.validatorsService.withPermission(module, 'create'),
    );
  }

  newExpense(): void {
    if (!this.canCreateExpense()) {
      Swal.fire({ title: 'Sin permiso', text: 'Tu usuario no tiene permiso para registrar gastos en esta caja.', icon: 'warning' });
      return;
    }
    this.cajaService.type_movement = 'GASTO';
    this.cajaService.showModalMovementCaja = true;
  }

  openAttachment(expense: any, attachment: any): void {
    this.cajaService.getExpenseAttachment(expense.id, attachment.id).subscribe({
      next: file => { const url = URL.createObjectURL(file); window.open(url, '_blank', 'noopener'); window.setTimeout(() => URL.revokeObjectURL(url), 60000); },
      error: () => Swal.fire({ title: 'No se pudo abrir el comprobante', text: 'Revisa que conserves acceso a la sucursal y a esta caja.', icon: 'warning' }),
    });
  }

  changePage(step: number): void {
    const next = this.page().current + step;
    if (next >= 1 && next <= this.page().pages) this.loadExpenses(next);
  }
}
