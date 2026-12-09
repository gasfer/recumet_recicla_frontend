import { HttpClient, HttpParams } from '@angular/common/http';
import { EventEmitter, Injectable, inject } from '@angular/core';
import { Observable, Subject, of, catchError, map } from 'rxjs';
import { AuthService } from 'src/app/auth/auth.service';
import { Input } from '../interfaces/input.interface';
import { GetAllProviders, GetAllTypesProvider, Provider } from '../interfaces/provider.interface';
import { environment } from 'src/environments/environment';
import { ProviderManagementCatalogs, ProviderManagementQuery } from '../interfaces/provider-management.interface';
import { GetAllSectorProviders, Sector } from '../interfaces/sector.interface';
import { sortProviderTypes } from 'src/app/core/constants/provider-type.constants';
import {
  ProviderBankAccountProfile,
  ProviderCommercialCompaniesResponse,
  ProviderCommercialProfileResponse,
  ProviderCompanyProfile,
  ProviderContactProfile,
  ProviderMaterialProfile,
  ProviderPendingSummary,
  ProviderSiteProfile,
  ProviderSiteResponse,
} from '../interfaces/provider-commercial-profile.interface';
const base_url = environment.base_url;
export type ProviderPurchaseHistoryInput = Omit<Input, 'user' | 'sucursal' | 'provider'> & {
  user: Input['user'] | null;
  sucursal: Input['sucursal'] | null;
  total_kg: number;
  cost: number;
  average_cost_per_kg?: number;
  provider?: { id: number; full_names?: string; site_role?: string } | null;
};

@Injectable({
  providedIn: 'root'
})
export class ProvidersService {
  private authService = inject(AuthService);
  getRegistrationDraft(key: string) {
    return this.http.get<{ ok: boolean; draft: { values: Record<string, any>; updated_at: string } | null }>(`${base_url}/provider/drafts/${key}`);
  }
  saveRegistrationDraft(key: string, values: Record<string, unknown>) {
    return this.http.put<{ ok: boolean }>(`${base_url}/provider/drafts/${key}`, { values });
  }
  deleteRegistrationDraft(key: string) {
    return this.http.delete(`${base_url}/provider/drafts/${key}`);
  }
  exportRegistrationSheet(sheet: unknown): Observable<Blob> {
    return this.http.post(`${base_url}/provider/registration-sheet`, sheet, { responseType: 'blob' });
  }
  getManagementCatalogs(): Observable<{ok: boolean; catalogs: ProviderManagementCatalogs}> {
    return this.http.get<{ok: boolean; catalogs: ProviderManagementCatalogs}>(`${base_url}/provider/management/catalogs`);
  }

  getManagement(query: ProviderManagementQuery): Observable<GetAllProviders> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) if (value !== null && value !== '') params = params.set(key, String(value));
    return this.http.get<GetAllProviders>(`${base_url}/provider/management`, {params});
  }
  private http = inject(HttpClient);
  isEdit: boolean = false;
  isInfo: boolean = false;
  showModal : boolean = false;
  pendingEditLockId: number | null = null;
  showPreRegisterModal : boolean = false;
  showModalNewSector : boolean = false;
  showModalSectors : boolean = false;
  save$: Subject<boolean> = new Subject();
  reloadCategoriesSectors$: Subject<boolean> = new Subject();
  editSubs: EventEmitter<Provider> = new EventEmitter<Provider>();
/*
  getAllAndSearch(page: number, limit: number,status:boolean, type: string = '', query?: string,field_sort:string = 'id',order:string = 'DESC', id_type_provider:string = ''): Observable<GetAllProviders>{
    let url = '';
    if(type === ''){
      url = `${base_url}/provider?page=${page}&limit=${limit}&status=${status}&field_sort=${field_sort}&order=${order}&id_type_provider=${id_type_provider}`;
    } else {
      url = `${base_url}/provider?page=${page}&limit=${limit}&type=${type}&query=${query}&status=${status}&field_sort=${field_sort}&order=${order}&id_type_provider=${id_type_provider}`;
    }
    return this.http.get<GetAllProviders>(url);
  }*/

