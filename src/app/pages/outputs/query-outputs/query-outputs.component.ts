import { DecimalFormatService } from 'src/app/services/decimal-format.service';
import { DecimalPipe } from '@angular/common';
import {  Component, computed, inject, signal  } from '@angular/core';
import { FormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ValidatorsService } from 'src/app/services/validators.service';
import { OutputService } from '../services/output.service';
import { ClientsService } from '../services/clients.service';
import { Router } from '@angular/router';
import { SucursalesService } from '../../managements/services/sucursales.service';
import { AuthService } from 'src/app/auth/auth.service';
import { MenuItem } from 'primeng/api';
import { ColsTable, SearchFor } from 'src/app/core/components/interfaces/OptionsTable.interface';
import { FormSearchOutputs, Output, Outputs } from '../interfaces/output.interface';
import Swal from 'sweetalert2';
import * as moment from 'moment';
import { Client } from '../interfaces/client.interface';
import { PdfDocumentActionsService } from 'src/app/core/services/pdf-document-actions.service';
import { downloadBlobFile } from 'src/app/core/helpers/download-blob-file';

@Component({
  selector: 'app-query-outputs',
  templateUrl: './query-outputs.component.html',
  styleUrls: ['./query-outputs.component.scss']
})
export class QueryOutputsComponent {
  readonly decimalFormat = inject(DecimalFormatService);
  fb                = inject(FormBuilder);
  validatorsService = inject(ValidatorsService);
  outputService     = inject(OutputService);
  clientsService    = inject(ClientsService);
  router            = inject(Router);
  sucursalService   = inject(SucursalesService);
  authService       = inject(AuthService);
  pdfActions        = inject(PdfDocumentActionsService);
  pipeNumber        = new DecimalPipe('en-US');
  paramsSearch = signal<FormSearchOutputs>({
    type_registry: '',
    type_output: '',
    id_client:'',
    type_pay: '',
    id_storage: '',
    id_sucursal: '',
    status: 'ACTIVE',
    filterBy:'DAY',
    date1: '',
    date2: '',
    type: '',
    query: ''
  });
  minDate!: Date;
  maxDate!: Date;
  buttonItems: MenuItem[] = [
    {
      label: 'Excel',
      icon: 'fa-regular fa-file-excel',
      iconStyle: { 'color': 'var(--color-primary)'},
      command: () => { this.printExcelReport(); }
    },
    {
      label: 'Pdf Detalle',
      icon: 'fas fa-print',
      iconStyle: { 'color': 'var(--color-danger)'},
      command: () => { this.printPdfDetailsReport(); }
    },
    {
      label: 'Excel Detalle',
      icon: 'fa-regular fa-file-excel',
      iconStyle: { 'color': 'var(--color-primary)'},
      command: () => { this.printExcelDetailsReport(); }
    },
  ];
  searchItems = signal<MenuItem[]>([
    {
      label: 'Todos', icon: 'fas fa-list',
      iconStyle: { 'color': 'var(--color-accent-orange)'},
      command: () => {
        this.cols()[0].isLink = false;
        this.paramsSearch().type_pay = '';
        this.paramsSearch().status = 'ACTIVE';
        this.getAllAndSearchOutputs(1,this.rows());
      }
    },
    {
      label: 'Al Contado', icon: 'fa-solid fa-circle-check',
      iconStyle: { 'color': 'var(--color-info)'},
      command: () => {
        this.cols()[0].isLink = false;
        this.paramsSearch().type_pay = 'CONTADO';
        this.paramsSearch().status = 'ACTIVE';
        this.getAllAndSearchOutputs(1,this.rows());
      }
    },
    {
      label: 'A Crédito', icon: 'fa-solid fa-clock-rotate-left',
      iconStyle: { 'color': 'var(--color-primary)'},
      command: () => {
        this.cols()[0].isLink = true;
        this.cols()[0].link = '/accounts/accounts-receivable?v=${value}';
        this.cols()[0].field2 = 'cod';
        this.cols()[0].tooltipMsg = 'Ver cuenta';
        this.paramsSearch().type_pay = 'CREDITO';
        this.paramsSearch().status = 'ACTIVE';
        this.getAllAndSearchOutputs(1,this.rows());
      }
    },
    {
      label: 'Anulados', icon: 'fa-solid fa-trash-can',
      iconStyle: { 'color': 'var(--color-danger)'},
      command: () => {
        this.cols()[0].isLink = false;
        this.paramsSearch().type_pay = '';
        this.paramsSearch().status = 'INACTIVE';
        this.getAllAndSearchOutputs(1,this.rows());
      }
    },
  ]);
  types_registry = computed(() => this.outputService.types_registry());
  types_output   = computed(() => this.outputService.types_output());
  formReport:UntypedFormGroup = this.fb.group({
    filterBy: ['MONTH'],
    dates: [new Date(), [Validators.required]],
    type_registry: [''],
    type_output: [''],
    id_sucursal: ['',[Validators.required]],
    id_storage: [''],
    id_client: [''],
    type_pay: [''],
    status: ['ACTIVE']
  });
  decimalLength     = signal(this.validatorsService.decimalLength());
  decimal           = signal(`1.${this.decimalLength()}-${this.decimalLength()}`);
  cols = signal<ColsTable[]>([
    { field: 'cod', header: 'CÓDIGO' , style:'min-width:100px;max-width:100px;', tooltip: true, footer:'TOTALES'},
    { field: 'voucher', header: 'TIPO V.' , style:'min-width:100px;max-width:100px;', tooltip: true,isTag: true,
      tagValue: (val:boolean)=>  val,
      tagColor: (val:boolean)=> 'info',
      tagIcon: (val:boolean)=>  'fa-solid fa-file'
    },
    {
      field: 'type_registry',
      field2: 'number_registry',
      header: 'TIPO DOC.',
      style: 'min-width:130px;max-width:150px;',
      tooltip: true,
      isDocument: true
    },
    { field: 'date_output', header: 'FECHA V.' , style:'min-width:110px;max-width:110px;', tooltip: true, isDate: true},
    { field: `client.full_names`, header: 'CLIENTE' , style:'min-width:150px;max-width:200px;', tooltip: true, isText:true  },
    { field: `comments`, header: 'OBSERVACIONES' , style:'min-width:100px;max-width:250px;', tooltip: true, isText: true  },
    { field: `total_quantity`, header: 'TOTAL KG' , style:'min-width:100px;max-width:100px;', tooltip: true, isTag: true,
      tagValue: (val:number)=>  this.pipeNumber.transform(val,this.decimal()),
      tagColor: (val:number)=> 'warning',
      tagIcon: (val:number)=>  'fas fa-boxes-stacked'
    },
    { field: `total`, header: 'TOTAL' , style:'min-width:100px;max-width:100px;', tooltip: true, isTag: true,
      tagValue: (val:number)=>  this.pipeNumber.transform(val,this.decimal()),
      tagColor: (val:number)=> 'primary',
      tagIcon: (val:number)=>  'fa-solid fa-sack-dollar'
    },
    { field: `type_output`, header: 'TIPO' , style:'min-width:90px;max-width:90px;', tooltip: true, isTag: true,
      tagValue: (val:string)=>  val,
      tagColor: (val:string)=>  val == 'CONTADO' ? 'primary' :'success',
      tagIcon: (val:string)=>  val == 'CONTADO' ? 'fa-solid fa-circle-check' : 'fa-solid fa-clock-rotate-left'
    },
    { field: 'options', header: 'OPCIONES', style:'min-width:170px;max-width:170px', isButton:true }
  ]);
  searchFor = signal<SearchFor[]>([
    {name: 'NUMBER DOC.', code: 'number_registry'},
    {name: 'CLIENTE', code: 'client.full_names'},
    {name: 'CÓDIGO', code: 'cod'},
    {name: 'COMENTARIOS', code: 'comments'},
    {name: 'BALANZA', code: 'scale.name'},
    {name: 'USUARIO', code: 'user.full_names'},
  ]);
  loading      = signal(false);
  loadError    = signal('');
  rows         = signal(50);
  page         = signal(1);
  type         = signal('');
  query        = signal('');
  outputs      = signal<Outputs|undefined>(undefined);
  clients      = signal<{name:string, code:string}[]>([]);
  types_filtrado = signal([
    {name: 'DIA', code: 'DAY'},
    {name: 'MES', code: 'MONTH'},
    {name: 'AÑO', code: 'YEAR'},
    {name: 'RANGO', code: 'RANGE'},
  ]);
  fieldSort = signal('');
  order     = signal('');
  txtSearchClient      = signal('');
  suggestedClient      = signal<Client[]>([]);
  loadingSearchClient  = signal(false);
  clientSelect         = signal<Client|undefined>(undefined);
  clientHistoryVisible = signal(false);
  clientHistoryLoading = signal(false);
  clientHistory = signal<any>(null);

