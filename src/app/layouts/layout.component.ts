import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import {
  LAYOUT_VERTICAL, LAYOUT_HORIZONTAL, LAYOUT_WIDTH, TOPBAR, LAYOUT_MODE, SIDEBAR_TYPE
} from './layouts.model';
import { EventService } from '../core/services/event.service';
import { ActivationEnd, Router } from '@angular/router';
import { Subscription, filter, map } from 'rxjs';
import { ValidatorsService } from '../services/validators.service';
import { ExpandedSidebarType, SidebarPreferencesService } from '../core/services/sidebar-preferences.service';
import { SessionManagementService } from '../core/services/session-management.service';

@Component({
  selector: 'app-layout',
  templateUrl: './layout.component.html',
  styles: [
  ]
})
export class LayoutComponent implements OnInit, OnDestroy{
  layoutType  = signal(LAYOUT_VERTICAL);
  layoutwidth = signal(LAYOUT_WIDTH);
  topbar      = signal(TOPBAR);
  mode        = signal(LAYOUT_MODE);
  sidebartype = signal(SIDEBAR_TYPE);

  eventService = inject(EventService);
  validatorsService = inject(ValidatorsService);
  sessionManagementService = inject(SessionManagementService);
  private sidebarPreferences = inject(SidebarPreferencesService);
  private expandedSidebarType: ExpandedSidebarType = 'dark';
  private readonly layoutSubscriptions = new Subscription();
  public tituloSubs$! : Subscription;
  public breadcrumbs:any = [];

  constructor(private router: Router) {
    this.tituloSubs$ = this.getArgumentosRuta()
                        .subscribe((data: any) => {
                          this.breadcrumbs = Array.isArray(data?.data) ? data.data : [];
                          const lastBreadcrumb = this.breadcrumbs[this.breadcrumbs.length - 1];
                          const title = lastBreadcrumb?.title
                            ?? data?.title
                            ?? this.router.url.split('?')[0].split('/').filter(Boolean).pop()
                            ?? 'RECUMET ERP';
                          document.title = `Recumet | ${title}`;
                        });  

  }
  ngOnDestroy(): void {
    this.tituloSubs$.unsubscribe();
    this.layoutSubscriptions.unsubscribe();
    this.sessionManagementService.stopMonitoring();
  }

  ngOnInit(): void {
    const savedMode = localStorage.getItem('recumet-theme');
    if (savedMode === 'light' || savedMode === 'dark') this.mode.set(savedMode);
    const preference = this.sidebarPreferences.load(this.validatorsService.user()?.id);
    this.expandedSidebarType = preference.expandedType;
    this.sidebartype.set(preference.collapsed ? 'icon' : preference.expandedType);
    this.sessionManagementService.startMonitoring();
    this.LayoutWidth(this.layoutwidth());
    this.changeSidebar(this.sidebartype());
    this.changeMode(this.mode());

    this.layoutSubscriptions.add(this.eventService.subscribe('changeLayout', (layout) => {
      this.layoutType.set(layout);
    }));
    this.layoutSubscriptions.add(this.eventService.subscribe('changeWidth', (width) => {
      this.layoutwidth.set(width);
      this.LayoutWidth(this.layoutwidth());
    }));
    this.layoutSubscriptions.add(this.eventService.subscribe('changeSidebartype', (layout) => {
      this.sidebartype.set(layout);
      this.changeSidebar(this.sidebartype());
    }));
    this.layoutSubscriptions.add(this.eventService.subscribe('changeMode', (mode) => {
      this.mode.set(mode);
      this.changeMode(this.mode());
    }));
  }

  getArgumentosRuta() {
    return this.router.events
      .pipe(
        filter( (event: any) => event instanceof ActivationEnd),
        filter( (event: ActivationEnd) => event.snapshot.firstChild === null),
        map((event: ActivationEnd) => event.snapshot.data)
      );
  }

  changeMode(value:string) {    
    const theme = value === 'dark' ? 'dark' : 'light';
    this.mode.set(theme);
    localStorage.setItem('recumet-theme', theme);
    switch (theme) {
      case "light":
        document.body.setAttribute('data-bs-theme', 'light');
        break;
      case "dark":
        document.body.setAttribute('data-bs-theme', 'dark');
        break;
      default:
        document.body.setAttribute('data-bs-theme', 'light');
        break;
    }
  }

