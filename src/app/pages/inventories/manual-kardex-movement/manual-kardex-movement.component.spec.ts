import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { ManualKardexMovementComponent } from './manual-kardex-movement.component';
import { ProductsService } from '../services/products.service';
import { KardexService } from '../services/kardex.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';

describe('Movimiento manual: ingreso y salida', () => {
  let component: ManualKardexMovementComponent;
  let kardex: jasmine.SpyObj<KardexService>;
  let validators: { withPermission: jasmine.Spy; id_storage: () => number; id_sucursal: () => number; beginWriteLoading: () => () => void };

  beforeEach(() => {
    kardex = jasmine.createSpyObj('KardexService', ['getManualMovementBalance', 'createManualMovement']);
    kardex.getManualMovementBalance.and.returnValue(of({ physicalStock: '312.5000', availableQuantity: '300.0000' }));
    kardex.createManualMovement.and.returnValue(of({ balance: '322.5000' }));
    validators = { withPermission: jasmine.createSpy().and.returnValue(true), id_storage: () => 2, id_sucursal: () => 1, beginWriteLoading: () => () => undefined };
    TestBed.configureTestingModule({ providers: [FormBuilder, DecimalFormatService,
      { provide: ProductsService, useValue: { getInventorySelectProducts: () => of({ products: [{ id: 10, cod: 'MP-10', name: 'Material', unit: { siglas: 'KGR' } }] }) } },
      { provide: KardexService, useValue: kardex }, { provide: ValidatorsService, useValue: validators },
    ] });
    spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true, isDenied: false, isDismissed: false }));
    component = TestBed.runInInjectionContext(() => new ManualKardexMovementComponent());
    component.form.patchValue({ id_product: 10, quantity: 10, reason: 'Movimiento autorizado y documentado' });
    component.refreshBalance();
  });

  it('suma la cantidad de ingreso y conserva el saldo esperado para detectar concurrencia', () => {
    expect(component.resultingBalance).toBe('322.5000');
    component.submit();
    expect(kardex.createManualMovement.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      direction: 'INPUT', quantity: 10, physical_quantity: '322.5000', expected_balance: '312.5000', id_product: 10, id_storage: 2, id_sucursal: 1,
    }));
    expect(component.form.controls.quantity.value).toBeNull();
  });

  it('resta la cantidad de salida en lugar de interpretarla como saldo final', () => {
    component.form.patchValue({ direction: 'OUTPUT', quantity: 12.5 });
    expect(component.resultingBalance).toBe('300.0000');
    component.submit();
    expect(kardex.createManualMovement.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ direction: 'OUTPUT', quantity: 12.5, physical_quantity: '300.0000' }));
  });

  it('calcula cantidades fraccionarias sin residuos binarios', () => {
    component.balance.set('0.3000');
    component.form.patchValue({ quantity: 0.2 });
    expect(component.resultingBalance).toBe('0.5000');
  });

  it('impide cantidades inválidas, saldos negativos y consumo de reservas', () => {
    component.form.patchValue({ direction: 'OUTPUT', quantity: 301 });
    expect(component.exceedsAvailable).toBeTrue();
    component.submit();
    component.form.patchValue({ quantity: 400 });
    expect(component.resultingBalance).toBe('-87.5000');
    component.submit();
    for (const quantity of [0, -1, NaN]) {
      component.form.patchValue({ quantity });
      expect(component.canSubmit).toBeFalse();
      component.submit();
    }
    expect(kardex.createManualMovement).not.toHaveBeenCalled();
  });

  it('conserva la clave en un reintento idéntico y la cambia si cambia el movimiento', () => {
    kardex.createManualMovement.and.returnValue(throwError(() => ({ status: 0 })));
    component.submit();
    const first = kardex.createManualMovement.calls.mostRecent().args[0].idempotency_key;
    component.submit();
    expect(kardex.createManualMovement.calls.mostRecent().args[0].idempotency_key).toBe(first);
    component.form.patchValue({ quantity: 11 });
    component.submit();
    expect(kardex.createManualMovement.calls.mostRecent().args[0].idempotency_key).not.toBe(first);
  });

  it('descarta consultas de saldo obsoletas y bloquea el envío mientras se registra', () => {
    const oldBalance = new Subject<any>();
    kardex.getManualMovementBalance.and.returnValue(oldBalance);
    component.refreshBalance();
    kardex.getManualMovementBalance.and.returnValue(of({ physicalStock: '400.0000', availableQuantity: '400.0000' }));
    component.refreshBalance();
    oldBalance.next({ physicalStock: '1.0000', availableQuantity: '1.0000' });
    expect(component.balance()).toBe('400.0000');
    const pending = new Subject<any>();
    kardex.createManualMovement.and.returnValue(pending);
    component.submit();
    expect(component.loading()).toBeTrue();
    expect(component.form.disabled).toBeTrue();
    component.submit();
    expect(kardex.createManualMovement.calls.count()).toBe(1);
    pending.error({ status: 0 });
    expect(component.form.enabled).toBeTrue();
  });
});