  ngOnInit(): void {
    this.getAllAndSearchOutputs(1,this.rows());
  }


  getAllAndSearchOutputs(page: number, limit: number,type: string = this.type(), query: string = this.query()) {
    this.formReport.patchValue({id_sucursal:this.validatorsService.id_sucursal()});
    this.formReport.markAllAsTouched();
    if(!this.formReport.valid) return;
    this.formParamsByForm();
    if(!query) {this.loading.set(true);} //not loading in search
    this.loadError.set('');
    this.outputService.getAllAndSearchOutputs(page,limit,this.paramsSearch(),type,query,this.fieldSort(),this.order()).subscribe({
      next: (resp) => {
        this.outputs.set(resp.outputs);
        this.outputs()!.data.forEach((output) => {
          output.options = output.status == 'ACTIVE'  ? [
            {
              label: '', icon: 'fa-solid fa-clock-rotate-left', tooltip: 'Ventas registradas a este cliente',
              class: 'p-button-rounded p-button-info p-button-sm',
              eventClick: () => this.openClientSales(output.client?.id),
            },
            {
              label:'',icon:'fas fa-eye',
              tooltip: 'Ver detalle',
              class:'p-button-rounded p-button-success p-button-sm',
              eventClick: () => {
                this.outputService.detailsSubs$.next(output);
                this.outputService.showModalDetailsInput = true;
              }
            },
            {
              label:'',icon:'fas fa-edit',
              tooltip: this.validatorsService.hasDaysPassedSinceEdit(output.createdAt,30) ? 'La fecha límite de edición ha sido superada.' : 'Editar',
              disabled:  !this.validatorsService.hasDaysPassedSinceEdit(output.createdAt,30) ? this.validatorsService.withPermission('VENTAS','update') : false,
              class:'p-button-rounded p-button-warning p-button-sm  ms-1',
              eventClick: () => {
                this.outputService.resetOutput();
                this.outputService.isEdit = true;
                output.detailsOutput.forEach(resp => {
                  this.outputService.detailSale.update((details) => [
                    ...details,
                    {
                      id: resp.product.id,
                      cod: resp.product.cod,
                      costo: Number(resp.cost),
                      quantity: Number(resp.quantity),
                      import: Number(resp.total),
                      category: resp.product.category,
                      unit: resp.product.unit,
                      description: resp.product.description,
                      id_category: resp.product.category.id,
                      id_unit: resp.product.unit.id,
                      img: resp.product.img,
                      name: resp.product.name,
                      price_select: Number(resp.price),
                      inventariable: resp.product.inventariable,
                      status: true,
                      total_stock: resp.product.total_stock ?? Number(resp.quantity),
                      prices: resp.product.prices,
                    },
                  ]);
                });
                this.outputService.clientSelect.set(output.client!);
                this.outputService.dataOutputForEdit.set(output);
                this.router.navigateByUrl('/outputs/output');
              }
            },
            {
              label:'',icon:'fas fa-print',
              tooltip: 'Imprimir',
              class:'p-button-rounded p-button-sm ms-1',
              eventClick: () => {
                this.outputService.printPdfReport(output.id);
              }
            },
            {
              label:'',icon:'fa-solid fa-trash-can',
              tooltip: 'Anular',
              disabled: this.validatorsService.withPermission('VENTAS','delete'),
              class:'p-button-rounded p-button-danger p-button-sm ms-1',
              eventClick: () => {
                this.anularInput(output);
              }
            },
          ] : [
            {
              label:'',icon:'fas fa-eye',
              tooltip: 'Ver detalle',
              class:'p-button-rounded p-button-success p-button-sm',
              eventClick: () => {
                this.outputService.detailsSubs$.next(output);
                this.outputService.showModalDetailsInput = true;
              }
            },
          ] ;
        });
        const totalOutput = resp.outputs?.totals?.totalOutput ?? 0;
        const totalQuantity = resp.outputs?.totals?.totalQuantity ?? 0;
        this.cols()[7].footer =  this.pipeNumber.transform(totalQuantity,this.decimal()) ?? '0';
        this.cols()[8].footer =  this.pipeNumber.transform(totalOutput,this.decimal()) ?? '0';
      },
      complete: () =>  this.loading.set(false),
      error: (error) => {
        this.loading.set(false);
        this.loadError.set(this.apiError(error, 'No se pudo consultar las ventas. Verifique los filtros e intente nuevamente.'));
      }
    });
  }

