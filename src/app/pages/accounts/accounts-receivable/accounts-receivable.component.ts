import { Component, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ValidatorsService } from 'src/app/services/validators.service';
import { ClientsService } from '../../outputs/services/clients.service';
import { AccountsReceivableService } from '../services/accounts-receivable.service';
import { AccountsReceivable, FormSearchAccountsReceivable, AccountReceivable } from '../interfaces/accounts-receivable.interface';
import { Subscription } from 'rxjs';
import { ColsTable, SearchFor } from 'src/app/core/components/interfaces/OptionsTable.interface';
import { MenuItem } from 'primeng/api';
import * as moment from 'moment';
import Swal from 'sweetalert2';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { TableComponent } from 'src/app/core/components/table/table.component';
import { AbonosAccountReceivableAllService } from '../services/abonos-accounts-receivable-all.service';
import { AccountsReceivablesAll } from '../interfaces/abonos-accounts-receivable-all.interface';
import { PdfDocumentActionsService } from 'src/app/core/services/pdf-document-actions.service';

@Component({
  selector: 'app-accounts-receivable',
  templateUrl: './accounts-receivable.component.html',
  styles: [`
    .accounts-receivable-page { border:1px solid var(--color-border); border-radius:var(--radius-xl); background:var(--color-surface); box-shadow:var(--shadow-sm); overflow:hidden; }
    .accounts-receivable-filter-grid { align-items:end; grid-template-columns:repeat(4,minmax(0,1fr)); }
    .accounts-receivable-filter-grid ::ng-deep .p-dropdown, .accounts-receivable-filter-grid ::ng-deep .p-calendar { width:100%; }
    .accounts-receivable-filter-actions { display:flex; flex-wrap:wrap; justify-content:flex-end; align-items:center; gap:8px; margin-top:12px; padding-top:12px; border-top:1px solid var(--color-border); }
    .accounts-receivable-filter-actions ::ng-deep .p-button, .accounts-receivable-filter-actions ::ng-deep .p-splitbutton .p-button { min-height:36px; }
    .accounts-receivable-list-body { padding-top:0; }
    @media (max-width:900px) { .accounts-receivable-filter-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
    @media (max-width:640px) { .accounts-receivable-filter-grid { grid-template-columns:minmax(0,1fr); } .accounts-receivable-filter-actions > * { flex:1 1 100%; } }
  `]
})
export class AccountsReceivableComponent implements OnInit {
  private pdfActions = inject(PdfDocumentActionsService);
  fb = inject(FormBuilder);
  validatorsService = inject(ValidatorsService);
  clientsService = inject(ClientsService);
  activatedRoute = inject(ActivatedRoute);
  accountsReceivableService = inject(AccountsReceivableService);
  abonosAccountReceivableAllService = inject(AbonosAccountReceivableAllService);

