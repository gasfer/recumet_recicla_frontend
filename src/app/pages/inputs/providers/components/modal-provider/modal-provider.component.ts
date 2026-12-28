import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import {  Component, OnDestroy, OnInit, inject, signal  } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ElementRef, ViewChild } from '@angular/core';
import { Observable, Subscription, switchMap, forkJoin, of, catchError, map, throwError, startWith, timer } from 'rxjs';
import { ValidatorsService } from 'src/app/services/validators.service';
import { ProviderPurchaseHistoryInput, ProvidersService } from '../../../services/providers.service';
import { InputsService } from '../../../services/inputs.service';
import Swal from 'sweetalert2';
import { PdfDocumentActionsService } from 'src/app/core/services/pdf-document-actions.service';
import { CategoriesService } from 'src/app/pages/inventories/services/categories.service';
import { ProductsService } from 'src/app/pages/inventories/services/products.service';
import { ProductAccessContext, ProductCategoryType } from 'src/app/core/constants/product-category-access.constants';
import { sortProviderTypes } from 'src/app/core/constants/provider-type.constants';
import { BOLIVIA_DEPARTMENTS } from 'src/app/core/constants/bolivia-geography.constants';
import { SucursalesService } from 'src/app/pages/managements/services/sucursales.service';
import * as L from 'leaflet';
import { BankService } from 'src/app/pages/managements/services/bank.service';
import { Bank } from 'src/app/pages/managements/interfaces/bank.interface';
import {
  PROVIDER_ACCOUNT_TYPES, PROVIDER_CURRENCIES, PROVIDER_ENTITY_TYPES,
  PROVIDER_FREQUENCIES, PROVIDER_NEGOTIATION_CONDITIONS, PROVIDER_ORIGIN_CHANNELS,
  PROVIDER_RELATIONSHIP_STATUSES, PROVIDER_SERVICE_MODES, PROVIDER_OPERATIONAL_TYPES,
} from 'src/app/core/constants/provider-commercial.constants';
import {
  ProviderCompanyProfile, ProviderContactProfile, ProviderSiteProfile,
  ProviderEntityType, ProviderFrequency, ProviderNegotiationCondition, ProviderOriginChannel,
  ProviderRelationshipStatus, ProviderServiceMode, ProviderOperationalType,
} from '../../../interfaces/provider-commercial-profile.interface';

type LocationSource = 'stored' | 'imported' | 'manual' | 'device';
type MaterialFrequencySuggestion = { has_sufficient_history: boolean; frequency: string | null; average_days: number | null; total_deliveries: number; estimated_volume?: number | null; window_days?: number };
type MapDraft = { values: Record<string, unknown>; center?: L.LatLng; zoom?: number };
type IdentityField = 'full_names' | 'number_document' | 'cellphone' | 'corporate_cellphone';
type IdentityCheckStatus = 'idle' | 'checking' | 'available' | 'possible' | 'duplicate' | 'error';
type IdentityCheckState = { status: IdentityCheckStatus; message: string };

