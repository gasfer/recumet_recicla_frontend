import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { EventEmitter, inject, Injectable, signal } from '@angular/core';
import { environment } from 'src/environments/environment';
import { FormSearchTransfers, GetAllTransfers, GetOneTransfer, NewTransformForm, Transfer, TransferCancellationResponse, TransferConfig, UpdateTransferToReceived } from '../interfaces/transfers.interface';
import { Observable, finalize } from 'rxjs';
import { HttpClient, HttpParams } from '@angular/common/http';
import Swal from 'sweetalert2';
import { Product } from '../../inventories/interfaces/products.interface';
import { Sucursal } from '../../managements/interfaces/sucursales.interface';
import { PdfDocumentActionsService } from 'src/app/core/services/pdf-document-actions.service';
export interface ToleranceQuantityRange {
  from: number; to: number | null; shortage: number; surplus: number;
}
export interface ToleranceSettings {
  supports_scope_batch?: boolean;
  supports_quantity_ranges?: boolean;
  products: {id: number; name: string; id_unit: number; id_category: number}[];
  categories: {id: number; name: string}[];
  units: {id: number; name: string}[];
  rules: {id_product: number|null; id_category: number|null; id_unit: number|null;
    shortage: string; surplus: string; minimum: string; maximum: string|null; quantity_ranges?: ToleranceQuantityRange[]}[];
}

const base_url = environment.base_url;

const availableStockOf = (product: Product): number => {
  const available = Number(product.total_available_stock ?? 0);
  return Number.isFinite(available) ? Math.max(available, 0) : 0;
};

@Injectable({
  providedIn: 'root'
})
export class TransfersService {
  private decimalFormat = inject(DecimalFormatService);
  private http   = inject(HttpClient);
  private pdfActions = inject(PdfDocumentActionsService);
  detailsSubs$: EventEmitter<Transfer> = new EventEmitter<Transfer>();
  showModalDetailsTransfer: boolean = false;
  showModalConfigTransfer: boolean = false;
  showModalSaveTransfer: boolean = false;
  showModalConfirmationReception: boolean = false;

  detailTransfer = signal<Product[]>([]);
  sucursalSelect = signal<Sucursal|undefined>(undefined);
  public _transferConfig : TransferConfig = {
    searchForCode: localStorage.getItem('searchForCodeTr') === 'true' ? true : false,
    clearInputAfterProductSearch: localStorage.getItem('clearInputAfterProductSearchTr') === 'false' ? false : true,
    viewCardProducts: localStorage.getItem('viewCardProductsTr') === 'true' ? true : false,
    printAfter: localStorage.getItem('printAfterTr') === 'false' ? false : true,
    viewMoneyButtons: localStorage?.getItem('viewMoneyButtonsTr') === 'false' ? false : true,
  }

  constructor() { }

  receptionDifferences(params: Record<string,string>) {
    return this.http.get<{ headers: string[]; body: (string | number)[][] }>(base_url + '/transfers/differences', { params });
  }

  exportDifferences(params: Record<string,string>) {
    return this.http.get(base_url + '/transfers/differences', { params, responseType: 'blob' });
  }

  toleranceSettings(rule?: object) {
    const url = base_url + '/transfers/tolerances';
    return rule ? this.http.put<ToleranceSettings>(url, rule) : this.http.get<ToleranceSettings>(url);
  }

  getTransferById(id_transfer:string): Observable<GetOneTransfer>{
    let  url = `${base_url}/transfers/find/${id_transfer}`;
    return this.http.get<GetOneTransfer>(url);
  }

