import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {compile} from 'sass';
import {chromium} from '@playwright/test';

// Actual Angular templates, isolated synthetic services, no operational API.
const read=p=>fs.readFileSync(p,'utf8');
const output='tmp/caja-release';fs.mkdirSync(output,{recursive:true});
const base='src/app/pages/caja/adm-caja/components/';
const opening=base+'modal-open-close-edit-apertura-caja/modal-open-close-edit-apertura-caja.component';
const expense=base+'modal-new-detail-caja/modal-new-detail-caja.component';
const expenses='src/app/pages/caja/expenses/caja-expenses.component';
const openHtml=read(opening+'.html'),openCss=compile(opening+'.scss').css;
const expenseHtml=read(expense+'.html'),expenseCss=read(expense+'.css');
const listHtml=read(expenses+'.html'),listCss=compile(expenses+'.scss').css;
const resources={};
for(const relative of fs.readdirSync('src/app',{recursive:true}))if(/\.(html|scss)$/.test(relative)){
  const file=path.join('src/app',relative);if(fs.statSync(file).isFile())resources[path.basename(relative)]=relative.endsWith('.scss')?compile(file).css:read(file);
}
const source=`
import 'zone.js';import '@angular/compiler';
import {Component,NgZone,signal,ɵresolveComponentResources as resolve} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule,ReactiveFormsModule} from '@angular/forms';
import {provideRouter,ActivatedRoute} from '@angular/router';import {bootstrapApplication} from '@angular/platform-browser';
import {provideNoopAnimations} from '@angular/platform-browser/animations';import {of} from 'rxjs';
import {DialogModule} from 'primeng/dialog';import {ButtonModule} from 'primeng/button';import {DropdownModule} from 'primeng/dropdown';
import {InputNumberModule} from 'primeng/inputnumber';import {InputTextModule} from 'primeng/inputtext';import {CalendarModule} from 'primeng/calendar';
import {SelectButtonModule} from 'primeng/selectbutton';import {MultiSelectModule} from 'primeng/multiselect';
import {CoreModule} from './src/app/core/core.module';
import {ModalOpenCloseEditAperturaCajaComponent} from './${opening}';import {ModalNewDetailCajaComponent} from './${expense}';
import {CajaExpensesComponent} from './${expenses}';import {CajaService} from './src/app/pages/caja/services/caja.service';
import {ValidatorsService} from './src/app/services/validators.service';import {SucursalesService} from './src/app/pages/managements/services/sucursales.service';
import {cashboxAccessGuard} from './src/app/pages/caja/guards/cashbox-access.guard';
const accounts=Array.from({length:8},(_,i)=>({id_cuenta:i+1,code:'CUENTA-'+(i+1),name:i?'Banco con referencia extensa '+i:'Efectivo',type:i?'BANK':'CASH',currency:i===7?'USD':'BOB',id_bank:i||null,account_reference:'REFERENCIA-'+i,bank_name:'Banco de ensayo',opening_amount:1000,inflows:120,outflows:20,expected_amount:1100}));
const state={role:'ADMINISTRADOR'};
const api={cashboxType:'CHICA',type_event:'OPEN_CAJA',type_movement:'GASTO',showModalOpenCaja:false,showModalMovementCaja:false,
 getCajaAccounts:()=>of({accounts:api.cashboxType==='CHICA'?accounts.slice(0,2):accounts,branch:{city:'Ciudad',name:'Sucursal de ensayo'}}),
 getExpenseCategories:()=>of({categories:[{id:1,name:'Insumos',code:'OPERACION_PLANTA'}]}),getCompanyEquipment:()=>of({equipment:[]}),getCajaPersonnel:()=>of({personnel:[]}),getCajaExpenses:()=>of({data:[],page:{current:1,total:0,pages:1,limit:25}})};
const validators={id_sucursal:()=>7,decimalLength:()=>2,user:()=>({id:2,role:state.role}),withPermission:()=>true,isSpacesInDynamicTxt:()=>null,inputValid:()=>false,inputValidMessage:()=>null,processing:signal(false)};
const imports=[CommonModule,FormsModule,ReactiveFormsModule,DialogModule,ButtonModule,DropdownModule,InputNumberModule,InputTextModule,CalendarModule,SelectButtonModule,MultiSelectModule,CoreModule];
class Opening extends ModalOpenCloseEditAperturaCajaComponent{constructor(){super();window.opening=this;}}
Component({selector:'test-opening',standalone:true,imports,template:${JSON.stringify(openHtml)},styles:[${JSON.stringify(openCss)}]})(Opening);
class Expense extends ModalNewDetailCajaComponent{constructor(){super();window.expense=this;}}
Component({selector:'app-modal-new-detail-caja',standalone:true,imports,template:${JSON.stringify(expenseHtml)},styles:[${JSON.stringify(expenseCss)}]})(Expense);
class List extends CajaExpensesComponent{}
Component({selector:'test-expenses',standalone:true,imports:[...imports,Expense],template:${JSON.stringify(listHtml)},styles:[${JSON.stringify(listCss)}]})(List);
class Root{view=signal('opening');constructor(){window.root=this;}}
Component({selector:'app-harness',standalone:true,imports:[...imports,Opening,Expense,List],template:${JSON.stringify('<test-opening *ngIf="view()===\'opening\'"></test-opening><app-modal-new-detail-caja *ngIf="view()===\'expense\'"></app-modal-new-detail-caja><test-expenses *ngIf="view()===\'list\'"></test-expenses>')}})(Root);
const resources=${JSON.stringify(resources)};
resolve(url=>Promise.resolve(resources[url.split('/').pop()]||'')).then(()=>bootstrapApplication(Root,{providers:[provideRouter([]),provideNoopAnimations(),{provide:CajaService,useValue:api},{provide:ValidatorsService,useValue:validators},{provide:SucursalesService,useValue:{}},{provide:ActivatedRoute,useValue:{snapshot:{data:{cashboxType:'CHICA'},queryParamMap:{get:()=>null}}}}]})).then(app=>{window.run=fn=>app.injector.get(NgZone).run(fn);window.api=api;window.state=state;});
`;
const js=(await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,target:'es2022',platform:'browser',tsconfig:'tsconfig.json',logLevel:'silent'})).outputFiles[0].contents;
const dist=path.resolve('dist/frontend_recumet');const cssName=fs.readdirSync(dist).find(f=>/^styles(?:\..*)?\.css$/.test(f));assert.ok(cssName,'Ejecute ng build');
const css=read(path.join(dist,cssName))+'\n'+read('src/assets/scss/design-system/form-tokens.css');
const server=http.createServer((req,res)=>{
 if(req.url==='/harness.js'){res.setHeader('Content-Type','application/javascript');res.end(js);return;}
 if(req.url==='/styles.css'){res.setHeader('Content-Type','text/css');res.end(css);return;}
 const asset=path.resolve(dist,'.'+req.url);if(asset.startsWith(dist+path.sep)&&fs.existsSync(asset)&&fs.statSync(asset).isFile()){res.end(fs.readFileSync(asset));return;}
 res.setHeader('Content-Type','text/html');res.end('<html lang="es"><head><base href="/"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><style>body{margin:0;padding:8px;background:var(--color-bg)}</style></head><body data-bs-theme="light"><app-harness></app-harness><script src="/harness.js"></script></body></html>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();page.setDefaultTimeout(15000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&m.text().startsWith('ERROR'))errors.push(m.text());});
try{
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.run);
 const matrix=[];
 for(const scene of ['open-chica','open-mayor','close-mayor','expense','expense-asset','list']){
  await page.evaluate(scene=>window.run(()=>{window.api.showModalOpenCaja=false;window.api.showModalMovementCaja=false;window.root.view.set(scene.startsWith('expense')?'expense':scene==='list'?'list':'opening');}),scene);await page.waitForTimeout(50);
  await page.evaluate(scene=>window.run(()=>{window.api.cashboxType=scene.includes('mayor')?'MAYOR':'CHICA';window.api.type_event=scene.startsWith('close')?'CLOSE_CAJA':'OPEN_CAJA';window.api.showModalOpenCaja=scene.startsWith('open')||scene.startsWith('close');window.api.showModalMovementCaja=scene.startsWith('expense');}),scene);
  if(scene.startsWith('expense')){
    await page.getByRole('dialog',{name:'Registrar nuevo gasto',exact:true}).waitFor();
    await page.evaluate(asset=>window.run(()=>{const type=asset?'ACTIVO':'GASTO';window.expense.form.patchValue({tipoRegistro:type,monto:125,proveedorNombre:'Proveedor de ensayo'});window.expense.onTipoRegistroChange({value:type});window.expense.form.markAllAsTouched();}),scene==='expense-asset');
    assert.equal(await page.evaluate(()=>window.expense.form.get('monto').value),125);
  }else if(scene==='list')await page.getByRole('heading',{name:/Gestión de gastos/}).waitFor();else await page.getByRole('dialog',{name:scene.startsWith('close')?'Cerrar caja':'Abrir caja',exact:true}).waitFor();
  if(scene==='open-chica')await page.getByRole('switch',{name:'Habilitar transferencias'}).click();
  if(scene==='close-mayor')await page.evaluate(()=>window.run(()=>{window.opening.accountAmounts[8]=1099;window.opening.form.patchValue({observations:'Diferencia de ensayo acreditada'});}));
  for(const theme of ['light','dark'])for(const width of [320,375,390,768,1024,1280,1440,1920])for(const height of [568,600]){
   await page.setViewportSize({width,height});await page.evaluate(t=>document.body.dataset.bsTheme=t,theme);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),JSON.stringify({scene,theme,width,height,issue:'document overflow'}));
   if(scene!=='list'){
    const dialog=page.getByRole('dialog').first();assert.ok(await dialog.evaluate(e=>e.getBoundingClientRect().width<=innerWidth),scene+' dialog width');
    const footer=dialog.locator('.p-dialog-footer');await footer.scrollIntoViewIfNeeded();assert.ok(await footer.isVisible(),scene+' footer');
   }
   matrix.push({scene,theme,width,height});
  }
  await page.setViewportSize({width:320,height:568});
  if(scene!=='list'){
    for(const control of await page.getByRole('dialog').first().locator('input:visible:not([type=hidden]),textarea:visible,button:visible').all()){
      await control.scrollIntoViewIfNeeded();
      assert.ok(await control.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;}),scene+' reachable control');
    }
  }
  await page.setViewportSize({width:390,height:600});await page.evaluate(()=>document.body.dataset.bsTheme='dark');await page.waitForTimeout(300);await page.screenshot({path:output+'/'+scene+'-dark-390.png',fullPage:true});
  await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>document.body.dataset.bsTheme='light');await page.waitForTimeout(300);await page.screenshot({path:output+'/'+scene+'-light-1440.png',fullPage:true});
  await page.evaluate(()=>document.body.style.zoom='2');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),scene+' zoom 200%');await page.evaluate(()=>document.body.style.zoom='');
  if(scene==='close-mayor'){assert.equal(await page.locator('.caja-account-field input').count(),8);await page.keyboard.press('Escape');await page.getByRole('dialog',{name:'Cerrar caja',exact:true}).waitFor({state:'hidden'});}
 }
 await page.evaluate(()=>window.run(()=>{window.root.view.set('opening');window.state.role='LIQUIDACION_CAJA';}));await page.waitForTimeout(50);
 assert.deepEqual(await page.evaluate(()=>window.opening.allowedOpenCashboxTypes),['CHICA']);
 assert.deepEqual(errors,[]);fs.writeFileSync(output+'/matrix.json',JSON.stringify(matrix,null,2));console.log(matrix.length+' combinaciones Angular: apertura CHICA/MAYOR, cierre multicuenta, gasto y consulta; zoom 200%, Escape, permisos; sin API operativa.');
}catch(error){console.error(errors);await page.screenshot({path:output+'/failure.png',fullPage:true});throw error;}finally{await browser.close();await new Promise(r=>server.close(r));}
