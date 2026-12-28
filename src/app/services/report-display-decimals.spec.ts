import { TestBed } from '@angular/core/testing';
import { DecimalFormatService } from './decimal-format.service';
import { PurchaseReportComponent } from '../pages/inputs/purchase-report/purchase-report.component';
import { ReceptionDifferencesComponent } from '../pages/reports/reception-differences.component';
import { KardexComponent } from '../pages/inventories/kardex/kardex.component';
import { KardexFisicoComponent } from '../pages/inventories/kardex-fisico/kardex-fisico.component';
import { InputsService } from '../pages/inputs/services/inputs.service';
import { AuthService } from '../auth/auth.service';
import { ValidatorsService } from './validators.service';
import { SucursalesService } from '../pages/managements/services/sucursales.service';
import { CategoriesService } from '../pages/inventories/services/categories.service';
import { ProductsService } from '../pages/inventories/services/products.service';
import { PdfDocumentActionsService } from '../core/services/pdf-document-actions.service';

describe('Presentación de reportes con decimales de empresa', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [
    ...[InputsService, AuthService, ValidatorsService, SucursalesService, CategoriesService, ProductsService, PdfDocumentActionsService].map(token => ({ provide: token, useValue: {} })),
  ] }));
  for (const places of [0, 1, 2, 3, 4]) it(`compra, Kardex y recepción muestran ${places} decimales`, () => {
    const decimal = TestBed.inject(DecimalFormatService);
    decimal.setDecimals(places);
    const expected = decimal.format(12.3456);
    const purchases = TestBed.runInInjectionContext(() => new PurchaseReportComponent());
    const numericColumns = purchases.cols().filter(col => ['total_quantity', 'kg_purchase_price', 'kg_total', 'total'].includes(String(col.field)));
    expect(numericColumns.length).toBe(4);
    for (const column of numericColumns) {
      expect((column.tagValue as any)(12.3456)).withContext(String(column.field)).toBe(expected);
    }
    const kardex = Object.assign(Object.create(KardexComponent.prototype), { decimalFormat: decimal });
    expect(kardex.formatNumeric(12.3456)).toBe(expected);
    expect(kardex.formatNumeric(null)).toBe(decimal.format(0));
    const physical = Object.assign(Object.create(KardexFisicoComponent.prototype), { decimalFormat: decimal });
    expect(physical.valuedAmount({ valuation: { status: 'VALUED' } }, 12.3456)).toBe(expected);
    expect(physical.valuedAmount({ valuation: { status: 'UNVALUED' } }, null)).toBe('SIN VALORAR');
    const reception = Object.assign(Object.create(ReceptionDifferencesComponent.prototype), { decimalFormat: decimal, result: { headers: ['Código', 'Cantidad', '% enviado'] } });
    expect(reception.formatResultCell(12.3456, 1)).toBe(expected);
    expect(reception.formatResultCell('00123', 0)).toBe('00123');
    expect(reception.formatResultCell(0.1234, 2)).toBe(0.1234);
    expect(decimal.formatDiagnostic('0.0004')).toBe('0,0004');
  });
});