  types_registry = signal([{ name: 'FICHA', code: 'FICHA' }, { name: 'BOLETA', code: 'BOLETA' }]);
  clients = signal<{ name: string, code: string }[]>([]);
  loading = signal(false);
  rows = signal(50);
  page = signal(1);
  type = signal('');
  query = signal('');
  txtSearch = signal('');
  pipeNumber = new DecimalPipe('en-US');
  decimalLength = signal(this.validatorsService.decimalLength());
  decimal = signal(`1.${this.decimalLength()}-${this.decimalLength()}`);
  accountsReceivable = signal<AccountsReceivable | undefined>(undefined);
  abonosAccountsReceivables = signal<AccountsReceivablesAll | undefined>(undefined);
  isReloadSub$!: Subscription;
  types_filtrado = signal([
    { name: 'DIA', code: 'DAY' },
    { name: 'MES', code: 'MONTH' },
    { name: 'AÑO', code: 'YEAR' },
    { name: 'RANGO', code: 'RANGE' },
  ]);
  cols = signal<ColsTable[]>([
    { field: 'row_number', header: 'N°', style: 'min-width:56px;max-width:56px;', isIndex: true, activeSortable: false },
    {
      field: 'status_account', header: 'ESTADO', style: 'min-width:60px;max-width:60px; text-align: center;', tooltip: true, footer: 'TOTAL',
      isTag: true,
      tagValue: (val: string) => ' ',
      tagColor: (val: string) => val == 'PAGADO' ? 'primary' : 'success',
      tagIcon: (val: string) => val == 'PAGADO' ? 'fa-solid fa-circle-check' : 'fa-solid fa-clock-rotate-left'
    },
    { field: 'output.cod', header: 'VENTA', style: 'min-width:100px;max-width:100px;', tooltip: true },
    {
      field: 'output.type_registry',
      field2: 'output.number_registry',
      header: 'TIPO DOC.',
      style: 'min-width:130px;max-width:150px;',
      tooltip: true,
      isDocument: true
    },
    { field: 'output.date_output', header: 'FECHA REGISTRO', style: 'min-width:110px;max-width:110px;', tooltip: true, isDate: true },
    {
      field: 'monto_abonado', header: 'MONTO ABONADO', style: 'min-width:130px;max-width:130px;text-align:center;', class: 'erp-table-cell-center', tooltip: true,
      isValueUpdate: true, tagValue: (val: number) => this.pipeNumber.transform(val, this.decimal()),
    },
    {
      field: 'monto_restante', header: 'MONTO RESTANTE', style: 'min-width:130px;max-width:130px;text-align:center;', class: 'erp-table-cell-center', tooltip: true,
      isValueUpdate: true, tagValue: (val: number) => this.pipeNumber.transform(val, this.decimal()),
    },
    {
      field: 'total', header: 'TOTAL', style: 'min-width:100px;max-width:100px;text-align:center;', class: 'erp-table-cell-center', tooltip: true, isTag: true,
      tagValue: (val: number) => this.pipeNumber.transform(val, this.decimal()),
      tagColor: (val: number) => 'primary',
      tagIcon: (val: number) => ''
    },
    { field: `client.full_names`, header: 'CLIENTE', style: 'min-width:150px;max-width:200px;', tooltip: true, isText: true },
    { field: 'options', header: 'OPCIONES', style: 'min-width:120px;max-width:120px', isButton: true, activeSortable: false }
  ]);
  colsAbonos = signal<ColsTable[]>([
    { field: 'date_abono', header: 'FECHA', style: 'min-width:110px;max-width:110px;', tooltip: true, isDate: true, footer: 'TOTALES' },
    { field: 'codes_output', header: 'VENTAS', style: 'min-width:110px;max-width:110px;', tooltip: true, isTextArray: true },
    { field: `client.full_names`, header: 'CLIENTE', style: 'min-width:150px;max-width:200px;', tooltip: true, isText: true },
    {
      field: 'type_payment', header: 'TIPO', style: 'min-width:80px;max-width:80px;', tooltip: true, isTag: true,
      tagValue: (val: boolean) => val,
      tagColor: (val: boolean) => 'success',
      tagIcon: (val: boolean) => ''
    },
    {
      field: 'monto_abono', header: 'PAGO', style: 'min-width:100px;max-width:130px;text-align: end;', tooltip: true, isTag: true,
      tagValue: (val: number) => this.pipeNumber.transform(val, this.decimal()),
      tagColor: (val: number) => 'primary',
      tagIcon: (val: number) => '',
    },
    { field: `comments`, header: 'CONCEPTO', style: 'min-width:150px;max-width:250px;', tooltip: true, isText: true },
    { field: 'options', header: 'OPCIONES', style: 'min-width:120px;max-width:120px', isButton: true, activeSortable: false }
  ]);
  isTableAbonos = signal(false);
  searchFor = signal<SearchFor[]>([
    { name: 'CLIENTE', code: 'client.full_names' },
    { name: 'N° FICHA / BOLETA', code: 'output.number_registry' },
    { name: 'N° VENTA', code: 'output.cod' },
  ]);
  searchForAbonos = signal<SearchFor[]>([{ name: 'VENTA', code: 'codes_output' },]);

