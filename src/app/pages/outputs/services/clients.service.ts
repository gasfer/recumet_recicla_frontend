import { HttpClient } from '@angular/common/http';
import { EventEmitter, Injectable, inject } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { HttpParams } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { Client, GetAllClients } from '../interfaces/client.interface';
const base_url = environment.base_url;

@Injectable({
  providedIn: 'root'
})
export class ClientsService {
  private http = inject(HttpClient);
  isEdit: boolean = false;
  showModal : boolean = false;
  save$: Subject<boolean> = new Subject();
  editSubs: EventEmitter<Client> = new EventEmitter<Client>();

  constructor() { }

  getAllAndSearch(page: number, limit: number,status:boolean, type: string = '', query?: string, field_sort:string = 'id',order:string = 'DESC', filters: Record<string, string> = {}): Observable<GetAllClients>{
    let params = new HttpParams().set('page', page).set('limit', limit).set('status', status).set('field_sort', field_sort).set('order', order);
    if (type) params = params.set('type', type).set('query', query || '');
    Object.entries(filters).forEach(([key, value]) => { if (value) params = params.set(key, value); });
    return this.http.get<GetAllClients>(`${base_url}/client`, { params });
  }

  getSalesHistory(id: number, filters: Record<string, string> = {}): Observable<any> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => { if (value) params = params.set(key, value); });
    return this.http.get(`${base_url}/client/${id}/sales-history`, { params });
  }

  exportExcel(filters: Record<string, string>): Observable<Blob> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => { if (value) params = params.set(key, value); });
    return this.http.get(`${base_url}/client/excel`, { params, responseType: 'blob' });
  }

  postNew(form:Client) {
    const {id, ...body}= form;
    const url = `${base_url}/client`;
    return this.http.post(url, body);
  }

  putUpdate(form:Client) {
    const {id, ...body}= form;
    const url = `${base_url}/client/${form.id}`;
    return this.http.put(url, body);
  }

  putInactiveOrActive(id:number,status:boolean) {
    const url = `${base_url}/client/destroyAndActive/${id}`;
    return this.http.put(url, {status});
  }
}