  anularInput(output: Output) {
    Swal.fire({
      title: `¿Esta seguro de anular Venta?`,
      text: `Esta apunto de anular la venta: ${output.cod} - ${output.type_registry}:${output.number_registry}`,
      icon: `warning`,
      confirmButtonText: `Si, Anular!`,
      showLoaderOnConfirm: true,
      showCancelButton: true,
      backdrop:true,
      confirmButtonColor: 'var(--color-action-primary)',
      cancelButtonColor: 'var(--color-action-secondary)',
      cancelButtonText: 'Cancelar',
      customClass: { container: 'sweetalert2'},
      preConfirm: () => {
        return new Promise((resolve, reject) => {
          this.outputService.deleteOutput(output.id).subscribe({
            complete: () => resolve(true),
            error: (err) => {
              Swal.showValidationMessage(this.apiError(err, `No se pudo anular la venta ${output.cod}.`));
              resolve(false);
            }
          });
        });
      },
      allowOutsideClick: () => !Swal.isLoading()
    }).then((result) => {
      if(!result.isConfirmed) return;
      if(result.value) {
        this.getAllAndSearchOutputs(1,this.rows());
        Swal.fire({
          title: 'Éxito!',
          text: `La venta fue anulada correctamente, Disponible en la sección de anulados`,
          icon: 'success',
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'sweetalert2'},
        });
      }
    });
  }

  formParamsByForm() {
    this.paramsSearch.update((params)=> {
      const { filterBy, id_sucursal,id_storage,type_registry,type_output, id_client, dates} = this.formReport.value;
      const formatDate1 = filterBy == 'MONTH' ? 'MM' : filterBy == 'YEAR' ? 'YYYY' : 'DD-MM-YYYY';
      const formatDate2 = filterBy == 'MONTH' ? 'YYYY' : 'DD-MM-YYYY';
      return {
        type_registry: type_registry ? type_registry : '',
        id_sucursal: id_sucursal ? id_sucursal : '',
        type_output: type_output ? type_output : '',
        id_storage : id_storage ? id_storage : '',
        id_client: id_client ? id_client : '',
        type_pay: params.type_pay,
        status: params.status,
        filterBy: filterBy,
        date1: filterBy == 'RANGE' ?  moment(dates[0]).format(formatDate1) : moment(dates).format(formatDate1),
        date2: filterBy == 'RANGE' ?  dates[1] ? moment(dates[1]).format(formatDate1) : '' : moment(dates).format(formatDate2),
        type: this.type(),
        query: this.query(),
      }
    });
  }


  onChangeTypesFilter() {
    const type_filter = this.formReport.get('filterBy')?.value;
    if(type_filter == 'RANGE'){
      this.formReport.get('dates')?.setValue([new Date()]);
    } else {
      this.formReport.get('dates')?.setValue(new Date());
    }
  }

  openClientSales(clientId?: number): void {
    if (!clientId) return;
    const params = this.paramsSearch();
    this.clientHistoryVisible.set(true);
    this.clientHistoryLoading.set(true);
    this.clientsService.getSalesHistory(clientId, { ...params }).subscribe({
      next: history => this.clientHistory.set(history),
      error: error => { this.clientHistoryLoading.set(false); Swal.fire('Historial no disponible', this.apiError(error, 'No se pudieron cargar las ventas de este cliente.'), 'error'); },
      complete: () => this.clientHistoryLoading.set(false),
    });
  }

  paginate($rows:any) {
    const {rows, page} = $rows;
    this.rows.set(rows);
    this.page.set(page);
    this.getAllAndSearchOutputs(this.page(),this.rows(),this.type(),this.query())
  }

  customSort($sort:any) {
    let {field, order} = $sort;
    this.fieldSort.set(field);
    this.order.set(order);
  }

  search($query:any) {
    const {type, query} = $query;
    this.type.set(type);
    this.query.set(query);
    this.getAllAndSearchOutputs(1,this.rows(),this.type(),this.query());
  }

  clearInputs() {
    this.formReport.patchValue({
      filterBy: 'DAY',
      dates: new Date(),
      type_registry: '',
      type_output: '',
      id_client: '',
      date_range: '',
      type_pay: '',
      status: 'ACTIVE',
    });
    this.clientSelect.set(undefined);
    this.suggestedClient.set([]);
    this.txtSearchClient.set('');
    this.type.set('');
    this.query.set('');
    this.fieldSort.set('');
    this.order.set('');
    this.paramsSearch.update(params => ({ ...params, type_pay: '', status: 'ACTIVE' }));
    this.getAllAndSearchOutputs(1, this.rows(), '', '');
  }

  printPdfReport() {
    this.formReport.markAllAsTouched();
    if(!this.formReport.valid) return;
    this.formParamsByForm();
    Swal.fire({
      title: 'Generando Reporte!',
      html: `Con los parámetros seleccionados`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.pdfActions.prepareRequest(this.outputService.getReportPdf(this.paramsSearch(),this.fieldSort(),this.order())).subscribe({
            next: (data) => { Swal.close(); this.pdfActions.show(data, 'reporte_ventas.pdf', 'Reporte de ventas'); },
            error: (err) => {
              Swal.close();
              this.showReportError(err);
            },
          });
        });
      },
    });
  }

  printExcelReport() {
    this.formReport.markAllAsTouched();
    if(!this.formReport.valid) return;
    this.formParamsByForm();
    Swal.fire({
      title: 'Generando Reporte!',
      html: `Con los parámetros seleccionados`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.outputService.getReportExcel(this.paramsSearch(),this.fieldSort(),this.order()).subscribe({
            next: (data) => {
              downloadBlobFile(data, 'reporte_ventas.xlsx');
              Swal.close();
            },
            error: (err) => {
              Swal.close();
              this.showReportError(err);
            },
          });
        });
      },
    });
  }


  printPdfDetailsReport() {
    this.formReport.markAllAsTouched();
    if(!this.formReport.valid) return;
    this.formParamsByForm();
    Swal.fire({
      title: 'Generando Reporte!',
      html: `Con los parámetros seleccionados`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.pdfActions.prepareRequest(this.outputService.getReportDetailsPdf(this.paramsSearch())).subscribe({
            next: (data) => { Swal.close(); this.pdfActions.show(data, 'reporte_ventas_detalle.pdf', 'Detalle de ventas'); },
            error: (err) => {
              Swal.close();
              this.showReportError(err);
            },
          });
        });
      },
    });
  }

  printExcelDetailsReport() {
    this.formReport.markAllAsTouched();
    if(!this.formReport.valid) return;
    this.formParamsByForm();
    Swal.fire({
      title: 'Generando Reporte!',
      html: `Con los parámetros seleccionados`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.outputService.getReportDetailsExcel(this.paramsSearch()).subscribe({
            next: (data) => {
              downloadBlobFile(data, 'reporte_ventas_detalle.xlsx');
              Swal.close();
            },
            error: (err) => {
              Swal.close();
              this.showReportError(err);
            },
          });
        });
      },
    });
  }

  private showReportError(error: any) {
    Swal.fire({
      title: 'No se pudo generar el reporte de ventas',
      text: this.apiError(error, 'Verifique las fechas, sucursal y filtros seleccionados e intente nuevamente.'),
      icon: 'error',
      customClass: { container: 'sweetalert2' },
    });
  }

  private apiError(error: any, fallback: string): string {
    const errors = error?.error?.errors;
    if (Array.isArray(errors) && errors.length) return errors.map((item: any) => item?.msg).filter(Boolean).join(' ');
    return error?.error?.msg || error?.error?.message || fallback;
  }

  suggestedsClient(txtSearchClient: string){
    if(txtSearchClient.length==0) {
      this.txtSearchClient.set('');
      this.suggestedClient.set([]);
      return;
    }
    this.loadingSearchClient.set(true);
    this.txtSearchClient.set(txtSearchClient);
    this.suggestedClient.set([]);
    this.clientsService.getAllAndSearch(1,10000,true,'pos',txtSearchClient,'full_names','ASC')
      .subscribe({
        next: (resp) => {
          this.suggestedClient.set(resp.clients.data);
          this.loadingSearchClient.set(false);
        },
        error: (e) => {
          this.loadingSearchClient.set(false);
        }
      });
  }

  selectClient(client: Client) {
    this.suggestedClient.set([]);
    this.txtSearchClient.set('');
    this.clientSelect.set(client);
    this.formReport.get('id_client')?.setValue(this.clientSelect()?.id);
  }

  clearSelectClient() {
    this.clientSelect.set(undefined);
    this.formReport.get('id_client')?.setValue(null);
  }
}
