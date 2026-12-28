import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { GetAllHistories } from '../interfaces/history.interface';
import { DashboardOverview } from '../interfaces/overview.interface';
const base_url = environment.base_url;

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private http = inject(HttpClient);
  constructor() { }

  getOverview(month: string, branch: string, page = 1, search = '', period: 'day' | 'month' = 'month', date = ''): Observable<DashboardOverview> {
    return this.http.get<DashboardOverview>(`${base_url}/dashboard`, { params: { month, period, date, id_sucursal: branch, page, search } });
  }

  exportHistory(month: string, branch: string, search: string, period: 'day' | 'month' = 'month', date = ''): Observable<Blob> {
    return this.http.get(`${base_url}/dashboard/history-export`, { params: { month, period, date, id_sucursal: branch, search }, responseType: 'blob' });
  }

  getAll(page: number, limit: number,id_sucursal:number,id_user:string): Observable<GetAllHistories>{
    const url = `${base_url}/history?page=${page}&limit=${limit}&id_sucursal=${id_sucursal}&id_user=${id_user}`;
    return this.http.get<GetAllHistories>(url);
  }

}