  searchItems = signal<MenuItem[]>([
    {
      label: 'Todos', icon: 'fas fa-exchange-alt',
      command: () => {
        this.isTableAbonos.set(false);
        this.paramsSearch().status_account = '';
        this.getAllAndSearchAccountsReceivable(1, this.rows());
      }
    },
    {
      label: 'Pendientes', icon: 'fa-solid fa-clock-rotate-left',
      command: () => {
        this.isTableAbonos.set(false);
        this.paramsSearch().status_account = 'PENDIENTE';
        this.getAllAndSearchAccountsReceivable(1, this.rows());
      }
    },
    {
      label: 'Finalizados', icon: 'fa-solid fa-circle-check',
      command: () => {
        this.isTableAbonos.set(false);
        this.paramsSearch().status_account = 'PAGADO';
        this.getAllAndSearchAccountsReceivable(1, this.rows());
      }
    },
    {
      label: 'Todos los pagos', icon: 'fas fa-cash-register',
      command: () => {
        this.isTableAbonos.set(true);
        this.paramsSearch().status_account = '';
        this.getAllAndSearchAbonosPay(1, this.rows());
      }
    },
  ]);
  formReport: UntypedFormGroup = this.fb.group({
    filterBy: ['YEAR'],
    dates: [new Date(), [Validators.required]],
    type_registry: [''],
    id_client: [''],
    id_sucursal: [''],
  });
  paramsSearch = signal<FormSearchAccountsReceivable>({
    status_account: '',
    type_registry: '',
    id_sucursal: '',
    id_client: '',
    filterBy: 'YEAR',
    date1: moment().format('YYYY'),
    date2: '',
  });
  buttonItems: MenuItem[] = [
    {
      label: 'Lista avanzada',
      icon: 'fa-regular fa-file-excel',
      command: () => {
        if (this.isTableAbonos()) {
          this.printExcelReportAbonos();
        } else {
          this.printExcelReport();
        }
      }
    },
  ];
  id_account_receivable: number = 0;
  fieldSort = signal('output.date_output');
  order = signal('DESC');
  fieldSortAbonos = signal('date_abono');
  orderAbonos = signal('DESC');
  idClient = signal<number | undefined>(undefined);
  @ViewChild(TableComponent) tableComponent!: TableComponent;

  ngOnInit(): void {
    this.activatedRoute.queryParams.subscribe(params => {
      const { c: id_client, v: id_venta } = params;
      if (!id_client && !id_venta) {
        this.getAllAndSearchAccountsReceivable(1, this.rows());
      }
      if (id_venta) {
        this.txtSearch.set(id_venta);
        this.getAllAndSearchAccountsReceivable(1, this.rows(), 'output.cod', id_venta);
      }
      this.idClient.set(id_client);
    })
    this.getAllClients();
    this.isReloadSub$ = this.accountsReceivableService.reloadAccountsReceivable$
      .subscribe((id_account_payable: number) => {
        this.id_account_receivable = id_account_payable;
        if(!this.isTableAbonos()){
          this.getAllAndSearchAccountsReceivable(1, this.rows());
        } else {
          this.getAllAndSearchAbonosPay(1,this.rows());
        }
      });
  }

  getAllClients() {
    this.clientsService.getAllAndSearch(1, 10000, true, '', '', 'full_names', 'ASC').subscribe({
      next: (resp) => {
        this.clients.set([]);
        resp.clients.data.forEach(client => {
          this.clients.update((clients) => {
            return [
              ...clients,
              {
                name: `${client.full_names} - ${client.number_document ?? ''}`,
                code: client.id.toString(),
              },
            ];
          });
        })
        if (this.idClient()) {
          this.formReport.patchValue({ id_client: this.idClient() });
          this.getAllAndSearchAccountsReceivable(1, this.rows());
          this.idClient.set(undefined);
        }
      },
      error: (err) => this.clients.set([])
    });
  }

