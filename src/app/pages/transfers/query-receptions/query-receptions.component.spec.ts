import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { of, Subject } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { QueryReceptionsComponent } from './query-receptions.component';
import { ProductsService } from '../../inventories/services/products.service';
import { TransfersService } from '../services/transfers.service';
import { SucursalesService } from '../../managements/services/sucursales.service';
import { TransferReviewService } from 'src/app/services/transfer-review.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { GetAllTransfers, Transfer } from '../interfaces/transfers.interface';

describe('QueryReceptionsComponent cancellation actions', () => {
  let role: string;
  let response: GetAllTransfers;
  let component: QueryReceptionsComponent;

  const transfer = (enabled: boolean): Transfer => ({
    id: 12,
    cod: 'TRAS00012',
    status: 'RECEIVED',
    date_send: '2026-09-10',
    date_received: '2026-09-11',
    observations_send: '',
    observations_received: '',
    total: '0',
    id_sucursal_send: 1,
    id_storage_send: 1,
    id_sucursal_received: 2,
    id_storage_received: 2,
    id_user_send: 1,
    id_user_received: 2,
    createdAt: '',
    updatedAt: '',
    sucursal_send: { name: 'Origen' },
    sucursal_received: { name: 'Destino' },
    storage_send: { name: 'Principal' },
    storage_received: { name: 'Principal' },
    user_send: { full_names: 'Emisor' },
    user_received: { full_names: 'Receptor' },
    detailsTransfers: [],
    total_quantity: 10,
    reconciliation_status: 'COMPLETADO',
    pending_review_items: 0,
    reception_cancellation: {
      enabled,
      reason: enabled ? null : 'Debe cerrar una retención.',
      blockers: enabled ? [] : [{ type: 'ACTIVE_INVENTORY_HOLDS', count: 1 }],
    },
  });

  beforeEach(() => {
    role = 'ADMINISTRADOR';
    response = {
      ok: true,
      transfers: {
        previousPage: null, currentPage: 1, nextPage: null, total: 1, per_page: 50, from: 1, to: 1,
        data: [transfer(true)], totals: { totalTransfer: 0, totalQuantity: 10 },
      },
    };
    TestBed.configureTestingModule({
      providers: [
        QueryReceptionsComponent,
        FormBuilder,
        { provide: ValidatorsService, useValue: {
          decimalLength: () => 2,
          id_sucursal: () => 2,
          user: () => ({ role }),
          withPermission: () => true,
        } },
        { provide: TransfersService, useValue: {
          getAllAndSearchTransfers: () => of(response),
          detailsSubs$: new Subject<Transfer>(),
          printPdfReport: () => undefined,
          printReceptionPdfReport: () => undefined,
        } },
        { provide: ProductsService, useValue: { getInventorySelectProducts: () => of({products:[]}) } },
        { provide: SucursalesService, useValue: {} },
        { provide: TransferReviewService, useValue: { openTrace: () => undefined } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
      ],
    });
    component = TestBed.inject(QueryReceptionsComponent);
  });

  it('muestra anulación activa al administrador cuando backend la habilita', () => {
    component.paramsSearch.update((params) => ({ ...params, status: 'RECEIVED' }));
    component.getAllAndSearchTransfers(1, 50);
    expect(response.transfers.data[0].options?.some(({ tooltip }) => tooltip === 'Anular recepción')).toBeTrue();
  });

  it('muestra el bloqueo del backend y oculta la acción a no administradores', () => {
    response.transfers.data = [transfer(false)];
    component.paramsSearch.update((params) => ({ ...params, status: 'RECEIVED' }));
    component.getAllAndSearchTransfers(1, 50);
    expect(response.transfers.data[0].options?.some(({ tooltip }) => tooltip === 'Debe cerrar una retención.')).toBeTrue();

    role = 'OPERADOR';
    response.transfers.data = [transfer(true)];
    component.getAllAndSearchTransfers(1, 50);
    expect(response.transfers.data[0].options?.some(({ tooltip }) => tooltip === 'Anular recepción')).toBeFalse();
  });

  const setToleranceCatalog = () => {
    component.settings = {
      supports_scope_batch: true,
      products: [
        { id: 10, name: 'Aluminio', id_category: 1, id_unit: 1 },
        { id: 20, name: 'Cobre', id_category: 2, id_unit: 1 },
      ], categories: [], units: [], rules: [
        { id_product: 10, id_category: null, id_unit: null, shortage: '2', surplus: '3', minimum: '0', maximum: null },
        { id_product: null, id_category: 1, id_unit: null, shortage: '4', surplus: '5', minimum: '0', maximum: null },
      ],
    };
  };

  it('permite producto sin categoría y limita opciones al elegir categoría', () => {
    setToleranceCatalog();
    expect(component.toleranceProducts.map(p => p.id)).toEqual([10, 20]);
    component.ruleForm.patchValue({ category_ids: [1] });
    component.onToleranceCategoryChange();
    expect(component.toleranceProducts.map(p => p.id)).toEqual([10]);
    expect(component.ruleForm.value.shortage).toBe(4);
  });

  it('limpia el producto incompatible al cambiar categoría y restaura todos al limpiarla', () => {
    setToleranceCatalog();
    component.ruleForm.patchValue({ product_ids: [20], category_ids: [1] });
    component.onToleranceCategoryChange();
    expect(component.ruleForm.value.product_ids).toEqual([]);
    component.ruleForm.patchValue({ category_ids: [] });
    component.onToleranceCategoryChange();
    expect(component.toleranceProducts.length).toBe(2);
  });

  it('conserva la categoría y carga la regla específica del producto', () => {
    setToleranceCatalog();
    component.ruleForm.patchValue({ category_ids: [1], product_ids: [10] });
    component.onToleranceCategoryChange();
    expect(component.ruleForm.value.category_ids).toEqual([1]);
    expect(component.ruleForm.value.product_ids).toEqual([10]);
    expect(component.ruleForm.value.shortage).toBe(2);
    component.ruleForm.patchValue({ product_ids: [] });
    component.selectRule();
    expect(component.ruleForm.value.shortage).toBe(4);
  });

  it('guarda la regla del producto sin enviar la categoría usada como filtro', () => {
    setToleranceCatalog();
    component.ruleForm.patchValue({ category_ids: [1], product_ids: [10] });
    component.selectRule();
    const save = jasmine.createSpy('toleranceSettings').and.returnValue(of(component.settings));
    component.transfersService.toleranceSettings = save;
    component.manageRules('save');
    expect(save.calls.mostRecent().args[0].scopes).toEqual([{id_product:10,id_category:null,id_unit:null}]);
    expect(component.ruleForm.value.category_ids).toEqual([1]);
  });

  it('consulta la unión de categorías y conserva únicamente productos compatibles', () => {
    setToleranceCatalog();
    component.ruleForm.patchValue({category_ids:[1,2],product_ids:[10,20]});
    component.onToleranceCategoryChange();
    expect(component.toleranceProducts.map(p=>p.id)).toEqual([10,20]);
    component.ruleForm.patchValue({category_ids:[2]});
    component.onToleranceCategoryChange();
    expect(component.ruleForm.value.product_ids).toEqual([20]);
  });

  it('usa el filtro del servidor si el catálogo remoto no incluye la categoría', () => {
    setToleranceCatalog();
    component.settings!.products = component.settings!.products.map(p=>({...p,id_category:undefined as any}));
    const request=jasmine.createSpy('products').and.returnValue(of({products:[{id:20,cod:'CU',name:'Cobre'}]}));
    TestBed.inject(ProductsService).getInventorySelectProducts=request;
    component.ruleForm.patchValue({category_ids:[2],product_ids:[20]});
    component.onToleranceCategoryChange();
    expect(request).toHaveBeenCalledWith('',100000,'','2',true);
    expect(component.toleranceProducts.map(p=>p.id)).toEqual([20]);
    expect(component.ruleForm.value.product_ids).toEqual([20]);
  });

  it('compara IDs numéricos aunque la API envíe categorías como texto', () => {
    setToleranceCatalog();
    component.settings!.products[0].id_category='1' as any;
    component.ruleForm.patchValue({category_ids:[1]});
    component.onToleranceCategoryChange();
    expect(component.toleranceProducts.map(p=>p.id)).toEqual([10]);
  });

  it('no permite que una respuesta anterior reemplace el catálogo actual', () => {
    setToleranceCatalog();
    component.settings!.products = component.settings!.products.map(p=>({...p,id_category:undefined as any}));
    const first=new Subject<any>();const second=new Subject<any>();
    TestBed.inject(ProductsService).getInventorySelectProducts=jasmine.createSpy().and.returnValues(first,second);
    component.ruleForm.patchValue({category_ids:[1]});component.onToleranceCategoryChange();
    component.ruleForm.patchValue({category_ids:[2]});component.onToleranceCategoryChange();
    second.next({products:[{id:20,name:'Cobre'}]});first.next({products:[{id:10,name:'Aluminio'}]});
    expect(component.toleranceProducts.map(p=>p.id)).toEqual([20]);
  });

  it('guarda varias categorías sin convertirlas en regla general', () => {
    setToleranceCatalog();
    component.ruleForm.patchValue({category_ids:[1,2]});
    const save=jasmine.createSpy().and.returnValue(of(component.settings));component.transfersService.toleranceSettings=save;
    component.manageRules('save');
    expect(save.calls.mostRecent().args[0].scopes).toEqual([
      {id_product:null,id_category:1,id_unit:null},{id_product:null,id_category:2,id_unit:null}]);
  });

  it('conserva guardado individual contra una API anterior sin enviar un lote ignorado', () => {
    setToleranceCatalog();component.settings!.supports_scope_batch=false;
    component.ruleForm.patchValue({category_ids:[1],product_ids:[10]});
    const save=jasmine.createSpy().and.returnValue(of(component.settings));component.transfersService.toleranceSettings=save;
    component.manageRules('save');
    expect(save.calls.mostRecent().args[0].id_product).toBe(10);
    expect(save.calls.mostRecent().args[0].id_category).toBeNull();
    expect(save.calls.mostRecent().args[0].scopes).toBeUndefined();
  });

  it('bloquea guardado múltiple contra una API que no anuncia soporte de lotes', () => {
    setToleranceCatalog();component.settings!.supports_scope_batch=false;
    component.ruleForm.patchValue({category_ids:[1,2]});
    const save=jasmine.createSpy();component.transfersService.toleranceSettings=save;
    component.manageRules('save');expect(save).not.toHaveBeenCalled();
  });
});
