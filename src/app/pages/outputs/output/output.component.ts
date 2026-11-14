import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ClientsService } from '../services/clients.service';
import { ProductsService } from '../../inventories/services/products.service';
import { OutputService } from '../services/output.service';
import { ComponentsService } from 'src/app/core/services/components.service';
import { Client } from '../interfaces/client.interface';
import { Product } from '../../inventories/interfaces/products.interface';
import { SucursalesService } from '../../managements/services/sucursales.service';
import { Storage } from '../../managements/interfaces/sucursales.interface';
import { AuthService } from 'src/app/auth/auth.service';
import { FormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ValidatorsService } from 'src/app/services/validators.service';
import Swal from 'sweetalert2';
import { ProductAccessContext } from 'src/app/core/constants/product-category-access.constants';

@Component({
  selector: 'app-output',
  templateUrl: './output.component.html',
  styleUrls: ['./output.component.scss']
})
export class OutputComponent implements OnInit {
  readonly productContext = ProductAccessContext.Sales;
  fb                = inject( FormBuilder  );
  clientsService    = inject( ClientsService );
  productService    = inject( ProductsService );
  outputService     = inject( OutputService );
  componentService  = inject( ComponentsService );
  sucursalService   = inject( SucursalesService );
  authService       = inject( AuthService);
  validatorsService = inject(ValidatorsService);

  suggestedClients      = signal<Client[]>([]);
  suggestedProducts     = signal<Product[]>([]);
  txtSearchClient       = signal('');
  txtSearchProduct      = signal('');
  loadingSearchClient   = signal(false);
  loadingSearchProduct  = signal(false);
  storages              = signal<Storage[]>([]);

  totalItems            = computed(() => this.outputService.detailSale().length);
  clientSelect          = computed(() => this.outputService.clientSelect());

  formReport:UntypedFormGroup = this.fb.group({
    id_sucursal: ['',[Validators.required]],
    id_storage: ['',[Validators.required]],
  });

  ngOnInit(): void {
    this.formReport.patchValue({
      id_sucursal: this.validatorsService.id_sucursal(),
      id_storage: this.validatorsService.id_storage() || null
    });
    this.formReport.markAllAsTouched();
    if(!this.outputService.isEdit){
      this.outputService.resetOutput();
    } else {
      const output_edit =  this.outputService.dataOutputForEdit();
      this.formReport.patchValue({id_storage:Number(output_edit?.id_storage)})
    }
  }

  suggestedClient(txtSearchClient: string){
    if(txtSearchClient.length==0) {
      this.txtSearchClient.set('');
      this.suggestedClients.set([]);
      return;
    }
    this.loadingSearchClient.set(true);
    this.txtSearchClient.set(txtSearchClient);
    this.suggestedClients.set([]);
    this.clientsService.getAllAndSearch(1, 1000, true, 'pos' ,txtSearchClient)
        .subscribe({
          next: (resp) => {
            this.suggestedClients.set(resp.clients.data);
            this.loadingSearchClient.set(false);
          },
          error: (err) => {
            this.loadingSearchClient.set(false);
          }
        });
  }

  validateStockBeforeSave(): boolean {
  const exceeds = this.outputService.detailSale().filter(
    prod => prod.quantity > prod.total_stock!
  );

  if (exceeds.length > 0) {
    const list = exceeds.map(p =>
      `• ${p.name}: cantidad ${p.quantity}, stock disponible ${p.total_stock}`
    ).join('\n');

    Swal.fire({
      title: 'Stock insuficiente',
      text: `Los siguientes productos superan el stock:\n${list}`,
      icon: 'warning',
      showClass: { popup: 'animated animate fadeInDown' },
      customClass: { container: 'swal-alert' },
    });
    return false;
  }
  return true;
}

  selectClient(client: Client) {
    this.suggestedClients.set([]);
    this.txtSearchClient.set('');
    this.componentService.clearInputSearch$.next(true);
    this.outputService.clientSelect.set({
      id:client.id,
      cod:client.cod,
      full_names:client.full_names,
      number_document:client.number_document,
      razon_social:client.razon_social,
      email:client.email,
      cellphone:client.cellphone,
      business_name:client.business_name,
      address:client.address,
      type:client.type,
      photo:client.photo,
      id_sucursal:client.id_sucursal,
      status:client.status,
      createdAt:client.createdAt,
      updatedAt:client.updatedAt,
    });
  }

  newClient() {
    this.clientsService.isEdit = false;
    this.clientsService.showModal = true;
  }

  suggestedProduct(txtSearchProduct: string){
    if(txtSearchProduct.length==0) {
      this.txtSearchProduct.set('');
      this.suggestedProducts.set([]);
      return;
    }
    this.loadingSearchProduct.set(true);
    this.txtSearchProduct.set(txtSearchProduct);
    this.suggestedProducts.set([]);
    this.productService.getAllAndSearch(1,1000,true,'pos',txtSearchProduct,true,this.formReport.get('id_sucursal')?.value,this.formReport.get('id_storage')?.value,'id','DESC',false,'',this.productContext)
        .subscribe({
          next: (resp) => {
            this.suggestedProducts.set(resp.products.data);
            this.loadingSearchProduct.set(false);
            if(this.outputService._outputConfig.searchForCode){
              this.addItemCar(this.suggestedProducts()[0]);
              this.componentService.clearInputSearch$.next(true);
            }
          },
          error: (e) => {
            this.loadingSearchProduct.set(false);
          }
        });
  }

  addItemCar(product:Product) {
    if(!this.validateStockAndStorage(product)) return;
    this.outputService.updateDetailSale(product);
    if(this.outputService._outputConfig.clearInputAfterProductSearch){
      this.componentService.clearInputSearch$.next(true);
    }
  }

  addItemCarByViewProduct(product:Product) {
    if(!this.validateStockAndStorage(product)) return;
    this.outputService.updateDetailSale(product);
  }
  addItemCarByCodProduct(product:Product) {
    if(this.outputService._outputConfig.searchForCode){
      if(!this.validateStockAndStorage(product)) return;
      this.addItemCar(product);
      this.componentService.clearInputSearch$.next(false);
    }
  }

validateStockAndStorage(product: Product) {
  this.formReport.markAllAsTouched();
  if (this.formReport.invalid) {
    Swal.fire({
      title: 'Ops, Para ingresar productos!',
      text: `Selecciona una sucursal y un almacén.`,
      icon: 'warning',
      showClass: { popup: 'animated animate fadeInDown' },
      customClass: { container: 'swal-alert' },
    });
    return false;
  }

  // ✅ En edición no validar stock, el producto ya existía en la venta
  if (!this.outputService.isEdit && Number(product.total_stock ?? 0) <= 0) {
    Swal.fire({
      title: 'Producto sin stock disponible',
      text: `${product.cod} - ${product.name} no tiene saldo disponible en el almacén seleccionado. Elija otro almacén o reponga el stock antes de vender.`,
      icon: 'warning',
      showClass: { popup: 'animated animate fadeInDown' },
      customClass: { container: 'swal-alert' },
    });
    return false;
  }

  return true;
}



}
