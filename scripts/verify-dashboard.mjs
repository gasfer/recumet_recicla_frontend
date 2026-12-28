import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { compile } from 'sass';
import { chromium } from '@playwright/test';

// Real dashboard class, template, charts and styles; isolated data, no business writes.
const directory = 'tmp/dashboard-audit';
fs.mkdirSync(directory, { recursive: true });
const read = file => fs.readFileSync(file, 'utf8');
const template = read('src/app/pages/dashboard/home/home.component.html');
const styles = compile('src/app/pages/dashboard/home/home.component.scss').css;
const registeredKeys = new Set(['manualKardexMovement', 'receptionDifferences']);
for (const routeFile of ['inputs/inputs','outputs/outputs','classifieds/classifieds','transfers/transfers','inventories/inventories','managements/managements','caja/caja','accounts/accounts','balanza/balanza']) {
  for (const match of read(`src/app/pages/${routeFile}-routing.module.ts`).matchAll(/path:\s*childPath\(NAV\.(\w+)/g)) registeredKeys.add(match[1]);
}
const source = `
import 'zone.js';
import '@angular/compiler';
import { Component, signal, NgZone, getDebugNode, ɵresolveComponentResources as resolveComponentResources } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { bootstrapApplication } from '@angular/platform-browser';
import { RouterModule, provideRouter } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { ChartModule } from 'primeng/chart';
import { of, throwError, Subject } from 'rxjs';
import { HomeComponent } from './src/app/pages/dashboard/home/home.component';
import { DashboardStatisticsComponent } from './src/app/pages/dashboard/components/dashboard-statistics/dashboard-statistics.component';
import { AuthService } from './src/app/auth/auth.service';
import { ValidatorsService } from './src/app/services/validators.service';
import { DashboardService } from './src/app/pages/dashboard/services/dashboard.service';
import { dashboardLinks } from './src/app/pages/dashboard/home/dashboard-presentation';
import { USER_ROLE_OPTIONS } from './src/app/core/constants/user-role.constants';

const params = new URLSearchParams(location.search);
const selectedRole = params.get('role') || 'GERENTE_FINANCIERO';
const permissions = ['COMPRAS','CONSULTAR COMPRAS','REPORTE COMPRAS','VENTAS','CONSULTAR VENTAS','REPORTE VENTAS','CAJA','CAJA_MAYOR','REPORTE FINANZAS','CUENTAS POR PAGAR','CUENTAS POR COBRAR','REPORTE GERENCIA','REPORTE CONTABILIDAD','CONSULTAR PESAJES CAMIONERA','REGISTRAR PESAJE CAMIONERA','PROVEEDORES','PRODUCTOS','USUARIOS'].map(module=>({module,status:true,view:true,create:true,reports:true}));
const user = signal({id:7,full_names:'María Fernández · Revisión del dashboard',role:selectedRole,assign_permission:permissions,assign_sucursales:[{id_sucursal:2}]});
const requests = [];
const api = { exportHistory(month,branch,search,period,date) { window.exportFilters={month,branch,search,period,date}; return of(new Blob(['Fecha;Detalle'],{type:'text/csv'})); }, getOverview(month,branch,page,search,period,date) {
  requests.push({month,branch,page,search,period,date});
  if (window.failDashboard) return throwError(()=>({error:{errors:[{msg:'Error de prueba controlado'}]}}));
  const empty = Boolean(window.emptyDashboard);
  const count = empty ? 0 : 48;
  const days = period === 'day' ? 1 : new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate();
  return of({ok:true,month,days,period,date,scope:['ADMINISTRADOR','GERENTE_GENERAL','GERENTE_FINANCIERO','ENCARGADO'].includes(user().role)?'team':'own',branches:[{id:2,name:'Sucursal Industrial · Zona Norte'},{id:3,name:'Sucursal Central'}],summary:{total:count,previousTotal:24,activeUsers:empty?0:3,activeDays:empty?0:period==='day'?1:3},
    daily:empty?[]:period==='day'?[{day:date,count:48}]:[{day:month+'-01',count:10},{day:month+'-12',count:30},{day:month+'-28',count:8}],modules:empty?[]:[{module:'INPUT',label:'Compras',count:30},{module:'OUTPUT',label:'Ventas',count:10},{module:'CAJA',label:'Caja',count:8}],
    documents:empty?[]:[{key:'purchases',label:'Compras',icon:'fa-truck-ramp-box',count:25,previousCount:20,amount:'9876543210.1234',previousAmount:'50',currency:'BOB'}],financeEnabled:true,
    finance:empty?[]:[{day:period==='day'?date:month+'-01',currency:'BOB',direction:'IN',amount:'1500.1234'},{day:period==='day'?date:month+'-12',currency:'BOB',direction:'OUT',amount:'800.0000'},{day:month+'-01',currency:'USD',direction:'IN',amount:'99.0000'}],
    histories:{data:empty?[]:[{description:'REGISTRO DE COMPRA · Material recuperado con una descripción extensa para verificar ajuste de texto y navegación por teclado.',type:'NUEVA COMPRA',module:'INPUT',createdAt:(period==='day'?date:month+'-12')+'T19:30:00Z',id_reference:1,user:{full_names:'Responsable de operación con nombre extenso'}}],total:search?1:empty?0:44,page,perPage:20}});
}};
class DashboardHarness extends HomeComponent {}
Component({selector:'app-home',standalone:true,imports:[CommonModule,FormsModule,RouterModule,DashboardStatisticsComponent],template:${JSON.stringify(template)},styles:[${JSON.stringify(styles)}]})(DashboardHarness);
const resources={'./home.component.html':${JSON.stringify(template)},'./home.component.scss':${JSON.stringify(styles)},'./dashboard-statistics.component.html':${JSON.stringify(read('src/app/pages/dashboard/components/dashboard-statistics/dashboard-statistics.component.html'))},'./dashboard-statistics.component.scss':${JSON.stringify(compile('src/app/pages/dashboard/components/dashboard-statistics/dashboard-statistics.component.scss').css)}};
resolveComponentResources(url=>Promise.resolve(resources[url]||'')).then(()=>bootstrapApplication(DashboardHarness,{providers:[provideAnimations(),provideRouter([]),
  {provide:AuthService,useValue:{get getUser(){return user();}}},
  {provide:ValidatorsService,useValue:{id_sucursal:signal(2),reload_sucursal_storages$:new Subject()}},
  {provide:DashboardService,useValue:api}
]})).then(app=>{window.dashboard=app.components[0].instance;window.dashboardStatistics=()=>getDebugNode(document.querySelector('app-dashboard-statistics')).componentInstance;window.dashboardUser=user;window.dashboardContext=app.injector.get(ValidatorsService);window.dashboardRequests=requests;window.dashboardLinks=dashboardLinks;window.dashboardRoles=USER_ROLE_OPTIONS;window.dashboardRun=action=>app.injector.get(NgZone).run(action);});
`;
const bundled = await build({ stdin: { contents: source, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, platform: 'browser', target: 'es2022', tsconfig: 'tsconfig.json', logLevel: 'silent' });
const javascript = bundled.outputFiles[0].contents;
const cssFile = fs.readdirSync('dist/frontend_recumet').find(file => /^styles.*\.css$/.test(file));
const css = read(path.join('dist/frontend_recumet', cssFile)) + '\n' + read('src/assets/scss/design-system/form-tokens.css') + '\n' + compile('src/assets/scss/design-system/_semantic-controls.scss').css;
const root = path.resolve('dist/frontend_recumet');
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/harness.js') { res.setHeader('Content-Type', 'application/javascript'); res.end(javascript); return; }
  if (url.pathname === '/styles.css') { res.setHeader('Content-Type', 'text/css'); res.end(css); return; }
  const asset = path.resolve(root, '.' + url.pathname);
  if (asset.startsWith(root + path.sep) && fs.existsSync(asset) && fs.statSync(asset).isFile()) { res.end(fs.readFileSync(asset)); return; }
  if (url.pathname !== '/') { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-Type', 'text/html');
  res.end('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="/"><link rel="stylesheet" href="/styles.css"><style>body{margin:0;padding:12px;background:var(--color-bg);color:var(--color-text)}</style></head><body data-bs-theme="light"><app-home></app-home><script src="/harness.js"></script></body></html>');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
const errors = [];
const results = [];
const contrastChecks = [];
page.on('pageerror', error => errors.push(error.message));
const origin = `http://127.0.0.1:${server.address().port}`;
await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
try {
  await page.goto(origin);
  await page.waitForFunction(() => Boolean(window.dashboard));
  await page.getByRole('heading', { name: 'Gerencia financiera', exact: true }).waitFor();
  assert.equal(await page.locator('main.recumet-dashboard > :first-child').getAttribute('class'), 'quick-section', 'Accesos siempre en el primer bloque');
  assert.ok(await page.evaluate(() => Boolean(document.querySelector('.filter-panel').compareDocumentPosition(document.querySelector('app-dashboard-statistics')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'Estadísticas agrupadas después de filtros');
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => document.body.setAttribute('data-bs-theme', theme), theme);
    await page.evaluate(() => Promise.all(document.getAnimations().filter(animation=>animation.effect?.getTiming().iterations!==Infinity).map(animation=>animation.finished.catch(()=>{}))));
    const contrasts = await page.evaluate(() => {
      const context = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
      context.canvas.width=1; context.canvas.height=1;
      const rgba = color => {context.clearRect(0,0,1,1);context.fillStyle=color;context.fillRect(0,0,1,1);return [...context.getImageData(0,0,1,1).data];};
      const luminance = rgb => rgb.slice(0,3).map(value=>value/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
      return ['h1','.metric-card strong','.metric-card small','.panel-description','.quick-link > span:nth-child(2)','.profile-badge','.erp-input','th','td','.erp-btn-secondary','.shortcut-count','.shortcut-eyebrow','.shortcut-heading h2','.shortcut-icon','.metric-icon--info','.metric-icon--warning','.metric-icon--violet','.metric-icon--orange'].map(selector=>{
        const element=document.querySelector(selector);const foreground=rgba(getComputedStyle(element).color);
        let parent=element;let background=[255,255,255,255];
        while(parent){const color=rgba(getComputedStyle(parent).backgroundColor);if(color[3]===255){background=color;break;}parent=parent.parentElement;}
        const first=luminance(foreground),second=luminance(background);
        const style=getComputedStyle(element);const large=parseFloat(style.fontSize)>=24||(parseFloat(style.fontSize)>=18.66&&Number(style.fontWeight)>=700);
        return {selector,ratio:(Math.max(first,second)+.05)/(Math.min(first,second)+.05),minimum:selector.includes('icon')||large?3:4.5};
      });
    });
    for(const check of contrasts) assert.ok(check.ratio>=check.minimum, `${theme}: contraste ${check.selector} ${check.ratio.toFixed(2)} < ${check.minimum}`);
    contrastChecks.push({theme,checks:contrasts});
    const shortcut = page.locator('.quick-link').nth(1);
    await page.mouse.move(0,0);
    const normalIcon = await shortcut.locator('.shortcut-icon').evaluate(icon=>getComputedStyle(icon).backgroundColor);
    await shortcut.hover();
    await page.evaluate(() => Promise.all(document.getAnimations().filter(animation=>animation.effect?.getTiming().iterations!==Infinity).map(animation=>animation.finished.catch(()=>{}))));
    const hovered = await shortcut.evaluate(link=>({icon:getComputedStyle(link.querySelector('.shortcut-icon')).backgroundColor,transform:getComputedStyle(link).transform,overlay:parseFloat(getComputedStyle(link,'::after').width),width:link.clientWidth}));
    const fill = await shortcut.evaluate(link => getComputedStyle(link).backgroundColor);
    assert.equal(fill,'rgb(0, 184, 117)',theme + ': relleno verde principal');
    assert.notEqual(hovered.icon,normalIcon, `${theme}: el fondo del icono cambia al acercar el mouse`);

    for (const state of ['normal','hover','focus']) {
      for (const link of await page.locator('.quick-link').all()) {
        await page.mouse.move(0,0);
        await page.evaluate(()=>document.activeElement?.blur());
        if (state === 'hover') await link.hover();
        if (state === 'focus') await link.focus();
        await page.waitForTimeout(220);
        const ratio = await link.locator('.shortcut-icon').evaluate(icon => {
          const canvas = document.createElement('canvas'); canvas.width=1; canvas.height=1;
          const ctx=canvas.getContext('2d');
          const lum=color=>{ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);};
          const fg=lum(getComputedStyle(icon.querySelector('i')).color),bg=lum(getComputedStyle(icon).backgroundColor);
          return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
        });
        assert.ok(ratio>=3,theme+' '+state+' icon contrast '+ratio);
      }
    }
    await page.evaluate(()=>document.activeElement?.blur());
    await page.mouse.move(0,0);
    await page.waitForTimeout(220);
    await shortcut.hover();
    await page.waitForTimeout(220);
    await page.screenshot({path:`${directory}/shortcut-hover-${theme}.png`});
    await page.mouse.move(0,0);
    for (const width of [320,375,390,768,1024,1280,1440,1920]) {
      for (const height of [568,600,900]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth,
          charts: [...document.querySelectorAll('canvas')].map(canvas => ({ width: canvas.getBoundingClientRect().width, label: canvas.getAttribute('aria-label') })) }));
        assert.ok(dimensions.scroll <= dimensions.width + 1, `${theme} ${width}x${height}: desbordamiento de documento ${dimensions.scroll}`);
        assert.ok(dimensions.charts.every(chart => chart.width > 0 && chart.label), 'Gráficos visibles y con nombre accesible');
        results.push({ theme, width, height, status: 'passed' });
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: `${directory}/dashboard-${theme}-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${directory}/dashboard-${theme}-mobile.png`, fullPage: true });
  }
  const originalUser = await page.evaluate(() => window.dashboardUser());
  await page.evaluate(() => window.dashboardRun(() => {
    window.dashboardUser.update(user => ({...user, role:'OPERADOR', assign_permission:[{module:'COMPRAS',status:true,create:true}]}));
  }));
  await page.waitForFunction(() => document.querySelector('.shortcut-count').textContent.trim() === '1 de 1 disponibles');
  assert.equal(await page.locator('.quick-link').count(),1);
  await page.evaluate(() => window.dashboardRun(() => {
    window.dashboardUser.update(user => ({...user,assign_permission:[]}));
  }));
  await page.waitForFunction(() => document.querySelector('.shortcut-count').textContent.trim() === '0 de 0 disponibles');
  assert.equal(await page.locator('.quick-link').count(),0);
  await page.evaluate(() => window.dashboardRun(() => {
    window.dashboardUser.update(user => ({...user,role:'ADMINISTRADOR'}));
  }));
  await page.waitForFunction(() => window.dashboard.accessCount() > 8);
  assert.equal(await page.locator('.quick-link').count(),8);
  await page.getByRole('button',{name:'Ver todos los accesos'}).click();
  assert.equal(await page.locator('.quick-link').count(),await page.evaluate(()=>window.dashboard.accessCount()));
  await page.getByRole('button',{name:'Mostrar principales'}).click();
  assert.equal(await page.locator('.quick-link').count(),8);
  for (const module of ['CAJA','CAJA_CHICA','CAJA CHICA']) {
    const cash = await page.evaluate(module=>window.dashboardLinks({role:'OPERADOR',assign_permission:[{module,status:true,view:true}]}).map(link=>link.key),module);
    assert.ok(cash.includes('cashSmallDashboard'),module + ': Caja Chica con permiso view');
    assert.ok(!cash.includes('cashMajorDashboard'),module + ': sin Caja Mayor');
  }
  await page.evaluate(user => window.dashboardRun(() => window.dashboardUser.set(user)), originalUser);
  const today = await page.evaluate(()=>window.dashboard.maximumDate);
  const year = today.slice(0,4);
  assert.equal(await page.locator('#dashboard-period').inputValue(),'day');
  assert.equal(await page.locator('#dashboard-date').inputValue(),today);
  assert.equal(await page.evaluate(()=>window.dashboardRequests[0].date),today);
  assert.equal(await page.evaluate(()=>window.dashboardStatistics().activityChart().labels.length),1);
  assert.equal(await page.getByRole('button',{name:'Día siguiente',exact:true}).isDisabled(),true);
  await page.locator('#dashboard-date').fill(year+'-01-01');
  await page.locator('#dashboard-date').dispatchEvent('change');
  assert.equal(await page.evaluate(()=>window.dashboardRequests.at(-1).date),year+'-01-01');
  assert.equal(await page.getByRole('button',{name:'Día anterior',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Día actual',exact:true}).click();
  assert.equal(await page.locator('#dashboard-date').inputValue(),today);
  const dailyDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Exportar historial',exact:true}).click();
  assert.equal((await dailyDownload).suggestedFilename(),'recumet-historial-'+today+'.csv');
  assert.equal(await page.evaluate(()=>window.exportFilters.date),today);
  await page.getByRole('button',{name:'Mes actual',exact:true}).click();
  assert.equal(await page.locator('#dashboard-month').inputValue(),today.slice(0,7));
  assert.equal(await page.evaluate(()=>window.dashboardRequests.at(-1).period),'month');
  for (const theme of ['light','dark']) {
    await page.evaluate(theme=>document.body.setAttribute('data-bs-theme',theme),theme);
    for (const width of [320,375,390,768,1024,1280,1440,1920]) {
      for (const height of [568,600,900]) {
        await page.setViewportSize({width,height});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'monthly '+theme+' '+width+'x'+height);
        results.push({theme,width,height,period:'month',status:'passed'});
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:`${directory}/monthly-${theme}-mobile.png`,fullPage:true});
  }
  await page.setViewportSize({width:1280,height:900});
  await page.locator('#dashboard-month').fill(year+'-01');
  await page.locator('#dashboard-month').dispatchEvent('change');
  assert.equal(await page.evaluate(() => window.dashboardRequests.at(-1).month), year+'-01');
  assert.equal(await page.evaluate(() => window.dashboardStatistics().activityChart().labels.length),31);
  assert.equal(await page.getByRole('button',{name:'Mes anterior',exact:true}).isDisabled(),true);
  assert.equal(await page.locator('#dashboard-branch').count(),0,'Sin selector duplicado de sucursal');
  assert.equal(await page.evaluate(() => window.dashboardRequests[0].branch),'2','Sucursal inicial de sesión');
  await page.evaluate(() => window.dashboardRun(() => {
    window.dashboardContext.id_sucursal.set(3);
    window.dashboardContext.reload_sucursal_storages$.next(true);
  }));
  assert.equal(await page.evaluate(() => window.dashboardRequests.at(-1).branch), '3');
  await page.locator('#dashboard-search').fill('compra');
  await page.waitForFunction(() => window.dashboardRequests.at(-1).search === 'compra');
  await page.locator('#dashboard-search').focus();
  await page.locator('#dashboard-search').press('End');
  await page.locator('#dashboard-search').press('s');
  await page.waitForFunction(() => window.dashboardRequests.at(-1).search === 'compras');
  assert.equal(await page.locator('#dashboard-search').evaluate(input => input === document.activeElement), true, 'Búsqueda conserva foco');
  await page.locator('#dashboard-search').fill('');
  await page.waitForFunction(() => window.dashboardRequests.at(-1).search === '');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  assert.equal(await page.evaluate(() => window.dashboardRequests.at(-1).page), 2);
  await page.locator('#dashboard-currency').selectOption('USD');
  assert.equal(await page.evaluate(() => window.dashboardStatistics().financeChart.datasets[0].data[0]), 99);
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', {name:'Exportar historial',exact:true}).click();
  assert.equal((await downloaded).suggestedFilename(), 'recumet-historial-'+year+'-01.csv');
  assert.deepEqual(await page.evaluate(()=>window.exportFilters), {month:year+'-01',branch:'3',search:'',period:'month',date:today});
  const roleChecks = await page.evaluate(() => window.dashboardRoles.map(({code}) => {
    const permissions = [{module:'CONSULTAR COMPRAS',status:true,view:true},{module:'CAJA',status:false,view:true},{module:'VENTAS',status:true,create:false}];
    const links = window.dashboardLinks({role:code,assign_permission:permissions});
    return {role:code,keys:links.map(link=>link.key)};
  }));
  assert.equal(roleChecks.length, 8);
  for (const key of roleChecks.find(row=>row.role==='ADMINISTRADOR').keys) assert.ok(registeredKeys.has(key), `Acceso sin ruta registrada: ${key}`);
  for (const row of roleChecks.filter(row => row.role !== 'ADMINISTRADOR')) assert.deepEqual(row.keys, ['queryPurchases']);
  const titles = { ADMINISTRADOR:'Administración',GERENTE_GENERAL:'Gerencia general',GERENTE_FINANCIERO:'Gerencia financiera',ENCARGADO:'Control de sucursal',OPERADOR:'Mi operación diaria',COMERCIAL:'Gestión comercial',OPERADOR_BALANZA:'Centro de pesaje',LIQUIDACION_CAJA:'Liquidación y caja' };
  for (const role of Object.keys(titles)) {
    await page.evaluate(role => window.dashboardRun(() => { window.dashboardUser.update(user=>({...user,role})); window.dashboard.load(); }), role);
    await page.getByRole('heading', { name:titles[role],exact:true }).waitFor();
    await page.getByRole('heading', { name: 'Operación diaria', exact: true }).waitFor();
  }
  await page.evaluate(() => window.dashboardRun(() => { window.emptyDashboard=true; window.dashboard.load(); }));
  await page.getByText('No hay eventos visibles en este periodo y sucursal.').waitFor();
  assert.equal(await page.locator('.chart-empty').count(), 2);
  await page.evaluate(() => window.dashboardRun(() => { window.failDashboard=true; window.dashboard.load(); }));
  await page.getByRole('alert').filter({hasText:'Error de prueba controlado'}).waitFor();
  assert.equal(await page.locator('.metric-card').count(), 0, 'Error no muestra datos anteriores');
  assert.ok(await page.locator('.quick-link').count()>0, 'Accesos permanecen disponibles ante un error de estadísticas');
  await page.evaluate(() => window.dashboardRun(() => { window.failDashboard=false; window.emptyDashboard=false; window.dashboard.load(); }));
  await page.getByRole('heading', { name: 'Operación diaria', exact: true }).waitFor();
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.evaluate(() => { document.documentElement.style.zoom = '2'; });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const zoomDimensions = await page.evaluate(() => ({scroll:document.documentElement.scrollWidth,width:innerWidth,
    overflow:[...document.querySelectorAll('main,section,article,input,select,button,canvas')].map(element=>({tag:element.tagName,classes:element.className,right:element.getBoundingClientRect().right,width:element.getBoundingClientRect().width})).filter(element=>element.right>innerWidth+1)}));
  assert.ok(zoomDimensions.scroll <= zoomDimensions.width + 1, JSON.stringify(zoomDimensions));
  await page.locator('#dashboard-month').focus();
  for (let step = 0; step < 5; step += 1) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Mes siguiente')) break;
  }
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Mes siguiente');
  await page.evaluate(() => { document.documentElement.style.zoom = ''; });
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('.quick-link').first().hover();
  assert.equal(await page.locator('.quick-link').first().evaluate(link=>getComputedStyle(link).transform),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.deepEqual(errors, []);
  fs.writeFileSync(`${directory}/results.json`, JSON.stringify({ matrix: results, contrast:contrastChecks, roles: roleChecks, interactions: 'today default, daily and monthly current year, date bounds, daily CSV, month, branch, search focus, pagination, currency, CSV download, registered routes, roles, empty, error, CSS zoom 200%, keyboard', errors }, null, 2));
  console.log(JSON.stringify({ matrixChecks: results.length, roles: roleChecks.length, interactions: 'passed', errors: errors.length, output: directory }));
} finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
