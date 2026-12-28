import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from 'src/environments/environment';
import { FormSearchKardex, GetAllKardexes } from '../interfaces/kardex.interface';
import { Observable } from 'rxjs';
const base_url = environment.base_url;

@Injectable({
  providedIn: 'root'
})
export class KardexService {
  private http = inject(HttpClient);

  createManualMovement(payload: { idempotency_key: string; id_product: number; id_sucursal: number; id_storage: number; direction: 'INPUT' | 'OUTPUT'; quantity: number; reason: string; physical_quantity?: number | string; expected_balance?: number | string; observations?: string }): Observable<any> {
    return this.http.post<any>(`${base_url}/kardex/manual-movement`, payload);
  }

  getManualMovementBalance(params: {id_product: number; id_sucursal: number; id_storage: number}): Observable<any> {
    return this.http.get<any>(base_url + '/kardex/manual-movement/balance', { params });
  }

  getStockDiagnostic(params: { id_sucursal?: number | string, id_storage?: number | string, limit?: number } = {}): Observable<any> {
    let httpParams = new HttpParams();
    if (params.id_sucursal) httpParams = httpParams.set('id_sucursal', String(params.id_sucursal));
    if (params.id_storage) httpParams = httpParams.set('id_storage', String(params.id_storage));
    if (params.limit) httpParams = httpParams.set('limit', String(params.limit));
    return this.http.get<any>(`${base_url}/kardex/diagnostic`, { params: httpParams });
  }

  getAllAndSearchKardex(page: number, limit: number, params: FormSearchKardex, type: string = '', query?: string, field_sort: string = 'id', order: string = 'DESC'): Observable<GetAllKardexes> {
    let url = '';
    if (type === '') {
      url = `${base_url}/kardex?page=${page}&limit=${limit}&field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/kardex?page=${page}&limit=${limit}&type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get<GetAllKardexes>(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      })
    });
  }

getDailyKardex(page: number, limit: number, params: FormSearchKardex, type: string = '', query: string = '', field_sort: string = 'date', order: string = 'DESC'): Observable<GetAllKardexes> {
    let url = `${base_url}/kardex/daily?page=${page}&limit=${limit}&field_sort=${field_sort}&order=${order}`;
    if (type) url += `&type=${type}`;
    if (query) url += `&query=${query}`;
    return this.http.get<GetAllKardexes>(url, { params: new HttpParams({ fromObject: { ...params } }) });
  }

  getTransferReviewNotePdf(id: number) {
    return this.http.get(`${base_url}/transfer-review-notes/${id}/pdf`, { responseType: 'blob' });
  }

  getAllAndSearchKardexFisico(page: number, limit: number, params: FormSearchKardex, type: string = '', query?: string, field_sort: string = 'id', order: string = 'DESC'): Observable<GetAllKardexes> {
    let url = '';
    if (type === '') {
      url = `${base_url}/kardex/fisico?page=${page}&limit=${limit}&field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/kardex/fisico?page=${page}&limit=${limit}&type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get<GetAllKardexes>(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      })
    });
  }

  getStockProviderOptions(id_type_provider = ''): Observable<{ providers: import('../../inputs/interfaces/provider.interface').Provider[] }> {
    return this.http.get<{ providers: import('../../inputs/interfaces/provider.interface').Provider[] }>(base_url + '/kardex/total-stock-recumet/providers', {
      params: new HttpParams().set('id_type_provider', id_type_provider),
    });
  }

  getTotalStockRecumet(page: number, limit: number, params: FormSearchKardex, type: string = '', query?: string, field_sort: string = 'product.cod', order: string = 'ASC'): Observable<GetAllKardexes> {
    let url = '';
    if (type === '') {
      url = `${base_url}/kardex/total-stock-recumet?page=${page}&limit=${limit}&field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/kardex/total-stock-recumet?page=${page}&limit=${limit}&type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get<GetAllKardexes>(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      })
    });
  }

  getReportPdfTotalStock(params: FormSearchKardex, type: string = '', query?: string, field_sort: string = 'product.cod', order: string = 'ASC') {
    let url = '';
    if (type === '') {
      url = `${base_url}/kardex/total-stock-recumet/pdf?field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/kardex/total-stock-recumet/pdf?type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get<any>(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob' as 'json'
    });
  }

  getReportExcelTotalStock(params: FormSearchKardex, type: string = '', query?: string, field_sort: string = 'product.cod', order: string = 'ASC') {
    let url = '';
    if (type === '') {
      url = `${base_url}/kardex/total-stock-recumet/excel?field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/kardex/total-stock-recumet/excel?type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob',
    });
  }

  getReportExcelConsolidatedTotalStock(params: FormSearchKardex, type: string = '', query?: string, field_sort: string = 'product.cod', order: string = 'ASC') {
    let url = '';
    if (type === '') {
      url = `${base_url}/kardex/total-stock-recumet/excel-consolidated?field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/kardex/total-stock-recumet/excel-consolidated?type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob',
    });
  }

  getReportExcelPurchasesByBranch(params: FormSearchKardex, type: string = '', query?: string, field_sort: string = 'product.cod', order: string = 'ASC') {
    return this.http.get(`${base_url}/kardex/total-stock-recumet/excel-purchases-by-branch`, {
      params: new HttpParams({ fromObject: { ...params, type, query: query || '', field_sort, order } }),
      responseType: 'blob',
    });
  }


  //* Reportes Detalles */
  getReportPdf(params: FormSearchKardex, field_sort: string = 'id', order: string = 'DESC') {
    const url = `${base_url}/kardex/pdf?field_sort=${field_sort}&order=${order}`;
    return this.http.get<any>(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob' as 'json'
    });
  }

  getReportPdfExistencia(params: FormSearchKardex, field_sort: string = 'id', order: string = 'DESC') {
    const url = `${base_url}/kardex/pdf/existencia?field_sort=${field_sort}&order=${order}`;
    return this.http.get<any>(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob' as 'json'
    });
  }

  getReportPdfFisico(params: FormSearchKardex, type: string = '', query: string = '', field_sort: string = 'id', order: string = 'DESC') {
    let url = '';
    if (type === '') {
      url = `${base_url}/kardex/pdf/fisico?field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/kardex/pdf/fisico?type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }

    return this.http.get<any>(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob' as 'json'
    });
  }

  getReportExcel(params: FormSearchKardex, field_sort: string = 'id', order: string = 'DESC') {
    const url = `${base_url}/kardex/excel?field_sort=${field_sort}&order=${order}`;
    return this.http.get(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob',
    });
  }

  getReportExcelExistencia(params: FormSearchKardex, field_sort: string = 'id', order: string = 'DESC') {
    const url = `${base_url}/kardex/excel/existencia?field_sort=${field_sort}&order=${order}`;
    return this.http.get(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob',
    });
  }

  getReportExcelFisico(params: FormSearchKardex, type: string = '', query: string = '', field_sort: string = 'id', order: string = 'DESC') {
    let url = '';
    if (type === '') {
      url = `${base_url}/kardex/excel/fisico?field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/kardex/excel/fisico?type=${type}&query=${query}&field_sort=${field_sort}&order=${order}`;
    }

    return this.http.get(url, {
      params: new HttpParams({
        fromObject: {
          ...params
        }
      }),
      responseType: 'blob',
    });
  }

}

