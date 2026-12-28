import { Component, inject, OnInit } from '@angular/core';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';
import { AccordionModule } from 'primeng/accordion';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { TransfersService } from '../transfers/services/transfers.service';
import { CategoriesService } from '../inventories/services/categories.service';
import { ProductsService } from '../inventories/services/products.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { PdfDocumentActionsService } from 'src/app/core/services/pdf-document-actions.service';
import { downloadBlobFile } from 'src/app/core/helpers/download-blob-file';

@Component({
  standalone: true, selector: 'app-reception-differences',
  imports: [CommonModule, ReactiveFormsModule, DropdownModule, AccordionModule],
  template: `
  <main class="erp-section min-w-0">
    <h1 class="text-lg font-medium text-erp-text">Mermas y Excedentes de Recepción</h1>
    <p-accordion [activeIndex]="-1"><p-accordionTab header="Filtros de recepción">
      <form [formGroup]="filters" class="erp-form-grid cols-3" (ngSubmit)="query()">
        <label class="erp-field">Categoría<p-dropdown [options]="categories" optionLabel="name" optionValue="id" formControlName="id_category" [showClear]="true" [filter]="true" placeholder="Todas" appendTo="body" (onChange)="filters.patchValue({id_product:null})"></p-dropdown></label>
        <label class="erp-field">Producto<p-dropdown [options]="filteredProducts" optionLabel="name" optionValue="id" formControlName="id_product" [showClear]="true" [filter]="true" filterBy="cod,name" placeholder="Todos" appendTo="body"></p-dropdown></label>
        <label class="erp-field">Desde<input type="date" class="erp-input" formControlName="from"></label>
        <label class="erp-field">Hasta<input type="date" class="erp-input" formControlName="to"></label>
        <label class="erp-field">Tipo<select class="erp-input" formControlName="kind"><option value="">Todos</option><option value="MERMA">Mermas</option><option value="EXCEDENTE">Excedentes</option></select></label>
        <label class="erp-field">Vista<select class="erp-input" formControlName="summary"><option value="false">Detalle</option><option value="true">Resumen mensual</option></select></label>
        <button class="erp-btn erp-btn-primary" type="submit" [disabled]="busy">Consultar</button>
      </form>
    </p-accordionTab></p-accordion>
    <div class="flex flex-wrap gap-2 my-3">
      <button type="button" class="erp-btn erp-btn-secondary" [disabled]="busy || !result" (click)="export('xlsx')">Excel</button>
      <button type="button" class="erp-btn erp-btn-secondary" [disabled]="busy || !result" (click)="export('pdf')">PDF</button>
      <span role="status">{{busy ? 'Consultando…' : total + ' filas'}}</span>
    </div>
    <div class="overflow-auto" *ngIf="result" tabindex="0" aria-label="Resultados de diferencias">
      <table class="erp-operational-table w-full"><thead><tr><th *ngFor="let header of result.headers">{{header}}</th></tr></thead>
      <tbody><tr *ngFor="let row of result.body.slice((page-1)*limit,page*limit)"><td *ngFor="let cell of row; let column = index">{{formatResultCell(cell, column)}}</td></tr>
      <tr *ngIf="!total"><td [attr.colspan]="result.headers.length">Sin diferencias para los filtros aplicados.</td></tr></tbody></table>
    </div>
    <nav class="flex flex-wrap items-center gap-2 mt-3" aria-label="Paginación">
      <button type="button" class="erp-btn erp-btn-secondary" (click)="page=page-1" [disabled]="busy || page<=1">Anterior</button>
      <span>Página {{page}} de {{pages}}</span>
      <button type="button" class="erp-btn erp-btn-secondary" (click)="page=page+1" [disabled]="busy || page>=pages">Siguiente</button>
    </nav>
  </main>`
})
export class ReceptionDifferencesComponent implements OnInit {
  private readonly decimalFormat = inject(DecimalFormatService);
  formatResultCell(value: string | number, column: number): string | number {
    return ['Enviado', 'Recibido', 'Cantidad'].includes(this.result?.headers[column] || '') && typeof value === 'number'
      ? this.decimalFormat.format(value) : value;
  }
  private fb = inject(FormBuilder);
  private service = inject(TransfersService);
  private validators = inject(ValidatorsService);
  private categoryService = inject(CategoriesService);
  private productService = inject(ProductsService);
  private pdf = inject(PdfDocumentActionsService);
  categories: any[] = []; products: any[] = [];
  result?: { headers: string[]; body: (string|number)[][] };
  busy = false; page = 1; limit = 50;
  private applied: Record<string,string> = {};
  filters = this.fb.group({ from: [''], to: [''], id_category: [null as number|null], id_product: [null as number|null], kind: [''], summary: ['false'] });
  get filteredProducts() { return this.products.filter(p => !this.filters.value.id_category || p.id_category === this.filters.value.id_category); }
  get total() { return this.result?.body.length || 0; }
  get pages() { return Math.max(1, Math.ceil(this.total/this.limit)); }
  ngOnInit() {
    this.categoryService.getInventoryCategorySelect().subscribe({ next: r => this.categories = r.categories || [], error: () => this.fail() });
    this.productService.getInventorySelectProducts('',5000).subscribe({ next: r => this.products = r.products || [], error: () => this.fail() });
    this.query();
  }
  query() {
    const value = this.filters.getRawValue();
    this.applied = Object.fromEntries(Object.entries({...value, id_sucursal: this.validators.id_sucursal()}).map(([k,v])=>[k,String(v ?? '')]));
    this.busy = true; this.result = undefined; this.page = 1;
    this.service.receptionDifferences(this.applied).pipe(finalize(()=>this.busy=false)).subscribe({next:r=>this.result=r,error:()=>this.fail()});
  }
  export(format: string) {
    this.busy = true;
    const request = this.service.exportDifferences({...this.applied,format});
    if(format==='pdf') this.pdf.prepareRequest(request).pipe(finalize(()=>this.busy=false)).subscribe({next:r=>this.pdf.show(r,'diferencias.pdf','Mermas y Excedentes de Recepción'),error:()=>this.fail()});
    else request.pipe(finalize(()=>this.busy=false)).subscribe({next:r=>downloadBlobFile(r,'diferencias.xlsx'),error:()=>this.fail()});
  }
  private fail() { Swal.fire('No se pudo consultar el reporte','Revise los filtros y sus permisos de acceso.','error'); }
}
