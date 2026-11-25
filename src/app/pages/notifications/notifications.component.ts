import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NotificationsService, AppNotification } from 'src/app/services/notifications.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-notifications',
  templateUrl: './notifications.component.html',
  styleUrls: ['./notifications.component.scss']
})
export class NotificationsComponent implements OnInit {
  notificationsService = inject(NotificationsService);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  notifications = signal<AppNotification[]>([]);
  notificationTypes = signal<string[]>([]);
  selectedNotification = signal<AppNotification | null>(null);
  loading = signal<boolean>(false);
  totalRecords = signal<number>(0);
  page = signal<number>(1);
  limit = signal<number>(10);

  filterForm: FormGroup = this.fb.group({
    query: [''],
    level: [''],
    status: [''],
    type: ['']
  });

  statusOptions = [
    { label: 'Todas', value: '' },
    { label: 'Leídas', value: 'read' },
    { label: 'No leídas', value: 'unread' }
  ];
  priorityOptions = [
    { label: 'Todas las prioridades', value: '' },
    { label: 'Crítica', value: 'CRITICAL' },
    { label: 'Alta', value: 'HIGH' },
    { label: 'Media', value: 'MEDIUM' },
    { label: 'Baja', value: 'LOW' }
  ];
  typeOptions: Array<{ label: string; value: string }> = [];

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const notificationId = Number(params.get('notificationId'));
      if (!notificationId) return;
      const selected = this.notificationsService.selectedNotification();
      if (selected?.id === notificationId) this.selectedNotification.set(selected);
      else {
        const visible = this.notifications().find(item => item.id === notificationId);
        if (visible) this.selectedNotification.set(visible);
      }
    });
    this.loadHistory();
  }

  loadHistory(page: number = 1): void {
    this.loading.set(true);
    this.page.set(page);
    const { query, level, status, type } = this.filterForm.value;

    this.notificationsService.getNotificationsHistory(page, this.limit(), query, level, status, type).subscribe({
      next: (resp) => {
        if (resp?.ok) {
          this.notifications.set(resp.notifications.data || []);
          this.totalRecords.set(resp.notifications.total || 0);
          this.notificationTypes.set(resp.types || []);
          this.typeOptions = [
            { label: 'Todos los tipos', value: '' },
            ...this.notificationTypes().map(value => ({ label: this.formatType(value), value }))
          ];
          const selectedId = Number(this.route.snapshot.queryParamMap.get('notificationId'));
          const selected = this.notifications().find(item => item.id === selectedId);
          if (selected) this.selectedNotification.set(selected);
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  onSearch(): void { this.loadHistory(1); }

  onReset(): void {
    this.filterForm.reset({ query: '', level: '', status: '', type: '' });
    this.loadHistory(1);
  }

  markAsRead(item: AppNotification): void {
    if (item.is_read) return;
    this.notificationsService.markAsRead([item.id]).subscribe({
      next: () => item.is_read = true
    });
  }

  markAllAsRead(): void {
    const unreadExist = this.notifications().some(item => !item.is_read) || this.notificationsService.notifications().length > 0;
    if (!unreadExist) {
      Swal.fire('Información', 'No hay notificaciones pendientes de lectura.', 'info');
      return;
    }
    this.notificationsService.markAsRead([]).subscribe({ next: () => this.loadHistory(this.page()) });
  }

  openDetails(item: AppNotification): void {
    this.selectedNotification.set(item);
    if (!item.is_read) this.markAsRead(item);
    this.router.navigate([], { relativeTo: this.route, queryParams: { notificationId: item.id }, queryParamsHandling: 'merge' });
  }

  closeDetails(): void {
    this.selectedNotification.set(null);
    this.router.navigate([], { relativeTo: this.route, queryParams: { notificationId: null }, queryParamsHandling: 'merge' });
  }

  openDestination(item: AppNotification): void {
    const destination = this.notificationsService.getNotificationDestination(item);
    if (destination) this.router.navigate([destination.path], { queryParams: destination.queryParams });
  }

  priorityLabel(level: string): string {
    const labels: Record<string, string> = {
      DANGER: 'Crítica', CRITICAL: 'Crítica', WARNING: 'Alta', HIGH: 'Alta',
      MEDIUM: 'Media', INFO: 'Baja', LOW: 'Baja'
    };
    return labels[(level || '').toUpperCase()] || 'Baja';
  }

  priorityClass(level: string): string {
    const value = (level || '').toUpperCase();
    if (['DANGER', 'CRITICAL'].includes(value)) return 'erp-badge-danger';
    if (['WARNING', 'HIGH'].includes(value)) return 'notification-priority-high';
    if (value === 'MEDIUM') return 'notification-priority-medium';
    return 'notification-priority-low';
  }

  iconClass(item: AppNotification): string {
    const type = (item.type || '').toUpperCase();
    if (type.startsWith('TRANSFER')) return 'fa-solid fa-right-left';
    if (type.startsWith('PAYABLE')) return 'fa-solid fa-file-invoice-dollar';
    if (type === 'CAJA') return 'fa-solid fa-cash-register';
    if (['DANGER', 'CRITICAL'].includes((item.level || '').toUpperCase())) return 'fa-solid fa-triangle-exclamation';
    return 'fa-solid fa-bell';
  }

  formatType(type: string): string {
    return (type || 'General').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase());
  }

  onPageChange(event: any): void {
    this.limit.set(event.rows);
    this.loadHistory((event.first / event.rows) + 1);
  }
}
