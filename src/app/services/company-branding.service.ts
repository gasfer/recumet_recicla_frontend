import { Injectable, computed, signal } from '@angular/core';
import { environment } from 'src/environments/environment';
@Injectable({ providedIn: 'root' })
export class CompanyBrandingService {
  private readonly version = signal(Date.now());
  readonly logoUrl = computed(() => environment.base_url + '/company/logo?v=' + this.version());
  refresh(): void { this.version.set(Date.now()); }
}
