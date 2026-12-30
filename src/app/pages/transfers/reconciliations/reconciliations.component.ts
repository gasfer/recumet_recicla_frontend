import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Subscription, finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { ReceptionDifferenceGroup, ReceptionDifferenceStatus, ReconciliationGroup, TransferReview, TransferReviewService } from 'src/app/services/transfer-review.service';
import { NotificationsService } from 'src/app/services/notifications.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { TransfersService } from '../services/transfers.service';
import { ClassifiedService } from '../../classifieds/services/classified.service';
import { getSucursalBadgeStyle } from 'src/app/core/utils/sucursal-badge.util';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';

@Component({
  selector: 'app-reconciliations',
  templateUrl: './reconciliations.component.html',
  styleUrls: ['./reconciliations.component.scss'],
})
export class ReconciliationsComponent implements OnInit, OnDestroy {
  readonly getSucursalBadgeStyle = getSucursalBadgeStyle;
  readonly reviewService = inject(TransferReviewService);
  readonly validators = inject(ValidatorsService);
  readonly decimalFormat = inject(DecimalFormatService);
  private readonly notifications = inject(NotificationsService);
  private readonly transfersService = inject(TransfersService);
  private readonly classifiedService = inject(ClassifiedService);
  private readonly updates = new Subscription();

  readonly rows = signal<ReconciliationGroup[]>([]);
  readonly total = signal(0);
  readonly differenceRows = signal<ReceptionDifferenceGroup[]>([]);
  readonly differenceTotal = signal(0);
  readonly differenceSummary = signal({ pendiente: 0, parcial: 0, resuelta: 0, no_atribuible: 0, total: 0 });
  readonly loading = signal(false);
  readonly processingNoteId = signal<number | null>(null);
  readonly pageSize = signal(25);
  query = '';
  auditMode = false;
  status = 'ACTIVA';
  differenceStatus: ReceptionDifferenceStatus | '' = 'PENDIENTE';
  differenceType = '';
  dateFrom = '';
  dateTo = '';
  readonly statuses = [
    { label: 'Todos (auditoría)', value: '' },
    { label: 'Inactiva por corte', value: 'INACTIVA_POR_CORTE' },
    { label: 'Activa', value: 'ACTIVA' },
    { label: 'Revertida', value: 'REVERTIDA' },
    { label: 'Eliminada (auditoría)', value: 'ELIMINADA' },
  ];
  readonly differenceStatuses: Array<{ label: string; value: ReceptionDifferenceStatus | '' }> = [
    { label: 'Requieren investigación', value: 'PENDIENTE' }, { label: 'Parciales', value: 'PARCIAL' },
    { label: 'Resueltas', value: 'RESUELTA' }, { label: 'No atribuibles', value: 'NO_ATRIBUIBLE' },
    { label: 'Todos los estados', value: '' },
  ];
  readonly differenceTypes = [
    { label: 'Faltantes y excedentes', value: '' }, { label: 'Faltantes', value: 'FALTANTE' }, { label: 'Excedentes', value: 'EXCEDENTE' },
  ];

  toggleAudit(): void {
    this.auditMode = !this.auditMode;
    this.status = this.auditMode ? '' : 'ACTIVA';
    this.load(1);
  }

  ngOnInit(): void {
    this.load(1);
    this.updates.add(this.notifications.transferReviewUpdates$.subscribe(() => this.load(1)));
  }

  ngOnDestroy(): void { this.updates.unsubscribe(); }

  load(page: number): void {
    this.loading.set(true);
    this.reviewService.listReconciliations({
      page,
      limit: this.pageSize(),
      query: this.query.trim(),
      status: this.auditMode ? this.status : 'ACTIVA',
      audit: this.auditMode ? 'true' : undefined,
      date_from: this.dateFrom,
      date_to: this.dateTo,
      id_sucursal: this.validators.id_sucursal(),
    }).subscribe({
      next: (result) => { this.rows.set(result.data); this.total.set(result.total); },
      error: (error) => { this.loading.set(false); this.showError(error, 'No se pudo cargar la lista de conciliaciones.'); },
      complete: () => this.loading.set(false),
    });
    this.reviewService.listReceptionDifferences({
      page, limit: this.pageSize(), query: this.query.trim(), status: this.differenceStatus,
      type: this.differenceType, date_from: this.dateFrom, date_to: this.dateTo,
      id_sucursal: this.validators.id_sucursal(), id_storage: this.validators.id_storage(),
    }).subscribe({
      next: (result) => {
        this.differenceRows.set(result.data); this.differenceTotal.set(result.total); this.differenceSummary.set(result.summary);
      },
      error: (error) => this.showError(error, 'No se pudo cargar las diferencias de recepción.'),
    });
  }

  paginate(event: { first?: number | null; rows?: number | null }): void {
    const size = Number(event.rows) || this.pageSize();
    this.pageSize.set(size);
    this.load(Math.floor((Number(event.first) || 0) / size) + 1);
  }

  clearFilters(): void {
    this.query = ''; this.status = this.auditMode ? '' : 'ACTIVA'; this.differenceStatus = 'PENDIENTE'; this.differenceType = ''; this.dateFrom = ''; this.dateTo = '';
    this.load(1);
  }

  preview(note: TransferReview): void { this.reviewService.openTrace(note.id_transfer, note.id, this.auditMode || note.management_status !== 'ACTIVA'); }