@Component({
  selector: 'app-modal-provider',
  templateUrl: './modal-provider.component.html',
  styles: [`
    .provider-validation-summary { border:1px solid var(--color-danger-border); background:var(--color-danger-light); color:var(--color-danger-text); padding:.65rem .8rem; border-radius:7px; margin-bottom:.7rem; font-size:11px; }
    .provider-fields > section > div:first-child { width:100%; text-align:left; justify-content:flex-start; text-transform:uppercase; }
    :host ::ng-deep .provider-fields input.ng-invalid.ng-touched,
    :host ::ng-deep .provider-fields textarea.ng-invalid.ng-touched,
    :host ::ng-deep .provider-fields .p-dropdown.ng-invalid.ng-touched,
    :host ::ng-deep .provider-fields .p-multiselect.ng-invalid.ng-touched,
    :host ::ng-deep .provider-fields .p-inputnumber.ng-invalid.ng-touched { border-color:var(--color-danger-border) !important; box-shadow:0 0 0 1px var(--color-danger-light); }
    .provider-final-row { align-items:end; }
    @media(max-width:700px) { .provider-final-row { grid-template-columns:1fr !important; } .provider-final-row .erp-col-3 { grid-column:1/-1; } }
    :host ::ng-deep .provider-fields .p-multiselect-label { display:flex; flex-wrap:wrap; gap:.25rem; white-space:normal; }
    :host ::ng-deep .provider-fields .p-multiselect-token { max-width:100%; font-size:11px; background:var(--color-success-light); color:var(--color-primary); }
    :host ::ng-deep .provider-fields .p-multiselect-token-label { white-space:normal; overflow-wrap:anywhere; }
    .provider-material-field { min-width:0; padding:.5rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); }
    .provider-material-field .erp-label { margin-bottom:.3rem; font-size:10px; line-height:1.3; }
    :host ::ng-deep .provider-fields .provider-material-select { min-width:0; }
    :host ::ng-deep .provider-fields .provider-material-select .p-multiselect-label { gap:.15rem; padding:.25rem .35rem; font-size:.7rem; }
    :host ::ng-deep .provider-fields .provider-material-select .p-multiselect-token { max-width:100%; gap:.15rem; padding:.08rem .25rem; font-size:.62rem; line-height:1.2; border-radius:999px; }
    :host ::ng-deep .provider-fields .provider-material-select .p-multiselect-token-label { white-space:normal; overflow-wrap:anywhere; }
    :host ::ng-deep .provider-fields .provider-material-select .p-multiselect-token-icon { flex:0 0 auto; width:.8rem; height:.8rem; margin-left:.08rem; font-size:.58rem; cursor:pointer; }
    .frequency-summary { display:inline-flex; align-items:flex-start; gap:.3rem; max-width:100%; border:1px solid var(--color-border); border-radius:var(--radius-sm); padding:.3rem .45rem; font-size:.68rem; line-height:1.35; overflow-wrap:anywhere; }
    .frequency-summary--success { background:var(--color-success-light); border-color:var(--color-success-border); color:var(--color-success-text); }
    .frequency-summary--neutral { background:var(--color-surface-secondary); color:var(--color-text-muted); }
    .provider-operations-section { display:grid; gap:.8rem; min-width:0; padding:.9rem; border:1px solid var(--color-warning-border); border-inline-start:3px solid var(--color-warning); border-radius:var(--radius-lg); background:var(--color-surface-secondary); }
    .provider-operations-heading,.provider-operations-heading__title,.provider-operations-counts,.provider-material-card__heading,.provider-frequency-heading,.provider-frequency-heading__title,.provider-attention-panel,.provider-attention-panel > div:first-child { display:flex; align-items:center; }
    .provider-operations-heading { justify-content:space-between; gap:.75rem; padding-bottom:.7rem; border-bottom:1px solid var(--color-border); }
    .provider-operations-heading__title,.provider-frequency-heading__title { min-width:0; gap:.6rem; }
    .provider-operations-icon,.provider-material-card__icon,.provider-frequency-icon,.provider-attention-panel__icon,.provider-wholesale-card__icon { display:grid; place-items:center; flex:0 0 auto; width:2rem; height:2rem; border-radius:var(--radius-md); background:var(--color-warning-light); color:var(--color-warning-text); }
    .provider-operations-heading h3,.provider-frequency-heading h4 { margin:0; color:var(--color-text); font-size:.78rem; font-weight:750; letter-spacing:.025em; text-transform:uppercase; }
    .provider-operations-heading p,.provider-frequency-heading p { margin:.15rem 0 0; color:var(--color-text-muted); font-size:.68rem; line-height:1.4; }
    .provider-operations-counts { flex:0 0 auto; gap:.35rem; }
    .provider-operations-counts span { display:inline-flex; align-items:center; gap:.25rem; padding:.32rem .5rem; border:1px solid var(--color-border); border-radius:999px; background:var(--color-surface); color:var(--color-text-muted); font-size:.65rem; white-space:nowrap; }
    .provider-operations-counts strong { color:var(--color-text); font-variant-numeric:tabular-nums; }
    .provider-material-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.7rem; }
    .provider-material-card { min-width:0; padding:.7rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); box-shadow:var(--shadow-sm); }
    .provider-material-card__heading { gap:.5rem; margin-bottom:.6rem; }
    .provider-material-card__heading b,.provider-wholesale-card__product b { display:block; color:var(--color-text); font-size:.72rem; font-weight:700; }
    .provider-material-card__heading small,.provider-wholesale-card__product small { display:block; margin-top:.08rem; color:var(--color-text-muted); font-size:.64rem; line-height:1.35; }
    .provider-material-card--products .provider-material-card__icon { background:var(--color-success-light); color:var(--color-success-text); }
    .provider-material-field { min-width:0; margin:0; padding:0; border:0; border-radius:0; background:transparent; }
    .provider-material-hint { display:block; margin-top:.3rem; color:var(--color-text-muted); font-size:.63rem; line-height:1.35; }
    .provider-subsection-heading { display:flex; align-items:center; justify-content:space-between; gap:.5rem; margin-bottom:.45rem; color:var(--color-text); font-size:.7rem; }
    .provider-subsection-heading span { color:var(--color-text-muted); font-size:.63rem; font-weight:500; }
    .provider-wholesale-list { display:grid; gap:.45rem; padding:.65rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); }
    .provider-wholesale-card { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(8rem,.8fr) minmax(12rem,1.4fr); align-items:end; gap:.65rem; padding:.6rem; border:1px solid var(--color-border-subtle); border-radius:var(--radius-sm); background:var(--color-surface-secondary); }
    .provider-wholesale-card__product { display:flex; align-items:center; min-width:0; gap:.45rem; min-height:2.25rem; }
    .provider-wholesale-card__product > div { min-width:0; }
    .provider-wholesale-card__product b { overflow-wrap:anywhere; }
    .provider-wholesale-card__icon { width:1.7rem; height:1.7rem; background:var(--color-info-light); color:var(--color-info-text); }
    .provider-wholesale-card .erp-field { min-width:0; }
    .provider-wholesale-card .erp-label { font-size:.65rem; }
    .provider-frequency-panel { display:grid; gap:.65rem; min-width:0; padding:.75rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); }
    .provider-frequency-heading { justify-content:space-between; gap:.7rem; }
    .provider-frequency-icon { background:var(--color-info-light); color:var(--color-info-text); }
    .smart-frequency-badge { display:inline-flex; align-items:center; gap:.35rem; flex:0 0 auto; width:max-content; max-width:100%; padding:.35rem .55rem; border:1px solid var(--color-success-border); border-radius:999px; background:var(--color-success-light); color:var(--color-success-text); font-size:.64rem; font-weight:700; }
    .provider-frequency-loading { display:flex; align-items:center; gap:.45rem; padding:.75rem; border:1px dashed var(--color-border); border-radius:var(--radius-sm); color:var(--color-text-muted); font-size:.7rem; }
    .provider-frequency-metrics { display:grid; grid-template-columns:repeat(auto-fit,minmax(9rem,1fr)); gap:.45rem; }
    .provider-frequency-metric { display:grid; align-content:start; gap:.3rem; min-width:0; padding:.6rem .65rem; border:1px solid var(--color-border-subtle); border-radius:var(--radius-sm); background:var(--color-surface-secondary); }
    .provider-frequency-metric span { color:var(--color-text-muted); font-size:.61rem; font-weight:650; letter-spacing:.035em; text-transform:uppercase; }
    .provider-frequency-metric strong { color:var(--color-text); font-size:.82rem; font-variant-numeric:tabular-nums; }
    .provider-frequency-metric strong small { margin-left:.18rem; color:var(--color-text-muted); font-size:.63rem; font-weight:500; }
    .provider-frequency-metric--primary { border-color:var(--color-success-border); background:var(--color-success-light); }
    .provider-frequency-metric--primary strong { color:var(--color-success-text); }
    .provider-frequency-cycle { display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); align-items:center; gap:.6rem; padding:.55rem .65rem; border:1px solid var(--color-border-subtle); border-radius:var(--radius-sm); background:var(--color-surface); }
    .provider-frequency-date { display:flex; align-items:center; min-width:0; gap:.45rem; }
    .provider-frequency-date__dot { width:.55rem; height:.55rem; flex:0 0 auto; border:2px solid var(--color-info); border-radius:50%; background:var(--color-surface); }
    .provider-frequency-date > div { display:grid; min-width:0; }
    .provider-frequency-date small { color:var(--color-text-muted); font-size:.61rem; }
    .provider-frequency-date strong { color:var(--color-text); font-size:.72rem; font-variant-numeric:tabular-nums; }
    .provider-frequency-date--overdue strong,.provider-frequency-date--overdue .provider-frequency-date__dot { color:var(--color-danger-text); border-color:var(--color-danger); }
    .provider-frequency-cycle__connector { color:var(--color-text-muted); font-size:.72rem; }
    .provider-frequency-alert { display:flex; align-items:flex-start; gap:.4rem; padding:.55rem .65rem; border:1px solid var(--color-warning-border); border-inline-start:3px solid var(--color-warning); border-radius:var(--radius-sm); background:var(--color-warning-light); color:var(--color-warning-text); font-size:.67rem; line-height:1.4; }
    .provider-frequency-empty { display:flex; align-items:flex-start; gap:.5rem; padding:.65rem; border:1px dashed var(--color-border); border-radius:var(--radius-sm); background:var(--color-surface-secondary); }
    .provider-frequency-empty__icon { display:grid; place-items:center; flex:0 0 auto; width:1.7rem; height:1.7rem; border-radius:var(--radius-sm); background:var(--color-info-light); color:var(--color-info-text); }
    .provider-frequency-empty b { color:var(--color-text); font-size:.68rem; }
    .provider-frequency-empty p { margin:.15rem 0 0; color:var(--color-text-muted); font-size:.64rem; line-height:1.4; }
    .provider-commercial-section { display:grid; gap:.7rem; min-width:0; padding:.85rem; border:1px solid var(--color-border); border-radius:var(--radius-lg); background:var(--color-surface); }
    .provider-commercial-heading { display:flex; align-items:center; gap:.6rem; min-width:0; padding:0 0 .65rem; border-bottom:1px solid var(--color-border); }
    .provider-commercial-heading__icon { display:grid; place-items:center; flex:0 0 auto; width:2rem; height:2rem; border-radius:var(--radius-md); background:var(--color-success-light); color:var(--color-success-text); }
    .provider-commercial-heading__copy { min-width:0; }
    .provider-commercial-heading h3 { margin:0; color:var(--color-text); font-size:.78rem; font-weight:750; letter-spacing:.025em; text-transform:uppercase; }
    .provider-commercial-heading p { margin:.12rem 0 0; color:var(--color-text-muted); font-size:.67rem; line-height:1.4; }
    .provider-commercial-type { flex:0 0 auto; margin-left:auto; padding:.24rem .5rem; border:1px solid var(--color-success-border); border-radius:999px; background:var(--color-success-light); color:var(--color-success-text); font-size:.65rem; font-weight:700; }
    .provider-commercial-group { display:grid; gap:.6rem; min-width:0; padding:.7rem; border:1px solid var(--color-border-subtle); border-radius:var(--radius-md); background:var(--color-surface-secondary); }
    .provider-commercial-group--secondary { background:var(--color-surface); }
    .provider-commercial-group--terms { border-color:var(--color-info-border); background:var(--color-info-light); }
    .provider-commercial-group__heading { display:flex; align-items:center; flex-wrap:wrap; gap:.38rem; color:var(--color-text); font-size:.7rem; font-weight:700; }
    .provider-commercial-group__heading > i { color:var(--color-primary); }
    .provider-commercial-group__heading small { color:var(--color-text-muted); font-size:.63rem; font-weight:500; }
    .provider-commercial-group .erp-form-grid { row-gap:.55rem; }
    @media(max-width:560px) { .provider-commercial-section { padding:.65rem; } .provider-commercial-group { padding:.6rem; } .provider-commercial-heading { align-items:flex-start; } .provider-commercial-type { margin-left:auto; } .provider-commercial-group__heading { align-items:flex-start; } }
    .provider-attention-panel { justify-content:space-between; gap:.8rem; padding:.7rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:var(--color-surface); }
    .provider-attention-panel > div:first-child { min-width:0; gap:.5rem; }
    .provider-attention-panel__icon { background:var(--color-warning-light); color:var(--color-warning-text); }
    .provider-attention-panel b { display:block; color:var(--color-text); font-size:.7rem; }
    .provider-attention-panel small { display:block; margin-top:.08rem; color:var(--color-text-muted); font-size:.63rem; }
    .provider-attention-panel .erp-field { width:min(100%,22rem); margin:0; }
    @media(max-width:760px) { .provider-material-grid { grid-template-columns:1fr; } .provider-wholesale-card { grid-template-columns:1fr 1fr; } .provider-wholesale-card__product { grid-column:1/-1; } }
    @media(max-width:560px) { .provider-operations-section { padding:.65rem; } .provider-operations-heading,.provider-frequency-heading,.provider-attention-panel { align-items:flex-start; flex-direction:column; } .provider-operations-counts { flex-wrap:wrap; } .provider-frequency-heading .smart-frequency-badge { white-space:normal; } .provider-wholesale-card { grid-template-columns:1fr; } .provider-wholesale-card__product { grid-column:auto; } .provider-frequency-cycle { grid-template-columns:1fr; } .provider-frequency-cycle__connector { padding-left:.16rem; transform:rotate(90deg); transform-origin:left center; } .provider-attention-panel .erp-field { width:100%; } }
    .provider-type-theme { --provider-accent:var(--color-primary); --provider-tint:var(--color-success-light); }
    .provider-type-theme[data-provider-type="B"] { --provider-accent:var(--color-info-card); --provider-tint:var(--color-info-light); }
    .provider-type-theme[data-provider-type="C"] { --provider-accent:var(--color-client-icon); --provider-tint:var(--color-warning-light); }
    .provider-type-theme[data-provider-type="D"] { --provider-accent:var(--color-accent-orange); --provider-tint:var(--color-warning-light); }
    .provider-type-theme[data-provider-type="F"] { --provider-accent:var(--color-danger); --provider-tint:var(--color-danger-light); }
    .provider-sheet-heading .provider-sheet-icon { background:var(--provider-accent); }
    .provider-heading-type { font-size:10px; padding:.22rem .5rem; border:1px solid color-mix(in srgb, var(--provider-accent) 32%, transparent); border-radius:999px; background:var(--provider-tint); color:var(--provider-accent); font-weight:750; }
    .provider-type-theme[data-provider-type="F"] .provider-heading-type { color:var(--color-danger-text); border-color:var(--color-danger-border); }
    :host ::ng-deep .provider-letter-dialog { width:min(96vw,850px) !important; }
    :host ::ng-deep .provider-letter-dialog .p-dialog-header { border-bottom:3px solid var(--color-primary); }
    :host ::ng-deep .provider-template-B .p-dialog-header { border-bottom-color:var(--color-info-card); }
    :host ::ng-deep .provider-template-C .p-dialog-header { border-bottom-color:var(--color-client-icon); }
    :host ::ng-deep .provider-template-D .p-dialog-header { border-bottom-color:var(--color-accent-orange); }
    :host ::ng-deep .provider-template-F .p-dialog-header { border-bottom-color:var(--color-danger); }
    .provider-readonly { max-width:816px; margin:auto; }
    .provider-pdf-frame { display:block; width:100%; height:68vh; min-height:300px; border:1px solid var(--color-border); border-radius:8px; background:var(--color-surface-secondary); }
    @media (max-width:600px) { .provider-pdf-frame { height:65dvh; min-height:240px; } }
    .provider-sheet-heading { display:flex; align-items:center; gap:.65rem; min-width:0; flex-wrap:wrap; }
    .provider-sheet-heading strong { display:block; color:var(--color-text-inverse); font-size:15px; font-weight:800; letter-spacing:.01em; line-height:1.25; }
    .provider-sheet-heading small { display:block; font-size:11px; font-weight:550; color:var(--color-text-inverse); opacity:.84; margin-top:.2rem; }
    .provider-sheet-icon, .provider-avatar { display:flex; align-items:center; justify-content:center; background:var(--color-primary); color:white; flex-shrink:0; }
    .provider-sheet-icon { width:32px; height:32px; border-radius:8px; }
    .provider-status { font-size:10px; border:1px solid var(--color-success-light); background:var(--color-success-light); color:var(--color-primary); border-radius:20px; padding:.15rem .5rem; }
    .provider-status-inactive { background:var(--color-danger-light); border-color:var(--color-danger-border); color:var(--color-danger-text); }
    .provider-identity-card { display:flex; gap:.8rem; align-items:center; border:1px solid var(--color-border); border-radius:10px; padding:1rem; margin-bottom:1rem; background:linear-gradient(110deg,var(--color-surface) 75%,var(--color-primary-light)); }
    .provider-avatar { width:50px; height:50px; border-radius:12px; font-size:20px; font-weight:750; }
    .provider-identity-text { flex:1; min-width:0; }
    .provider-identity-text h2 { font-size:18px; font-weight:750; margin:0 0 .3rem; color:var(--color-text); overflow-wrap:anywhere; }
    .provider-identity-text p { font-size:10px; color:var(--color-text-muted); margin:.4rem 0 0; overflow-wrap:anywhere; }
    .provider-type-badge { display:inline-block; background:var(--color-success-light); color:var(--color-primary); border:1px solid var(--color-success-light); border-radius:4px; font-size:10px; padding:.15rem .4rem; }
    .provider-readonly-label { font-size:10px; color:var(--color-text-muted); white-space:nowrap; }
    .provider-sheet-tabs { overflow-x:auto; border-radius:0 !important; padding:0 !important; gap:0 !important; }
    .provider-sheet-tabs button { border:0; border-radius:0; min-width:max-content; padding:.75rem; border-bottom:2px solid transparent; background:transparent !important; color:var(--color-text-muted) !important; }
    .provider-sheet-tabs button.btn-success { background:var(--color-surface) !important; color:var(--color-primary) !important; border-bottom-color:var(--color-primary); box-shadow:none; }
    .provider-information { display:flex; flex-direction:column; gap:.45rem; }
    .provider-information-section { --section-bg: var(--color-surface-secondary); --section-border: var(--color-border); --section-ink: var(--color-text); padding: .75rem; border: 1px solid var(--section-border); border-radius: 8px; background: var(--section-bg); }
    .provider-information-section[data-tone="emerald"] { --section-bg: var(--color-success-light); --section-border: var(--color-success-light); --section-ink: var(--color-primary); }
    .provider-information-section[data-tone="blue"] { --section-bg: var(--color-info-light); --section-border: var(--color-info-border); --section-ink: var(--color-info-text); }
    .provider-information-section[data-tone="amber"] { --section-bg: var(--color-warning-light); --section-border: var(--color-warning-border); --section-ink: var(--color-warning-text); }
    .provider-information-section[data-tone="violet"] { --section-bg: var(--color-accent-violet-light); --section-border: var(--color-border); --section-ink: var(--color-accent-violet-text); }
    .provider-information-section[data-tone="rose"] { --section-bg: var(--color-danger-light); --section-border: var(--color-danger-border); --section-ink: var(--color-danger-text); }
    .provider-information-section[data-tone="cyan"] { --section-bg: var(--color-accent-cyan-light); --section-border: var(--color-info-border); --section-ink: var(--color-accent-teal-text); }
    .provider-information-section { background:var(--color-surface); border-color:var(--color-border); box-shadow:0 1px 2px color-mix(in srgb, var(--color-text) 3%, transparent); overflow:hidden; }
    .provider-information-section h3 { margin: -.75rem -.75rem .75rem; padding:.75rem; border-bottom:1px solid var(--section-border); background:var(--section-bg); font-size: 11px; font-weight: 750; text-transform: uppercase; text-align:left; justify-content:flex-start; color: var(--section-ink); display: flex; align-items: center; gap: .4rem; }
    .provider-information-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .65rem .8rem; margin: 0; }
    .provider-information-grid dt { font-size: 11px; font-weight: 650; color: var(--color-text-muted); margin-bottom: .25rem; }
    .provider-information-grid dd { margin: 0; padding: .5rem .65rem; min-height: 34px; border: 1px solid var(--color-border); border-radius: 6px; background: var(--color-surface); color: var(--color-text); font-size: 11.5px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .information-full { grid-column: 1 / -1; }
    .provider-information-grid dd.information-empty, .information-empty { color: var(--color-text-muted); font-weight: 400; }
    .provider-information-record, .provider-information-map { padding: .65rem; border: 1px solid var(--section-border); border-radius: 7px; background: var(--color-surface); margin-top: .65rem; }
    .provider-information-record h4, .provider-information-map h4 { font-size: 11px; font-weight: 700; color: var(--section-ink); margin: 0 0 .55rem; }
    @media (max-width: 850px) { .provider-information { grid-template-columns:minmax(0,1fr); } }
    @media (max-width: 600px) { .provider-information-grid { grid-template-columns: minmax(0, 1fr); } .provider-identity-card { flex-wrap:wrap; padding:.75rem; } .provider-readonly-label { margin-left:auto; } .provider-identity-text h2 { font-size:15px; } }
    .provider-readonly .provider-identity-card { padding:1rem; margin-bottom:1rem; background:linear-gradient(115deg,var(--color-surface) 75%,var(--provider-tint)); gap:.8rem; border-color:var(--color-border); box-shadow:0 1px 3px color-mix(in srgb, var(--color-text) 2.5%, transparent); }
    .provider-readonly .provider-avatar { width:50px; height:50px; font-size:19px; background:var(--provider-accent); border-radius:12px; box-shadow:0 4px 8px color-mix(in srgb, var(--color-text) 7%, transparent); }
    .provider-readonly .provider-identity-text h2 { font-size:17px; margin:0 0 .25rem; }
    .provider-readonly .provider-type-badge { color:var(--provider-accent); background:white; border-color:var(--provider-accent); font-size:9px; }
    .provider-summary-metrics { display:flex; gap:.5rem; flex-shrink:0; }
    .provider-summary-metrics div { padding:.65rem; background:var(--color-surface-secondary); border:1px solid var(--color-border); border-radius:7px; min-width:85px; }
    .provider-summary-metrics small { display:block; font-size:8px; text-transform:uppercase; font-weight:700; color:var(--color-text-muted); margin-bottom:.25rem; }
    .provider-summary-metrics strong { font-size:11px; color:var(--color-text); }
    .provider-readonly .provider-information { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:1rem; align-items:start; }
    .provider-information-column { display:flex; flex-direction:column; gap:1rem; min-width:0; }
    .provider-readonly .provider-information-section { padding:1rem; border-radius:10px; box-shadow:0 1px 2px color-mix(in srgb, var(--color-text) 3%, transparent); }
    .provider-readonly .provider-information-section h3 { margin:-1rem -1rem 1rem; padding:.7rem 1rem; font-size:10px; background:var(--section-bg); border-color:var(--section-border); color:var(--section-ink); font-weight:800; letter-spacing:.025em; }
    .provider-section-number { display:inline-flex; justify-content:center; align-items:center; height:20px; width:20px; border-radius:5px; background:var(--section-bg); color:var(--section-ink); font-weight:750; flex-shrink:0; }
    .provider-readonly .provider-information-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:.65rem; }
    .provider-readonly .provider-information-grid > div { padding:.6rem; border:1px solid var(--color-border-subtle); background:var(--color-surface-secondary); border-radius:7px; min-width:0; }
    .provider-readonly .provider-information-grid dt { font-size:8px; text-transform:uppercase; font-weight:700; color:var(--color-text-muted); margin:0 0 .3rem; line-height:1.35; }
    .provider-readonly .provider-information-grid dd { padding:0; min-height:0; border:0; background:transparent; font-size:11px; font-weight:600; line-height:1.5; }
    .provider-readonly .information-chip-list { display:flex; flex-wrap:wrap; align-items:flex-start; gap:.3rem; }
    .provider-readonly .information-chip { display:inline-flex; max-width:100%; padding:.16rem .38rem; border:1px solid var(--color-border); border-radius:999px; font-size:9px; font-weight:650; line-height:1.35; white-space:normal; overflow-wrap:anywhere; }
    .provider-readonly .information-chip-category { color:var(--color-info-text); background:var(--color-info-light); border-color:var(--color-info-border); }
    .provider-readonly .information-chip-product { color:var(--color-accent-violet-text); background:var(--color-accent-violet-light); border-color:var(--color-border); }
    .provider-readonly .information-status-active { display:inline-flex; width:max-content; padding:.18rem .5rem; border:1px solid var(--color-success-border); border-radius:999px; color:var(--color-success-text); background:var(--color-success-light); font-size:9px; font-weight:750; }
    .provider-readonly .information-type-badge { color:var(--provider-accent); }
    .provider-readonly .information-full { grid-column:1 / -1; }
    .provider-readonly .provider-information-record { padding:.65rem; margin-top:.65rem; border-color:var(--color-border); }
    .provider-readonly .provider-information-record h4 { font-size:10px; margin-bottom:.5rem; }
    .provider-readonly .provider-information-map { padding:.6rem; margin-top:.75rem; background:var(--section-bg); }
    .provider-readonly .provider-information-map h4 { font-size:10px; }
    .provider-readonly .provider-information-map .location-map { height:270px; margin-top:.5rem; border-radius:7px; }
    @media(max-width:700px) { .provider-information-column { display:contents; } .provider-readonly .provider-information { grid-template-columns:minmax(0,1fr); } .provider-summary-metrics { width:100%; } .provider-summary-metrics div { flex:1; min-width:0; } .provider-readonly .provider-identity-card { flex-wrap:wrap; } }
    @media(max-width:400px) { .provider-readonly .provider-information-grid { grid-template-columns:minmax(0,1fr); } }
    :host ::ng-deep .provider-readonly .provider-fields button,
    :host ::ng-deep .provider-readonly .provider-fields .erp-error-msg { display: none; }
    :host ::ng-deep .provider-readonly .required::after { display: none; }
    :host ::ng-deep .type-a-provider-dialog { width: min(1400px, 96vw); }
    :host ::ng-deep .type-a-provider-dialog .p-dialog-content { max-height: 78vh; overflow-y: auto; padding: 1.25rem 1.75rem; }
    .type-a-profile { margin-top: 1.25rem; }
    .type-a-profile h6 { margin: 1.1rem 0 .7rem; padding: .7rem .9rem; border-radius: .55rem; background: linear-gradient(90deg, var(--color-info-light), var(--color-surface-secondary)); border-left: 4px solid var(--color-info); color: var(--color-info-text); font-size: .82rem; font-weight: 800; letter-spacing: .03em; }
    .type-a-profile h6::before { content: '✓ '; color: var(--color-primary); }
    .type-a-profile small.text-muted { display: block; padding: .7rem .85rem; border-radius: .45rem; background: var(--color-warning-light); color: var(--color-warning-text) !important; border: 1px solid var(--color-warning-border); }
    .type-a-profile hr { border-color: var(--color-border); margin: 1.15rem 0 .2rem; }
    .provider-profile { background:var(--color-surface-secondary); padding:.25rem; }
    .profile-note { background:var(--color-info-light); color:var(--color-info-text); padding:.7rem .9rem; border-radius:.4rem; margin-bottom:.7rem; font-size:.82rem; }
    .profile-steps { display:flex; gap:1rem; overflow:auto; white-space:nowrap; padding:.55rem; font-size:.73rem; color:var(--color-text-muted); border-bottom:1px solid var(--color-border); }
    .profile-card { background:var(--color-surface); border:1px solid var(--color-border); border-radius:.55rem; padding:1rem; margin:.85rem 0; }
    .profile-card:nth-of-type(1) { border-top:4px solid var(--color-info-card); } .profile-card:nth-of-type(2) { border-top:4px solid var(--color-accent-teal); } .profile-card:nth-of-type(3) { border-top:4px solid var(--color-accent-violet); } .profile-card:nth-of-type(4) { border-top:4px solid var(--color-primary); } .profile-card:nth-of-type(5) { border-top:4px solid var(--color-client-icon); } .profile-card:nth-of-type(6) { border-top:4px solid var(--color-accent-violet); } .profile-card:nth-of-type(7) { border-top:4px solid var(--color-accent-cyan); } .profile-card:nth-of-type(8) { border-top:4px solid var(--color-text-muted); }
    .profile-card h6 { display:flex; align-items:center; gap:.55rem; margin:0 0 .85rem; padding-bottom:.65rem; border-bottom:1px solid var(--color-border-subtle); color:var(--color-text); font-weight:800; }
    .profile-card h6 b { background:var(--color-info-card-light); color:var(--color-info-card); padding:.2rem .45rem; border-radius:.35rem; } .profile-card h6 small { margin-left:auto; color:var(--color-text-muted); font-weight:400; }
    .profile-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.75rem; } .profile-grid label,.wide { display:flex; flex-direction:column; gap:.3rem; font-size:.76rem; font-weight:700; color:var(--color-text-muted); } .wide{grid-column:1/-1;} @media(max-width:768px){.profile-grid{grid-template-columns:1fr;}.wide{grid-column:auto;}}
    .branch-management { background:linear-gradient(90deg,var(--color-accent-violet-light),var(--color-surface)); } .assigned-branches { display:flex; flex-wrap:wrap; gap:.45rem; margin-top:.85rem; } .assigned-branch { background:var(--color-sale-operation-light); color:var(--color-accent-violet-text); border:1px solid var(--color-border); border-radius:999px; padding:.3rem .65rem; font-size:.76rem; } .assigned-branch i { margin-right:.35rem; }
    .type-a-profile .row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .75rem; margin-left: 0; margin-right: 0; }
    .type-a-profile .row > [class*='col-'] { width: auto; max-width: none; padding-left: 0; padding-right: 0; }
    .type-a-profile .row:has(textarea) { grid-template-columns: 1fr; }
    @media (max-width: 768px) { :host ::ng-deep .type-a-provider-dialog { width: 98vw; } :host ::ng-deep .type-a-provider-dialog .p-dialog-content { max-height: 68vh; padding: 1rem; } }
     :host ::ng-deep .supplier-editor-dialog .p-dialog-header { background:var(--color-table-header); color:var(--color-table-header-text); padding:.85rem 1.1rem; } :host ::ng-deep .supplier-editor-dialog .p-dialog-header-icons button { color:var(--color-table-header-text); } :host ::ng-deep .supplier-editor-dialog .p-dialog-content { padding:0; background:var(--color-surface-secondary); max-height:72vh; overflow:auto; } :host ::ng-deep .supplier-editor-dialog .p-dialog-footer { padding:0; border:0; }
    .location-editor{border:1px solid var(--color-success-light);background:var(--color-surface);border-radius:.65rem;padding:.75rem}.location-toolbar{display:flex;align-items:center;gap:.5rem;margin-bottom:.7rem}.location-toolbar>div{flex:1}.location-toolbar b,.location-toolbar small{display:block;font-size:.72rem}.location-toolbar b{color:var(--color-primary)}.location-toolbar small{color:var(--color-text-muted);margin-top:.15rem}.location-map{width:100%;height:210px;border:1px solid var(--color-border);border-radius:.55rem;margin-top:.65rem}.location-map-empty{height:120px;border:1px dashed var(--color-text-muted);border-radius:.55rem;background:var(--color-surface-secondary);color:var(--color-text-muted);display:flex;align-items:center;justify-content:center;gap:.6rem;font-size:.75rem}.location-map-empty i{font-size:1.25rem;color:var(--color-primary)}
    :host ::ng-deep .provider-map-pin{background:transparent;border:0}:host ::ng-deep .provider-map-pin__body{position:relative;display:block;width:34px;height:42px}:host ::ng-deep .provider-map-pin__body i{font-size:2.55rem;color:var(--color-primary);filter:drop-shadow(0 3px 3px color-mix(in srgb, var(--color-text) 33%, transparent))}:host ::ng-deep .provider-map-pin__body b{position:absolute;left:0;top:7px;width:34px;text-align:center;color:var(--color-text-inverse);font-size:.61rem;line-height:1;font-weight:900}:host ::ng-deep .provider-map-pin--b i{color:var(--color-info-card)}:host ::ng-deep .provider-map-pin--c i{color:var(--color-client-icon)}:host ::ng-deep .provider-map-pin--d i{color:var(--color-accent-orange)}:host ::ng-deep .provider-map-pin--f i{color:var(--color-danger)}.google-map-search{border-top:1px solid var(--color-border);padding-top:.65rem}.location-map-help{display:flex;align-items:center;justify-content:space-between;gap:.65rem;flex-wrap:wrap;margin:.55rem 0 .15rem;color:var(--color-text-muted);font-size:.68rem}.location-map-help span{display:inline-flex;align-items:center;gap:.35rem}.location-map-help .pin-legend{border:1px solid var(--color-success-light);background:var(--color-success-light);color:var(--color-primary);border-radius:999px;padding:.22rem .5rem}.location-map-help .pin-legend i{color:var(--color-primary)}.location-map-help .pin-legend--b{border-color:var(--color-info-border);background:var(--color-info-light);color:var(--color-info-text)}.location-map-help .pin-legend--b i{color:var(--color-info-card)}.location-map-help .pin-legend--c{border-color:var(--color-warning-border);background:var(--color-warning-light);color:var(--color-warning-text)}.location-map-help .pin-legend--c i{color:var(--color-client-icon)}.location-map-help .pin-legend--d{border-color:var(--color-warning-border);background:var(--color-warning-light);color:var(--color-warning-text)}.location-map-help .pin-legend--d i{color:var(--color-accent-orange)}.location-map-help .pin-legend--f{border-color:var(--color-danger-border);background:var(--color-danger-light);color:var(--color-danger-text)}.location-map-help .pin-legend--f i{color:var(--color-danger)}.location-status{color:var(--color-primary)!important;font-weight:700}
    .supplier-header{display:flex;align-items:center;gap:.8rem;}.supplier-header>i{background:var(--color-primary);border:1px solid var(--color-primary);padding:.65rem;border-radius:.55rem;color:var(--color-action-primary-text)}.supplier-header b,.supplier-header small{display:block}.supplier-header b{font-size:.98rem}.supplier-header small{font-size:.72rem;color:var(--color-info-border);margin-top:.2rem}.supplier-header span{margin-left:auto;border:1px solid var(--color-primary);background:var(--color-primary);color:var(--color-action-primary-text);border-radius:999px;padding:.25rem .55rem;font-size:.68rem}.supplier-tabs{display:flex;background:var(--color-surface);border-bottom:1px solid var(--color-border);overflow:auto}.supplier-tabs button{border:0;border-bottom:2px solid transparent;background:var(--color-surface);padding:.85rem 1.05rem;color:var(--color-text-muted);font-size:.74rem;font-weight:700;white-space:nowrap}.supplier-tabs button.active{border-color:var(--color-primary);background:var(--color-success-light);color:var(--color-primary)}.supplier-tabs b{background:var(--color-primary);color:var(--color-action-primary-text);border-radius:999px;padding:.1rem .35rem;margin-left:.25rem}.supplier-body{padding:1.25rem;max-width:1450px;margin:auto}.supplier-notice,.branch-notice{border:1px solid var(--color-info-border);background:var(--color-info-light);color:var(--color-info-text);border-radius:.6rem;padding:.75rem 1rem;font-size:.75rem;margin-bottom:1rem}.branch-notice{background:var(--color-success-light);border-color:var(--color-success-light);color:var(--color-primary)}.supplier-card{background:var(--color-surface);border:1px solid var(--color-border);border-radius:.7rem;padding:1rem;margin-bottom:1rem}.supplier-card h6{font-size:.73rem;font-weight:800;color:var(--color-text);border-bottom:1px solid var(--color-surface-secondary);padding-bottom:.7rem;margin:0 0 .9rem}.supplier-card h6 b{background:var(--color-success-light);color:var(--color-primary);padding:.25rem .45rem;border-radius:.35rem;margin-right:.45rem}.supplier-card h6 small{float:right;color:var(--color-text-muted);font-weight:500}.supplier-card h6 .green{color:var(--color-primary)}.supplier-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem}.supplier-grid label{display:flex;flex-direction:column;gap:.3rem;font-size:.7rem;font-weight:700;color:var(--color-text)}.span-2{grid-column:span 2}.span-3{grid-column:1/-1}.compliance{display:grid;grid-template-columns:repeat(2,1fr);gap:.75rem}.compliance div{border:1px solid var(--color-border);background:var(--color-surface-secondary);padding:.75rem;border-radius:.5rem;position:relative}.compliance strong,.compliance span{display:block;font-size:.7rem}.compliance span{color:var(--color-text-muted);margin-top:.25rem}.compliance p-tag{position:absolute;right:.6rem;top:.6rem}.branch-layout{display:grid;grid-template-columns:290px 1fr;gap:1rem}.branch-layout aside>b{font-size:.72rem;color:var(--color-text);margin-bottom:.5rem;display:block}.branch-layout aside button{width:100%;border:1px solid var(--color-border);background:var(--color-surface);border-radius:.55rem;padding:.75rem;margin-bottom:.6rem;display:flex;gap:.55rem;text-align:left;font-size:.72rem;color:var(--color-text)}.branch-layout aside button.active{border-color:var(--color-primary);box-shadow:0 2px 6px color-mix(in srgb, var(--color-primary) 19%, transparent)}.branch-layout aside strong{background:var(--color-success-light);color:var(--color-primary);padding:.25rem;border-radius:.3rem}.branch-layout aside span{flex:1}.branch-layout aside small{display:block;color:var(--color-text-muted);margin-top:.2rem}.branch-layout aside button> :last-child{color:var(--color-primary)}.summary-banner{background:var(--color-table-header);color:var(--color-table-header-text);border-radius:.7rem;padding:1rem;display:flex;gap:.8rem;align-items:center}.summary-banner i{color:var(--color-success-light);font-size:1.3rem}.summary-banner b,.summary-banner small{display:block}.summary-banner small{color:var(--color-table-header-text);font-size:.72rem}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:.8rem;margin:1rem 0}.kpis div{background:var(--color-surface);border:1px solid var(--color-border);border-radius:.65rem;padding:.9rem}.kpis small,.kpis span{display:block;font-size:.68rem;color:var(--color-text-muted)}.kpis b{display:block;font-size:1.35rem;color:var(--color-primary);margin:.35rem 0}.supplier-card table{width:100%;border-collapse:collapse;font-size:.73rem}.supplier-card th,.supplier-card td{padding:.7rem;border-bottom:1px solid var(--color-border);text-align:left}.supplier-card th{color:var(--color-text-muted);font-size:.65rem}.supplier-footer{background:var(--color-surface);border-top:1px solid var(--color-border);padding:.7rem 1rem;display:flex;justify-content:space-between;align-items:center;font-size:.7rem;color:var(--color-text-muted)}.supplier-footer div{display:flex;gap:.5rem}@media(max-width:800px){.supplier-grid,.kpis,.compliance,.branch-layout{grid-template-columns:1fr}.span-2,.span-3{grid-column:auto}.supplier-header span{display:none}.supplier-footer{flex-direction:column;align-items:stretch}.supplier-footer div{justify-content:flex-end}}
    .provider-readonly .provider-information-section h3 { background:var(--section-bg); border-color:var(--section-border); color:var(--section-ink); }
    .provider-section-number { background:var(--section-bg); color:var(--section-ink); }
    .provider-readonly .information-chip-category { background:var(--color-success-light); border-color:var(--color-success-border); color:var(--color-success-text); }
    .provider-readonly .information-chip-product { background:var(--color-primary-light); border-color:var(--color-success-border); color:var(--color-success-text); }
    .profile-card:nth-of-type(n) { border-top-color:var(--color-success-border); }
    .profile-card h6 b { background:var(--color-success-light); color:var(--color-success-text); }
    .type-a-profile h6 { background:var(--color-primary-light); border-left-color:var(--color-primary); color:var(--color-success-text); }
    .profile-note,.branch-management { background:var(--color-primary-light); color:var(--color-success-text); }
    .assigned-branch { background:var(--color-success-light); border-color:var(--color-success-border); color:var(--color-success-text); }
    .supplier-editor-dialog .p-dialog-header { background:var(--color-success-text); }
    :host ::ng-deep .supplier-editor-dialog .p-dialog-header { background:var(--color-success-text); }
    :host ::ng-deep [class*="provider-template-"] .p-dialog-header { border-bottom-color:var(--color-success-border); }
    .supplier-header>i { background:var(--color-primary-light); border-color:var(--color-success-border); color:var(--color-success-text); }
    .supplier-header small { color:var(--color-text-muted); }
    .supplier-header span,.supplier-tabs b { background:var(--color-primary-light); border-color:var(--color-success-border); color:var(--color-success-text); }
    .supplier-tabs button.active { background:var(--color-primary-light); color:var(--color-success-text); }
    .supplier-notice { background:var(--color-primary-light); border-color:var(--color-success-border); color:var(--color-success-text); }
    :host ::ng-deep .provider-map-pin--b i,
    :host ::ng-deep .provider-map-pin--c i,
    :host ::ng-deep .provider-map-pin--d i,
    :host ::ng-deep .provider-map-pin--f i { color:var(--color-primary); }
    .location-map-help .pin-legend--b,.location-map-help .pin-legend--c,
    .location-map-help .pin-legend--d,
    .location-map-help .pin-legend--f { border-color:var(--color-success-border); background:var(--color-success-light); color:var(--color-success-text); }
    .location-map-help .pin-legend--b i,.location-map-help .pin-legend--c i,
    .location-map-help .pin-legend--d i,
    .location-map-help .pin-legend--f i { color:var(--color-primary); }
  `]
})

