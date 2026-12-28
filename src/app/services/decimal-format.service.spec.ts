import { DecimalFormatService } from './decimal-format.service';

describe('DecimalFormatService: cantidades operativas e históricas', () => {
  const service = new DecimalFormatService();
  it('separa cantidades, precios e importes con configuración de empresa', () => {
    service.setCompanyPolicy({ decimals: 2, quantity_decimals: 4, price_decimals: 3, money_decimals: 2 });
    expect(service.format('1.2345')).toBe('1,2345');
    expect(service.format('2.345', 'price')).toBe('2,345');
    expect(service.multiply('1.2345', '2.345')).toBe(2.89);
    expect(service.format('2.89', 'money')).toBe('2,89');
    expect(service.priceDigitsInfo).toBe('1.3-3');
    expect(service.moneyDigitsInfo).toBe('1.2-2');
    service.setCompanyPolicy({ decimals: 2, money_decimals: 0 });
    expect(service.moneyDigitsInfo).toBe('1.0-0');
    expect(service.digitsInfo).toBe('1.2-2');
  });
  it('no suma cantidades ni monedas incompatibles ni convierte toneladas a kg', () => {
    service.setDecimals(4);
    const rows = [{ quantity: '1.0004', unit: 'KG' }, { quantity: 2, unit: 'KGR' }, { quantity: 3, unit: 'PZA' }, { quantity: 1, unit: 'TON' }];
    expect(service.quantityGroups(rows)).toEqual({ KG: '3.0004', PZA: '3.0000', TON: '1.0000' });
    expect(service.singleQuantity(rows)).toBeNull();
    expect(service.quantityText(rows)).toContain('3,0004 KG');
    expect(service.moneyGroups([{ amount: '10.0004', currency: 'BOB' }, { amount: 5, currency: 'Bs' }, { amount: 20, currency: 'USD' }])).toEqual({ BOB: '15.0004', USD: '20.0000' });
  });
  it('calcula líneas y subtotales exactos respetando la escala configurada', () => {
    for (const places of [0, 1, 2, 3, 4]) {
      service.setDecimals(places);
      expect(service.multiply('0.0004', '5000')).toBe(2);
      expect(service.multiply('1.005', '2')).toBe([2, 2, 2.01, 2.01, 2.01][places]);
    }
    service.setDecimals(2);
    expect(service.multiply('0.1', '0.2')).toBe(0.02);
    expect(service.multiply('-1.005', '2')).toBe(-2.01);
    expect(service.total([service.multiply('0.1', '0.2'), service.multiply('0.2', '0.2')])).toBe(0.06);
    expect(service.roundToConfiguredDecimals(service.subtract('0.3', '0.1'))).toBe(0.2);
    expect(service.sum(['0.0049', '0.0049'])).toBe('0.0098');
  });
  it('mantiene visible un residual histórico con precisión activa 2', () => {
    service.setDecimals(2);
    expect(service.format('1234.5678')).toBe('1.234,57');
    expect(service.formatDiagnostic('0.0004')).toBe('0,0004');
    expect(service.formatDiagnostic('10.12345')).toBe('10,12345');
  });
  it('rechaza configuraciones fuera de rango o fraccionarias', () => {
    for (const value of [-1, 5, 2.5, NaN]) expect(() => service.setDecimals(value)).toThrow();
  });
  it('compara y resta cantidades históricas sin perder residuos pequeños', () => {
    service.setDecimals(2);
    expect(service.compare('10.1234', '10.1230')).toBe(1);
    expect(service.subtract('10.1234', '10.1230')).toBe('0.0004');
    expect(service.minimumQuantity).toBe(0.01);
    service.setDecimals(0);
    expect(service.minimumQuantity).toBe(1);
  });
});