  getAllAndSearchAccountsReceivable(page: number, limit: number, type: string = '', query: string = '') {
    this.formReport.get('id_sucursal')?.setValue(this.validatorsService.id_sucursal());
    this.formReport.markAllAsTouched();
    if (!this.formReport.valid) return;
    this.formParamsByForm();
    if (!query) { this.loading.set(true); } //not loading in search
    this.accountsReceivableService.getAllAndSearchAccountsReceivable(page, limit, this.paramsSearch(), type, query, this.fieldSort(), this.order()).subscribe({
      next: (resp) => {
        this.accountsReceivable.set(resp.accountsReceivable);
        this.accountsReceivable()!.data.forEach((accountReceivable) => {
          accountReceivable.options = accountReceivable.status_account == 'PENDIENTE' ? [
            {
              label: '', icon: 'fa-solid fa-comment-dollar',
              tooltip: 'Abonar',
              class: 'p-button-rounded p-button-success p-button-sm',
              eventClick: () => {
                this.accountsReceivableService.detailsSubs$.next(accountReceivable);
                this.accountsReceivableService.showModalNewAbono = true;
              }
            },
            {
              label: '', icon: 'fa-solid fa-comments-dollar',
              tooltip: 'Abono multiple',
              class: 'p-button-rounded p-button-info p-button-sm ms-1',
              eventClick: () => {
                this.accountsReceivableService.detailsSubs$.next(accountReceivable);
                this.accountsReceivableService.showModalAccountsClient = true;
              }
            },
            {
              label: '', icon: 'fas fa-eye',
              tooltip: 'Ver abonos',
              class: 'p-button-rounded p-button-success p-button-sm ms-1',
              eventClick: () => {
                this.accountsReceivableService.detailsSubs$.next(accountReceivable);
                this.accountsReceivableService.showModalDetailsAccountReceivable = true;
              }
            },
            {
              label: '', icon: 'fas fa-print',
              tooltip: 'Estado de cuenta',
              disabled: this.validatorsService.withPermission('CUENTAS POR COBRAR', 'reports'),
              class: 'p-button-rounded p-button-info p-button-sm ms-1',
              eventClick: () => {
                this.accountsReceivableService.printAccountReceivablePdf(accountReceivable.id);
              }
            },
          ] : [
            {
              label: '', icon: 'fas fa-eye',
              tooltip: 'Ver abonos',
              class: 'p-button-rounded p-button-success p-button-sm',
              eventClick: () => {
                this.accountsReceivableService.detailsSubs$.next(accountReceivable);
                this.accountsReceivableService.showModalDetailsAccountReceivable = true;
              }
            },
            {
              label: '', icon: 'fas fa-print',
              tooltip: 'Estado de cuenta',
              disabled: this.validatorsService.withPermission('CUENTAS POR COBRAR', 'reports'),
              class: 'p-button-rounded p-button-info p-button-sm ms-1',
              eventClick: () => {
                this.accountsReceivableService.printAccountReceivablePdf(accountReceivable.id);
              }
            },
          ];
        });
        const total_abonados = resp.accountsReceivable?.totals?.total_abonados ?? 0;
        const total_restante = resp.accountsReceivable?.totals?.total_restante ?? 0;
        const total_account = resp.accountsReceivable?.totals?.total_account ?? 0;
        this.cols()[5].footer = this.pipeNumber.transform(total_abonados, this.decimal()) ?? '0';
        this.cols()[6].footer = this.pipeNumber.transform(total_restante, this.decimal()) ?? '0';
        this.cols()[7].footer = this.pipeNumber.transform(total_account, this.decimal()) ?? '0';
      },
      complete: () => {
        this.loading.set(false);
        //solo si es un nuevo abono
        const find_account_payable = this.accountsReceivable()?.data.find((accountsReceivable) => accountsReceivable.id === this.id_account_receivable);
        if (find_account_payable) {
          this.accountsReceivableService.detailsSubs$.next(find_account_payable!);
          this.id_account_receivable = 0;
        }
      },
      error: () => this.loading.set(false)
    });
  }

