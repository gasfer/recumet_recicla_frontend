import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { DecimalFormatService } from './decimal-format.service';
import { InputsService } from '../pages/inputs/services/inputs.service';
import { OutputService } from '../pages/outputs/services/output.service';
import { TransfersService } from '../pages/transfers/services/transfers.service';
import { ClassifiedService } from '../pages/classifieds/services/classified.service';
import { Product } from '../pages/inventories/interfaces/products.interface';

describe('Importes de carritos con política de empresa', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [HttpClientTestingModule] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  for (const places of [0, 1, 2, 3, 4]) {
    it(`compra, venta, traslado y clasificado normalizan líneas a ${places} decimales`, () => {
      const decimal = TestBed.inject(DecimalFormatService);
      decimal.setDecimals(places);
      const fixtures = [
        { service: TestBed.inject(InputsService), method: 'updateDetailShopping', signal: 'detailShopping' },
        { service: TestBed.inject(OutputService), method: 'updateDetailSale', signal: 'detailSale' },
        { service: TestBed.inject(TransfersService), method: 'updateDetailSale', signal: 'detailTransfer' },
        { service: TestBed.inject(ClassifiedService), method: 'updateDetailSale', signal: 'detailSale' },
      ];
      for (const fixture of fixtures) {
        const product = { id: 1, quantity: 1, costo: 0.2, price_select: 0.2, total_stock: 10, available_stock: 10, prices: [{ price: 0.2 }] } as unknown as Product;
        const service = fixture.service as any;
        service[fixture.method](product);
        product.quantity = 0.1;
        service[fixture.method](product, false);
        expect(service[fixture.signal]()[0].import).withContext(fixture.service.constructor.name).toBe(places < 2 ? 0 : 0.02);
        product.quantity = 1;
        product.costo = 1.005;
        product.price_select = 1.005;
        service[fixture.method](product, false);
        expect(service[fixture.signal]()[0].import).toBe([1, 1, 1.01, 1.005, 1.005][places]);
      }
    });
  }
});