export class ModalProviderComponent implements OnInit, OnDestroy {
  readonly decimalFormat = inject(DecimalFormatService);
  validatorsService = inject( ValidatorsService );
  providersService  = inject( ProvidersService );
  private inputsService = inject(InputsService);
  categoriesService = inject( CategoriesService );
  productsService = inject(ProductsService);
  sucursalesService = inject(SucursalesService);
  bankService       = inject(BankService);
  fb                = inject( FormBuilder );
  loading           = signal(false);
  serverErrors = signal<Record<string, string[]>>({});
  availableProviders = signal<any[]>([]);
  selectedCompanyProviders = signal<any[]>([]);
  companySites = signal<ProviderSiteProfile[]>([]);
  creatingBranch = signal(false);
  activeTab = signal<'company' | 'branches' | 'summary'>('company');
  selectedBranchId = signal<number | null>(null);
  readonly productContext = ProductAccessContext.Purchases;
  isEditSub$!: Subscription;
  isReloadSub$!: Subscription;
  private identityChecksSub = new Subscription();
  identityChecks = signal<Record<IdentityField, IdentityCheckState>>({
    full_names: { status: 'idle', message: '' },
    number_document: { status: 'idle', message: '' },
    cellphone: { status: 'idle', message: '' },
    corporate_cellphone: { status: 'idle', message: '' },
  });
  private originalFullNameForDuplicateCheck: string | null = null;
  private originalCellphoneForDuplicateCheck: string | null = null;
  types = signal<{name:string, code:string, id:string}[]>([]);
  categories = signal<{name:string,code:string}[]>([]);
  rawProducts = signal<{id: number, name:string,code:string,id_category: number, categoryName:string}[]>([]);
  productsLoaded = signal(false);
  products = signal<{name:string,code:string,categoryName:string}[]>([]);
  sectors = signal<{name:string,code:string}[]>([]);
  departments = BOLIVIA_DEPARTMENTS.map(item => ({ name: item.name, code: item.name }));
  commercialUsers = signal<{ id: number; full_names: string; role?: string }[]>([]);
  locating = signal(false);
  importingLocation = signal(false);
  locationStatus = signal('');
  banks = signal<Bank[]>([]);
  availableSucursales = signal<Array<{ id: number; name: string; city?: string }>>([]);
  @ViewChild('locationMap') locationMap?: ElementRef<HTMLDivElement>;
  private map?: L.Map;
  private locationMarker?: L.Marker;
  private mapDrafts: Partial<Record<'company' | 'branches', MapDraft>> = {};
  private frequencyRequest?: Subscription;
  materialFrequencySuggestions = signal<Partial<Record<number, MaterialFrequencySuggestion>>>({});
  storedCertificate = signal('');
  registeredDocuments = signal<{ document_type: string; original_name: string }[]>([]);
  registeredCommercialUser = signal('');
  frequencies = signal(PROVIDER_FREQUENCIES.map(option => ({ name: option.label, code: option.value })));
  frequencyMode = signal<'automatic'>('automatic');
  frequencyAnalysis = signal<{
    has_sufficient_history: boolean;
    window_days?: number;
    total_deliveries: number;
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
  } | null>(null);
  loadingFrequency = signal(false);

  // Historial compras
  providerPurchases = signal<ProviderPurchaseHistoryInput[]>([]);
  loadingPurchases = signal(false);
  totalPurchasesAmount = signal(0);
  totalPurchasesCount = signal(0);
  lastPurchaseDate = signal<string | null>(null);
  purchaseHistoryPage = signal(1);
  purchaseHistoryPageSize = 25;
  purchaseHistoryError = signal('');
  purchaseSummary = signal({ purchased_kg: 0, paid_amount: 0, pending_amount: 0, active_sites: 0 });
  purchaseSites = signal<Array<{ id: number; name?: string; site_role?: string }>>([]);
  selectedPurchaseSite = signal<number | null>(null);
  exportingProfile = signal(false);
  entityTypes = PROVIDER_ENTITY_TYPES;
  serviceModes = PROVIDER_SERVICE_MODES;
  originChannels = PROVIDER_ORIGIN_CHANNELS;
  relationshipStatuses = PROVIDER_RELATIONSHIP_STATUSES;
  negotiationConditions = PROVIDER_NEGOTIATION_CONDITIONS;
  accountTypes = PROVIDER_ACCOUNT_TYPES;
  currencies = PROVIDER_CURRENCIES;
  operationalTypes = PROVIDER_OPERATIONAL_TYPES;
  wholesaleFrequencies = PROVIDER_FREQUENCIES.filter(option => option.value !== 'ANNUAL');
  wholesaleOriginChannels = this.originChannels;
  wholesaleRelationshipStatuses = [
    { label: 'En gestión', value: 'IN_PROGRESS' }, { label: 'Activo', value: 'ACTIVE' },
    { label: 'Sin movimiento', value: 'DORMANT' }, { label: 'Recuperación', value: 'TO_RECOVER' },
    { label: 'Perdido', value: 'LOST' },
  ];
  contactPriorities = [
    { label: 'Alta', value: 'HIGH' },
    { label: 'Media', value: 'MEDIUM' },
    { label: 'Baja', value: 'LOW' },
  ];
  logisticsConditions = [
    { label: 'Entrega proveedor', value: 'SUPPLIER_DELIVERY' }, { label: 'Recojo Recumet', value: 'RECUMET_PICKUP' },
    { label: 'Según volumen', value: 'BY_VOLUME' }, { label: 'A coordinar', value: 'TO_COORDINATE' },
  ];
  negotiationModes = [
    { label: 'Directa', value: 'DIRECT' }, { label: 'Requiere negociación', value: 'NEGOTIATION_REQUIRED' },
    { label: 'Cotización previa', value: 'PRIOR_QUOTATION' },
  ];
  priceLevels = [
    { label: 'Precio minorista', value: 'LIST_PRICE' },
    { label: 'Ajuste autorizado', value: 'AUTHORIZED_SPECIAL_PRICE' },
  ];
  documentFiles = signal<Partial<Record<'CERTIFICATE' | 'TRACEABILITY_REPORT', File>>>({});
  branchOptions = [
    { name: 'No', code: false },
    { name: 'Sí', code: true },
  ];
  providerForm: FormGroup = this.fb.group({
    id: [''],
    site_name: [''],
    company_id: [null],
    full_names: [ '', [Validators.required, Validators.minLength(2),Validators.maxLength(174)]],
    id_sector: [''],
    number_document: [null, [Validators.maxLength(50)]],
    cellphone: [ null, [Validators.min(60000000),Validators.max(79999999),Validators.pattern(/^[67]\d{7}$/)]],
    direction: [ null, [Validators.maxLength(254)]],
    id_type_provider: ['', [Validators.required]],
    mayorista: [ false, []],
    name_contact: [ null, [Validators.maxLength(174)]],
    cellphone_contact: [ null, [Validators.min(60000000),Validators.max(79999999),Validators.pattern(/^[67]\d{7}$/)]],
    id_category: [ ''],
    id_categories: [[]],
    id_sucursal: [ null],
    enabled_sucursal_ids: [[]],
    companyContacts:[ '', [Validators.maxLength(254)]],
    commercial_name: ['', [Validators.maxLength(174)]],
    corporate_phone: ['', [Validators.maxLength(60)]], corporate_cellphone: ['', [Validators.maxLength(30)]],
    corporate_email: ['', [Validators.email]], website: ['', [Validators.pattern(/^https?:\/\/.+/i)]],
    entity_type: ['PRIVATE', []],
    id_commercial_user: [null],
    has_branches: [false],
    operating_departments: [[]],
    provider_ids: [[]],
    service_mode: ['BOTH', []],
    origin_channel: ['DIRECT_CONTACT', []],
    relationship_status: ['ACTIVE', []],
    negotiation_condition: ['', []],
    commercial_observations: ['', [Validators.maxLength(2000)]],
    contact_priority: ['MEDIUM'],
    contact_observations: ['', [Validators.maxLength(2000)]],
    usual_service_mode: [null], logistics_condition: ['RECUMET_PICKUP'], negotiation_mode: [null], price_policy: ['LIST_PRICE'],
    habitual_price_adjustment: ['', Validators.maxLength(500)],
    commercialized_materials: ['', Validators.maxLength(1000)],
    contact_frequency: ['MONTHLY'],
    wholesale_materials: this.fb.array([]),
    requires_certificate: [false, []],
    requires_traceability_report: [false, []],
    general_observations: ['', [Validators.maxLength(2000)]],
    department: [''], city: ['', [Validators.maxLength(120)]], zone: ['', [Validators.maxLength(120)]], latitude: [null], longitude: [null], geolocation_text: [''], google_maps_url: [''], contact_email: [''],
    id_bank: [''], account_holder: [''], account_number: [''], account_type: [''], currency: ['BOB'],
    frequency:[ 'UNDETERMINED', [Validators.maxLength(254)]],
    frequency_mode: ['automatic'],
    workAreaOrPositionOrUnit: ['', [Validators.maxLength(254)]],
    contacts: this.fb.array([]),
    material_ids: [[]],
    operational_type: ['RAW_MATERIAL'],
    bankAccounts: this.fb.array([]),
    status: [true]
  });

  formP = {
    full_names: { label: '', view: true },
    id_sector: { label: '', view: true },
    number_document: { label: '', view: true },
    cellphone: { label: '', view: true },
    direction: { label: '', view: true },
    mayorista: { label: '', view: true },
    name_contact: { label: '', view: true },
    cellphone_contact: { label: '', view: true },
    id_category: { label: '', view: false },
    status: { label: '', view: true },
    companyContacts: { label: '', view: false},
    frequency: { label: '', view: true},
    workAreaOrPositionOrUnit: { label: '', view: false},
  };
  ngOnInit(): void {
    this.setupIdentityDuplicateChecks();
    this.getAllCategories();
    this.getAllProducts();
    this.getAllSectors();
    this.getAllTypes();
    this.loadBanks();
    this.loadCommercialUsers();
    if (!this.providersService.isInfo) this.ensureCollectionRows();
    this.loadAvailableProviders(0);
    this.loadDefaultBranchCity();
    this.loadSucursalOptions();
    this.isEditSub$ = this.providersService.editSubs.subscribe(resp => {
      this.loadAvailableProviders(resp.id);
      this.providersService.getCommercialDetails(resp.id).subscribe({
        next: ({ provider }) => {
          if (provider) {
            this.loadProviderForm(provider);
            if (provider.company?.id) this.loadCompanySites(provider.company.id, provider.id); else this.restoreRegistrationDraft();
          }
        },
        error: error => {
          this.restoreRegistrationDraft();
          const message = error?.error?.errors?.[0]?.msg || error?.error?.message || 'No se pudieron cargar los datos comerciales del proveedor.';
          Swal.fire({ icon: 'error', title: 'Error al cargar la edición', text: message });
        }
      });
    });
    this.isReloadSub$ = this.providersService.reloadCategoriesSectors$
                            .subscribe(resp=>{
                                this.providerForm.patchValue({id_sector: ''});
                                this.getAllSectors()
                            });
  }

  get contactRows(): FormArray { return this.providerForm.get('contacts') as FormArray; }
  get bankAccountRows(): FormArray { return this.providerForm.get('bankAccounts') as FormArray; }

  addContact(contact: Partial<ProviderContactProfile> = {}) {
    this.contactRows.push(this.fb.group({
      id: [contact.id || null],
      full_name: [contact.full_name || '', [Validators.required, Validators.maxLength(174)]],
      position_area: [contact.position_area || '', [Validators.maxLength(254)]],
      cellphone: [contact.cellphone || '', [...(this.supportsBranches() ? [Validators.required] : []), Validators.pattern(/^[67]\d{7}$/)]],
      email: [contact.email || '', Validators.email],
      department: [contact.department || null], comments: [contact.comments || '', Validators.maxLength(500)],
      is_main_contact: [contact.is_main_contact ?? this.contactRows.length === 0],
      status: [contact.status !== false],
    }));
  }

  removeContact(index: number) {
    if (this.contactRows.length === 1) return;
    const wasMain = this.contactRows.at(index).get('is_main_contact')?.value;
    this.contactRows.removeAt(index);
    if (wasMain && this.contactRows.length) this.setMainContact(0);
  }

  setMainContact(index: number) {
    this.contactRows.controls.forEach((control, current) => control.get('is_main_contact')?.setValue(current === index));
  }