  onSidebarCondensedChange(collapsed: boolean): void {
    this.sidebartype.set(collapsed ? 'icon' : this.expandedSidebarType);
    document.body.classList.toggle('vertical-collpsed', collapsed && window.innerWidth >= 768);
    this.sidebarPreferences.save({ collapsed, expandedType: this.expandedSidebarType }, this.validatorsService.user()?.id);
    this.eventService.broadcast('sidebarModeChanged', this.sidebartype());
  }

  changeSidebar(value:string) {
    switch (value) {
      case "light":
        document.body.setAttribute('data-sidebar', 'light');
        document.body.setAttribute('data-topbar', 'dark');
        document.body.removeAttribute('data-sidebar-size');
        document.body.removeAttribute('data-layout-size');
        document.body.removeAttribute('data-keep-enlarged');
        document.body.classList.remove('vertical-collpsed');
        document.body.removeAttribute('data-layout-scrollable');
        break;
      case "compact":
        document.body.setAttribute('data-sidebar-size', 'small');
        document.body.setAttribute('data-sidebar', 'dark');
        document.body.removeAttribute('data-topbar');
        document.body.removeAttribute('data-layout-size');
        document.body.removeAttribute('data-keep-enlarged');
        document.body.classList.remove('sidebar-enable');
        document.body.classList.remove('vertical-collpsed');
        document.body.removeAttribute('data-layout-scrollable');
        break;
      case "dark":
        document.body.setAttribute('data-sidebar', 'dark');
        document.body.removeAttribute('data-topbar');
        document.body.removeAttribute('data-layout-size');
        document.body.removeAttribute('data-keep-enlarged');
        document.body.removeAttribute('data-sidebar-size');
        document.body.classList.remove('sidebar-enable');
        //document.body.setAttribute('data-topbar', 'dark');
        document.body.classList.remove('vertical-collpsed');
        document.body.removeAttribute('data-layout-scrollable');
        break;
      case "icon":
        document.body.classList.add('vertical-collpsed');
        document.body.setAttribute('data-sidebar', 'dark');
        document.body.removeAttribute('data-layout-size');
        document.body.setAttribute('data-keep-enlarged',"true");
        document.body.removeAttribute('data-topbar');
        document.body.removeAttribute('data-layout-scrollable');
        break;
      case "colored":
        document.body.setAttribute('data-sidebar', 'dark');
        document.body.removeAttribute('data-topbar');
        document.body.removeAttribute('data-layout-size');
        document.body.removeAttribute('data-keep-enlarged');
        document.body.removeAttribute('data-sidebar-size');
        document.body.classList.remove('sidebar-enable');
        document.body.setAttribute('data-topbar', 'dark');
        document.body.classList.remove('vertical-collpsed');
        document.body.removeAttribute('data-layout-scrollable');
        break;
      default:
        document.body.setAttribute('data-sidebar', 'dark');
        break;
    }
    if (['light', 'dark', 'compact', 'colored'].includes(value)) this.expandedSidebarType = value as ExpandedSidebarType;
    this.sidebarPreferences.save({ collapsed: value === 'icon', expandedType: this.expandedSidebarType }, this.validatorsService.user()?.id);
    if (window.innerWidth < 768) document.body.classList.remove('vertical-collpsed');
  }

  LayoutWidth(width: string) {
    switch (width) {
      case "fluid":
        document.body.setAttribute("data-layout-size", "fluid");
        document.body.classList.remove("vertical-collpsed");
        document.body.removeAttribute("data-layout-scrollable");
        break;
      case "boxed":
        document.body.setAttribute("data-layout-size", "boxed");
        document.body.classList.add("vertical-collpsed");
        document.body.removeAttribute("data-layout-scrollable");
        break;
      case "scrollable":
        document.body.removeAttribute("data-layout-size");
        document.body.setAttribute("data-layout-scrollable", "true");
        document.body.setAttribute("data-layout-size", "fluid");
        document.body.classList.remove("right-bar-enabled", "vertical-collpsed");
        break;
      default:
        document.body.setAttribute("data-layout-size", "fluid");
        break;
    }
    document.body.classList.toggle('vertical-collpsed', this.sidebartype() === 'icon' && window.innerWidth >= 768);
  }

  /**
   * Check if the vertical layout is requested
   */
  isVerticalLayoutRequested() {
    return this.layoutType() === LAYOUT_VERTICAL;
  }
  
  /**
   * Check if the horizontal layout is requested
  */
 isHorizontalLayoutRequested() {
    return this.layoutType() === LAYOUT_HORIZONTAL;
  }
}