  getAllAndSearchAbonosPay(page: number, limit: number, type: string = '', query: string = '') {
    this.formReport.get('id_sucursal')?.setValue(this.validatorsService.id_sucursal());
    this.formReport.markAllAsTouched();
    if (!this.formReport.valid) return;
    this.formParamsByForm();
    if (!query) { this.loading.set(true); } //not loading in search
    this.abonosAccountReceivableAllService.getAllAndSearchAbonosReceivablesAll(page, limit, this.paramsSearch(), type, query, this.fieldSortAbonos(), this.orderAbonos()).subscribe({
      next: (resp) => {
        this.abonosAccountsReceivables.set(resp.accountsReceivablesAll);
        this.abonosAccountsReceivables()!.data.forEach((accountReceivable) => {
          accountReceivable.options = [
            {
              label: '', icon: 'fas fa-print',
              tooltip: 'Comprobante',
              disabled: this.validatorsService.withPermission('CUENTAS POR COBRAR', 'reports'),
              class: 'p-button-rounded p-button-info p-button-sm',
              eventClick: () => {
                if (accountReceivable.from_pay_multiple) {
                  this.abonosAccountReceivableAllService.printAbonoMultipleAccountPayablePdf(accountReceivable.id);
                } else {
                  this.accountsReceivableService.printVoucherAbonoAccountReceivablePdf(accountReceivable.ids_abonos_receivables[0]);
                }
              }
            },
            {
              label: '', icon: 'fa-solid fa-trash-can',
              tooltip: 'Anular abono',
              class: 'p-button-rounded p-button-danger p-button-sm ms-1',
              eventClick: () => {
                const idAbono = accountReceivable.from_pay_multiple ? accountReceivable.id: accountReceivable.ids_abonos_receivables[0];
                this.deleteAbono(idAbono,Number(accountReceivable.monto_abono),accountReceivable.from_pay_multiple);
              }
            },
          ];
        });
        const total_abonados = resp.accountsReceivablesAll?.totals?.total_abonados ?? 0;
        this.colsAbonos()[4].footer = this.pipeNumber.transform(total_abonados, this.decimal()) ?? '0';
      },
      complete: () => {
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  formParamsByForm() {
    this.paramsSearch.update((params) => {
      const { filterBy, id_sucursal, id_client, type_registry, id_product, dates } = this.formReport.value;
      const formatDate1 = filterBy == 'MONTH' ? 'MM' : filterBy == 'YEAR' ? 'YYYY' : 'DD-MM-YYYY';
      const formatDate2 = filterBy == 'MONTH' ? 'YYYY' : 'DD-MM-YYYY';
      return {
        type_registry: type_registry ? type_registry : '',
        id_sucursal: id_sucursal ? id_sucursal : '',
        id_product: id_product ? id_product : '',
        id_client: id_client ? id_client : '',
        status_account: params.status_account,
        filterBy: filterBy,
        date1: filterBy == 'RANGE' ? moment(dates[0]).format(formatDate1) : moment(dates).format(formatDate1),
        date2: filterBy == 'RANGE' ? dates[1] ? moment(dates[1]).format(formatDate1) : '' : moment(dates).format(formatDate2),
      }
    });
  }

  printPdfReport() {
    this.formReport.markAllAsTouched();
    if (!this.formReport.valid) return;
    this.formParamsByForm();
    Swal.fire({
      title: 'Generando Reporte!',
      html: `Con los parámetros seleccionados`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.pdfActions.prepareRequest(this.accountsReceivableService.getReportAccountsReceivablePdf(this.paramsSearch(), this.fieldSort(), this.order())).subscribe({
            next: (data) => {
              this.pdfActions.show(data, 'reporte_cuentas_por_cobrar.pdf', 'Reporte de cuentas por cobrar');
              Swal.close();
            },
            error: (err) => {
              Swal.close();
            },
          });
        });
      },
    });
  }

  printPdfReportAbonos() {
    this.formReport.markAllAsTouched();
    if (!this.formReport.valid) return;
    this.formParamsByForm();
    Swal.fire({
      title: 'Generando Reporte!',
      html: `Con los parámetros seleccionados`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.pdfActions.prepareRequest(this.abonosAccountReceivableAllService.getReportAccountsPayableAbonosPdf(this.paramsSearch(), this.type(), this.query(), this.fieldSortAbonos(), this.orderAbonos())).subscribe({
            next: (data) => {
              this.pdfActions.show(data, 'reporte_abonos_cuentas_por_cobrar.pdf', 'Reporte de abonos por cobrar');
              Swal.close();
            },
            error: (err) => {
              Swal.close();
            },
          });
        });
      },
    });
  }

  printExcelReportAbonos() {
    this.formReport.markAllAsTouched();
    if (!this.formReport.valid) return;
    this.formParamsByForm();
    Swal.fire({
      title: 'Generando Reporte!',
      html: `Con los parámetros seleccionados`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.abonosAccountReceivableAllService.getReportAccountsPayableExcel(this.paramsSearch(), this.type(), this.query(), this.fieldSortAbonos(), this.orderAbonos()).subscribe({
            next: (data) => {
              const fileURL = window.URL.createObjectURL(data);
              window.open(fileURL);
              Swal.close();
            },
            error: (err) => {
              Swal.close();
            },
          });
        });
      },
    });
  }

  printExcelReport() {
    this.formReport.markAllAsTouched();
    if (!this.formReport.valid) return;
    this.formParamsByForm();
    Swal.fire({
      title: 'Generando Reporte!',
      html: `Con los parámetros seleccionados`,
      didOpen: () => {
        Swal.showLoading();
        new Promise((resolve, reject) => {
          this.accountsReceivableService.getReportAccountsReceivableExcel(this.paramsSearch(), this.fieldSort(), this.order()).subscribe({
            next: (data) => {
              const fileURL = window.URL.createObjectURL(data);
              window.open(fileURL);
              Swal.close();
            },
            error: (err) => {
              Swal.close();
            },
          });
        });
      },
    });
  }

  clearInputs() {
    this.formReport.patchValue({
      filterBy: 'YEAR',
      dates: new Date(),
      type_registry: '',
      id_client: '',
    });
    this.searchByFilters();
  }

  onChangeTypesFilter() {
    const type_filter = this.formReport.get('filterBy')?.value;
    if (type_filter == 'RANGE') {
      this.formReport.get('dates')?.setValue([new Date()]);
    } else {
      this.formReport.get('dates')?.setValue(new Date());
    }
  }

  paginate($rows: any) {
    const { rows, page } = $rows;
    this.rows.set(rows);
    this.page.set(page);
    if (!this.isTableAbonos()) {
      this.getAllAndSearchAccountsReceivable(this.page(), this.rows(), this.type(), this.query());
    } else {
      this.getAllAndSearchAbonosPay(this.page(), this.rows(), this.type(), this.query())
    }
  }

  customSort($sort: any) {
    let { field, order } = $sort;
    if (!this.isTableAbonos()) {
      this.fieldSort.set(field);
      this.order.set(order);
    } else {
      this.fieldSortAbonos.set(field);
      this.orderAbonos.set(order);
    }
  }

  search($query: any) {
    const { type, query } = $query;
    this.type.set(type);
    this.query.set(query);
    if (!this.isTableAbonos()) {
      this.getAllAndSearchAccountsReceivable(1, this.rows(), this.type(), this.query());
    } else {
      this.getAllAndSearchAbonosPay(1, this.rows(), this.type(), this.query());
    }
  }

  searchByFilters() {
    if (!this.isTableAbonos()) {
      this.getAllAndSearchAccountsReceivable(1, this.rows());
    } else {
      this.getAllAndSearchAbonosPay(1, this.rows());
    }
  }

  deleteAbono(id_abono: number, monto: number, multiple: boolean): void {
    Swal.fire({
      title: `¿Esta seguro de anular Abono?`,
      text: `Esta apunto de anular el abono de: ${monto}`,
      icon: `warning`,
      confirmButtonText: `Si, Anular!`,
      showLoaderOnConfirm: true,
      showCancelButton: true,
      backdrop: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      cancelButtonText: 'Cancelar',
      customClass: { container: 'sweetalert2' },
      preConfirm: () => {
        if (multiple) {
          return new Promise((resolve, reject) => {
            this.abonosAccountReceivableAllService.deleteAbonoAccountReceivableMultiple(id_abono).subscribe({
              complete: () => resolve(true),
              error: (err) => {
                resolve(false);
              }
            });
          });
        } else {
          return new Promise((resolve, reject) => {
            this.accountsReceivableService.deleteAbonoAccountReceivable(id_abono).subscribe({
              complete: () => resolve(true),
              error: (err) => {
                resolve(false);
              }
            });
          });
        }
      },
      allowOutsideClick: () => !Swal.isLoading()
    }).then((result) => {
      if (!result.isConfirmed) return;
      if (result.value) {
        this.accountsReceivableService.reloadAccountsReceivable$.next(0);
        Swal.fire({
          title: 'Éxito!',
          text: `El abono fue anulado correctamente`,
          icon: 'success',
          showClass: { popup: 'animated animate fadeInDown' },
          customClass: { container: 'sweetalert2' },
        });
      }
    });
  }
}