  addBankAccount(account: Record<string, unknown> = {}) {
    this.bankAccountRows.push(this.fb.group({
      id: [account['id'] || null], id_bank: [account['id_bank'] || null, Validators.required],
      account_holder: [account['account_holder'] || '', Validators.required],
      account_number: [account['account_number'] || '', Validators.required],
      account_type: [account['account_type'] || 'CAJA_AHORRO', Validators.required],
      currency: [account['currency'] || 'BOB', Validators.required],
      is_main: [account['is_main'] ?? this.bankAccountRows.length === 0], status: [account['status'] !== false],
    }));
  }

  removeBankAccount(index: number) {
    const wasMain = this.bankAccountRows.at(index).get('is_main')?.value;
    this.bankAccountRows.removeAt(index);
    if (wasMain && this.bankAccountRows.length) this.setMainBankAccount(0);
  }

  setMainBankAccount(index: number) {
    this.bankAccountRows.controls.forEach((control, current) => control.get('is_main')?.setValue(current === index));
  }

  private ensureCollectionRows() {
    if (!this.contactRows.length) this.addContact();
  }

  private loadBanks() {
    this.bankService.getAllAndSearch(1, 1000, true).subscribe({
      next: response => this.banks.set(response.banks.data),
      error: () => this.banks.set([]),
    });
  }

  private setupIdentityDuplicateChecks() {
    const fields: IdentityField[] = ['full_names', 'number_document', 'cellphone', 'corporate_cellphone'];
    for (const field of fields) {
      const control = this.providerForm.get(field);
      if (!control) continue;
      this.identityChecksSub.add(control.valueChanges.pipe(
        startWith(control.value),
        map(value => field === 'number_document' ? String(value ?? '').trim()
          : field === 'full_names' ? String(value ?? '').trim().toUpperCase().replace(/[^\p{L}\p{N}]/gu, '')
          : this.normalizeCellphoneForDuplicate(value)),
        switchMap(value => {
          if (field === 'full_names'
            && this.providersService.isEdit
            && this.originalFullNameForDuplicateCheck !== null
            && value === this.originalFullNameForDuplicateCheck) {
            this.setIdentityCheckState(field, 'available', 'Nombre actual del proveedor.');
            return of({ match: null, hardDuplicate: false, failed: false });
          }
          if (field === 'cellphone'
            && this.providersService.isEdit
            && this.originalCellphoneForDuplicateCheck !== null
            && value === this.originalCellphoneForDuplicateCheck) {
            this.setIdentityCheckState(field, 'available', 'Número celular actual del proveedor.');
            return of({ match: null, hardDuplicate: false, failed: false });
          }
          const shouldCheck = field === 'full_names' ? value.length >= 2
            : field === 'number_document' ? value.length > 0 && value.length <= 50
            : /^[67]\d{7}$/.test(value);
          this.setIdentityCheckState(field, shouldCheck ? 'checking' : 'idle', '');
          if (!shouldCheck) return of({ match: null, hardDuplicate: false, failed: false });
          const providerId = Number(this.providerForm.get('id')?.value) || undefined;
          const companyId = Number(this.providerForm.get('company_id')?.value) || undefined;
          const document = field === 'number_document' ? value : String(this.providerForm.get('number_document')?.value || '').trim() || undefined;
          const cellphone = field === 'cellphone' || field === 'corporate_cellphone'
            ? value
            : this.normalizeCellphoneForDuplicate(this.providerForm.get('cellphone')?.value || this.providerForm.get('corporate_cellphone')?.value) || undefined;
          const fullNames = field === 'full_names' ? String(this.providerForm.get('full_names')?.value || '').trim() : undefined;
          const commercialName = field === 'full_names' ? String(this.providerForm.get('commercial_name')?.value || '').trim() || undefined : undefined;
          return timer(350).pipe(
            switchMap(() => this.providersService.checkDuplicate(document, cellphone, providerId, companyId, fullNames, commercialName)),
            map(response => ({
              match: response.matches?.[field === 'full_names' ? 'full_names' : field === 'number_document' ? 'number_document' : 'cellphone'] || null,
              hardDuplicate: field === 'full_names'
                ? Boolean(response.matches?.full_names && response.matches.full_names['match_quality'] !== 'APPROXIMATE')
                : Boolean(response.matches?.[field === 'number_document' ? 'number_document' : 'cellphone']),
              failed: false,
            })),
            catchError(() => of({ match: null, hardDuplicate: false, failed: true })),
          );
        }),
      ).subscribe(({ match, hardDuplicate, failed }) => {
        if (failed) {
          this.setIdentityCheckState(field, 'error', 'No se pudo verificar este dato. Reintente antes de guardar.');
          return;
        }
        if (match) {
          const matchedIdentity = match as { full_names?: string; commercial_name?: string; match_quality?: string };
          if (field === 'full_names' && !hardDuplicate) {
            const prefix = matchedIdentity.match_quality === 'APPROXIMATE' ? 'El nombre se parece al de ' : 'El nombre coincide con ';
            this.setIdentityCheckState(field, 'possible', `${prefix}${matchedIdentity.full_names || matchedIdentity.commercial_name || 'otra ficha'}. Confirme que no sea la misma persona o empresa.`);
            return;
          }
          if (field === 'full_names' && matchedIdentity.match_quality === 'APPROXIMATE') {
            this.setIdentityCheckState(field, 'duplicate', `El nombre se parece al de ${matchedIdentity.full_names || matchedIdentity.commercial_name || 'otra ficha'}. Revise si el proveedor ya está registrado.`);
            return;
          }
          const label = field === 'full_names' ? 'nombre o razón social' : field === 'number_document' ? 'CI/NIT' : 'celular';
          this.setIdentityCheckState(field, 'duplicate', `Este ${label} ya está asociado a ${matchedIdentity.full_names || matchedIdentity.commercial_name || 'otra ficha'}.`);
          return;
        }
        const value = field === 'number_document' ? control.value : field === 'full_names' ? String(control.value ?? '').trim() : this.normalizeCellphoneForDuplicate(control.value);
        const shouldCheck = field === 'full_names' ? String(value ?? '').replace(/[^\p{L}\p{N}]/gu, '').length >= 2
          : field === 'number_document' ? String(value ?? '').trim().length > 0 : /^[67]\d{7}$/.test(String(value ?? ''));
        this.setIdentityCheckState(field, shouldCheck ? 'available' : 'idle', shouldCheck ? 'Sin coincidencias.' : '');
        if (field !== 'full_names' && this.identityChecks().full_names.status === 'duplicate') {
          const nameControl = this.providerForm.get('full_names');
          if (nameControl) nameControl.setValue(nameControl.value);
        }
      }));
    }
  }

  private setIdentityCheckState(field: IdentityField, status: IdentityCheckStatus, message: string) {
    const control = this.providerForm.get(field);
    if (control) {
      const errors = { ...(control.errors || {}) };
      delete errors['duplicate'];
      delete errors['identityCheck'];
      if (status === 'duplicate') errors['duplicate'] = true;
      if (status === 'error') errors['identityCheck'] = true;
      control.setErrors(Object.keys(errors).length ? errors : null);
    }
    this.identityChecks.update(current => ({ ...current, [field]: { status, message } }));
  }

  identityFieldState(field: IdentityField): IdentityCheckState {
    return this.identityChecks()[field];
  }

  private normalizeCellphoneForDuplicate(value: unknown): string {
    const digits = String(value ?? '').replace(/\D/g, '');
    return digits.length === 11 && digits.startsWith('591') ? digits.slice(3) : digits;
  }

  recheckIdentityField(field: IdentityField) {
    const control = this.providerForm.get(field);
    if (control) control.setValue(control.value);
  }

  private loadCollections(provider: any) {
    this.contactRows.clear();
    (provider.contacts || []).forEach((contact: ProviderContactProfile) => this.addContact(contact));
    if (!this.contactRows.length && provider.name_contact) {
      this.addContact({ full_name: provider.name_contact, position_area: provider.workAreaOrPositionOrUnit || '', cellphone: String(provider.cellphone_contact || ''), is_main_contact: true });
    }
    if (!this.providersService.isInfo) this.ensureCollectionRows();
    this.bankAccountRows.clear();
    (provider.bankAccounts || []).forEach((account: Record<string, unknown>) => this.addBankAccount(account));
    const materialIds = (provider.materials || []).filter((item: any) => item.status !== false && item.id_product).map((item: any) => Number(item.id_product));
    this.providerForm.patchValue({
      material_ids: materialIds,
    });
    this.wholesaleMaterialRows.clear();
    (provider.materials || []).filter((item: any) => item.status !== false && item.id_product)
      .forEach((item: any) => this.addWholesaleMaterial(item));
    const all = this.rawProducts();
    const categoriesFromMaterials = new Set<string>();
    (provider.materials || []).filter((item: any) => item.status !== false && item.id_category)
      .forEach((item: any) => categoriesFromMaterials.add(String(item.id_category)));
    materialIds.forEach((id: number) => {
      const prod = all.find(p => p.id === id);
      if (prod && prod.id_category) categoriesFromMaterials.add(String(prod.id_category));
    });
    if (provider.id_category) categoriesFromMaterials.add(String(provider.id_category));
    const catArray = Array.from(categoriesFromMaterials);
    if (catArray.length) {
      this.providerForm.patchValue({ id_categories: catArray });
      this.filterProductsByCategories(catArray);
    }
    if (!this.supportsMultipleContacts()) this.contactRows.disable({ emitEvent: false });
  }

  private loadCompanySites(companyId: number, selectedProviderId?: number) {
    this.providersService.getCommercialCompany(companyId).subscribe(({ company }) => {
      this.registeredDocuments.set(company.documents || []);
      const sites = company.operatingProviders || [];
      this.companySites.set(sites);
      this.purchaseSites.set(sites.filter(site => site.status !== false).map(site => ({ id: Number(site.id), name: site.full_names, site_role: site.site_role })));
      const selected = sites.find(site => site.id === selectedProviderId) || sites[0];
      if (selected) this.selectCompanySite(selected);
    });
  }

  selectCompanySite(site: ProviderSiteProfile) {
    delete this.mapDrafts.branches;
    this.creatingBranch.set(false);
    this.selectedBranchId.set(site.id || null);
    this.originalCellphoneForDuplicateCheck = this.normalizeCellphoneForDuplicate(site.cellphone) || null;
    const location = site.location;
    const siteType = this.types().find(type => String(type.id) === String(site.id_type_provider || ''));
    this.providerForm.patchValue({
      id: site.id || null, site_name: site.full_names, number_document: site.number_document ?? this.providerForm.get('number_document')?.value,
      id_type_provider: siteType || this.providerForm.get('id_type_provider')?.value,
      cellphone: site.cellphone || null, frequency: site.frequency || 'UNDETERMINED',
      frequency_mode: site.frequency_mode || 'automatic', service_mode: site.service_mode, status: site.status,
      id_sucursal: (site as ProviderSiteProfile & { id_sucursal?: number }).id_sucursal || this.validatorsService.id_sucursal(),
      enabled_sucursal_ids: (site as ProviderSiteProfile & { enabled_sucursal_ids?: number[] }).enabled_sucursal_ids || [Number((site as ProviderSiteProfile & { id_sucursal?: number }).id_sucursal || this.validatorsService.id_sucursal())].filter(Boolean),
      department: location?.department || '', city: location?.city || '',
      zone: location?.zone || '', direction: location?.address || '', latitude: location?.latitude || null,
      longitude: location?.longitude || null, geolocation_text: location?.geolocation_text || '', google_maps_url: location?.google_maps_url || '',
      material_ids: site.materials.filter(item => item.id_product).map(item => Number(item.id_product)),
    });
    this.changeLabelAndForm();
    this.loadCollections(site);
    this.refreshMap('stored');
    this.fetchFrequencyAnalysis();
    this.restoreRegistrationDraft();
    if (this.providersService.isInfo) this.providerForm.disable({ emitEvent: false });
  }

  startNewBranch() {
    delete this.mapDrafts.branches;
    this.creatingBranch.set(true);
    this.selectedBranchId.set(null);
    this.originalCellphoneForDuplicateCheck = null;
    this.providerForm.patchValue({
      id: null, site_name: '', cellphone: null, frequency: 'UNDETERMINED', service_mode: 'BOTH', status: true,
      id_sucursal: this.validatorsService.id_sucursal(), department: '', city: '', zone: '', direction: '',
      latitude: null, longitude: null, geolocation_text: '', google_maps_url: '', material_ids: [],
      name_contact: '', workAreaOrPositionOrUnit: '', cellphone_contact: '', contact_email: '',
    });
    this.contactRows.clear(); this.bankAccountRows.clear();
    this.locationMarker?.remove(); this.locationMarker = undefined;
    this.loadDefaultBranchCity(); this.restoreRegistrationDraft();
  }

  saveBranch() {
    if (this.providersService.isInfo) return;
    const companyId = Number(this.providerForm.get('company_id')?.value);
    const providerType = this.providerForm.get('id_type_provider')?.value;
    if (!companyId) {
      Swal.fire({ icon: 'warning', title: 'Guarde primero la empresa matriz' });
      return;
    }
    if (!this.validateBeforeSave()) return;
    const draftKey = this.registrationDraftKey();
    const site = this.buildSiteProfile(providerType, this.creatingBranch() ? 'BRANCH' : this.currentSiteRole());
    this.loading.set(true);
    const request$: Observable<unknown> = this.creatingBranch()
      ? this.providersService.createCommercialSite(companyId, site)
      : this.providersService.updateCommercialSite(companyId, Number(this.selectedBranchId()), site);
    request$.subscribe({
      next: () => {
        this.removeRegistrationDraft(draftKey);
        this.loadCompanySites(companyId, this.creatingBranch() ? undefined : Number(this.selectedBranchId()));
        this.creatingBranch.set(false);
        Swal.fire({ icon: 'success', title: 'Sede guardada', timer: 1500, showConfirmButton: false });
      },
      error: (error: { error?: { errors?: Array<{ msg?: string }> } }) => this.handleSaveError(error),
      complete: () => this.loading.set(false),
    });
  }

  private currentSiteRole(): 'HEADQUARTERS' | 'BRANCH' {
    return this.companySites().find(site => site.id === this.selectedBranchId())?.site_role || 'BRANCH';
  }

  private loadProviderForm(resp: any) {
    if (!resp) return;
    this.originalFullNameForDuplicateCheck = String(resp.company?.full_names || resp.full_names || '')
      .trim().toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
    this.originalCellphoneForDuplicateCheck = this.normalizeCellphoneForDuplicate(resp.cellphone) || null;
    this.mapDrafts = {};
    this.storedCertificate.set(resp.certificate_file_name || '');
    const companyProviders = resp.company?.operatingProviders || [];
    const corporate = resp.company || resp;
    this.registeredDocuments.set(corporate.documents || []);
    this.registeredCommercialUser.set(corporate.commercialUser?.full_names || resp.commercialUser?.full_names || '');
    const assignedCommercialUser = corporate.commercialUser || resp.commercialUser;
    if (assignedCommercialUser?.id && assignedCommercialUser?.full_names) {
      this.commercialUsers.update(users => users.some(user => Number(user.id) === Number(assignedCommercialUser.id))
        ? users
        : [...users, { id: Number(assignedCommercialUser.id), full_names: assignedCommercialUser.full_names, role: assignedCommercialUser.role }]);
    }
    const rawTypeId = resp.type?.id ?? resp.id_type_provider?.id ?? resp.id_type_provider;
    const savedTypeId = String(rawTypeId ?? '');
    const selectedProviderType = this.types().find(type => type.id === savedTypeId || (resp.type?.code && type.code === resp.type.code))
      || (resp.type ? { name: String(resp.type.name || ''), id: savedTypeId, code: String(resp.type.code || '') } : null)
      || (savedTypeId ? { name: '', id: savedTypeId, code: '' } : null);
    const typeCode = selectedProviderType?.code || '';
    this.updateFormLabels(typeCode);

    const providerBranches = (resp.branches || []).filter((item: any) => item.status !== false);
    const mainBranch = providerBranches.find((item: any) => item.is_main) || providerBranches[0] || {};
    const departmentVal = mainBranch.department || resp.department || '';
    const zoneVal = mainBranch.zone || resp.zone || '';
    const directionVal = mainBranch.address || resp.direction || '';
    const latVal = mainBranch.latitude !== undefined && mainBranch.latitude !== null ? mainBranch.latitude : (resp.latitude ?? null);
    const lngVal = mainBranch.longitude !== undefined && mainBranch.longitude !== null ? mainBranch.longitude : (resp.longitude ?? null);
    const geoText = mainBranch.geolocation_text || resp.geolocation_text || '';
    const gMapsUrl = mainBranch.google_maps_url || resp.google_maps_url || '';

    const mainBank = (resp.bankAccounts || []).find((item: any) => item.is_main) || {};
    const providerContacts = (resp.contacts || []).filter((item: any) => item.status !== false);
    const mainContact = providerContacts.find((item: any) => item.is_main_contact) || providerContacts[0] || {};

    this.providerForm.patchValue({
      id: resp.id,
      site_name: resp.full_names || '',
      company_id: resp.company?.id || null,
      id_sucursal: resp.id_sucursal || this.validatorsService.id_sucursal(),
      full_names: corporate.full_names || resp.full_names || '',
      id_sector: resp.sector?.id?.toString() || resp.id_sector?.toString() || '',
      number_document: corporate.number_document || resp.number_document || null,
      cellphone: resp.cellphone || null,
      direction: directionVal,
      id_type_provider: selectedProviderType || this.providerForm.get('id_type_provider')?.value || null,
      mayorista: resp.mayorista ?? false,
      name_contact: mainContact.full_name || resp.name_contact || null,
      companyContacts: resp.companyContacts || '',
      commercial_name: corporate.commercial_name || resp.commercial_name || '',
      corporate_phone: corporate.corporate_phone || '',
      corporate_cellphone: corporate.corporate_cellphone || '',
      corporate_email: corporate.corporate_email || '',
      website: corporate.website || '',
      entity_type: corporate.entity_type || resp.entity_type || 'PRIVATE',
      operational_type: corporate.operational_type || resp.operational_type || 'RAW_MATERIAL',
      id_commercial_user: corporate.id_commercial_user || resp.id_commercial_user || (!this.providersService.isInfo && this.validatorsService.user()?.role === 'COMERCIAL' ? this.validatorsService.user()?.id : null) || null,
      has_branches: resp.company?.has_branches ?? resp.has_branches ?? false,
      operating_departments: resp.company?.operating_departments || resp.operating_departments || (resp.company?.has_branches ? [departmentVal].filter(Boolean) : []),
      enabled_sucursal_ids: (resp.enabled_sucursal_ids || [resp.id_sucursal]).filter(Boolean).map(Number),
      provider_ids: companyProviders.filter((item: any) => item.id !== resp.id).map((item: any) => item.id),
      service_mode: resp.service_mode || (this.providersService.isInfo ? null : 'BOTH'),
      origin_channel: corporate.origin_channel || resp.origin_channel || (this.providersService.isInfo ? null : 'DIRECT_CONTACT'),
      relationship_status: corporate.relationship_status || resp.relationship_status || (this.providersService.isInfo ? null : 'ACTIVE'),
      negotiation_condition: corporate.negotiation_condition || resp.negotiation_condition || null,
      commercial_observations: corporate.commercial_observations || resp.commercial_observations || '',
      contact_priority: corporate.contact_priority || resp.contact_priority || 'MEDIUM',
      contact_observations: corporate.contact_observations || resp.contact_observations || '',
      usual_service_mode: resp.usual_service_mode || null,
      logistics_condition: resp.logistics_condition || (this.providersService.isInfo ? null : 'RECUMET_PICKUP'),
      negotiation_mode: resp.negotiation_mode || null,
      price_policy: resp.price_policy || (this.providersService.isInfo ? null : 'LIST_PRICE'),
      habitual_price_adjustment: resp.habitual_price_adjustment || '',
      commercialized_materials: resp.commercialized_materials || '',
      contact_frequency: resp.contact_frequency || resp.frequency || 'MONTHLY',
      requires_certificate: corporate.requires_certificate ?? resp.requires_certificate ?? false,
      requires_traceability_report: corporate.requires_traceability_report ?? resp.requires_traceability_report ?? false,
      general_observations: corporate.general_observations || resp.general_observations || '',
      department: departmentVal,
      city: mainBranch.city || resp.city || '',
      zone: zoneVal,
      latitude: latVal,
      longitude: lngVal,
      geolocation_text: geoText,
      google_maps_url: gMapsUrl,
      contact_email: mainContact.email || resp.contact_email || '',
      id_bank: mainBank.id_bank || resp.id_bank || '',
      account_holder: mainBank.account_holder || resp.account_holder || '',
      account_number: mainBank.account_number || resp.account_number || '',
      account_type: mainBank.account_type || resp.account_type || '',
      currency: mainBank.currency || resp.currency || 'BOB',
      frequency: resp.frequency || (this.providersService.isInfo ? null : 'MONTHLY'),
      frequency_mode: 'automatic',
      workAreaOrPositionOrUnit: mainContact.position_area || resp.workAreaOrPositionOrUnit || '',
      cellphone_contact: mainContact.cellphone || resp.cellphone_contact || null,
      id_category: resp.id_category?.toString() || '',
      status: resp.status !== false,
    });
    this.selectedCompanyProviders.set(companyProviders.filter((item: any) => item.id !== resp.id));
    this.changeLabelAndForm();
    this.loadCollections(resp);
    this.locationStatus.set(latVal ? 'Ubicación registrada cargada' : '');
    this.refreshMap('stored');

    this.frequencyMode.set('automatic');
    this.selectedBranchId.set(resp.id);
    this.activeTab.set('company');
    this.initializeLocationMap();
    this.fetchFrequencyAnalysis();
    this.purchaseHistoryPage.set(1);
    this.purchaseHistoryError.set('');
    this.providerPurchases.set([]);
    this.totalPurchasesAmount.set(0);
    this.totalPurchasesCount.set(0);
    this.lastPurchaseDate.set(null);
    this.loadPurchasesHistory(resp.id);
    if (this.providersService.isInfo) this.providerForm.disable({ emitEvent: false });
  }

