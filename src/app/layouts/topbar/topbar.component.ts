import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, EventEmitter, HostListener, Inject, Input, OnDestroy, OnInit, Output, ViewChild, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { AuthService } from 'src/app/auth/auth.service';
import { LanguageService } from 'src/app/core/services/language.service';
import { Sucursal } from 'src/app/pages/managements/interfaces/sucursales.interface';
import { SucursalesService } from 'src/app/pages/managements/services/sucursales.service';
import { FormBuilder, FormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { ValidatorsService } from 'src/app/services/validators.service';
import { Subscription } from 'rxjs';
import Swal from 'sweetalert2';

import { AppNotification, NotificationsService } from 'src/app/services/notifications.service';
import { TransferReviewService } from 'src/app/services/transfer-review.service';
import { EventService } from 'src/app/core/services/event.service';

@Component({
  selector: 'app-topbar',
  templateUrl: './topbar.component.html',
  styleUrls: ['./topbar.component.scss']
})
export class TopbarComponent implements OnInit, OnDestroy{
  @ViewChild('globalSearch') globalSearch?: ElementRef<HTMLInputElement>;
  element:any;
  cookieValue:any;
  flagvalue:any;
  countryName:any;
  valueset:any;
  defaultAvatar = 'assets/img/not-user.jpg';
  get userAvatar(): string {
    const photo = this.authService.getUser?.photo;
    return photo && photo !== 'NONE' ? photo : this.defaultAvatar;
  }
  userDropdownOpen = signal(false);
  notificationsDropdownOpen = signal(false);
  themeMode = signal<'light' | 'dark'>('light');

  constructor(@Inject(DOCUMENT) private document: any, private router: Router,
              public languageService: LanguageService,
              public translate: TranslateService,
              public authService: AuthService,
              private eventService: EventService) {
  }

  listLang = [
    { text: 'Español', flag: 'assets/images/flags/spain.jpg', lang: 'es' },
    { text: 'English', flag: 'assets/images/flags/us.jpg', lang: 'en' },
  ];

  openMobileMenu: boolean =  false;

  @Output() settingsButtonClicked = new EventEmitter();
  @Output() mobileMenuButtonClicked = new EventEmitter();
  @Input() mobileMenuOpen = false;
  @Input() desktopSidebarHidden = false;
  @Input() sidebarCondensed = false;
  @Input() isMobileViewport = false;
  @Input() mobileMenuControls = 'app-sidebar';
  cities: any[] | undefined;
  selectedCity: any | undefined;
  fb                = inject( FormBuilder  );
  sucursalService   = inject(SucursalesService);
  validatorsService = inject(ValidatorsService);
  notificationsService = inject(NotificationsService);
  transferReviewService = inject(TransferReviewService);
  form:UntypedFormGroup = this.fb.group({
    id_sucursal: ['',[Validators.required]],
    id_storage: ['',[Validators.required]],
  });
  sucursales  = signal<Sucursal[]>([]);
  isReloadSub$!: Subscription;
  private themeSubscription?: Subscription;

  ngOnInit() {
    this.openMobileMenu = false;
    this.element = document.documentElement;
    this.themeMode.set(this.document.body.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light');
    this.themeSubscription = this.eventService.subscribe('changeMode', (mode: 'light' | 'dark') => {
      this.themeMode.set(mode === 'dark' ? 'dark' : 'light');
    });
    this.cookieValue = localStorage.getItem('lang'); 
    const val = this.listLang.filter(x => x.lang === this.cookieValue);
    this.countryName = val.map(element => element.text);
    if (val.length === 0) {
      if (this.flagvalue === undefined) { this.valueset = 'assets/images/flags/us.jpg'; }
    } else {
      this.flagvalue = val.map(element => element.flag);
    }
    this.getAllSucursales();
    this.loadNotifications();
    this.isReloadSub$ = this.validatorsService.reload_sucursal_storages$.subscribe(resp => {
      this.getAllSucursales();
    });
  }

  ngOnDestroy(): void {
    this.themeSubscription?.unsubscribe();
    this.isReloadSub$?.unsubscribe();
  }

  toggleTheme(): void {
    const nextTheme = this.themeMode() === 'dark' ? 'light' : 'dark';
    this.themeMode.set(nextTheme);
    this.eventService.broadcast('changeMode', nextTheme);
  }

  toggleUserDropdown(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.notificationsDropdownOpen.set(false);
    this.userDropdownOpen.update(v => !v);
  }

  closeUserDropdown(): void {
    this.userDropdownOpen.set(false);
  }

  toggleNotificationsDropdown(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.userDropdownOpen.set(false);
    this.notificationsDropdownOpen.update(v => !v);
    if (this.notificationsDropdownOpen()) {
      this.loadNotifications();
    }
  }

  closeNotificationsDropdown(): void {
    this.notificationsDropdownOpen.set(false);
  }

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    if (target) {
      target.src = this.defaultAvatar;
    }
  }

  loadNotifications() {
    this.notificationsService.requestNotificationPermission();
    this.notificationsService.getUnreadNotifications().subscribe();
  }

  markAllNotificationsAsRead() {
    this.notificationsService.markAsRead([]).subscribe();
  }

  openNotification(item: AppNotification): void {
    if (!item.is_read) {
      this.notificationsService.markAsRead([item.id]).subscribe();
    }
    this.closeNotificationsDropdown();

    const destination = this.notificationsService.getNotificationDestination(item);
    if (destination) {
      this.router.navigate([destination.path], { queryParams: destination.queryParams });
      return;
    }

    this.notificationsService.selectedNotification.set(item);
    this.router.navigate(['/notifications'], { queryParams: { notificationId: item.id } });
  }

  openNotificationHistory(): void {
    this.closeNotificationsDropdown();
    this.router.navigate(['/notifications']);
  }

  //** Asignar sucursales al selector, segun solo las sucursales asignadas al usuario logueado */
  getAllSucursales() {
    this.sucursalService.getAllAndSearch(1,100,true).subscribe({
      next: (resp) => {
        this.sucursales.set(resp.sucursales.data);
        if(this.authService.getUser.role != 'ADMINISTRADOR'){
          const sucursalesTemp = this.sucursales();
          this.sucursales.set(sucursalesTemp.filter((sucursal: Sucursal) =>
            this.authService.getUser?.assign_sucursales!.some((resp) => sucursal.id === resp.id_sucursal)
          ));
        }
      },
      complete: () => {
        if(this.sucursales().length == 0){
          Swal.fire({ 
            title: 'Ops! No tienes sucursal asignado', 
            text: `Indica al administrador que se te asigne`,
            icon: 'warning', 
            showClass: { popup: 'animated animate fadeInDown' },
            customClass: { container: 'swal-alert'},
          }).then(() => this.authService.logout());
        }
        const idSucursal = Number(localStorage.getItem('id_sucursal')) || this.sucursales()[0]?.id;
        const idStorage = Number(localStorage.getItem('id_storage')) || null;
        if (!idSucursal || !this.setWorkContext(idSucursal, idStorage)) {
          Swal.fire('Ops!', 'La sucursal seleccionada no tiene almacenes activos.', 'warning');
          return;
        }
        this.form.patchValue({ id_sucursal: this.validatorsService.id_sucursal(), id_storage: this.validatorsService.id_storage() });
        this.transferReviewService.checkCurrentContext(true).subscribe();
      }
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target) {
      if (!target.closest('#page-header-user-dropdown') && !target.closest('.user-dropdown-menu')) {
        this.userDropdownOpen.set(false);
      }
      if (!target.closest('#page-header-notifications-dropdown') && !target.closest('.notifications-dropdown-menu')) {
        this.notificationsDropdownOpen.set(false);
      }
    }
  }

  @HostListener('document:keydown', ['$event'])
  focusGlobalSearch(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.userDropdownOpen.set(false);
      this.notificationsDropdownOpen.set(false);
      return;
    }
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    const target = event.target as HTMLElement | null;
    const isEditing = target?.matches('input, textarea, select, [contenteditable="true"]');
    if (isEditing && target !== this.globalSearch?.nativeElement) return;
    event.preventDefault();
    this.globalSearch?.nativeElement.focus();
  }

  setWorkContext(idSucursal: number, preferredStorageId?: number | null): boolean {
    return this.validatorsService.setWorkContext(this.sucursales(), idSucursal, preferredStorageId);
  }

  setStoragesBySucursal(reload:boolean = true) {
    this.form.markAllAsTouched();
    if(!this.form.valid) return;
    if(reload) {
      this.validatorsService.reload.set(true);
      setTimeout(() => {
        this.validatorsService.reload.set(false);
      }, 100);
    }
    const idSucursal = Number(this.form.get('id_sucursal')?.value);
    if (!this.setWorkContext(idSucursal, null)) {
      this.form.get('id_storage')?.setValue(null);
      Swal.fire('Ops!', 'La sucursal seleccionada no tiene almacenes activos.', 'warning');
      return;
    }
    this.form.get('id_storage')?.setValue(this.validatorsService.id_storage());
    this.transferReviewService.checkCurrentContext(true).subscribe();
  }

  setStorage() {
    const idSucursal = Number(this.form.get('id_sucursal')?.value);
    const idStorage = Number(this.form.get('id_storage')?.value);
    if (!this.setWorkContext(idSucursal, idStorage)) return;
    this.transferReviewService.checkCurrentContext(true).subscribe();
    this.validatorsService.reload.set(true);
    setTimeout(() => this.validatorsService.reload.set(false), 100);
  }

  setLanguage(text: string, lang: string, flag: string) {
    this.countryName = text;
    this.flagvalue = flag;
    this.cookieValue = lang;
    this.languageService.setLanguage(lang);
  }

  /**
   * Toggles the right sidebar
   */
  toggleRightSidebar() {
    this.settingsButtonClicked.emit();
  }

  /**
   * Toggle the menu bar when having mobile screen
   */
  toggleMobileMenu(event: any) {
    event.preventDefault();
    this.mobileMenuButtonClicked.emit();
  }

  /**
   * Logout the user
   */
  logout() {
    this.closeUserDropdown();
    this.authService.logout();
  }

  /**
   * Fullscreen method
   */
  fullscreen() {
    document.body.classList.toggle('fullscreen-enable');
    if (
      !document.fullscreenElement && !this.element.mozFullScreenElement &&
      !this.element.webkitFullscreenElement) {
      if (this.element.requestFullscreen) {
        this.element.requestFullscreen();
      } else if (this.element.mozRequestFullScreen) {
        /* Firefox */
        this.element.mozRequestFullScreen();
      } else if (this.element.webkitRequestFullscreen) {
        /* Chrome, Safari and Opera */
        this.element.webkitRequestFullscreen();
      } else if (this.element.msRequestFullscreen) {
        /* IE/Edge */
        this.element.msRequestFullscreen();
      }
    } else {
      if (this.document.exitFullscreen) {
        this.document.exitFullscreen();
      } else if (this.document.mozCancelFullScreen) {
        /* Firefox */
        this.document.mozCancelFullScreen();
      } else if (this.document.webkitExitFullscreen) {
        /* Chrome, Safari and Opera */
        this.document.webkitExitFullscreen();
      } else if (this.document.msExitFullscreen) {
        /* IE/Edge */
        this.document.msExitFullscreen();
      }
    }
  }
}
