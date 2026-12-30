import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { environment } from 'src/environments/environment';
import Swal from 'sweetalert2';
import { FormNewDetail, GetAllTotalesMovements } from '../interfaces/adm-caja.interface';
import { GetAllConsultaCaja } from '../interfaces/query-caja.interface';
import { PdfDocumentActionsService } from 'src/app/core/services/pdf-document-actions.service';
const base_url = environment.base_url;
export interface CashboxOperationContext {
  ok: boolean;
  cashbox_type: 'CHICA' | 'MAYOR';
  can_open: boolean;
  session: { id: number; id_user: number; opened_by: string; cashbox_type: 'CHICA' | 'MAYOR'; is_owner: boolean; is_overdue: boolean } | null;
}

@Injectable({
  providedIn: 'root'
})
export class CajaService {
  readonly acknowledgedOperationSessions = new Set<string>();
  getOperationContext(id_sucursal: number, operation: 'COMPRAS' | 'VENTAS', cashbox_type: 'CHICA' | 'MAYOR'): Observable<CashboxOperationContext> {
    return this.http.get<CashboxOperationContext>(`${base_url}/caja_small/operation-context`, { params: { id_sucursal, operation, cashbox_type } });
  }
  private http = inject(HttpClient);
  private pdfActions = inject(PdfDocumentActionsService);
  showModalOpenCaja: boolean = false;
  showModalMovementCaja: boolean = false;
  type_event: 'OPEN_CAJA' | 'CLOSE_CAJA' | 'UPDATE_CAJA' = 'OPEN_CAJA';
  type_movement: 'INGRESO' | 'GASTO' = 'INGRESO';
  cashboxType: 'CHICA' | 'MAYOR' = 'CHICA';

