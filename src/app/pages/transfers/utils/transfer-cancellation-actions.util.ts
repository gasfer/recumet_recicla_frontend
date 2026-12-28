import { Transfer } from '../interfaces/transfers.interface';

export const isTransferCancellationAdministrator = (role?: string | null): boolean => role === 'ADMINISTRADOR';

export const receptionCancellationMessage = (transfer: Transfer): string => (
  transfer.reception_cancellation?.reason
  || 'La recepción tiene conciliaciones, retenciones o acciones pendientes.'
);

export const canCancelReception = (transfer: Transfer): boolean => (
  transfer.status === 'RECEIVED' && transfer.reception_cancellation?.enabled === true
);

export const transferShippingStatus = (transfer: Transfer): string => {
  if (transfer.status === 'RECEIVED') return 'Recepcionado';
  if (transfer.status === 'ANULADO') return 'Anulado';
  return transfer.weighing ? 'Enviado · pendiente de recepción' : 'Enviado · en tránsito';
};