getAllAndSearch(
  page: number,
  limit: number,
  status: boolean,
  type: string = '',
  query: string = '',
  field_sort: string = 'id',
  order: string = 'DESC',
  id_type_provider: string = '',
  estado_registro: string = ''
): Observable<GetAllProviders> {

  let params = new HttpParams()
    .set('page', page)
    .set('limit', limit)
    .set('status', status)
    .set('field_sort', field_sort)
    .set('order', order);

  if (id_type_provider) {
    params = params.set('id_type_provider', id_type_provider);
  }

  if (estado_registro) {
    params = params.set('estado_registro', estado_registro);
  }

  if (type) {
    params = params.set('type', type);
  }

  if (query) {
    params = params.set('query', query);
  }

  return this.http.get<GetAllProviders>(`${base_url}/provider`, { params });
}

  postNew(form:Provider) {
    const {id, ...body}= form;
    const url = `${base_url}/provider`;
    return this.http.post(url, body);
  }

  putUpdate(form:Provider) {
    const {id, ...body}= form;
    const url = `${base_url}/provider/${form.id}`;
    return this.http.put(url, body);
  }

  acquireEditLock(id: number) {
    return this.http.post<{ok: boolean; lock: {user_name: string; expires_at: string}}>(`${base_url}/provider/${id}/edit-lock`, {});
  }

  releaseEditLock(id: number) {
    return this.http.delete<{ok: boolean}>(`${base_url}/provider/${id}/edit-lock`);
  }

  putInactiveOrActive(id:number,status:boolean) {
    const url = `${base_url}/provider/destroyAndActive/${id}`;
    return this.http.put(url, {status});
  }

  getAllSectorProvider(page: number, limit: number,status:boolean, type: string = '', query?: string,field_sort:string = 'id',order:string = 'DESC'): Observable<GetAllSectorProviders>{
    let url = '';
    if(type === ''){
      url = `${base_url}/provider/sectors?page=${page}&limit=${limit}&status=${status}&field_sort=${field_sort}&order=${order}`;
    } else {
      url = `${base_url}/provider/sectors?page=${page}&limit=${limit}&type=${type}&query=${query}&status=${status}&field_sort=${field_sort}&order=${order}`;
    }
    return this.http.get<GetAllSectorProviders>(url);
  }

  postSector(sector:Sector) {
    const {id, ...body}= sector;
    const url = `${base_url}/provider/sector`;
    return this.http.post(url, body);
  }

  deleteSector(id:number) {
    const url = `${base_url}/provider/sector/destroy/${id}`;
    return this.http.delete(url);
  }

  getAllTypesProvider(): Observable<GetAllTypesProvider>{
    let url = `${base_url}/provider/types`;
    return this.http.get<GetAllTypesProvider>(url).pipe(
      map(response => ({ ...response, typesProvider: sortProviderTypes(response.typesProvider || []) })),
    );
  }

  getProvidersAutocomplete(query: string = ''): Observable<{ ok: boolean, providers: Provider[] }> {
    let params = new HttpParams().set('query', query);
    return this.http.get<{ ok: boolean, providers: Provider[] }>(`${base_url}/provider/autocomplete`, { params });
  }

  getAvailableProvidersForPurchase(query: string, idSucursal: number): Observable<{ ok: boolean, providers: Provider[] }> {
    const params = new HttpParams().set('query', query).set('id_sucursal', String(idSucursal));
    return this.http.get<{ ok: boolean, providers: Provider[] }>(`${base_url}/provider/purchase-autocomplete`, { params });
  }

  preRegister(form: { full_names: string | null; number_document?: string | null; cellphone?: string | null; id_sucursal: number }) {
    return this.http.post<{ ok: boolean, provider: Provider }>(`${base_url}/provider/pre-register`, form);
  }

  checkDuplicate(number_document?: string, cellphone?: string | number, excludeProviderId?: number, excludeCompanyId?: number, full_names?: string, commercial_name?: string) {
    let params = new HttpParams();
    if (full_names) params = params.set('full_names', full_names);
    if (commercial_name) params = params.set('commercial_name', commercial_name);
    if (number_document) params = params.set('number_document', number_document);
    if (cellphone) params = params.set('cellphone', cellphone);
    if (excludeProviderId) params = params.set('exclude_provider_id', String(excludeProviderId));
    if (excludeCompanyId) params = params.set('exclude_company_id', String(excludeCompanyId));
    return this.http.get<{
      ok: boolean;
      exists: boolean;
      provider?: Provider;
      matches?: {
        number_document: ({ id: number; full_names?: string; number_document?: string; kind: 'provider' | 'company' } & Record<string, unknown>) | null;
        cellphone: ({ id: number; full_names?: string; cellphone?: string | number; corporate_cellphone?: string; kind: 'provider' | 'company' } & Record<string, unknown>) | null;
        full_names: ({ id: number; full_names?: string; commercial_name?: string; number_document?: string; cellphone?: string | number; corporate_cellphone?: string; kind: 'provider' | 'company' } & Record<string, unknown>) | null;
      };
    }>(`${base_url}/provider/check-duplicate`, { params });
  }

  getCommercialDetails(id: number) {
    return this.http.get<{ ok: boolean, provider: Provider }>(
      `${base_url}/provider/${id}/commercial-details`,
      this.authService.headerToken
    );
  }

  getPurchaseHistory(id: number, page = 1, limit = 25, siteId?: number) {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (siteId) params = params.set('site_id', siteId);
    return this.http.get<{
      ok: boolean;
      purchases: {
        data: ProviderPurchaseHistoryInput[];
        total: number;
        current_page: number;
        per_page: number;
        next_page: number | null;
        previous_page: number | null;
        summary: { total_count: number; total_amount: number; last_purchase_date: string | null; purchased_kg: number; purchased_amount: number; paid_amount: number; pending_amount: number; purchase_count: number; active_sites: number };
        sites: Array<{ id: number; name?: string; site_role?: string }>;
        selected_site_id: number | null;
      };
    }>(`${base_url}/provider/${id}/purchases`, {
      ...this.authService.headerToken,
      params,
    });
  }

  getPrintableCommercialProfile(id: number): Observable<Blob> {
    return this.http.get(`${base_url}/commercial_providers/${id}/printable-profile`, { responseType: 'blob' });
  }

  resolveGoogleMapsLink(url: string) {
    return this.http.get<{ ok: boolean; finalUrl: string; latitude: number; longitude: number }>(`${base_url}/provider/resolve-map-link`, { params: new HttpParams().set('url', url) });
  }

  getFrequencyAnalysis(providerId: number, productId?: number, branchId?: number) {
    let params = new HttpParams();
    if (productId) params = params.set('id_product', productId.toString());
    if (branchId) params = params.set('id_sucursal', branchId.toString());
    return this.http.get<{
      ok: boolean;
      analysis: {
        has_sufficient_history: boolean;
        total_deliveries: number;
        window_days?: number;
        average_days: number | null;
        frequency: string | null;
        frequency_mode: 'automatic' | 'manual';
        last_delivery_date: string | null;
        next_estimated_date: string | null;
        first_delivery_date?: string | null;
        total_purchases?: number;
        elapsed_days?: number;
        total_kg?: number;
        estimated_volume?: number | null;
        recommended_contact_date?: string | null;
        overdue_days?: number;
        purchases?: { id: number; cod: string; purchase_date: string; total_kg: number }[];
        message?: string;
        details?: any;
      };
    }>(`${base_url}/provider/${providerId}/frequency-analysis`, { params }).pipe(
      catchError(() => {
        return of({
          ok: false,
          analysis: {
            has_sufficient_history: false,
            total_deliveries: 0,
            average_days: null,
            frequency: null,
            frequency_mode: 'manual' as const,
            last_delivery_date: null,
            next_estimated_date: null,
            message: 'No se pudo consultar el historial. Intente calcular nuevamente.'
          }
        });
      })
    );
  }


  getCommercialCompanies(query = '') {
    const params = query ? new HttpParams().set('query', query) : undefined;
    return this.http.get<ProviderCommercialCompaniesResponse>(`${base_url}/commercial_providers`, { params });
  }
  getCommercialCompany(id: number) { return this.http.get<ProviderCommercialProfileResponse>(`${base_url}/commercial_providers/${id}`); }
  createCommercialCompany(body: ProviderCompanyProfile | { company: ProviderCompanyProfile; headquarters: ProviderSiteProfile }) {
    return this.http.post<ProviderCommercialProfileResponse>(`${base_url}/commercial_providers`, body);
  }
  updateCommercialCompany(id: number, body: ProviderCompanyProfile | { company: ProviderCompanyProfile; headquarters?: ProviderSiteProfile }) {
    return this.http.put<ProviderCommercialProfileResponse>(`${base_url}/commercial_providers/${id}`, body);
  }
  uploadCommercialCompanyDocument(id: number, type: 'CERTIFICATE' | 'TRACEABILITY_REPORT', file: File) {
    const body = new FormData();
    body.append('document', file, file.name);
    return this.http.post<{ ok: boolean; document: { id: number; document_type: string; original_name: string } }>(
      `${base_url}/commercial_providers/${id}/documents/${type}`, body,
    );
  }
  uploadProviderCertificate(id: number, file: File) {
    const body = new FormData();
    body.append('document', file, file.name);
    return this.http.post<{ ok: boolean; certificate_file_name: string; original_name: string }>(`${base_url}/provider/${id}/certificate`, body);
  }
  setCommercialCompanyProviders(id: number, provider_ids: number[]) {
    return this.http.put<ProviderCommercialProfileResponse>(`${base_url}/commercial_providers/${id}/providers`, { provider_ids });
  }
  createCommercialSite(companyId: number, site: ProviderSiteProfile) {
    return this.http.post<ProviderCommercialProfileResponse>(`${base_url}/commercial_providers/${companyId}/sites`, site);
  }
  updateCommercialSite(companyId: number, providerId: number, site: ProviderSiteProfile) {
    return this.http.put<ProviderSiteResponse>(`${base_url}/commercial_providers/${companyId}/sites/${providerId}`, site);
  }
  transferCommercialHeadquarters(companyId: number, providerId: number) {
    return this.http.put<ProviderCommercialProfileResponse>(`${base_url}/commercial_providers/${companyId}/sites/${providerId}/headquarters`, {});
  }
  getCommercialSitePending(companyId: number, providerId: number) {
    return this.http.get<{ ok: boolean; pending: ProviderPendingSummary }>(`${base_url}/commercial_providers/${companyId}/sites/${providerId}/pending`);
  }
  deactivateCommercialSite(companyId: number, providerId: number) {
    return this.http.put<ProviderCommercialProfileResponse>(`${base_url}/commercial_providers/${companyId}/sites/${providerId}/deactivate`, { confirm: true });
  }
  replaceCommercialContacts(companyId: number, providerId: number, contacts: ProviderContactProfile[]) {
    return this.http.put<{ ok: boolean; contacts: ProviderContactProfile[] }>(`${base_url}/commercial_providers/${companyId}/sites/${providerId}/contacts`, { contacts });
  }
  replaceCommercialMaterials(companyId: number, providerId: number, materials: ProviderMaterialProfile[]) {
    return this.http.put<{ ok: boolean; materials: ProviderMaterialProfile[] }>(`${base_url}/commercial_providers/${companyId}/sites/${providerId}/materials`, { materials });
  }
  replaceCommercialBankAccounts(companyId: number, providerId: number, bankAccounts: ProviderBankAccountProfile[]) {
    return this.http.put<{ ok: boolean; bankAccounts: ProviderBankAccountProfile[] }>(`${base_url}/commercial_providers/${companyId}/sites/${providerId}/bank-accounts`, { bankAccounts });
  }


  getReportExcel(status:boolean, type: string = '', query?: string, field_sort:string = 'id',order:string = 'DESC',id_type_provider:string = '', managementQuery?: ProviderManagementQuery, report: 'providers' | 'products' = 'providers') {
      let params = new HttpParams();
      const filters = managementQuery === undefined
        ? { status, type, query: query || '', field_sort, order, id_type_provider }
        : { ...managementQuery, management: true, status, ...(query ? { type, query } : {}), field_sort, order };
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
      }
      const url = `${base_url}/provider/excel`;
      params = params.set('report', report);
      return this.http.get(url,{
                params,
                responseType: 'blob',
              });
    }
}