  previewGroup(group: ReconciliationGroup): void { this.reviewService.openTrace(group.id_transfer, null, this.auditMode); }

  previewDifference(group: ReceptionDifferenceGroup): void { this.reviewService.openTrace(group.transfer.id); }

  differenceStatusSeverity(status: ReceptionDifferenceStatus): 'success' | 'warning' | 'danger' | 'info' {
    return status === 'RESUELTA' ? 'success' : status === 'NO_ATRIBUIBLE' ? 'danger' : status === 'PARCIAL' ? 'info' : 'warning';
  }

  differenceTypeLabel(type: string): string { return type === 'FALTANTE' ? 'Faltante' : 'Excedente'; }

  automaticOperations(note: TransferReview): Array<any> {
    return note.details.flatMap(({ resolutionActions }) => resolutionActions || [])
      .filter(({ operation_mode, operation_id }) => operation_mode === 'CREATED_AUTOMATICALLY' && operation_id);
  }

  totalDifference(note: TransferReview): string {
    return this.decimalFormat.quantityText(note.details.map(detail => ({ ...detail, quantity: detail.quantity_difference })));
  }

  printOperation(operation: any): void {
    if (operation.operation_type === 'TRANSFER') this.transfersService.printPdfReport(Number(operation.operation_id));
    else if (operation.operation_type === 'CLASSIFIED') this.classifiedService.printPdfReport(Number(operation.operation_id));
  }

  async reverse(note: TransferReview): Promise<void> {
    if (this.auditMode || note.management_status !== 'ACTIVA' || !this.validators.withPermission('TRANSFER_REVIEW', 'delete')) return;
    const reason = await this.requestReason(
      'Revertir conciliación',
      'Se anularán los documentos automáticos y se crearán movimientos Kardex compensatorios. La diferencia y sus alertas volverán a revisión.',
      'Revertir conciliación',
    );
    if (!reason) return;
    this.loading.set(true);
    this.processingNoteId.set(note.id);
    const releaseWriteLoader = this.validators.beginWriteLoading();
    this.reviewService.reverseReconciliation(note.id, reason).pipe(
      finalize(() => { this.processingNoteId.set(null); releaseWriteLoader(); }),
    ).subscribe({
      next: ({ msg }) => { void Swal.fire('Conciliación revertida', msg, 'success'); this.load(1); },
      error: (error) => { this.loading.set(false); this.showError(error, 'No se pudo revertir la conciliación.'); },
    });
  }

  async remove(note: TransferReview): Promise<void> {
    if (this.auditMode || note.management_status !== 'REVERTIDA' || !this.validators.withPermission('TRANSFER_REVIEW', 'delete')) return;
    const reason = await this.requestReason(
      'Eliminar conciliación',
      'Esta acción la quitará de la operación normal, pero conservará el expediente para auditoría. Solo se permite después de revertirla.',
      'Eliminar de la operación',
    );
    if (!reason) return;
    this.loading.set(true);
    this.processingNoteId.set(note.id);
    const releaseWriteLoader = this.validators.beginWriteLoading();
    this.reviewService.deleteReconciliation(note.id, reason).pipe(
      finalize(() => { this.processingNoteId.set(null); releaseWriteLoader(); }),
    ).subscribe({
      next: ({ msg }) => { void Swal.fire('Conciliación eliminada', msg, 'success'); this.load(1); },
      error: (error) => { this.loading.set(false); this.showError(error, 'No se pudo eliminar la conciliación.'); },
    });
  }

  statusSeverity(status: string): 'success' | 'warning' | 'danger' {
    return status === 'ACTIVA' ? 'success' : status === 'REVERTIDA' ? 'warning' : 'danger';
  }

  reconciliationStatusLabel(note: TransferReview): string {
    if (note.management_status === 'INACTIVA_POR_CORTE') return 'Inactiva por corte';
    if (note.management_status === 'REVERTIDA') return 'Revertida';
    if (note.management_status === 'ELIMINADA') return 'Eliminada';
    return ({ EN_REVISION: 'En revisión', PARCIAL: 'Parcial', COMPLETADO: 'Completada' } as Record<string, string>)[note.reconciliation_status] || note.reconciliation_status;
  }

  reconciliationStatusSeverity(note: TransferReview): 'success' | 'warning' | 'danger' {
    if (note.management_status === 'ELIMINADA') return 'danger';
    if (note.management_status === 'REVERTIDA' || note.reconciliation_status !== 'COMPLETADO') return 'warning';
    return 'success';
  }

  private async requestReason(title: string, warning: string, confirmButtonText: string): Promise<string | null> {
    const result = await Swal.fire({
      title,
      html: `<p>${warning}</p><p><b>Revise la previsualización antes de continuar.</b></p>`,
      icon: 'warning',
      input: 'textarea',
      inputLabel: 'Motivo obligatorio',
      inputPlaceholder: 'Explique el motivo (mínimo 10 caracteres)',
      showCancelButton: true,
      confirmButtonText,
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--color-danger-text)',
      inputValidator: (value) => String(value || '').trim().length < 10 ? 'Ingrese un motivo de al menos 10 caracteres.' : undefined,
    });
    return result.isConfirmed ? String(result.value).trim() : null;
  }

  private showError(error: any, fallback: string): void {
    const message = error?.error?.errors?.[0]?.msg || fallback;
    void Swal.fire('Atención', message, 'error');
  }
}