  getAllAndSearchTransfers(page: number, limit: number,params:FormSearchTransfers, type: string = '', query?: string, field_sort:string = 'id',order:string = 'DESC',): Observable<GetAllTransfers>{
    let url = '';
    if(type === ''){
      url = `${base_url}/transfers?page=${page}&limit=${limit}&field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/transfers?page=${page}&limit=${limit}&type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get<GetAllTransfers>(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      })
    });
  }

  postNewTransfer(data:NewTransformForm): Observable<{ok:string,msg:string,id_transfer:number}> {
    const url = `${base_url}/transfers`;
    return this.http.post<{ok:string,msg:string,id_transfer:number}>(url, data);
  }

  putTransferToReceived(data:UpdateTransferToReceived): Observable<{ok:string,msg:string,id_transfer:number}> {
    const url = `${base_url}/transfers/received`;
    return this.http.put<{ok:string,msg:string,id_transfer:number}>(url, data);
  }

  deleteTransfer(id_transfer: number) {
    const url = `${base_url}/transfers/destroy/${id_transfer}`;
    return this.http.delete(url);
  }

  //* Reportes */
  getReportPdf(params:FormSearchTransfers, field_sort:string = 'id',order:string = 'DESC') {
    const url = `${base_url}/transfers/pdf?field_sort=${field_sort}&order=${order}`;
    return this.http.get<any>(url,{
              params: new HttpParams({
                fromObject: {
                  ...params
                }
              }),
              responseType: 'blob' as 'json'
            });
  }

  getReportExcel(params:FormSearchTransfers, field_sort:string = 'id',order:string = 'DESC',) {
    const url = `${base_url}/transfers/excel?field_sort=${field_sort}&order=${order}`;
    return this.http.get(url,{
              params: new HttpParams({
                fromObject: {
                  ...params
                }
              }),
              responseType: 'blob',
            });
  }

  //* IMPRIMIR BOLETA
  getPrintVoucherTransfer(id_transfer:Number) {
    const url = `${base_url}/transfers/pdf/voucher/${id_transfer}`;
    return this.http.get(url,{
              params: { _: Date.now().toString() },
              responseType: 'blob',
            });
  } 

  getPrintVoucherReception(id_transfer: Number) {
    const url = `${base_url}/transfers/pdf/reception-voucher/${id_transfer}`;
    return this.http.get(url, {
      params: { _: Date.now().toString() },
      responseType: 'blob',
    });
  }

  cancelReception(id_transfer: number, reason: string): Observable<TransferCancellationResponse> {
    const url = `${base_url}/transfers/reception/${id_transfer}/cancel`;
    return this.http.post<TransferCancellationResponse>(url, { reason });
  }

  printPdfReport(id_transfer:number) {
    this.printVoucher(id_transfer, 'Guía de traslado', () => this.getPrintVoucherTransfer(id_transfer));
  }

  printReceptionPdfReport(id_transfer: number) {
    this.printVoucher(id_transfer, 'Guía de recepción', () => this.getPrintVoucherReception(id_transfer));
  }

  private printVoucher(id_transfer: number, voucherName: string, requestVoucher: () => Observable<Blob>) {
    Swal.fire({
      title: `Generando ${voucherName}!`,
      html: `Estamos generando la ${voucherName.toLowerCase()}`,
      didOpen: () => {
        Swal.showLoading();
        this.pdfActions.prepareRequest(requestVoucher()).pipe(
          finalize(() => {
            if (Swal.isLoading()) Swal.close();
          }),
        ).subscribe({
          next: (data) => {
            this.pdfActions.show(data, `${voucherName.toLowerCase().replace(/\s+/g, '_')}_${id_transfer}.pdf`, `${voucherName} ${id_transfer}`);
          },
          error: () => {
            Swal.fire({
              title: `No se pudo generar la ${voucherName.toLowerCase()}`,
              text: 'Puedes reintentar la impresión desde la consulta de traslados.',
              icon: 'warning',
            });
          },
        });
      },
    });
  }

  resetTransfer() {
    this.detailTransfer.update((details)=>  details = []); 
    this.sucursalSelect.set(undefined); 
  }

  updateDetailSale(product: Product, updateQuantity: boolean = true, newQuantity: boolean = false) {
    const productExist = this.detailTransfer().length > 0 ? this.detailTransfer().find((prod) => prod.id === product.id) : false;
    if(productExist){
      this.detailTransfer.update((details)=>{
        return details.map((prod) => {
          if(prod.id != product.id) return prod;
          if(updateQuantity){
            const requestedQuantity = newQuantity ? Number(product.quantity) : Number(prod.quantity) + 1;
            prod.quantity = Math.min(Math.max(Number.isFinite(requestedQuantity) ? requestedQuantity : 0, 0), availableStockOf(product));
          } 
          prod.import = this.decimalFormat.multiply(prod.quantity, prod.costo);
          return prod;
        })
      });
    } else {
      //primera agregación al carrito
      product.quantity = availableStockOf(product);
      product.import = this.decimalFormat.multiply(product.quantity, product.costo);
      this.detailTransfer.update((detail) =>  [...detail, product] );
    }
  }
}