  private loadAvailableProviders(currentProviderId: number) {
    this.providersService.getAllAndSearch(1, 1000, true).subscribe({
      next: (response: any) => this.availableProviders.set((response.providers?.data || []).filter((provider: any) => provider.id !== currentProviderId)),
    });
  }

  isTypeA() {
    return this.providerForm.get('id_type_provider')?.value?.code === 'A';
  }

  isTypeB() {
    return this.providerForm.get('id_type_provider')?.value?.code === 'B';
  }

  isTypeC() {
    return this.providerForm.get('id_type_provider')?.value?.code === 'C';
  }

  isTypeD() {
    return this.providerForm.get('id_type_provider')?.value?.code === 'D';
  }

  isTypeDF() {
    return ['D', 'F'].includes(this.providerForm.get('id_type_provider')?.value?.code);
  }

  providerSectionTitle() {
    const titles: Record<string, string> = {
      A: 'Información de la entidad',
      B: 'Información del acopiador mayorista',
      C: 'Información del acopiador / minorista',
    };
    return titles[this.providerForm.get('id_type_provider')?.value?.code] || 'Información del proveedor';
  }

  usesCommercialTerms() {
    const code = this.providerForm.get('id_type_provider')?.value?.code;
    return code === 'B' || code === 'C';
  }

  get wholesaleMaterialRows(): FormArray {
    return this.providerForm.get('wholesale_materials') as FormArray;
  }

  private addWholesaleMaterial(material: any) {
    this.wholesaleMaterialRows.push(this.fb.group({
      id: [material.id || null], id_product: [Number(material.id_product)],
      estimated_volume: [material.estimated_volume == null ? null : Number(material.estimated_volume), Validators.min(0)],
      frequency: [material.frequency || 'UNDETERMINED'],
      frequency_mode: ['automatic'],
    }));
  }

  syncWholesaleMaterials() {
    const selected = (this.providerForm.get('material_ids')?.value || []).map(Number);
    for (let i = this.wholesaleMaterialRows.length - 1; i >= 0; i--) {
      if (!selected.includes(Number(this.wholesaleMaterialRows.at(i).get('id_product')?.value))) {
        this.wholesaleMaterialRows.removeAt(i);
      }
    }
    selected.forEach((id: number) => {
      if (!this.wholesaleMaterialRows.controls.some(row => Number(row.get('id_product')?.value) === id)) {
        this.addWholesaleMaterial({ id_product: id });
      }
    });
  }

  materialName(productId: number): string {
    return this.rawProducts().find(product => product.id === Number(productId))?.name || `Producto #${productId}`;
  }

  private buildProviderPayload() {
    const value = this.providerForm.getRawValue();
    const { wholesale_materials, ...profile } = value;
    profile.id_sucursal = value.id_sucursal || this.validatorsService?.id_sucursal() || null;
    if (!this.isTypeB()) {
      const { contacts, ...legacyProfile } = profile;
      if (this.isTypeD()) {
        delete legacyProfile.companyContacts;
      }
      if (this.isTypeC() || this.isTypeD()) {
        delete legacyProfile.requires_certificate;
        delete legacyProfile.requires_traceability_report;
      }
      return {
        ...legacyProfile,
        id_sector: value.id_sector || null,
        id_category: value.id_categories?.[0] || value.id_category || null,
        materials: (value.material_ids || []).map((id: number) => ({
          id_product: Number(id), frequency: value.frequency, frequency_mode: value.frequency_mode,
          service_mode: value.service_mode, status: true,
        })),
        ...(!this.isTypeA() ? {
          contacts: value.contacts.filter((contact: any) => contact.full_name?.trim() || contact.cellphone),
          name_contact: value.contacts.find((contact: any) => contact.is_main_contact)?.full_name || value.contacts[0]?.full_name || null,
          cellphone_contact: value.contacts.find((contact: any) => contact.is_main_contact)?.cellphone || value.contacts[0]?.cellphone || null,
          workAreaOrPositionOrUnit: value.contacts.find((contact: any) => contact.is_main_contact)?.position_area || value.contacts[0]?.position_area || '',
          contact_email: value.contacts.find((contact: any) => contact.is_main_contact)?.email || value.contacts[0]?.email || '',
        } : {}),
      };
    }
    const contacts = value.contacts.filter((contact: any) => contact.full_name?.trim() || contact.cellphone?.trim());
    const mainContact = contacts.find((contact: any) => contact.is_main_contact) || contacts[0];
    const mainBank = value.bankAccounts.find((account: any) => account.is_main) || value.bankAccounts[0];
    const materials = wholesale_materials.map((material: any) => ({
      ...material, estimated_volume: material.estimated_volume === '' ? null : material.estimated_volume,
      frequency_mode: 'automatic',
      service_mode: value.service_mode, status: true,
    }));
    return {
      ...profile, id_sector: value.id_sector || null, contacts, materials,
      id_category: value.id_categories[0] || value.id_category || null,
      name_contact: mainContact?.full_name || null, cellphone_contact: mainContact?.cellphone || null,
      workAreaOrPositionOrUnit: mainContact?.position_area || '', contact_email: mainContact?.email || '',
      id_bank: mainBank?.id_bank || null, account_holder: mainBank?.account_holder || '',
      account_number: mainBank?.account_number || '', account_type: mainBank?.account_type || '',
      currency: mainBank?.currency || 'BOB',
    };
  }

