import { Component, computed, inject, Input, OnDestroy, OnInit, signal } from '@angular/core';
import { TransfersService } from '../../services/transfers.service';
import { Subscription } from 'rxjs';
import { Transfer } from '../../interfaces/transfers.interface';
import { ValidatorsService } from 'src/app/services/validators.service';
import { DecimalFormatService } from 'src/app/services/decimal-format.service';

@Component({
  selector: 'app-modal-view-details-transfer',
  templateUrl: './modal-view-details.component.html',
  styleUrls: ['./modal-view-details.component.scss'],
})
export class ModalViewDetailsComponent implements OnInit, OnDestroy{
  transfersService  = inject(TransfersService);
  validatorsService = inject(ValidatorsService);
  decimalFormat     = inject(DecimalFormatService);
  viewDetailsSub$!: Subscription;
  transfer          = signal<Transfer|undefined>(undefined);
  totalQuantityItems = computed(() => this.decimalFormat.quantityText(this.transfer()?.detailsTransfers || []));
  totalQuantityReceivedItems = computed(() => this.decimalFormat.quantityText((this.transfer()?.detailsTransfers || []).map(detail => ({ ...detail, quantity: detail.quantity_received ?? detail.quantity }))));

  getAuthorizerNames(): string {
    const names = (this.transfer()?.reviewNotes || [])
      .flatMap(note => note.resolutionActions || [])
      .map(action => action.approvedUser?.full_names)
      .filter((name): name is string => !!name);
    return [...new Set(names)].join(', ');
  }

  getConsolidatorNames(): string {
    const names = (this.transfer()?.reviewNotes || [])
      .map(note => note.resolvedUser?.full_names)
      .filter((name): name is string => !!name);
    return [...new Set(names)].join(', ');
  }

  getAssignedReviewerNames(): string {
    const names = (this.transfer()?.reviewNotes || [])
      .map(note => note.assignedUser?.full_names)
      .filter((name): name is string => !!name);
    return [...new Set(names)].join(', ');
  }

  ngOnInit(): void {
    this.viewDetailsSub$ = this.transfersService.detailsSubs$.subscribe(transfer => {
      this.transfer.set(transfer);
    });
  }

  ngOnDestroy(): void {
    this.viewDetailsSub$.unsubscribe();
  }
}
