import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ReconciliationsComponent } from './reconciliations.component';
import { TransferReviewService } from 'src/app/services/transfer-review.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { NotificationsService } from 'src/app/services/notifications.service';
import { TransfersService } from '../services/transfers.service';
import { ClassifiedService } from '../../classifieds/services/classified.service';
import { of } from 'rxjs';

describe('ReconciliationsComponent reception differences', () => {
  it('inicia filtrando pendientes y muestra severidad según el estado derivado', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: TransferReviewService, useValue: {} },
        { provide: ValidatorsService, useValue: {} },
        { provide: NotificationsService, useValue: { transferReviewUpdates$: signal(null) } },
        { provide: TransfersService, useValue: {} },
        { provide: ClassifiedService, useValue: {} },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new ReconciliationsComponent());

    expect(component.differenceStatus).toBe('PENDIENTE');
    expect(component.differenceStatusSeverity('PENDIENTE')).toBe('warning');
    expect(component.differenceStatusSeverity('PARCIAL')).toBe('info');
    expect(component.differenceStatusSeverity('RESUELTA')).toBe('success');
    expect(component.differenceStatusSeverity('NO_ATRIBUIBLE')).toBe('danger');
    expect(component.differenceTypeLabel('FALTANTE')).toBe('Faltante');
  });
});

describe('ReconciliationsComponent inventory cutover', () => {
  let component: ReconciliationsComponent;
  let api: any;
  beforeEach(() => {
    api = {
      listReconciliations: jasmine.createSpy().and.returnValue(of({ data: [], total: 0 })),
      listReceptionDifferences: jasmine.createSpy().and.returnValue(of({ data: [], total: 0, summary: {} })),
      openTrace: jasmine.createSpy(),
    };
    TestBed.configureTestingModule({ providers: [
      { provide: TransferReviewService, useValue: api },
      { provide: ValidatorsService, useValue: { id_sucursal: () => 1, id_storage: () => 1, withPermission: () => false } },
      { provide: NotificationsService, useValue: {} },
      { provide: TransfersService, useValue: {} },
      { provide: ClassifiedService, useValue: {} },
    ] });
    component = TestBed.runInInjectionContext(() => new ReconciliationsComponent());
  });

  it('las listas operativas consultan sólo activas aunque el filtro se altere', () => {
    component.status = 'INACTIVA_POR_CORTE';
    component.load(1);
    expect(api.listReconciliations.calls.mostRecent().args[0].status).toBe('ACTIVA');
    expect(api.listReconciliations.calls.mostRecent().args[0].audit).toBeUndefined();
  });

  it('auditoría exige entrada explícita y volver a activas retira su filtro', () => {
    component.toggleAudit();
    expect(component.auditMode).toBeTrue();
    expect(api.listReconciliations.calls.mostRecent().args[0].audit).toBe('true');
    component.toggleAudit();
    expect(component.status).toBe('ACTIVA');
    expect(api.listReconciliations.calls.mostRecent().args[0].audit).toBeUndefined();
  });

  it('una nota inactiva abre su expediente en modo sólo lectura', () => {
    component.preview({ id: 53, id_transfer: 357, management_status: 'INACTIVA_POR_CORTE' } as any);
    expect(api.openTrace).toHaveBeenCalledWith(357, 53, true);
    expect(component.reconciliationStatusLabel({ management_status: 'INACTIVA_POR_CORTE' } as any)).toBe('Inactiva por corte');
  });

  it('conserva los conteos y la paginación que devuelve el servidor', () => {
    api.listReconciliations.and.returnValue(of({ data: [{ id_transfer: 7, reconciliations: [] }], total: 26 }));
    component.paginate({ first: 25, rows: 25 });
    expect(api.listReconciliations.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ page: 2, status: 'ACTIVA' }));
    expect(component.rows().length).toBe(1);
    expect(component.total()).toBe(26);
  });

  it('rechaza acciones en auditoría, expedientes inactivos y sin permiso', async () => {
    const reason = spyOn<any>(component, 'requestReason');
    await component.reverse({ management_status: 'INACTIVA_POR_CORTE' } as any);
    await component.remove({ management_status: 'INACTIVA_POR_CORTE' } as any);
    await component.reverse({ management_status: 'ACTIVA' } as any);
    component.auditMode = true;
    await component.remove({ management_status: 'REVERTIDA' } as any);
    expect(reason).not.toHaveBeenCalled();
  });
});