  getTotalesAndMovements(id_sucursal:number, cashboxType: 'CHICA'|'MAYOR' = this.cashboxType): Observable<GetAllTotalesMovements>{
    const url = `${base_url}/caja_small/totales?id_sucursal=${id_sucursal}&cashbox_type=${cashboxType}`;
    return this.http.get<GetAllTotalesMovements>(url);
  }
  getCajaAccounts(id_sucursal: number, cashboxType: 'CHICA'|'MAYOR' = this.cashboxType): Observable<{ok: boolean; id_caja_small: number | null; session_state: string; session: {requires_duplicate_resolution?:boolean; id:number; id_user:number; is_owner:boolean; date_apertura:string; opened_by:string | null; cashbox_type:string; is_overdue:boolean; opened_day:string} | null; branchSession: {id:number; id_user:number; is_owner:boolean; date_apertura:string; opened_by:string | null; cashbox_type:string; is_overdue:boolean; opened_day:string} | null; branch?: {name:string; city:string}; accounts: CajaAccountSummary[]; totalsByCurrency: CajaCurrencySummary[]}> {
    return this.http.get<{ok: boolean; id_caja_small: number | null; session_state: string; session: {requires_duplicate_resolution?:boolean; id:number; id_user:number; is_owner:boolean; date_apertura:string; opened_by:string | null; cashbox_type:string; is_overdue:boolean; opened_day:string} | null; branchSession: {id:number; id_user:number; is_owner:boolean; date_apertura:string; opened_by:string | null; cashbox_type:string; is_overdue:boolean; opened_day:string} | null; branch?: {name:string; city:string}; accounts: CajaAccountSummary[]; totalsByCurrency: CajaCurrencySummary[]}>(`${base_url}/caja_small/accounts`, { params: new HttpParams().set('id_sucursal', id_sucursal).set('cashbox_type', cashboxType) });
  }
  getCajaPaymentAccounts(id_sucursal: number, cashboxType: 'CHICA'|'MAYOR'): Observable<{ok:boolean; cashbox_type:'CHICA'|'MAYOR'; id_caja_small:number|null; session_state:string; accounts:CajaPaymentAccount[]}> {
    return this.http.get<{ok:boolean; cashbox_type:'CHICA'|'MAYOR'; id_caja_small:number|null; session_state:string; accounts:CajaPaymentAccount[]}>(`${base_url}/caja_small/payment-accounts`, { params: new HttpParams().set('id_sucursal', id_sucursal).set('cashbox_type', cashboxType) });
  }
  getExpenseCategories(): Observable<{ok: boolean; categories: {id:number; name:string}[]}> {
    return this.http.get<{ok: boolean; categories: {id:number; name:string}[]}>(`${base_url}/caja_small/expense-categories`, { params: new HttpParams().set('cashbox_type', this.cashboxType) });
  }
  getCompanyEquipment(id_sucursal:number, cashboxType: 'CHICA'|'MAYOR' = this.cashboxType): Observable<{ok:boolean; equipment:CompanyEquipment[]}> {
    return this.http.get<{ok:boolean; equipment:CompanyEquipment[]}>(`${base_url}/caja_small/equipment`, { params: new HttpParams().set('id_sucursal', id_sucursal).set('cashbox_type', cashboxType) });
  }
  createCompanyEquipment(payload: {id_sucursal:number; cashbox_type?:'CHICA'|'MAYOR'; name:string; asset_type:CompanyEquipmentType; code?:string|null; description?:string|null}): Observable<{ok:boolean; equipment:CompanyEquipment}> {
    return this.http.post<{ok:boolean; equipment:CompanyEquipment}>(`${base_url}/caja_small/equipment`, { ...payload, cashbox_type: payload.cashbox_type || this.cashboxType });
  }
  getCajaPersonnel(id_sucursal:number, cashboxType: 'CHICA'|'MAYOR' = this.cashboxType): Observable<{ok:boolean; personnel:CajaPlantPersonnel[]}> {
    return this.http.get<{ok:boolean; personnel:CajaPlantPersonnel[]}>(`${base_url}/caja_small/personnel`, { params: new HttpParams().set('id_sucursal', id_sucursal).set('cashbox_type', cashboxType).set('all', '1') });
  }
  getCajaPersonnelPage(filters: {id_sucursal:number; page:number; limit:number; search?:string; status?:'ACTIVE'|'INACTIVE'}): Observable<{ok:boolean; personnel:CajaPlantPersonnel[]; page:{current:number;limit:number;total:number;pages:number}}> {
    const params = new HttpParams({ fromObject: Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== '').map(([key,value]) => [key, String(value)])) });
    return this.http.get<{ok:boolean; personnel:CajaPlantPersonnel[]; page:{current:number;limit:number;total:number;pages:number}}>(`${base_url}/caja_small/personnel?management=1`, { params });
  }
  createCajaPersonnel(payload: CajaPlantPersonnelPayload): Observable<{ok:boolean; personnel:CajaPlantPersonnel; branch_ids:number[]}> {
    return this.http.post<{ok:boolean; personnel:CajaPlantPersonnel; branch_ids:number[]}>(`${base_url}/caja_small/personnel`, { ...payload, cashbox_type: payload.cashbox_type || this.cashboxType });
  }
  updateCajaPersonnel(id:number, payload:CajaPlantPersonnelPayload): Observable<{ok:boolean; personnel:CajaPlantPersonnel; branch_ids:number[]}> {
    return this.http.put<{ok:boolean; personnel:CajaPlantPersonnel; branch_ids:number[]}>(`${base_url}/caja_small/personnel/${id}`, payload);
  }
  deleteCajaPersonnel(id:number): Observable<{ok:boolean}> {
    return this.http.delete<{ok:boolean}>(`${base_url}/caja_small/personnel/${id}`);
  }
  getCajaExpenses(filters: {page?: number; limit?: number; cashbox_type?: 'CHICA'|'MAYOR'; id_sucursal?: number; date_from?: string; date_to?: string; id_categoria?: number; id_cuenta?: number; status?: 'ACTIVE'|'REVERSED'; session_state?: string; search?: string} = {}): Observable<{ok: boolean; page: {current:number; limit:number; total:number; pages:number}; data: any[]}> {
    const params = Object.fromEntries(Object.entries({ ...filters, cashbox_type: filters.cashbox_type || this.cashboxType })
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([key, value]) => [key, String(value)]));
    return this.http.get<{ok: boolean; page: {current:number; limit:number; total:number; pages:number}; data: any[]}>(`${base_url}/caja_small/expenses`, { params: new HttpParams({ fromObject: params }) });
  }
  saveCajaAccount(payload: {id_sucursal:number; cashbox_type:'CHICA'|'MAYOR'; code:string; name:string; type:'CASH'|'BANK'|'QR'; currency:string; id_bank?:number|null; account_reference?:string}): Observable<any> {
    return this.http.post(`${base_url}/caja_small/accounts`, payload);
  }
  createCajaExpense(payload: {id_sucursal:number; cashbox_type?:'CHICA'|'MAYOR'; id_cuenta:number; id_categoria:number; description:string; amount:number; register_type:'GASTO'|'ACTIVO'; expense_date:string; responsible:string; concept:string; payment_method?:'EFECTIVO'|'TRANSFERENCIA'|'QR'; payment_reference?:string|null; provider_name?:string|null; provider_tax_id?:string|null; receipt_type:string; receipt_number?:string|null; receipt_date?:string|null; expense_details?:Record<string, unknown>}): Observable<any> {
      return this.http.post(`${base_url}/caja_small/expenses`, { ...payload, cashbox_type: payload.cashbox_type || this.cashboxType }, { headers: { 'Idempotency-Key': globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}` } });
  }
  uploadExpenseAttachment(id_gasto:number, file:File): Observable<any> {
    const data = new FormData(); data.append('comprobante', file, file.name);
    return this.http.post(`${base_url}/caja_small/expenses/${id_gasto}/attachments`, data);
  }
  getExpenseAttachment(id_gasto:number, id_adjunto:number): Observable<Blob> {
    return this.http.get(`${base_url}/caja_small/expenses/${id_gasto}/attachments/${id_adjunto}`, { responseType: 'blob' });
  }
  postOpenCaja(id_sucursal:number, monto:number, balances?: {id_cuenta:number; opening_amount:number}[], cashboxType: 'CHICA'|'MAYOR' = this.cashboxType, useTransfers = false): Observable<{ok:boolean; msg:string; id_caja_small:number; balances:any[]; reopened?:boolean; previous_session_id?:number|null}>{
    const url = `${base_url}/caja_small/open`;
    return this.http.post<{ok:boolean; msg:string; id_caja_small:number; balances:any[]; reopened?:boolean; previous_session_id?:number|null}>(url,{id_sucursal,monto_apertura:monto,cashbox_type:cashboxType,use_transfers:useTransfers, ...(balances ? {balances} : {})});
  }
  putCierreCaja(id_sucursal:number, monto:number, balances?: {id_cuenta:number; counted_amount:number}[], observations?: string){
    const url = `${base_url}/caja_small/close`;
      return this.http.put(url,{id_sucursal,monto_cierre:monto,cashbox_type:this.cashboxType, ...(balances ? {balances} : {}), ...(observations ? {observations} : {})});
  }
  putUpdateMontoCaja(id_sucursal:number, monto:number){
    const url = `${base_url}/caja_small/update_apertura`;
      return this.http.put(url,{id_sucursal,monto_apertura:monto,cashbox_type:this.cashboxType});
  }
  postNewDetailCaja(form:FormNewDetail){
    const url = `${base_url}/caja_small/new-detail`;
    return this.http.post(url,{...form,cashbox_type:this.cashboxType});
  }
  getAllAndSearchConsultasCaja(page: number, limit: number,params:any, type: string = '', query?: string,field_sort:string = 'id',order:string = 'DESC'): Observable<GetAllConsultaCaja>{
    let url = '';
    if(type === ''){
      url = `${base_url}/caja_small?page=${page}&limit=${limit}&field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/caja_small?page=${page}&limit=${limit}&type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get<GetAllConsultaCaja>(url, {
      params: new HttpParams({
          fromObject: { cashbox_type: this.cashboxType, ...params}
      })
    });
  }


  //* IMPRIMIR BOLETA
  getPrintVoucherCaja(id_caja_small:Number) {
    const url = `${base_url}/caja_small/print_caja/${id_caja_small}`;
    return this.http.get(url,{
              responseType: 'blob',
            });
  } 

  printPdfArqueoCaja(id_caja_small:number) {
    Swal.fire({
      title: 'Generando Boleta!',
      html: `Espere un momento`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.pdfActions.prepareRequest(this.getPrintVoucherCaja(id_caja_small)).subscribe({
            next: (data) => {
              this.pdfActions.show(data, `arqueo_caja_${id_caja_small}.pdf`, `Arqueo de caja ${id_caja_small}`);
              Swal.close();
            },
            error: () => Swal.fire({ title: 'No se pudo generar el PDF', text: 'No fue posible preparar el arqueo de Caja.', icon: 'error' })
          });
        });
      },
    });
  }

  getExportCajaExcel(id_caja_small: number): Observable<Blob> {
    return this.http.get(`${base_url}/caja_small/export_excel/${id_caja_small}`, { responseType: 'blob' });
  }

  getConsolidatedCashReport(format: 'pdf' | 'xlsx', params: Record<string, string | number>): Observable<Blob> {
    const queryParams: Record<string, string> = {};
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') queryParams[key] = String(value);
    });
    return this.http.get(`${base_url}/caja_small/report/history.${format}`, { params: queryParams, responseType: 'blob' });
  }

  exportCajaExcel(id_caja_small: number): void {
    Swal.fire({ title: 'Generando Excel…', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    this.getExportCajaExcel(id_caja_small).subscribe({
      next: file => {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a'); link.href = url; link.download = `arqueo_caja_${id_caja_small}.xlsx`;
        link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); Swal.close();
      },
      error: error => {
        Swal.fire({ title: 'No se pudo exportar', text: error?.error?.errors?.[0]?.msg || 'No se pudo generar el Excel de Caja.', icon: 'error' });
      }
    });
  }

}

