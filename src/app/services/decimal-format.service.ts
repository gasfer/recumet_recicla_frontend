import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DecimalFormatService {
  readonly locale = 'es-BO';
  readonly decimals = signal(2);
  readonly priceDecimals = signal(2);
  readonly moneyDecimals = signal(2);

  setDecimals(value: number) {
    if (!Number.isInteger(value) || value < 0 || value > 4) throw new Error('Los decimales deben ser un entero entre 0 y 4.');
    this.decimals.set(value);
    this.priceDecimals.set(value);
    this.moneyDecimals.set(value);
  }
  setCompanyPolicy(company: { decimals: number; quantity_decimals?: number | null; price_decimals?: number | null; money_decimals?: number | null }) {
    const values = [company.quantity_decimals ?? company.decimals, company.price_decimals ?? company.decimals, company.money_decimals ?? company.decimals];
    if (values.some(value => !Number.isInteger(value) || value < 0 || value > 4)) throw new Error('Las precisiones deben ser enteros entre 0 y 4.');
    this.decimals.set(values[0]); this.priceDecimals.set(values[1]); this.moneyDecimals.set(values[2]);
  }
  private places(kind: 'quantity' | 'price' | 'money') { return kind === 'price' ? this.priceDecimals() : kind === 'money' ? this.moneyDecimals() : this.decimals(); }
  get priceDigitsInfo() { const n = this.priceDecimals(); return `1.${n}-${n}`; }
  get moneyDigitsInfo() { const n = this.moneyDecimals(); return `1.${n}-${n}`; }
  get digitsInfo() { const places = this.decimals(); return `1.${places}-${places}`; }
  get diagnosticDigitsInfo() { return '1.4-20'; }
  get inputOptions() { const places = this.decimals(); return { locale: this.locale, minFractionDigits: places, maxFractionDigits: places }; }
  get minimumQuantity() { return 1 / (10 ** this.decimals()); }
  multiply(left: number | string | null | undefined, right: number | string | null | undefined): number {
    const first = this.scaled(left); const second = this.scaled(right);
    const units = first.units * second.units;
    const scale = first.scale + second.scale;
    const negative = units < 0n ? '-' : '';
    const digits = (units < 0n ? -units : units).toString().padStart(scale + 1, '0');
    const exact = scale === 0 ? `${negative}${digits}` : `${negative}${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
    return this.roundToConfiguredDecimals(exact, 'money');
  }
  dividePrice(numerator: number | string, denominator: number | string): number {
    const first = this.scaled(numerator); const second = this.scaled(denominator);
    if (second.units === 0n) throw new Error('No se puede dividir entre cero.');
    const places = this.priceDecimals();
    const a = first.units * 10n ** BigInt(second.scale + places);
    const b = second.units * 10n ** BigInt(first.scale);
    const negative = (a < 0n) !== (b < 0n);
    const absolute = a < 0n ? -a : a; const divisor = b < 0n ? -b : b;
    const quotient = absolute / divisor + ((absolute % divisor) * 2n >= divisor ? 1n : 0n);
    return Number(negative ? -quotient : quotient) / 10 ** places;
  }
  total(values: Array<number | string | null | undefined>): number {
    return this.roundToConfiguredDecimals(this.sum(values), 'money');
  }
  quantityGroups(rows: any[]): Record<string, string> {
    const result: Record<string, string> = {};
    rows.forEach((row, index) => {
      const raw = String(row.product?.unit?.siglas || row.unit?.siglas || row.unit || '').trim().toUpperCase();
      const unit = ['KG', 'KGS', 'KGR', 'KILO', 'KILOGRAMO', 'KILOGRAMOS'].includes(raw) ? 'KG' : raw || `SIN UNIDAD (${row.id ?? index + 1})`;
      result[unit] = this.sum([result[unit], row.quantity]);
    });
    return result;
  }
  quantityText(rows: any[]): string {
    return Object.entries(this.quantityGroups(rows)).map(([unit, value]) => `${this.format(value)} ${unit}`).join(' · ') || '—';
  }
  singleQuantity(rows: any[]): number | null {
    const values = Object.values(this.quantityGroups(rows));
    return values.length > 1 ? null : Number(values[0] || 0);
  }
  moneyGroups(rows: Array<{ amount: number | string; currency: string }>): Record<string, string> {
    const result: Record<string, string> = {};
    rows.forEach((row, index) => {
      const raw = row.currency.trim().toUpperCase();
      const currency = ['BS', 'BS.', 'BOB', 'BOLIVIANOS'].includes(raw) ? 'BOB' : raw || `SIN MONEDA (${index + 1})`;
      result[currency] = this.sum([result[currency], row.amount]);
    });
    return result;
  }
  ceilToConfiguredDecimals(value: number | string | null | undefined): number {
    const places = this.decimals();
    const { units, scale } = this.scaled(value);
    if (units < 0n) return Number(value);
    const divisor = 10n ** BigInt(Math.max(0, scale - places));
    const roundedUnits = scale <= places
      ? units * (10n ** BigInt(places - scale))
      : units / divisor + (units % divisor > 0n ? 1n : 0n);
    const digits = roundedUnits.toString().padStart(places + 1, '0');
    const formatted = places === 0 ? digits : `${digits.slice(0, -places)}.${digits.slice(-places)}`;
    return Number(formatted);
  }
  roundToConfiguredDecimals(value: number | string | null | undefined, kind: 'quantity' | 'price' | 'money' = 'quantity'): number {
    const places = this.places(kind);
    const { units, scale } = this.scaled(value);
    const negative = units < 0n;
    const absolute = negative ? -units : units;
    const roundedUnits = scale <= places
      ? absolute * (10n ** BigInt(places - scale))
      : (() => {
          const divisor = 10n ** BigInt(scale - places);
          const quotient = absolute / divisor;
          return (absolute % divisor) * 2n >= divisor ? quotient + 1n : quotient;
        })();
    const signedUnits = negative ? -roundedUnits : roundedUnits;
    const divisor = 10n ** BigInt(places);
    return Number(signedUnits) / Number(divisor);
  }
  private scaled(value: number | string | null | undefined): { units: bigint; scale: number } {
    const raw = String(value ?? 0).trim().replace(',', '.');
    const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(raw);
    if (!match) throw new TypeError('La cantidad decimal no es válida.');
    const fraction = match[3] || '';
    const units = BigInt(`${match[1]}${match[2]}${fraction}`);
    return { units, scale: fraction.length };
  }
  compare(left: number | string | null | undefined, right: number | string | null | undefined): number {
    const first = this.scaled(left); const second = this.scaled(right);
    const scale = Math.max(first.scale, second.scale);
    const a = first.units * (10n ** BigInt(scale - first.scale));
    const b = second.units * (10n ** BigInt(scale - second.scale));
    return a === b ? 0 : a > b ? 1 : -1;
  }
  subtract(left: number | string | null | undefined, right: number | string | null | undefined): string {
    const first = this.scaled(left); const second = this.scaled(right);
    const scale = Math.max(4, first.scale, second.scale);
    const units = first.units * (10n ** BigInt(scale - first.scale)) - second.units * (10n ** BigInt(scale - second.scale));
    const negative = units < 0n ? '-' : '';
    const digits = (units < 0n ? -units : units).toString().padStart(scale + 1, '0');
    return `${negative}${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
  }
  sum(values: Array<number | string | null | undefined>): string {
    return values.reduce<string>((total, value) => this.subtract(total, this.subtract(0, value)), '0.0000');
  }
  format(value: number | string | null | undefined, kind: 'quantity' | 'price' | 'money' = 'quantity') { const n = this.places(kind); return new Intl.NumberFormat(this.locale, { minimumFractionDigits: n, maximumFractionDigits: n }).format(Number(value ?? 0)); }
  formatDiagnostic(value: number | string | null | undefined) { return new Intl.NumberFormat(this.locale, { minimumFractionDigits: 4, maximumFractionDigits: 20 }).format(Number(value ?? 0)); }
}