  trackInformationSection(index: number, section: { id: number }) {
    return section.id;
  }
  hasInformationCoordinates(): boolean {
    const { latitude, longitude } = this.providerForm.getRawValue();
    return latitude !== null && latitude !== undefined && latitude !== '' && longitude !== null && longitude !== undefined && longitude !== '' && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));
  }
  validationAttempted = signal(false);
  savingDraft = signal(false);
  draftNotice = signal('');

  private registrationDraftKey(): string {
    const value = this.providerForm.getRawValue();
    if (this.activeTab() === 'branches') return this.creatingBranch() ? `company-${value.company_id}-newbranch` : `branch-${value.id}`;
    if (!this.providersService.isEdit) return 'new';
    return value.id ? `provider-${value.id}` : 'new';
  }

  saveRegistrationDraft(notify = true) {
    if (this.providersService.isInfo || this.savingDraft()) return;
    this.savingDraft.set(true);
    const key = this.registrationDraftKey();
    this.providersService.saveRegistrationDraft(key, this.providerForm.getRawValue()).subscribe({
      next: () => {
        this.savingDraft.set(false);
        if (!this.providersService.showModal || this.registrationDraftKey() !== key) return;
        this.draftNotice.set('Avance guardado en la base de datos. Puede cerrar y continuar después.');
        if (notify) Swal.fire({ icon: 'success', title: 'Avance guardado', text: 'Sus datos se recuperarán al volver a editar. Complete los campos pendientes cuando pueda.' });
      },
      error: () => {
        this.savingDraft.set(false);
        this.draftNotice.set('No se pudo guardar el avance. Mantenga abierta la ficha y vuelva a intentar.');
      },
    });
  }

  restoreRegistrationDraft() {
    if (this.providersService.isInfo) return;
    const key = this.registrationDraftKey();
    this.providersService.getRegistrationDraft(key).subscribe({
      next: ({ draft }) => {
        if (!draft || !this.providersService.showModal || this.providersService.isInfo || this.registrationDraftKey() !== key) return;
        const values = draft.values;
        this.providerForm.patchValue(values, { emitEvent: false });
        this.changeLabelAndForm();
        this.loadCollections({ ...values, materials: values['wholesale_materials']?.length ? values['wholesale_materials'] : (values['material_ids'] || []).map((id: number) => ({ id_product: Number(id) })) });
        this.providerForm.patchValue(values, { emitEvent: false });
        this.frequencyMode.set('automatic');
        this.providerForm.patchValue({ frequency_mode: 'automatic' }, { emitEvent: false });
        this.filterProductsByCategories();
        this.draftNotice.set('Se recuperó su avance guardado. La ficha sigue editable y tiene datos pendientes de validar.');
        this.initializeLocationMap();
      },
      error: () => {},
    });
  }

  private removeRegistrationDraft(key = this.registrationDraftKey()) {
    this.providersService.deleteRegistrationDraft(key).subscribe({ error: () => {} });
    this.draftNotice.set('');
  }
  private readonly formHost = inject(ElementRef<HTMLElement>);

  validationMessages(requiredOnly = true): { path: string; message: string }[] {
    if (!this.validationAttempted()) return [];
    const labels: Record<string, string> = { full_names: 'Nombre completo / Razón social', department: 'Departamento', city: 'Ciudad', zone: 'Zona / Barrio', direction: 'Dirección', id_type_provider: 'Tipo de proveedor', id_commercial_user: 'Responsable comercial', origin_channel: 'Canal de origen', relationship_status: 'Estado de relación', material_ids: 'Productos', id_categories: 'Categorías', enabled_sucursal_ids: 'Sucursales RECUMET habilitadas', operating_departments: 'Departamentos donde opera', full_name: 'Nombre del contacto', position_area: 'Área de trabajo o cargo', cellphone: 'Celular', account_holder: 'Titular de cuenta', account_number: 'Número de cuenta', id_bank: 'Banco', frequency: 'Frecuencia', service_mode: 'Modalidad de atención', price_policy: 'Nivel de precio', logistics_condition: 'Condición logística', latitude: 'Latitud del punto geográfico', longitude: 'Longitud del punto geográfico', site_name: 'Nombre de la sucursal' };
    const errors: { path: string; message: string }[] = [];
    const visit = (control: AbstractControl, path: string) => {
      if (control.disabled) return;
      if (control instanceof FormGroup || control instanceof FormArray) {
        Object.entries(control.controls).forEach(([key, child]) => visit(child as AbstractControl, path ? `${path}.${key}` : key));
      }
      if (!control.errors) return;
      if (requiredOnly && !control.hasValidator(Validators.required) && !control.errors['required']) return;
      const name = path.split('.').pop() || path;
      const element = this.validationElement(path);
      const label = element?.closest('.erp-field')?.querySelector('label')?.textContent?.replace(/\s*\*\s*$/, '').trim() || labels[name] || name;
      const row = path.match(/\.(\d+)\./);
      const prefix = row ? `${path.startsWith('bankAccounts') ? 'Cuenta' : path.startsWith('contacts') ? 'Contacto' : 'Material'} ${Number(row[1]) + 1}: ` : '';
      const issue = control.errors['server'] ? String(control.errors['server'])
        : control.errors['duplicate'] ? this.identityFieldState(name as IdentityField).message
        : control.errors['identityCheck'] ? this.identityFieldState(name as IdentityField).message
        : control.errors['required'] ? 'es obligatorio; complete o seleccione este dato.'
        : control.errors['email'] ? 'debe tener un correo electrónico válido.'
        : control.errors['minlength'] ? `requiere al menos ${control.errors['minlength'].requiredLength} caracteres.`
        : control.errors['maxlength'] ? `admite como máximo ${control.errors['maxlength'].requiredLength} caracteres.`
        : (control.errors['pattern'] || control.errors['min'] || control.errors['max']) && name === 'cellphone' ? 'debe tener 8 dígitos y comenzar con 6 o 7.'
        : control.errors['min'] ? `debe ser mayor o igual a ${control.errors['min'].min}.`
        : control.errors['max'] ? `debe ser menor o igual a ${control.errors['max'].max}.`
        : 'tiene un formato inválido; revise el valor ingresado.';
      errors.push({ path, message: `${prefix}${label}: ${issue}` });
    };
    visit(this.providerForm, '');
    return errors;
  }

  inlineValidationMessage(path: string): string | null {
    return this.validationMessages(false).find(error => error.path === path)?.message || null;
  }

  private validationElement(path: string): HTMLElement | undefined {
    const parts = path.split('.');
    const name = parts[parts.length - 1];
    const root = this.formHost?.nativeElement as HTMLElement | undefined;
    if (path === 'certificate' || path === 'traceability') {
      const upload = root?.querySelectorAll<HTMLInputElement>('input[type="file"]')[path === 'certificate' ? 0 : 1]?.parentElement;
      if (upload) upload.tabIndex = 0;
      return upload || undefined;
    }
    const scope = path.startsWith('contacts.') ? root?.querySelector('app-provider-contacts-section') : path.startsWith('bankAccounts.') ? root?.querySelector('app-provider-bank-accounts-section') : path.startsWith('wholesale_materials.') ? root?.querySelector('[formArrayName="wholesale_materials"]') : root;
    const elements = Array.from((scope || root)?.querySelectorAll<HTMLElement>('[formControlName]') || []).filter(element => element.getAttribute('formControlName') === name);
    const row = parts.find(part => /^\d+$/.test(part));
    return elements[row === undefined ? 0 : Number(row)] || elements[0];
  }

  focusValidationField(path: string) {
    if (path === 'frequency_mode') path = 'frequency';
    const element = this.validationElement(path);
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const target = element?.matches('input,textarea,select,button,[tabindex="0"]') ? element : element?.querySelector<HTMLElement>('input:not([type="hidden"]),textarea,button,[tabindex="0"]');
    target?.focus({ preventScroll: true });
  }

  private validateBeforeSave(): boolean {
    const clearServerErrors = (control: AbstractControl) => {
      if (control instanceof FormGroup || control instanceof FormArray) Object.values(control.controls).forEach(child => clearServerErrors(child as AbstractControl));
      if (control.errors?.['server']) control.updateValueAndValidity({ emitEvent: false });
    };
    clearServerErrors(this.providerForm);
    this.providerForm.markAllAsTouched();
    this.validationAttempted.set(true);
    const pendingIdentityCheck = (Object.entries(this.identityChecks()) as [IdentityField, IdentityCheckState][])
      .find(([, state]) => state.status === 'checking');
    if (pendingIdentityCheck) {
      this.focusValidationField(pendingIdentityCheck[0]);
      return false;
    }
    if (this.providerForm.valid) return true;
    this.saveRegistrationDraft(false);
    const first = this.validationMessages()[0];
    if (first) setTimeout(() => this.focusValidationField(first.path));
    else {
      const invalid = this.validationMessages(false)[0];
      if (invalid) setTimeout(() => this.focusValidationField(invalid.path));
    }
    return false;
  }

  informationColumns(branch = false) {
    const sections = this.informationSections(branch);
    return [sections.filter(section => [1, 3, 4, 8].includes(section.id)), sections.filter(section => [2, 5, 6, 7].includes(section.id))];
  }

  trackInformationColumn(index: number) { return index; }

  isMapCoordinateField(label: string): boolean {
    return /^(latitud|longitud|referencia geográfica)$/i.test(label.trim());
  }

  informationSections(branch = false) {
    const value = this.providerForm.getRawValue();
    const text = (input: unknown): string => input === null || input === undefined || input === '' || input === '—' ? 'Sin registrar' : typeof input === 'boolean' ? (input ? 'Sí' : 'No') : String(input);
    const field = (label: string, input: unknown, full = false) => ({ label, value: text(input), full });
    const option = (options: any[], input: unknown) => options.find(item => String(item.value ?? item.code ?? item.id) === String(input))?.label || options.find(item => String(item.value ?? item.code ?? item.id) === String(input))?.name || input;
    const section = (id: number, title: string, tone: string, icon: string, fields: ReturnType<typeof field>[], records: { title: string; fields: ReturnType<typeof field>[] }[] = [], map = false) => ({ id, title, tone, icon, fields, records, map });
    const sections = [section(1, branch ? 'Identificación de la sede' : 'Identificación Legal & Tipo de Proveedor', 'slate', 'fa-id-card', [
      field('Tipo proveedor', value.id_type_provider?.name, true),
      field(branch ? 'Nombre de la sede / sucursal' : this.formP.full_names.label, branch ? value.site_name : value.full_names),
      field(this.formP.number_document.label, value.number_document),
      ...(!branch && this.supportsBranches() ? [field('¿Tiene sucursales o presencia en otros departamentos?', value.has_branches), field('Departamentos donde opera', (value.operating_departments || []).map((code: string) => this.departments.find(item => item.code === code)?.name || code).join(', '), true)] : []),
      ...(!branch && this.supportsBranchAvailability() ? [field('Sucursales RECUMET habilitadas', (value.enabled_sucursal_ids || []).map((id: number) => this.availableSucursales().find(item => item.id === Number(id))?.name || `Sucursal ${id}`).join(', '), true)] : []),
      ...(!branch && (this.isTypeA() || this.usesCommercialTerms()) ? [field(this.isTypeA() ? 'Nombre comercial' : 'Nombre comercial / Acopiadora', value.commercial_name, true)] : []),
      ...(!branch && this.isTypeA() ? [field('Tipo de entidad', option(this.entityTypes, value.entity_type)), field('Teléfono(s) empresa', value.corporate_phone), field('Celular corporativo', value.corporate_cellphone), field('Correo electrónico', value.corporate_email), field('Página web', value.website, true)] : []),
    ])];
    if (this.isTypeDF() && !branch) {
      sections[0].fields.push(field('Número celular', value.cellphone), field('Ciudad', value.city), field('Zona / Barrio', value.zone), field('Dirección', value.direction, true));
    }
    if (!this.isTypeDF()) sections.push(section(2, 'Sector & Ubicación Geográfica', 'emerald', 'fa-map-location-dot', [
      field('Departamento', value.department), field(this.isTypeB() ? 'Zona / Sector' : 'Zona / Barrio', value.zone),
      field('Dirección empresa', value.direction, true), field('Latitud', value.latitude), field('Longitud', value.longitude),
      field('Referencia geográfica', value.geolocation_text, true),
    ], [], true));
    if (!this.isTypeDF()) {
      const repeated = branch || this.supportsMultipleContacts();
      const contactFields = repeated ? [] : [field('Nombre persona de contacto', value.name_contact), field('Celular persona de contacto', value.cellphone_contact),
        ...(this.formP.id_category.view ? [field('Categoría principal', option(this.categories(), value.id_category))] : []),
        ...(this.formP.workAreaOrPositionOrUnit.view ? [field(this.formP.workAreaOrPositionOrUnit.label, value.workAreaOrPositionOrUnit)] : []),
        field('Frecuencia observada (90 días)', this.displayedProviderFrequency()), ...(this.formP.companyContacts.view ? [field('Contactos empresa', value.companyContacts)] : []),
      ];
      if (repeated && !this.supportsBranches()) {
        if (this.formP.id_category.view) contactFields.push(field('Categoría principal', option(this.categories(), value.id_category)));
        if (this.formP.workAreaOrPositionOrUnit.view) contactFields.push(field(this.formP.workAreaOrPositionOrUnit.label, value.workAreaOrPositionOrUnit));
        contactFields.push(field('Frecuencia observada (90 días)', this.displayedProviderFrequency()));
        if (this.formP.companyContacts.view) contactFields.push(field('Contactos empresa', value.companyContacts));
      }
      sections.push(section(3, 'Contacto Comercial', 'blue', 'fa-user-tie', contactFields,
        repeated ? (value.contacts || []).filter((contact: any) => contact.full_name).map((contact: any, index: number) => ({
          title: `Contacto ${index + 1}${contact.is_main_contact ? ' · Principal' : ''}${contact.status === false ? ' · Inactivo' : ''}`,
          fields: [field('Nombre completo', contact.full_name), field('Celular', contact.cellphone), field('Correo', contact.email), ...(this.supportsBranches() ? [field('Sucursal / departamento habilitado', contact.department)] : []), field('Comentarios', contact.comments, true)],
        })) : []));
    }
    sections.push(section(4, 'Modalidad de Operación y Material', 'amber', 'fa-boxes-stacked', [
      field('Categoría(s) de material entregado', (value.id_categories || []).map((id: string) => option(this.categories(), id)).join(', ')),
      field('Producto(s) según categoría seleccionada', (value.material_ids || []).map((id: number) => this.materialName(id)).join(', ')),
      field('Frecuencia observada (90 días)', this.displayedProviderFrequency()), field('Modo de frecuencia', 'Automático'),
      field('Modalidad de atención', option(this.serviceModes, value.service_mode)),
    ], this.isTypeB() ? (value.wholesale_materials || []).map((material: any) => ({
      title: this.materialName(material.id_product),
      fields: [field('Volumen estimado (kg)', material.estimated_volume), field('Frecuencia por producto', this.getFrequencyLabel(material.frequency))],
    })) : []));
    if (!branch) {
      sections.push(section(5, 'Gestión Comercial', 'violet', 'fa-handshake', [
        field('Responsable comercial', this.commercialUsers().find(user => Number(user.id) === Number(value.id_commercial_user))?.full_names || this.registeredCommercialUser?.()),
        field('Canal de origen', option(this.isTypeB() ? this.wholesaleOriginChannels : this.originChannels, value.origin_channel)),
        field('Estado de relación', option(this.isTypeB() ? this.wholesaleRelationshipStatuses : this.relationshipStatuses, value.relationship_status)),
        field('Condición de negociación', option(this.negotiationConditions, value.negotiation_condition)),
        ...(this.isTypeA() ? [field('Prioridad de contacto', this.contactPriorities.find(item => item.value === value.contact_priority)?.label || value.contact_priority)] : []),
        ...(this.usesCommercialTerms() ? [field('Condición logística', option(this.logisticsConditions, value.logistics_condition)), field('Nivel de precio', option(this.priceLevels, value.price_policy)), field('Ajuste habitual', value.habitual_price_adjustment)] : []),
        field('Instrucciones de manejo comercial', value.commercial_observations),
        ...(this.isTypeA() ? [field('Observaciones de contacto', value.contact_observations, true)] : []),
      ]));
      if (this.isTypeA() || this.isTypeB()) sections.push(section(6, 'Requerimientos Documentales', 'rose', 'fa-file-shield', [
        field('¿Requiere certificado?', value.requires_certificate),
        field('¿Requiere informe de trazabilidad?', value.requires_traceability_report),
      ]));
    }
    sections.push(section(this.isTypeA() || this.isTypeB() ? 7 : 6, 'Información bancaria de la sede', 'cyan', 'fa-building-columns', [],
      (value.bankAccounts || []).filter((account: any) => account.status !== false).map((account: any, index: number) => ({
        title: `Cuenta ${index + 1}${account.is_main ? ' · Principal' : ''}`,
        fields: [field('Banco', this.banks().find(bank => Number(bank.id) === Number(account.id_bank))?.name), field('Titular de cuenta', account.account_holder), field('N.º de cuenta', account.account_number), field('Tipo de cuenta', option(this.accountTypes, account.account_type)), field('Moneda', account.currency)],
      }))));
    sections.push(section(this.isTypeA() || this.isTypeB() ? 8 : 7, 'Observaciones Generales y Estado del Proveedor', 'slate', 'fa-note-sticky', [field('Observaciones generales', value.general_observations, true), field('Estado del proveedor', value.status === false ? 'Inactivo' : 'Activo')]));
    return sections;
  }
  exportingSheet = signal(false);
  private readonly pdfActions = inject(PdfDocumentActionsService);

  providerInitials(): string {
    return String(this.providerForm.get('full_names')?.value || '').trim().split(/\s+/).slice(0, 2).map(word => word[0] || '').join('') || 'PR';
  }

  exportRegistrationSheet() {
    if (!this.providersService.isInfo || this.exportingSheet() || this.loading()) return;
    const value = this.providerForm.getRawValue();
    const branch = this.activeTab() === 'branches';
    const sheet = {
      name: String((branch ? value.site_name : value.full_names) || 'Proveedor'),
      reference: `ID: ${value.id || 'Sin registrar'}`,
      status: value.status === false ? 'Inactivo' : 'Activo',
      id_sucursal: Number(this.validatorsService.id_sucursal()) || null,
      sections: this.informationSections(branch),
    };
    this.exportingSheet.set(true);
    this.pdfActions.prepareRequest(this.providersService.exportRegistrationSheet(sheet)).subscribe({
      next: blob => {
        this.pdfActions.show(blob, `ficha-proveedor-${value.id || 'registro'}.pdf`, 'Ficha técnica de proveedor');
        this.exportingSheet.set(false);
      },
      error: error => {
        this.exportingSheet.set(false);
        const message = error?.error?.msg || error?.error?.errors?.[0]?.msg || 'El servidor no pudo preparar el archivo PDF.';
        Swal.fire('No se pudo exportar', message, 'error');
      },
    });
  }
  supportsBranches() {
    const code = this.providerForm.get('id_type_provider')?.value?.code;
    return code === 'A' || code === 'B';
  }
  supportsBranchAvailability() { return true; }
  supportsMultipleContacts() { return true; }

  captureCurrentLocation() {
    if (!navigator.geolocation) {
      Swal.fire({ icon: 'warning', title: 'Geolocalización no disponible' });
      return;
    }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(position => {
      const latitude = Number(position.coords.latitude.toFixed(7));
      const longitude = Number(position.coords.longitude.toFixed(7));
      this.setMapLocation(latitude, longitude, true, 'device');
      this.locating.set(false);
    }, () => {
      this.locating.set(false);
      Swal.fire({ icon: 'warning', title: 'No se pudo obtener la ubicación', text: 'Permita el acceso al dispositivo o seleccione el punto directamente en el mapa.' });
    }, { enableHighAccuracy: true, timeout: 12000 });
  }

  initializeLocationMap() {
    setTimeout(() => {
      if (!this.providersService.showModal || this.activeTab() === 'summary' || this.isTypeDF() || !this.locationMap?.nativeElement) return;
      if (this.map?.getContainer() === this.locationMap.nativeElement) {
        this.map.invalidateSize();
        return;
      }
      this.map?.remove();
      this.locationMarker = undefined;
      const latitudeValue = this.providerForm.get('latitude')?.value;
      const longitudeValue = this.providerForm.get('longitude')?.value;
      const hasCoordinates = latitudeValue != null && latitudeValue !== '' && longitudeValue != null && longitudeValue !== '' && Number.isFinite(Number(latitudeValue)) && Number.isFinite(Number(longitudeValue));
      const latitude = hasCoordinates ? Number(latitudeValue) : -16.2902;
      const longitude = hasCoordinates ? Number(longitudeValue) : -63.5887;
      this.map = L.map(this.locationMap.nativeElement, { center: [latitude, longitude], zoom: hasCoordinates ? 16 : 5 });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(this.map);
      this.map.on('click', event => {
        if (!this.providersService.isInfo) this.setMapLocation(event.latlng.lat, event.latlng.lng, false, 'manual');
      });
      if (hasCoordinates) this.setMapLocation(latitude, longitude, false, 'stored');
      const tab = this.activeTab();
      const draft = tab !== 'summary' ? this.mapDrafts[tab] : undefined;
      if (draft?.center && draft.zoom != null) this.map.setView(draft.center, draft.zoom);
      this.map.invalidateSize();
    });
  }

  refreshMap(source: LocationSource = 'manual') {
    const latitude = Number(this.providerForm.get('latitude')?.value);
    const longitude = Number(this.providerForm.get('longitude')?.value);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || (!latitude && !longitude)) return;
    this.initializeLocationMap();
    setTimeout(() => this.setMapLocation(latitude, longitude, true, source));
  }

  searchOnGoogleMaps() {
    const name = this.providerForm.get('full_names')?.value || '';
    const city = this.providerForm.get('city')?.value || '';
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${city} Bolivia`)}`, '_blank', 'noopener,noreferrer');
  }

  importGoogleMapsLocation() {
    const value = String(this.providerForm.get('google_maps_url')?.value || '').trim();
    const match = value.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) || value.match(/[?&](?:q|query)=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i);
    if (match) {
      this.setMapLocation(Number(match[1]), Number(match[2]), true, 'imported');
      return;
    }
    if (!value) return;
    this.importingLocation.set(true);
    this.providersService.resolveGoogleMapsLink(value).subscribe({
      next: response => {
        this.providerForm.patchValue({ google_maps_url: response.finalUrl || value });
        this.setMapLocation(response.latitude, response.longitude, true, 'imported');
        this.importingLocation.set(false);
      },
      error: () => {
        this.importingLocation.set(false);
        Swal.fire({ icon: 'info', title: 'No se pudo importar el punto', text: 'El enlace se conservará para compartir. Abra Google Maps y arrastre el pin en el mapa hasta la ubicación correcta.' });
      },
    });
  }

  providerTypeCode(): string {
    const code = String(this.providerForm.get('id_type_provider')?.value?.code || 'A').toUpperCase();
    return ['A', 'B', 'C', 'D', 'F'].includes(code) ? code : 'A';
  }

  private setMapLocation(latitude: number, longitude: number, center = true, source: LocationSource = 'manual') {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return;
    if (this.providersService.isInfo && source !== 'stored') return;
    const lat = Number(latitude.toFixed(7));
    const lng = Number(longitude.toFixed(7));
    const currentReference = String(this.providerForm.get('geolocation_text')?.value || '').trim();
    const coordinateReference = /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/;
    this.providerForm.patchValue({
      latitude: lat,
      longitude: lng,
      geolocation_text: !currentReference || coordinateReference.test(currentReference) ? `${lat}, ${lng}` : currentReference,
    });
    this.locationStatus.set(this.locationStatusFor(source));
    if (!this.map) {
      this.initializeLocationMap();
      setTimeout(() => this.renderLocationMarker(lat, lng, center));
      return;
    }
    this.renderLocationMarker(lat, lng, center);
  }

  private renderLocationMarker(latitude: number, longitude: number, center: boolean) {
    if (!this.map) return;
    const lat = Number(latitude.toFixed(7));
    const lng = Number(longitude.toFixed(7));
    if (!this.locationMarker) {
      const icon = this.createLocationMarkerIcon();
      this.locationMarker = L.marker([lat, lng], { draggable: !this.providersService.isInfo, icon }).addTo(this.map);
      this.locationMarker.on('dragend', event => {
        const point = (event.target as L.Marker).getLatLng();
        this.setMapLocation(point.lat, point.lng, false, 'manual');
      });
    } else {
      this.locationMarker.setIcon(this.createLocationMarkerIcon());
      this.locationMarker.setLatLng([lat, lng]);
    }
    if (center) this.map.setView([lat, lng], Math.max(this.map.getZoom(), 16));
  }

  private createLocationMarkerIcon(): L.DivIcon {
    const code = this.providerTypeCode();
    return L.divIcon({
      className: `provider-map-pin provider-map-pin--${code.toLowerCase()}`,
      html: `<span class="provider-map-pin__body"><i class="fa-solid fa-location-dot"></i><b>${code}</b></span>`,
      iconSize: [34, 42],
      iconAnchor: [17, 40],
    });
  }

  private locationStatusFor(source: LocationSource): string {
    const messages: Record<LocationSource, string> = {
      stored: 'Ubicación registrada cargada',
      imported: 'Punto importado y fijado; se guardará con el proveedor',
      manual: 'Punto manual actualizado; se guardará con el proveedor',
      device: 'Ubicación del dispositivo fijada; se guardará con el proveedor',
    };
    return messages[source];
  }

  async shareLocation() {
    const latitude = this.providerForm.get('latitude')?.value;
    const longitude = this.providerForm.get('longitude')?.value;
    if (!latitude || !longitude) return;
    const name = this.providerForm.get('full_names')?.value || 'Proveedor RECUMET';
    const address = this.providerForm.get('direction')?.value || 'Sin dirección registrada';
    const url = this.providerForm.get('google_maps_url')?.value || `https://www.google.com/maps?q=${latitude},${longitude}`;
    const text = `${name}\n${address}\n${url}`;
    if (navigator.share) await navigator.share({ title: name, text, url });
    else {
      await navigator.clipboard.writeText(text);
      Swal.fire({ icon: 'success', title: 'Ubicación copiada', timer: 1500, showConfirmButton: false });
    }
  }

  private loadDefaultBranchCity() {
    this.sucursalesService.getAllAndSearch(1, 500, true).subscribe(({ sucursales }) => {
      if (this.providerForm.get('id')?.value || this.providerForm.get('city')?.value) return;
      const activeBranch = sucursales.data.find(branch => branch.id === this.validatorsService.id_sucursal());
      if (activeBranch?.city) this.providerForm.patchValue({ city: activeBranch.city });
    });
  }

  private loadSucursalOptions() {
    this.sucursalesService.getAllAndSearch(1, 500, true).subscribe(({ sucursales }) => {
      const currentUser = this.validatorsService.user();
      const assignedIds = currentUser?.role === 'ADMINISTRADOR'
        ? null
        : new Set((currentUser?.assign_sucursales || []).map((item: any) => Number(item.id_sucursal)));
      const branches = (sucursales?.data || []).filter((branch: any) => branch.status !== false
        && (!assignedIds || assignedIds.has(Number(branch.id))))
        .map((branch: any) => ({ id: Number(branch.id), name: String(branch.name || `Sucursal ${branch.id}`), city: branch.city }));
      this.availableSucursales.set(branches);
      const current = Number(this.validatorsService.id_sucursal());
      if (!this.providerForm.get('id')?.value && !this.providerForm.get('enabled_sucursal_ids')?.value?.length && current) {
        this.providerForm.patchValue({ enabled_sucursal_ids: [current] }, { emitEvent: false });
      }
    });
  }

  toggleEnabledBranch(event: Event, branchId: number) {
    const checked = (event.target as HTMLInputElement).checked;
    const ids = new Set<number>((this.providerForm.get('enabled_sucursal_ids')?.value || []).map(Number));
    checked ? ids.add(Number(branchId)) : ids.delete(Number(branchId));
    this.providerForm.patchValue({ enabled_sucursal_ids: [...ids] });
  }

  contactDepartmentOptions() {
    const selected = new Set<string>((this.providerForm.get('operating_departments')?.value || []).map(String));
    const primaryDepartment = String(this.providerForm.get('department')?.value || '');
    if (!selected.size && primaryDepartment) selected.add(primaryDepartment);
    return this.departments.filter(department => selected.has(department.code));
  }

  hasBranchesChanged(hasBranches: boolean) {
    const departments = this.providerForm.get('operating_departments');
    if (!hasBranches) {
      this.providerForm.patchValue({ operating_departments: [] }, { emitEvent: false });
      this.contactRows.controls.forEach(contact => contact.patchValue({ department: null }, { emitEvent: false }));
      departments?.clearValidators();
    } else {
      departments?.setValidators(Validators.required);
    }
    departments?.updateValueAndValidity({ emitEvent: false });
  }

  operatingDepartmentsChanged(departmentCodes: string[]) {
    const selected = new Set((departmentCodes || []).map(String));
    this.contactRows.controls.forEach(contact => {
      const department = String(contact.get('department')?.value || '');
      if (department && !selected.has(department)) contact.patchValue({ department: null }, { emitEvent: false });
    });
  }

  onBranchSelectionChange(providerIds: number[]) {
    const selectedIds = new Set(providerIds || []);
    this.selectedCompanyProviders.set(this.availableProviders().filter(provider => selectedIds.has(provider.id)));
  }

  setActiveTab(tab: 'company' | 'branches' | 'summary') {
    if (tab === 'branches' && !this.supportsBranches()) return;
    if (tab === this.activeTab()) return;
    const previousTab = this.activeTab();
    if (previousTab !== 'summary') {
      const fields = ['department', 'city', 'zone', 'direction', 'latitude', 'longitude', 'geolocation_text', 'google_maps_url'];
      this.mapDrafts[previousTab] = {
        values: Object.fromEntries(fields.map(field => [field, this.providerForm.get(field)?.value])),
        center: this.map?.getCenter(), zoom: this.map?.getZoom(),
      };
    }
    // The map host is recreated when changing tabs; release the previous Leaflet
    // instance before asking it to bind to the selected site's host.
    this.map?.remove();
    this.map = undefined;
    this.locationMarker = undefined;
    this.activeTab.set(tab);
    if (tab !== 'summary') {
      const draft = this.mapDrafts[tab];
      if (draft) this.providerForm.patchValue(draft.values);
      this.initializeLocationMap();
    }
  }

  companyBranchCount() {
    return this.companySites().length || (1 + (this.providerForm.get('has_branches')?.value ? this.selectedCompanyProviders().length : 0));
  }

  allCompanyBranches() {
    if (this.companySites().length) return this.companySites();
    const principal = {
      id: this.providerForm.get('id')?.value,
      full_names: this.providerForm.get('full_names')?.value || 'Proveedor principal',
      direction: this.providerForm.get('direction')?.value,
      status: this.providerForm.get('status')?.value,
      principal: true,
    };
    return [principal, ...this.selectedCompanyProviders().map(branch => ({ ...branch, principal: false }))];
  }

  ngOnDestroy(): void {
    this.identityChecksSub.unsubscribe();
    this.frequencyRequest?.unsubscribe();
    this.map?.remove();
    this.isEditSub$.unsubscribe();
    this.isReloadSub$.unsubscribe();
  }

  getAllCategories() {
    this.categories.set([]);
    this.categoriesService.getAllAndSearch(1,1000,true,'','', ProductCategoryType.RawMaterial, 'id', 'DESC', this.productContext).subscribe(resp => {
      const formattedCategory = resp.categories.data.filter(category => category.type === ProductCategoryType.RawMaterial).map(category => ({
        name: category.name,
        code: category.id!.toString()
      }));
      this.categories.set(formattedCategory);
      if (!this.providerForm.get('id')?.value && !this.providerForm.get('id_categories')?.value?.length) {
        const defaults = formattedCategory.map(category => category.code);
        this.providerForm.patchValue({ id_categories: defaults }, { emitEvent: false });
        this.filterProductsByCategories(defaults);
      }
    });
  }

  getAllSectors() {
    this.sectors.set([]);
    this.providersService.getAllSectorProvider(1,10000,true).subscribe(resp => {
      const formattedSector = resp.sectors.data.map(sector => ({
        name: sector.name,
        code: sector.id!.toString()
      }));
      this.sectors.set(formattedSector);
    });
  }

  getAllTypes() {
    this.types.set([]);
    this.providersService.getAllTypesProvider().subscribe(resp => {
      const formattedType = sortProviderTypes(resp.typesProvider.map(type => ({
        name: type.name,
        id: type.id!.toString(),
        code: String(type.code || '').toUpperCase(),
      }))) as Array<{ name: string; id: string; code: string }>;
      this.types.set(formattedType);
      const selectedTypeId = String(this.providerForm.get('id_type_provider')?.value?.id || '');
      const selectedType = formattedType.find(type => type.id === selectedTypeId);
      if (this.providerForm.get('id')?.value && selectedType) {
        this.providerForm.get('id_type_provider')?.setValue(selectedType, { emitEvent: false });
        this.changeLabelAndForm();
      } else if(formattedType.length > 0 && !this.providerForm.get('id')?.value) {
        const defaultType = this.canManageProviderClassification()
          ? formattedType.find(type => type.code === 'A') || null
          : null;
        this.providerForm.get('id_type_provider')?.setValue(defaultType);
        this.changeLabelAndForm();
      }
    });
  }

  canManageProviderClassification(): boolean {
    return ['COMERCIAL', 'ADMINISTRADOR'].includes(this.validatorsService.user()?.role || '');
  }

  providerTypeOptions() {
    return this.types().map(type => ({
      ...type,
      disabled: !this.canManageProviderClassification() && type.code !== 'F',
    }));
  }

  onProviderTypeChanged(event: { value?: { id?: string | number } | string | number }): void {
    const control = this.providerForm.get('id_type_provider');
    const value = event?.value ?? control?.value;
    const selectedId = typeof value === 'object' && value !== null ? value.id : value;
    const selectedType = this.types().find(type => String(type.id) === String(selectedId));
    if (!control || !selectedType) return;

    const currentId = String(control.value?.id ?? '');
    const isEditing = Boolean(this.providerForm.get('id')?.value);
    if (isEditing && !this.canManageProviderClassification() && currentId !== selectedType.id) {
      const currentType = this.types().find(type => type.id === currentId);
      if (currentType) control.setValue(currentType, { emitEvent: false });
      return;
    }

    control.setValue(selectedType, { emitEvent: false });
    this.validationAttempted.set(false);
    this.changeLabelAndForm();
  }

  newProvider() {
    if (this.providersService.isInfo) return;
    this.serverErrors.set({});
    if (!this.validateBeforeSave()) return;
    const id_type_provider = this.providerForm.get('id_type_provider')?.value;
    if (!this.validateTypeACompany(id_type_provider)) return;
    const draftKey = this.registrationDraftKey();
    this.loading.set(true);
    const formProvider = this.buildProviderPayload();
    const request$ = id_type_provider?.code === 'A'
      ? this.createCompanyWithDocuments(id_type_provider)
      : this.providersService.postNew({ ...formProvider, id_type_provider: Number(id_type_provider.id) });
    request$.pipe(switchMap(response => this.uploadTypeBCertificate(response))).subscribe({
      next: () => {},
      complete: () => {
        this.removeRegistrationDraft(draftKey);
        this.providersService.save$.next(true);
        this.loading.set(false);
        this.providersService.showModal = false;
        Swal.fire({
          title: 'Éxito!',
          text: `Proveedor nuevo agregado correctamente`,
          icon: 'success',
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
      },
      error: error => this.handleSaveError(error)
    });
  }

  private createCompanyWithDocuments(providerType: { id: string }): Observable<any> {
    const company = this.buildCompanyProfile(providerType);
    const stagedCompany = { ...company, requires_certificate: false, requires_traceability_report: false };
    return this.providersService.createCommercialCompany({
      company: stagedCompany,
      headquarters: this.buildSiteProfile(providerType, 'HEADQUARTERS'),
    }).pipe(switchMap(response => {
      const companyId = Number(response.company?.id);
      if (!companyId) return throwError(() => new Error('No se recibió el identificador de la empresa matriz.'));
      return this.uploadPendingDocuments(companyId).pipe(
        switchMap(() => this.providersService.updateCommercialCompany(companyId, { company })),
      );
    }));
  }

  editProvider() {
    if (this.providersService.isInfo) return;
    this.serverErrors.set({});
    if (!this.validateBeforeSave()) return;
    const id_type_provider = this.providerForm.get('id_type_provider')?.value;
    if (!this.validateTypeACompany(id_type_provider)) return;
    const draftKey = this.registrationDraftKey();
    this.loading.set(true);
    const formProvider = this.buildProviderPayload();
    const request$ = formProvider.company_id
      ? this.uploadPendingDocuments(Number(formProvider.company_id)).pipe(switchMap(() => this.providersService.updateCommercialCompany(Number(formProvider.company_id), { company: this.buildCompanyProfile(id_type_provider), headquarters: this.buildSiteProfile(id_type_provider, 'HEADQUARTERS') })))
      : this.providersService.putUpdate({ ...formProvider, id_type_provider: Number(id_type_provider.id) });
    request$.pipe(
      switchMap(response => this.uploadTypeBCertificate(response)),
    ).subscribe({
      next: () => {},
      complete: () => {
        this.removeRegistrationDraft(draftKey);
        this.providersService.save$.next(true);
        this.loading.set(false);
        this.providersService.showModal = false;
        Swal.fire({
          title: 'Éxito!',
          text: `Proveedor modificado correctamente`,
          icon: 'success',
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'swal-alert'},
        });
      },
      error: error => this.handleSaveError(error)
    });
  }

  getAllProducts() {
    this.productsService.getAllAndSearch(1, 2000, true, '', '', false, '', '', 'name', 'ASC', false, ProductCategoryType.RawMaterial, this.productContext)
      .subscribe({
        next: response => {
          const list = (response.products?.data || []).map((product: any) => ({
            id: Number(product.id),
            name: product.name,
            code: String(product.id),
            id_category: Number(product.id_category || product.category?.id || product.Category?.id || 0),
            categoryName: product.category?.name || product.Category?.name || '',
          }));
          this.rawProducts.set(list);
          this.productsLoaded.set(true);
          this.filterProductsByCategories();
        },
        error: () => {
          this.rawProducts.set([]);
          this.products.set([]);
        },
      });
  }

  loadCommercialUsers() {
    this.providersService.getManagementCatalogs().subscribe({
      next: ({ catalogs }) => this.commercialUsers.set((catalogs.users || []).filter(user => ['ADMINISTRADOR', 'ADMINISTRADORA', 'COMERCIAL'].includes(String(user.role || '').trim().toUpperCase()))),
      error: () => this.commercialUsers.set([])
    });
  }

  selectedCategoryCount(): number {
    const categories = this.providerForm.get('id_categories')?.value;
    return Array.isArray(categories) ? categories.length : 0;
  }

  selectedMaterialCount(): number {
    const materials = this.providerForm.get('material_ids')?.value;
    return Array.isArray(materials) ? materials.length : 0;
  }

  onCategoriesChange(selectedCategoryCodes: string[]) {
    this.filterProductsByCategories(selectedCategoryCodes);
  }

  filterProductsByCategories(selectedCategoryCodes?: string[]) {
    if (!this.productsLoaded()) return;
    const codes = selectedCategoryCodes || this.providerForm.get('id_categories')?.value || [];
    const all = this.rawProducts();
    if (!codes || codes.length === 0) {
      this.products.set(all);
      return;
    }
    const catNumSet = new Set(codes.map((c: string | number) => Number(c)));
    const filtered = all.filter(p => catNumSet.has(p.id_category));
    this.products.set(filtered);

    // Prune material_ids not in filtered list
    const currentMaterials: (string | number)[] = this.providerForm.get('material_ids')?.value || [];
    const validProductIds = new Set(filtered.map(p => Number(p.code)));
    const updatedMaterials = currentMaterials.filter(id => validProductIds.has(Number(id)));
    if (updatedMaterials.length !== currentMaterials.length) {
      this.providerForm.patchValue({ material_ids: updatedMaterials });
    }
    this.syncWholesaleMaterials();
    this.fetchFrequencyAnalysis();
  }

  onMaterialSelectionChange() {
    this.syncWholesaleMaterials();
    this.fetchFrequencyAnalysis();
  }

  setFrequencyMode(_mode: 'automatic' | 'manual' = 'automatic') {
    this.frequencyMode.set('automatic');
    this.providerForm.patchValue({ frequency_mode: 'automatic' });
    this.fetchFrequencyAnalysis();
    this.applyMaterialFrequencySuggestions();
    const analysis = this.frequencyAnalysis();
    if (analysis?.has_sufficient_history && analysis.frequency) {
      this.providerForm.patchValue({ frequency: analysis.frequency });
    }
  }

  fetchFrequencyAnalysis() {
    this.frequencyRequest?.unsubscribe();
    if (this.isTypeB()) {
      this.fetchMaterialFrequencySuggestions();
      return;
    }
    const providerId = this.providerForm.get('id')?.value;
    if (!providerId) {
      this.frequencyAnalysis.set(null);
      return;
    }

    this.loadingFrequency.set(true);
    this.frequencyRequest = this.providersService.getFrequencyAnalysis(Number(providerId)).subscribe({
      next: (res) => {
        this.loadingFrequency.set(false);
        if (res.analysis) {
          this.frequencyAnalysis.set(res.analysis);
          if (!this.providersService.isInfo && this.frequencyMode() === 'automatic' && res.analysis.has_sufficient_history && res.analysis.frequency) {
            this.providerForm.patchValue({ frequency: res.analysis.frequency });
          } else if (!this.providersService.isInfo && !res.analysis.has_sufficient_history) {
            this.providerForm.patchValue({ frequency: 'UNDETERMINED' });
          }
        }
      },
      error: () => {
        this.loadingFrequency.set(false);
      }
    });
  }

  private fetchMaterialFrequencySuggestions() {
    const providerId = Number(this.providerForm.get('id')?.value);
    const productIds: number[] = (this.providerForm.get('material_ids')?.value || []).map(Number);
    this.materialFrequencySuggestions.set({});
    this.frequencyAnalysis.set(null);
    if (!providerId) {
      this.loadingFrequency.set(false);
      return;
    }
    this.loadingFrequency.set(true);
    this.frequencyRequest = forkJoin([this.providersService.getFrequencyAnalysis(providerId).pipe(catchError(() => of(null))), ...productIds.map((productId: number) =>
      this.providersService.getFrequencyAnalysis(providerId, productId).pipe(catchError(() => of(null))),
    )]).subscribe(results => {
      const suggestions: Record<number, MaterialFrequencySuggestion> = {};
      results.slice(1).forEach((result: any, index: number) => {
        if (result?.ok && result.analysis) suggestions[productIds[index]] = result.analysis;
      });
      this.materialFrequencySuggestions.set(suggestions);
      const first = (results[0] as any)?.analysis;
      this.frequencyAnalysis.set(first || null);
      this.loadingFrequency.set(false);
      this.applyMaterialFrequencySuggestions();
    });
  }

  private applyMaterialFrequencySuggestions() {
    if (this.providersService?.isInfo || this.frequencyMode() !== 'automatic') return;
    this.wholesaleMaterialRows.controls.forEach(row => {
      const suggestion = this.materialFrequencySuggestions()[Number(row.get('id_product')?.value)];
      if (suggestion?.estimated_volume != null) row.patchValue({ estimated_volume: suggestion.estimated_volume });
      if (suggestion?.has_sufficient_history && suggestion.frequency) {
        row.patchValue({ frequency: suggestion.frequency, frequency_mode: 'automatic' });
      } else {
        row.patchValue({ frequency: 'UNDETERMINED', frequency_mode: 'automatic' });
      }
    });
    const first = this.frequencyAnalysis();
    if (first?.has_sufficient_history && first.frequency) this.providerForm.patchValue({ frequency: first.frequency });
  }

  getFrequencyLabel(freq: string | null | undefined): string {
    if (!freq) return '—';
    const found = PROVIDER_FREQUENCIES.find(f => f.value === freq);
    return found ? found.label : freq;
  }

  displayedProviderFrequency(): string {
    const analysis = this.frequencyAnalysis();
    if (this.providersService?.isInfo && analysis) {
      return this.getFrequencyLabel(analysis.has_sufficient_history ? analysis.frequency : 'UNDETERMINED');
    }
    return this.getFrequencyLabel(this.providerForm.get('frequency')?.value);
  }

  loadPurchasesHistory(providerId?: number, page = this.purchaseHistoryPage()) {
    const id = providerId || this.providerForm.get('id')?.value;
    if (!id) {
      this.providerPurchases.set([]);
      this.totalPurchasesAmount.set(0);
      this.totalPurchasesCount.set(0);
      this.lastPurchaseDate.set(null);
      this.purchaseHistoryError.set('');
      return;
    }
    this.purchaseHistoryPage.set(page);
    this.purchaseHistoryError.set('');
    this.loadingPurchases.set(true);
    this.providersService.getPurchaseHistory(Number(id), page, this.purchaseHistoryPageSize, this.selectedPurchaseSite() || undefined).subscribe({
      next: ({ purchases }) => {
        this.loadingPurchases.set(false);
        this.providerPurchases.set(purchases.data || []);
        this.totalPurchasesAmount.set(Number(purchases.summary?.total_amount) || 0);
        this.totalPurchasesCount.set(Number(purchases.summary?.total_count) || 0);
        this.lastPurchaseDate.set(purchases.summary?.last_purchase_date || null);
        this.purchaseSummary.set({
          purchased_kg: Number(purchases.summary?.purchased_kg) || 0,
          paid_amount: Number(purchases.summary?.paid_amount) || 0,
          pending_amount: Number(purchases.summary?.pending_amount) || 0,
          active_sites: Number(purchases.summary?.active_sites) || 0,
        });
        if (!this.purchaseSites().length) this.purchaseSites.set(purchases.sites || []);
      },
      error: error => {
        this.loadingPurchases.set(false);
        this.providerPurchases.set([]);
        this.purchaseHistoryError.set(error?.error?.msg || error?.error?.errors?.[0]?.msg || 'No se pudo cargar el historial de compras.');
      }
    });
  }

  selectPurchaseSite(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedPurchaseSite.set(value ? Number(value) : null);
    this.loadPurchasesHistory(undefined, 1);
  }

  printProviderProfile(): void {
    const companyId = Number(this.providerForm.get('company_id')?.value);
    if (!companyId || this.exportingProfile()) return;
    this.exportingProfile.set(true);
    this.pdfActions.prepareRequest(this.providersService.getPrintableCommercialProfile(companyId)).subscribe({
      next: blob => {
        this.pdfActions.show(blob, `ficha-proveedor-${companyId}.pdf`, 'Ficha corporativa de proveedor');
        this.exportingProfile.set(false);
      },
      error: () => {
        this.exportingProfile.set(false);
        void Swal.fire('No se pudo generar la ficha', 'Intente nuevamente imprimir la ficha del proveedor.', 'error');
      },
    });
  }

  changePurchasesPage(page: number) {
    const totalPages = Math.ceil(this.totalPurchasesCount() / this.purchaseHistoryPageSize);
    if (page < 1 || page > totalPages || page === this.purchaseHistoryPage()) return;
    this.loadPurchasesHistory(undefined, page);
  }

  purchaseHistoryTotalPages(): number {
    return Math.max(1, Math.ceil(this.totalPurchasesCount() / this.purchaseHistoryPageSize));
  }

  viewPurchaseDetails(purchase: ProviderPurchaseHistoryInput): void {
    this.inputsService.getInputById(String(purchase.id)).subscribe({
      next: ({ input }) => {
        this.inputsService.detailsSubs$.emit(input);
        this.inputsService.showModalDetailsInput = true;
      },
      error: error => {
        void Swal.fire('No se pudo abrir la compra', error?.error?.msg || 'Intente nuevamente.', 'error');
      },
    });
  }

  printPurchase(purchase: ProviderPurchaseHistoryInput): void {
    this.inputsService.printPdfReport(purchase.id);
  }

  isRawMaterialProvider(): boolean {
    return this.providerForm.get('operational_type')?.value === 'RAW_MATERIAL';
  }

  private buildCompanyProfile(providerType: { id: string }): ProviderCompanyProfile {
    const value = this.providerForm.getRawValue();
    return {
      id: value.company_id || undefined,
      full_names: String(value.full_names || '').trim(), commercial_name: value.commercial_name || null,
      corporate_phone: value.corporate_phone || null, corporate_cellphone: value.corporate_cellphone || null,
      corporate_email: value.corporate_email || null, website: value.website || null,
      number_document: String(value.number_document || '').trim(), entity_type: value.entity_type as ProviderEntityType,
      id_type_provider: Number(providerType.id), id_commercial_user: Number(value.id_commercial_user || (this.validatorsService.user()?.role === 'COMERCIAL' ? this.validatorsService.user()?.id : null)) || null,
      origin_channel: value.origin_channel as ProviderOriginChannel,
      relationship_status: value.relationship_status as ProviderRelationshipStatus,
      has_branches: Boolean(value.has_branches),
      negotiation_condition: (value.negotiation_condition || null) as ProviderNegotiationCondition | null,
      commercial_observations: value.commercial_observations || null,
      contact_priority: value.contact_priority || 'MEDIUM',
      contact_observations: value.contact_observations || null,
      requires_certificate: Boolean(value.requires_certificate),
      requires_traceability_report: Boolean(value.requires_traceability_report),
      general_observations: value.general_observations || null,
      operational_type: value.operational_type as ProviderOperationalType,
      operating_departments: value.operating_departments || [],
      status: value.status !== false,
    };
  }

  private buildSiteProfile(providerType: { id: string }, role: 'HEADQUARTERS' | 'BRANCH'): ProviderSiteProfile {
    const value = this.providerForm.getRawValue();
    const materialIds = (value.material_ids || []).filter(Boolean);
    const repeatedContacts = (value.contacts || []).filter((contact: ProviderContactProfile) => String(contact.full_name || '').trim());
    const contacts = repeatedContacts.length ? repeatedContacts : (String(value.name_contact || '').trim() ? [{
      full_name: String(value.name_contact).trim(), position_area: String(value.workAreaOrPositionOrUnit || 'CONTACTO LOCAL'),
      cellphone: String(value.cellphone_contact || value.cellphone || ''), email: value.contact_email || null,
      is_main_contact: true, status: true,
    }] : []);
    return {
      id: value.id || undefined, id_provider_company: value.company_id || null,
      id_type_provider: Number(providerType.id), site_role: role,
      id_sucursal: Number(value.id_sucursal || this.validatorsService.id_sucursal()) || null,
      enabled_sucursal_ids: (value.enabled_sucursal_ids || []).map(Number),
      full_names: String(value.site_name || value.full_names || '').trim(), number_document: String(value.number_document || '').trim(),
      cellphone: value.cellphone ? String(value.cellphone) : null,
      frequency: value.frequency as ProviderFrequency, frequency_mode: 'automatic', service_mode: value.service_mode as ProviderServiceMode,
      status: value.status !== false,
      location: {
        branch_name: value.site_name || value.full_names || 'SEDE PRINCIPAL', department: value.department,
        city: value.city, zone: value.zone || null, address: value.direction,
        latitude: value.latitude === null ? null : Number(value.latitude), longitude: value.longitude === null ? null : Number(value.longitude),
        geolocation_text: value.geolocation_text || null, google_maps_url: value.google_maps_url || null,
        is_main: true, status: true,
      },
      contacts,
      materials: materialIds.map((id: string | number) => ({ id_product: Number(id), frequency: value.frequency as ProviderFrequency, frequency_mode: 'automatic', service_mode: value.service_mode as ProviderServiceMode, status: true })),
      bankAccounts: value.bankAccounts,
    };
  }

  serverErrorsFor(section: string): string[] {
    return this.serverErrors()[section] || [];
  }

  private handleSaveError(error: { error?: { errors?: Array<{ msg?: string; field?: string }> } }) {
    this.loading.set(false);
    this.saveRegistrationDraft(false);
    const errors = error.error?.errors || [];
    const grouped: Record<string, string[]> = {};
    errors.forEach(item => {
      const message = item.msg || 'Revise este dato.';
      const section = item.field || this.errorSection(message);
      (grouped[section] ||= []).push(message);
    });
    this.serverErrors.set(grouped);
    this.markServerErrorControls(grouped);
    this.validationAttempted.set(true);
    const first = this.validationMessages(false)[0];
    const field = errors[0]?.field || '';
    const path = this.serverErrorField(field, errors[0]?.msg || '');
    if (path) setTimeout(() => this.focusValidationField(path));
    else if (first) setTimeout(() => this.focusValidationField(first.path));
  }

  private errorSection(message: string): string {
    const normalized = message.toLocaleLowerCase();
    if (normalized.includes('cuenta bancaria') || normalized.includes('cuenta principal')) return 'bankAccounts';
    if (normalized.includes('contacto')) return 'contacts';
    if (normalized.includes('material')) return 'materials';
    if (normalized.includes('departamento') || normalized.includes('ciudad') || normalized.includes('dirección') || normalized.includes('coordenada')) return 'location';
    return 'company';
  }

  private serverErrorField(field: string, message: string): string | undefined {
    if (field && this.providerForm.get(field) && !(this.providerForm.get(field) instanceof FormArray)) return field;
    if (message.toLowerCase().includes('modalidad de frecuencia') && !message.toLowerCase().includes('por producto')) return 'frequency_mode';
    const match = Object.keys(this.providerForm.controls).find(key => new RegExp(`\\b${key}\\b`, 'i').test(message));
    return match;
  }

  private markServerErrorControls(grouped: Record<string, string[]>) {
    Object.entries(grouped).forEach(([field, messages]) => messages.forEach(message => {
      const path = this.serverErrorField(field, message);
      const control = path ? this.providerForm.get(path) : null;
      if (!control || control.disabled) return;
      control.setErrors({ ...(control.errors || {}), server: message });
      control.markAsTouched();
    }));
  }
  private validateTypeACompany(providerType: any) {
    if (providerType?.code !== 'A') return true;
    const missingFields = [
      ['full_names', 'la razón social'],
      ['number_document', 'el NIT / documento'],
      ['department', 'el departamento de la sede'],
    ].filter(([field]) => !String(this.providerForm.get(field)?.value || '').trim());
    if (!missingFields.length) return true;
    this.saveRegistrationDraft(false);
    missingFields.forEach(([field]) => {
      const control = this.providerForm.get(field);
      control?.setErrors({ ...(control.errors || {}), required: true });
      control?.markAsTouched();
    });
    this.validationAttempted.set(true);
    setTimeout(() => this.focusValidationField(missingFields[0][0]));
    return false;
  }

  selectDocument(type: 'CERTIFICATE' | 'TRACEABILITY_REPORT', event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const acceptedTypes = this.isTypeB() && type === 'CERTIFICATE' ? ['application/pdf', 'image/png', 'image/jpeg'] : ['application/pdf'];
    if (!acceptedTypes.includes(file.type) || file.size > 8 * 1024 * 1024) {
      Swal.fire('Documento no válido', this.isTypeB() ? 'Adjunte un PDF, PNG o JPG de máximo 8 MB.' : 'Adjunte un PDF de máximo 8 MB.', 'warning');
      return;
    }
    this.documentFiles.update(files => ({ ...files, [type]: file }));
  }

  removeDocument(type: 'CERTIFICATE' | 'TRACEABILITY_REPORT') {
    this.documentFiles.update(files => ({ ...files, [type]: undefined }));
  }

  private uploadTypeBCertificate(response: any): Observable<any> {
    const file = this.documentFiles().CERTIFICATE;
    if (!this.isTypeB() || !this.providerForm.get('requires_certificate')?.value || !file) return of(response);
    const providerId = Number(response.provider?.id || this.providerForm.get('id')?.value);
    this.providerForm.patchValue({ id: providerId });
    this.providersService.isEdit = true;
    return this.providersService.uploadProviderCertificate(providerId, file).pipe(map(result => {
      this.storedCertificate.set(result.certificate_file_name);
      this.removeDocument('CERTIFICATE');
      return response;
    }));
  }

  onDocumentDrop(type: 'CERTIFICATE' | 'TRACEABILITY_REPORT', event: DragEvent) {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    this.selectDocument(type, { target: { files: [file] } } as unknown as Event);
  }

  private uploadPendingDocuments(companyId: number): Observable<unknown> {
    const uploads = Object.entries(this.documentFiles()).flatMap(([type, file]) => {
      if (!file) return [];
      const documentType = type as 'CERTIFICATE' | 'TRACEABILITY_REPORT';
      return [this.providersService.uploadCommercialCompanyDocument(companyId, documentType, file).pipe(map(result => {
        this.registeredDocuments.update(documents => [...documents.filter(document => document.document_type !== documentType), result.document]);
        this.removeDocument(documentType);
        return result;
      }))];
    });
    return uploads.length ? forkJoin(uploads) : of([]);
  }

  resetModal() {
    const pendingLockId = this.providersService.pendingEditLockId;
    if (pendingLockId) {
      this.providersService.pendingEditLockId = null;
      this.providersService.releaseEditLock(pendingLockId).subscribe({ error: () => undefined });
    }
    this.draftNotice.set('');
    this.validationAttempted.set(false);
    this.providersService.isInfo = false;
    this.frequencyRequest?.unsubscribe();
    this.mapDrafts = {};
    this.materialFrequencySuggestions.set({});
    this.storedCertificate.set('');
    this.registeredDocuments.set([]);
    this.registeredCommercialUser.set('');
    this.documentFiles.set({});
    this.purchaseSites.set([]);
    this.selectedPurchaseSite.set(null);
    this.purchaseSummary.set({ purchased_kg: 0, paid_amount: 0, pending_amount: 0, active_sites: 0 });
    this.providerPurchases.set([]);
    this.totalPurchasesAmount.set(0);
    this.totalPurchasesCount.set(0);
    this.lastPurchaseDate.set(null);
    this.purchaseHistoryError.set('');
    this.exportingProfile.set(false);
    this.activeTab.set('company');
    this.map?.remove();
    this.map = undefined;
    this.locationMarker = undefined;
    this.locationStatus.set('');
    this.serverErrors.set({});
    this.importingLocation.set(false);
    this.providerForm.enable({ emitEvent: false });
    this.resetForm();
    if(this.types().length > 0) {
      this.providerForm.get('id_type_provider')?.setValue({
        name: this.types()[0].name,
        id: this.types()[0].id!.toString(),
        code: this.types()[0].code,
      });
      this.changeLabelAndForm();
    }
  }

  resetForm() {
    this.originalFullNameForDuplicateCheck = null;
    this.originalCellphoneForDuplicateCheck = null;
    this.providerForm.patchValue({
      id: '',
      full_names: '',
      site_name: '',
      id_sector: '',
      number_document: null,
      cellphone: null,
      direction: null,
      type: '',
      mayorista: true,
      name_contact: null,
      cellphone_contact: null,
      id_category: '',
      id_sucursal: null,
      companyContacts: '',
      company_id: null,
      has_branches: false,
      operating_departments: [], enabled_sucursal_ids: [Number(this.validatorsService.id_sucursal())].filter(Boolean),
      provider_ids: [],
      commercial_name: '', entity_type: 'PRIVATE', id_commercial_user: this.validatorsService.user()?.role === 'COMERCIAL' ? this.validatorsService.user()?.id || null : null,
      service_mode: 'BOTH', origin_channel: 'DIRECT_CONTACT', relationship_status: 'ACTIVE',
      negotiation_condition: '', commercial_observations: '', contact_priority: 'MEDIUM', contact_observations: '', requires_certificate: false,
      usual_service_mode: null, logistics_condition: 'RECUMET_PICKUP', negotiation_mode: null, price_policy: 'LIST_PRICE',
      habitual_price_adjustment: '', commercialized_materials: '', id_categories: [],
      contact_frequency: 'MONTHLY',
      requires_traceability_report: false, general_observations: '',
      department: '', city: '', zone: '', latitude: null, longitude: null, geolocation_text: '', google_maps_url: '',
      frequency: 'MONTHLY', material_ids: [], operational_type: 'RAW_MATERIAL',
      workAreaOrPositionOrUnit: '',
      status: true,
    });
    this.contactRows.clear();
    this.bankAccountRows.clear();
    this.wholesaleMaterialRows.clear();
    this.ensureCollectionRows();
    this.loadDefaultBranchCity();
    this.loadSucursalOptions();
  }

  updateFormLabels(typeCode?: string) {
    const defaultFormConfig = {
      full_names: { label: 'Razón Social / Nombre', view: true },
      number_document: { label: 'NIT / CI', view: true },
      direction: { label: 'Dirección exacta', view: true },
      companyContacts: { label: 'Contactos empresa', view: true },
      id_sector: { label: 'Sector (zonas)', view: true },
      mayorista: { label: 'Tipo entrega (Mayorista / Minorista)', view: true },
      name_contact: { label: 'Nombre persona de contacto', view: true },
      cellphone_contact: { label: 'Celular persona de contacto', view: true },
      workAreaOrPositionOrUnit: { label: 'Área / Cargo / Unidad dependiente', view: true },
      id_category: { label: 'Categoría principal', view: true },
      frequency: { label: 'Frecuencia', view: true },
      cellphone: { label: 'Celular principal', view: true },
      status: { label: 'Estado', view: true },
    };

    switch (typeCode) {
      case 'A':
        this.formP = {
          ...defaultFormConfig,
          full_names: { label: 'Nombre de empresa', view: true },
          number_document: { label: 'NIT empresa', view: true },
          direction: { label: 'Dirección empresa', view: true },
          companyContacts: { label: 'Contactos empresa', view: true },
          workAreaOrPositionOrUnit: { label: 'Área de trabajo o cargo', view: true },
        };
        break;
      case 'B':
        this.formP = {
          ...defaultFormConfig,
          companyContacts: { label: 'Contactos / teléfonos de la empresa', view: true },
          full_names: { label: 'Nombre completo / Razón social', view: true },
          number_document: { label: 'CI / NIT empresa', view: true },
          direction: { label: 'Dirección empresa', view: true },
          workAreaOrPositionOrUnit: { label: 'Área de trabajo o cargo', view: true },
        };
        break;
      case 'C':
        this.formP = {
          ...defaultFormConfig,
          companyContacts: { label: 'Contactos empresa', view: false },
          workAreaOrPositionOrUnit: { label: 'Área / Cargo / Unidad dependiente', view: false },
          id_category: { label: 'Categoría principal', view: false },
          full_names: { label: 'Nombre Completo Mayorista', view: true },
          direction: { label: 'Dirección de la acopiadora mayorista', view: true },
          number_document: { label: 'CI / NIT', view: true },
        };
        break;
      case 'D':
        this.formP = {
          ...defaultFormConfig,
          full_names: { label: 'Nombre completo / razón social', view: true },
          direction: { label: 'Dirección / ubicación', view: true },
          number_document: { label: 'CI / NIT', view: true },
        };
        break;
      case 'F':
        this.formP = {
          ...defaultFormConfig,
          full_names: { label: 'Nombre completo / razón social', view: true },
          number_document: { label: 'CI / NIT', view: true },
          direction: { label: 'Dirección / ubicación', view: true },
          cellphone: { label: 'Celular principal', view: true },
        };
        break;
      default:
        this.formP = { ...defaultFormConfig };
        break;
    }
    // Estos datos siguen siendo necesarios en la ficha de lectura aunque también existan
    // en bloques operativos o colecciones. Solo se ocultan campos redundantes para otros tipos.
    this.formP = {
      ...this.formP,
      id_category: { ...this.formP.id_category, view: typeCode === 'A' ? true : false },
      workAreaOrPositionOrUnit: { ...this.formP.workAreaOrPositionOrUnit, view: typeCode === 'A' ? true : false },
      companyContacts: { ...this.formP.companyContacts, view: typeCode === 'A' ? true : false },
    };
  }

  changeLabelAndForm() {
    const providerTypeControl = this.providerForm.get('id_type_provider');
    const providerTypeShouldBeDisabled = this.providersService?.isInfo
      || (!this.canManageProviderClassification() && !!this.providerForm.get('id')?.value);
    if (providerTypeShouldBeDisabled && providerTypeControl?.enabled) {
      providerTypeControl.disable({ emitEvent: false });
    } else if (!providerTypeShouldBeDisabled && providerTypeControl?.disabled) {
      providerTypeControl.enable({ emitEvent: false });
    }
    const type = this.providerForm.get('id_type_provider')?.value;
    this.updateFormLabels(type?.code);
    if (!this.providersService?.isInfo) {
      const defaults: Record<string, string> = { origin_channel: 'DIRECT_CONTACT', relationship_status: 'ACTIVE', logistics_condition: 'RECUMET_PICKUP', price_policy: 'LIST_PRICE' };
      for (const [field, value] of Object.entries(defaults)) {
        const control = this.providerForm.get(field);
        if (control && !control.value) control.setValue(value, { emitEvent: false });
      }
    }
    const contacts = this.providerForm.get('contacts');
    if (this.supportsMultipleContacts()) contacts?.enable({ emitEvent: false });
    else contacts?.disable({ emitEvent: false });
    this.contactRows.controls.forEach(row => {
      for (const field of ['cellphone']) {
        const control = row.get(field);
        if (this.supportsBranches()) control?.addValidators(Validators.required);
        else control?.removeValidators(Validators.required);
        control?.updateValueAndValidity({ emitEvent: false });
      }
    });
    for (const field of ['full_names', 'department', 'id_commercial_user', 'origin_channel', 'relationship_status', 'material_ids', 'service_mode']) {
      const control = this.providerForm.get(field);
      if (!control) continue;
      if (!control.hasValidator(Validators.required)) control.addValidators(Validators.required);
      control.updateValueAndValidity({ emitEvent: false });
    }
    const enabledBranches = this.providerForm.get('enabled_sucursal_ids');
    enabledBranches?.clearValidators();
    enabledBranches?.updateValueAndValidity({ emitEvent: false });
    for (const field of ['id_categories', 'latitude', 'longitude']) {
      const control = this.providerForm.get(field);
      if (!control) continue;
      if (field === 'id_categories' && this.providersService?.isEdit && !this.providersService?.isInfo) control.addValidators(Validators.required);
      else control.removeValidators(Validators.required);
      if (field === 'latitude') control.addValidators([Validators.min(-90), Validators.max(90)]);
      if (field === 'longitude') control.addValidators([Validators.min(-180), Validators.max(180)]);
      control.updateValueAndValidity({ emitEvent: false });
    }
    const primaryContact = this.providerForm.get('name_contact');
    for (const field of ['cellphone', 'cellphone_contact', 'name_contact', 'companyContacts', 'workAreaOrPositionOrUnit']) {
      const control = this.providerForm.get(field);
      if (this.isTypeD() && field === 'companyContacts') control?.disable({ emitEvent: false });
      else control?.enable({ emitEvent: false });
    }
    if (this.supportsMultipleContacts() || this.isTypeD()) primaryContact?.removeValidators(Validators.required);
    else primaryContact?.addValidators(Validators.required);
    primaryContact?.updateValueAndValidity({ emitEvent: false });
    const requiredTerms = this.usesCommercialTerms();
    const operatingDepartments = this.providerForm.get('operating_departments');
    operatingDepartments?.setValidators(this.supportsBranches() && this.providerForm.get('has_branches')?.value ? Validators.required : []);
    operatingDepartments?.updateValueAndValidity({ emitEvent: false });
    this.providerForm.get('price_policy')?.setValidators(requiredTerms ? [
      Validators.required,
      control => !control.value || this.priceLevels.some(option => option.value === control.value) ? null : { invalidOption: true },
    ] : []);
    this.providerForm.get('logistics_condition')?.setValidators(requiredTerms ? Validators.required : []);
    this.providerForm.get('price_policy')?.updateValueAndValidity({ emitEvent: false });
    this.providerForm.get('logistics_condition')?.updateValueAndValidity({ emitEvent: false });
    if (this.isTypeB()) {
      const status = this.providerForm.get('relationship_status')?.value;
      const statuses: Record<string, string> = { NEW: 'IN_PROGRESS', PROSPECT: 'IN_PROGRESS', FOLLOW_UP: 'IN_PROGRESS', ACTIVE_PROVIDER: 'ACTIVE', INACTIVE: 'DORMANT' };
      if (!this.providersService?.isInfo && statuses[status]) this.providerForm.patchValue({ relationship_status: statuses[status] });
      this.syncWholesaleMaterials();
    }
    if (!this.supportsBranches() && this.activeTab() === 'branches') {
      this.setActiveTab('company');
    }
    if (!this.isTypeDF() && this.activeTab() === 'company') this.initializeLocationMap();
  }
}