export interface CajaAccountSummary {
  id_cuenta: number;
  code: string;
  name: string;
  type: 'CASH' | 'BANK' | 'QR';
  currency: string;
  id_bank?: number | null;
  bank_name?: string | null;
  account_reference?: string | null;
  opening_amount: number;
  inflows: number;
  outflows: number;
  expected_amount: number;
}

export interface CajaPaymentAccount {
  id_cuenta:number;
  id_bank:number|null;
  code:string;
  name:string;
  account_reference:string|null;
  type:'BANK'|'QR';
  currency:string;
}

export interface CajaCurrencySummary {
  currency: string;
  opening_amount: number;
  inflows: number;
  outflows: number;
  expected_amount: number;
}

export interface CajaPlantPersonnel {
  id:number;
  full_name:string;
  ci:string;
  cellphone:string;
  record_number?:string|null;
  registration_date?:string|null;
  birth_date?:string|null;
  nationality?:string|null;
  corporate_phone?:string|null;
  home_phone?:string|null;
  marital_status?:string|null;
  email?:string|null;
  corporate_email?:string|null;
  address?:string|null;
  city?:string|null;
  province?:string|null;
  zone?:string|null;
  has_children?:boolean;
  children?:{name:string;age:number|null}[];
  company_family?:{name:string;job_title:string}[];
  has_company_family?:boolean;
  emergency_name?:string|null;
  emergency_phone?:string|null;
  emergency_relationship?:string|null;
  emergency2_name?:string|null;
  emergency2_phone?:string|null;
  job_title?:string|null;
  area?:string|null;
  profession?:string|null;
  academic_institution?:string|null;
  graduation_year?:string|null;
  studying?:boolean;
  study_nationality?:string|null;
  general_experience_years?:number|null;
  specific_experience_years?:number|null;
  hire_date?:string|null;
  retirement_date?:string|null;
  salary?:number|null;
  contract_type?:string|null;
  bank_account?:string|null;
  bank_name?:string|null;
  guarantor_name?:string|null;
  guarantor_ci?:string|null;
  guarantor_address?:string|null;
  guarantor_phone?:string|null;
  document_checklist?:string[];
  observations?:string|null;
  notes?:string|null;
  is_active?:boolean;
  branches?:{id:number;name:string;city?:string}[];
}

export type CompanyEquipmentType = 'VEHICULO'|'MAQUINARIA'|'MONTACARGAS'|'HERRAMIENTA';
export interface CompanyEquipment {
  id:number;
  name:string;
  asset_type:CompanyEquipmentType;
  code?:string|null;
  description?:string|null;
}

export interface CajaPlantPersonnelPayload {
  cashbox_type?: 'CHICA'|'MAYOR';
  full_name:string;
  ci:string;
  cellphone:string;
  job_title?:string|null;
  area?:string|null;
  email?:string|null;
  address?:string|null;
  emergency_name?:string|null;
  emergency_phone?:string|null;
  emergency_relationship?:string|null;
  notes?:string|null;
  [key:string]: unknown;
  branch_ids:number[];
}
