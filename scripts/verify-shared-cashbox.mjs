import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {compile} from 'sass';
import {chromium} from '@playwright/test';
const read=file=>fs.readFileSync(file,'utf8');
const output='tmp/shared-cashbox';fs.mkdirSync(output,{recursive:true});
const component='src/app/pages/caja/adm-caja/adm-caja.component';
const resources={};
for(const relative of fs.readdirSync('src/app',{recursive:true}))if(/\.(html|scss)$/.test(relative)){
 const file=path.join('src/app',relative);if(fs.statSync(file).isFile())resources[path.basename(relative)]=relative.endsWith('.scss')?compile(file).css:read(file);
}
const source=`
import 'zone.js';import '@angular/compiler';
import {Component,CUSTOM_ELEMENTS_SCHEMA,NgZone,runInInjectionContext,ɵresolveComponentResources as resolve} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule,ReactiveFormsModule} from '@angular/forms';
import {provideRouter,ActivatedRoute} from '@angular/router';import {bootstrapApplication} from '@angular/platform-browser';
import {provideNoopAnimations} from '@angular/platform-browser/animations';import {of} from 'rxjs';
import {DialogModule} from 'primeng/dialog';import {ButtonModule} from 'primeng/button';import {DropdownModule} from 'primeng/dropdown';import {InputNumberModule} from 'primeng/inputnumber';import {InputTextModule} from 'primeng/inputtext';import {TabMenuModule} from 'primeng/tabmenu';import {ChartModule} from 'primeng/chart';
import {CoreModule} from './src/app/core/core.module';import {AdmCajaComponent} from './${component}';
import {CajaService} from './src/app/pages/caja/services/caja.service';import {ValidatorsService} from './src/app/services/validators.service';import {cashboxOperationGuard} from './src/app/pages/caja/guards/cashbox-operation.guard';
const api={cashboxType:'CHICA',acknowledgedOperationSessions:new Set(),getOperationContext:()=>of({cashbox_type:'CHICA',can_open:false,session:{id:533,id_user:10,opened_by:'Responsable de ensayo',is_owner:false,is_overdue:false}})};
const validators={id_sucursal:()=>1,decimalLength:()=>2,user:()=>({id:20,role:'LIQUIDACION_CAJA'}),withPermission:()=>true,inputValid:()=>false,inputValidMessage:()=>null};
class Harness extends AdmCajaComponent{ngOnInit(){this.sessionChecking.set(false);this.activeSession.set({id:533,id_user:10,is_owner:false,date_apertura:new Date().toISOString(),opened_by:'Responsable de ensayo',is_overdue:false,opened_day:'2026-12-30'});this.accountSummary.set([{id_cuenta:8,code:'CASH',name:'Efectivo',currency:'BOB',type:'CASH',opening_amount:100,inflows:20,outflows:10,expected_amount:110}]);const rows=[{id:1,date:new Date().toISOString(),type:'INGRESO',monto:'20',description:'Venta de ensayo',type_payment:'EFECTIVO',registeredBy:{id:20,full_names:'Operador de balanza QA'},account:{name:'Efectivo'}},{id:2,date:new Date().toISOString(),type:'GASTO',monto:'10',description:'Compra de ensayo',type_payment:'EFECTIVO',registeredBy:{id:21,full_names:'Operador de compras QA'},account:{name:'Efectivo'}}];this.movementsTable.set({data:rows});this.ingresos.set(rows);this.gastos.set(rows);window.harness=this;}ngOnDestroy(){}}
Component({selector:'app-harness',standalone:true,imports:[CommonModule,FormsModule,ReactiveFormsModule,CoreModule,DialogModule,ButtonModule,DropdownModule,InputNumberModule,InputTextModule,TabMenuModule,ChartModule],schemas:[CUSTOM_ELEMENTS_SCHEMA],template:${JSON.stringify(read(component+'.html'))},styles:[${JSON.stringify(read(component+'.css'))}]})(Harness);
const resources=${JSON.stringify(resources)};resolve(url=>Promise.resolve(resources[url.split('/').pop()]||'')).then(()=>bootstrapApplication(Harness,{providers:[provideRouter([]),provideNoopAnimations(),{provide:CajaService,useValue:api},{provide:ValidatorsService,useValue:validators},{provide:ActivatedRoute,useValue:{snapshot:{queryParamMap:{get:()=>null}}}}]})).then(app=>{window.run=fn=>app.injector.get(NgZone).run(fn);window.warning=()=>{api.acknowledgedOperationSessions.clear();return runInInjectionContext(app.injector,()=>cashboxOperationGuard({}, {url:'/inputs/new?cashbox_type=CHICA'}));};});
`;
const js=(await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'browser',target:'es2022',tsconfig:'tsconfig.json',logLevel:'silent'})).outputFiles[0].contents;
const dist=path.resolve('dist/frontend_recumet');const styles=fs.readdirSync(dist).find(file=>/^styles(?:\..*)?\.css$/.test(file));assert.ok(styles,'Ejecute ng build primero.');
const css=read(path.join(dist,styles))+'\n'+read('src/assets/scss/design-system/form-tokens.css');
const server=http.createServer((req,res)=>{
 if(req.url==='/harness.js'){res.setHeader('Content-Type','application/javascript');res.end(js);return;}
 if(req.url==='/styles.css'){res.setHeader('Content-Type','text/css');res.end(css);return;}
 const asset=path.resolve(dist,'.'+req.url);if(asset.startsWith(dist+path.sep)&&fs.existsSync(asset)&&fs.statSync(asset).isFile()){res.end(fs.readFileSync(asset));return;}
 res.setHeader('Content-Type','text/html');res.end('<html lang="es"><head><base href="/"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><style>body{padding:8px;margin:0;background:var(--color-bg)}</style></head><body data-bs-theme="light"><app-harness></app-harness><script src="/harness.js"></script></body></html>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&m.text().startsWith('ERROR'))errors.push(m.text());});
try{
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.warning&&window.harness);
 await page.getByText('Operador de balanza QA',{exact:true}).waitFor();await page.getByText('Operador de compras QA',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Cerrar caja',exact:true}).count(),0);
 const matrix=[];
 for(const view of ['shared','duplicates','warning']){
  await page.evaluate(v=>window.run(()=>window.harness.duplicateSessionConflict.set(v==='duplicates')),view);
  if(view==='warning')await page.evaluate(()=>{void window.warning();});
  for(const theme of ['light','dark'])for(const width of [320,375,390,768,1024,1280,1440,1920])for(const height of [568,600]){
   await page.setViewportSize({width,height});await page.evaluate(t=>document.body.dataset.bsTheme=t,theme);await page.waitForTimeout(30);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),JSON.stringify({view,theme,width,height}));
   if(view==='warning'){await page.locator('#swal2-html-container').filter({hasText:'Abierta por Responsable de ensayo'}).waitFor();assert.ok(await page.getByRole('button',{name:'Continuar en esta caja'}).isVisible());}
   matrix.push({view,theme,width,height});
  }
  await page.setViewportSize({width:390,height:600});await page.evaluate(()=>document.body.dataset.bsTheme='dark');await page.waitForTimeout(300);await page.screenshot({path:output+'/'+view+'-dark-390.png',fullPage:true});
  await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>document.body.dataset.bsTheme='light');await page.waitForTimeout(300);await page.screenshot({path:output+'/'+view+'-light-1440.png',fullPage:true});
 }
 await page.getByRole('button',{name:'Continuar en esta caja'}).focus();await page.keyboard.press('Enter');await page.locator('.swal2-popup').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);fs.writeFileSync(output+'/matrix.json',JSON.stringify(matrix,null,2));console.log(matrix.length+' combinaciones: administración compartida con actor, regularización y aviso real del guard; cierre ajeno oculto y confirmación por teclado; sin API operativa.');
}catch(e){console.error(errors);await page.screenshot({path:output+'/failure.png',fullPage:true});throw e;}finally{await browser.close();await new Promise(r=>server.close(r));}

