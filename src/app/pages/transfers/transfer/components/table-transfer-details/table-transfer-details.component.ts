import { Component, computed, inject, signal } from '@angular/core';
import { TransfersService } from '../../../services/transfers.service';
import { ValidatorsService } from 'src/app/services/validators.service';
import { Product } from 'src/app/pages/inventories/interfaces/products.interface';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';

@Component({
  selector: 'app-table-transfer-details',
  templateUrl: './table-transfer-details.component.html',
  styles: [
  ]
})
export class TableTransferDetailsComponent  {
  quantityText = computed(() => this.decimalFormat.quantityText(this.transfersService.detailTransfer()));
  transfersService     = inject( TransfersService );
  validatorsService    = inject( ValidatorsService );
  decimalFormat        = inject( DecimalFormatService );
  totalSummary         = computed(() => Number(this.decimalFormat.sum(this.transfersService.detailTransfer().map(product => product.quantity))));

  availableStock(product: Product): number {
    const available = Number(product.total_available_stock ?? 0);
    return Number.isFinite(available) ? Math.max(available, 0) : 0;
  }


  updateQuantityProduct(event : any, product : Product){
    const requested = Number(event.value ?? 0);
    const quantity = Math.min(Math.max(Number.isFinite(requested) ? requested : 0, 0), this.availableStock(product));
    event.value = quantity;
    product.quantity = quantity;
    this.transfersService.updateDetailSale(product, true, true);  
  }

  updatePriceProduct(event : any, product : Product) {
    product.price_select = event.target.value;
    this.transfersService.updateDetailSale(product, false);
  }
  
  deleteProductForDetailSale(idProduct: number) : void {
    this.transfersService.detailTransfer.update((details)=> {
      const newProducts = details.filter(product => product.id !== idProduct);
      return newProducts;
    }); 
  }

  clearDetailSale() : void {
    this.transfersService.resetTransfer();
  }
}
