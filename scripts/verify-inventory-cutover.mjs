import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { compile } from 'sass';
import { chromium } from '@playwright/test';

// Render production Angular templates with synthetic services; never contacts the API.
const read = file => fs.readFileSync(file, 'utf8');
const out = 'tmp/inventory-cutover';
fs.mkdirSync(out, { recursive: true });
const base = 'src/app/pages/transfers/';
const reconTemplate = read(base + 'reconciliations/reconciliations.component.html');
const reconCss = compile(base + 'reconciliations/reconciliations.component.scss').css;
const traceTemplate = read(base + 'query-receptions/components/transfer-review-trace/transfer-review-trace.component.html');
const traceCss = compile('src/app/layouts/transfer-review-alert/transfer-review-alert.component.scss').css;
const queryTemplate = read(base + 'query-receptions/query-receptions.component.html');
const resources = {};
for (const file of fs.readdirSync('src/app', { recursive: true })) {
  if (/\.(html|scss)$/.test(file)) {
    const full = path.join('src/app', file);
    if (fs.statSync(full).isFile()) resources[path.basename(file)] = file.endsWith('.scss') ? compile(full).css : read(full);
  }
}
const source = `
import 'zone.js'; import '@angular/compiler';
import {Component,NgZone,signal,CUSTOM_ELEMENTS_SCHEMA,ɵresolveComponentResources as resolve} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule,ReactiveFormsModule} from '@angular/forms';
import {provideRouter,RouterModule,ActivatedRoute} from '@angular/router';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {bootstrapApplication} from '@angular/platform-browser';
import {of,Subject} from 'rxjs';
import {ButtonModule} from 'primeng/button'; import {AccordionModule} from 'primeng/accordion';
import {DropdownModule} from 'primeng/dropdown'; import {TableModule} from 'primeng/table';
import {TagModule} from 'primeng/tag'; import {TooltipModule} from 'primeng/tooltip';
import {DialogModule} from 'primeng/dialog'; import {InputTextModule} from 'primeng/inputtext';
import {CalendarModule} from 'primeng/calendar'; import {MenuModule} from 'primeng/menu';
import {TabMenuModule} from 'primeng/tabmenu'; import {MultiSelectModule} from 'primeng/multiselect';
import {InputNumberModule} from 'primeng/inputnumber'; import {CheckboxModule} from 'primeng/checkbox';
import {CoreModule} from './src/app/core/core.module';
import {ReconciliationsComponent} from './${base}reconciliations/reconciliations.component';
import {QueryReceptionsComponent} from './${base}query-receptions/query-receptions.component';
import {TransferReviewTraceComponent} from './${base}query-receptions/components/transfer-review-trace/transfer-review-trace.component';
import {TransferReviewService} from './src/app/services/transfer-review.service';
import {ValidatorsService} from './src/app/services/validators.service';
import {NotificationsService} from './src/app/services/notifications.service';
import {TransfersService} from './${base}services/transfers.service';
import {ClassifiedService} from './src/app/pages/classifieds/services/classified.service';
import {SucursalesService} from './src/app/pages/managements/services/sucursales.service';
import {ProductsService} from './src/app/pages/inventories/services/products.service';
import {PdfDocumentActionsService} from './src/app/core/services/pdf-document-actions.service';
const note={id:53,id_transfer:357,registry_number:'REV00053',type:'FALTANTE_PARA_REVISION',management_status:'INACTIVA_POR_CORTE',reconciliation_status:'EN_REVISION',cutover_baseline_id:1,management_reason:'Conteo físico acreditado · expediente preservado',inventoryCutover:{baseline_at:'2026-01-02T12:00:00Z'},registeredProduct:{cod:'MP-AL',name:'Producto de auditoría con nombre extenso'},details:[],events:[],evidences:[]};
const transfer={id:357,cod:'TRAS00357',status:'RECEIVED',date_received:'2026-01-01',sucursal_send:{name:'Origen'},storage_send:{name:'Principal'},sucursal_received:{name:'Casa Matriz'},storage_received:{name:'Principal'},user_send:{full_names:'Operador'},user_received:{full_names:'Receptor'},reviewNotes:[note],detailsTransfers:[],stock_kardex_irregularities:[]};
const api={historyOnly:signal(true),showTraceDialog:signal(false),traceLoading:signal(false),traceability:signal(transfer),focusedReviewNoteId:signal(null),assignableUsers:signal([]),setTraceVisibility:v=>api.showTraceDialog.set(v),listReconciliations:p=>of({data:p.audit?[{transfer,reconciliations:[note]}]:[],total:p.audit?1:0}),listReceptionDifferences:()=>of({data:[],total:0,summary:{pendiente:0,parcial:0,resuelta:0,no_atribuible:0,total:0}}),openTrace:()=>api.showTraceDialog.set(true)};
const imports=[CommonModule,FormsModule,ReactiveFormsModule,RouterModule,ButtonModule,AccordionModule,DropdownModule,TableModule,TagModule,TooltipModule,DialogModule,InputTextModule,CalendarModule,MenuModule,TabMenuModule,MultiSelectModule,InputNumberModule,CheckboxModule];
class Trace extends TransferReviewTraceComponent {}
Component({selector:'app-transfer-review-trace',standalone:true,imports,template:${JSON.stringify(traceTemplate)},styles:[${JSON.stringify(traceCss)}]})(Trace);
class Recon extends ReconciliationsComponent { constructor(){super();window.recon=this;} }
Component({selector:'test-recon',standalone:true,imports:[...imports,Trace],template:${JSON.stringify(reconTemplate)},styles:[${JSON.stringify(reconCss)}]})(Recon);
class Query extends QueryReceptionsComponent {ngOnInit(){this.paramsSearch.update(p=>({...p,status:'RECEIVED',inconclusive:true}));this.transfers.set({data:[],total:0,currentPage:1,per_page:50});}}
Component({selector:'test-query',standalone:true,imports:[...imports,CoreModule,Trace],schemas:[CUSTOM_ELEMENTS_SCHEMA],template:${JSON.stringify(queryTemplate)}})(Query);
class Root {view=signal('recon');constructor(){window.harness=this;}}
Component({selector:'app-harness',standalone:true,imports:[CommonModule,Recon,Query],template:${JSON.stringify('<test-recon *ngIf="view()===\'recon\'"></test-recon><test-query *ngIf="view()===\'query\'"></test-query>')}})(Root);
const resources=${JSON.stringify(resources)};
resolve(url=>Promise.resolve(resources[url.split('/').pop()]||'')).then(()=>bootstrapApplication(Root,{providers:[provideRouter([]),provideNoopAnimations(),{provide:TransferReviewService,useValue:api},{provide:ValidatorsService,useValue:{id_sucursal:()=>1,id_storage:()=>1,decimalLength:()=>2,inputValid:()=>false,inputValidMessage:()=>null,user:()=>({role:'ADMINISTRADOR'}),withPermission:()=>true,processing:signal(false)}},{provide:NotificationsService,useValue:{transferReviewUpdates$:new Subject()}},{provide:TransfersService,useValue:{detailsSubs$:new Subject()}},{provide:ClassifiedService,useValue:{}},{provide:SucursalesService,useValue:{}},{provide:ProductsService,useValue:{}},{provide:PdfDocumentActionsService,useValue:{}},{provide:ActivatedRoute,useValue:{snapshot:{queryParamMap:{get:()=>null}}}}]})).then(app=>{window.run=fn=>app.injector.get(NgZone).run(fn);window.api=api;});
`;
const js = (await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'browser',target:'es2022',tsconfig:'tsconfig.json',logLevel:'silent',plugins:[{name:'angular-cli-moment-interop',setup(builder){builder.onLoad({filter:/\.ts$/},args=>({contents:read(args.path).replace(/import \* as moment from 'moment';/g,"import moment from 'moment';"),loader:'ts'}));}}]})).outputFiles[0].contents;
const root=path.resolve('dist/frontend_recumet');
const cssFile=fs.readdirSync(root).find(f=>/^styles(?:\..*)?\.css$/.test(f));
assert.ok(cssFile,'Ejecute ng build antes de la revisión visual.');
const css=read(path.join(root,cssFile))+'\n'+read('src/assets/scss/design-system/form-tokens.css');
const server=http.createServer((req,res)=>{
  if(req.url==='/harness.js'){res.setHeader('Content-Type','application/javascript');res.end(js);return;}
  if(req.url==='/styles.css'){res.setHeader('Content-Type','text/css');res.end(css);return;}
  const asset=path.resolve(root,'.'+req.url);
  if(asset.startsWith(root+path.sep)&&fs.existsSync(asset)&&fs.statSync(asset).isFile()){res.end(fs.readFileSync(asset));return;}
  res.setHeader('Content-Type','text/html');res.end('<html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><base href="/"><link rel="stylesheet" href="/styles.css"><style>body{margin:0;padding:8px;background:var(--color-bg)}</style></head><body data-bs-theme="light"><app-harness></app-harness><script src="/harness.js"></script></body></html>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage();page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&m.text().startsWith('ERROR')) errors.push(m.text());});
try{
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.run);
  const matrix=[];
  for(const view of ['recon','audit','trace','query']){
    await page.evaluate(view=>window.run(()=>{window.api.showTraceDialog.set(false);window.harness.view.set(view==='query'?'query':'recon');if(view!=='query'){window.recon.auditMode=view!=='recon';window.recon.status='';window.recon.load(1);window.api.showTraceDialog.set(view==='trace');}}),view);
    await page.waitForTimeout(100);
    if(view==='query'){
      fs.writeFileSync(out+'/query-dom.html',await page.content());
      await page.getByRole('heading',{name:'Consulta de recepciones',exact:true}).waitFor();
    }
    if(view==='recon'||view==='audit'){
      const filters=page.locator('.p-accordion-header-link').first();
      if(await filters.getAttribute('aria-expanded')==='false') await filters.click();
    }
    for(const theme of ['light','dark'])for(const width of [320,375,390,768,1024,1280,1440,1920])for(const height of [568,600]){
      await page.setViewportSize({width,height});await page.evaluate(t=>document.body.dataset.bsTheme=t,theme);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),JSON.stringify({view,theme,width,height,issue:'document overflow'}));
      if(view==='audit'){assert.equal(await page.getByRole('button',{name:'Revertir REV00053',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Eliminar REV00053',exact:true}).count(),0);}
      if(view==='trace'){await page.getByText('Sin pendientes activos · corte de inventario',{exact:true}).waitFor();assert.equal(await page.getByText(/Falta documentar/).count(),0);}
      matrix.push({view,theme,width,height});
    }
    await page.setViewportSize({width:390,height:600});await page.screenshot({path:out+'/'+view+'-dark-390.png',fullPage:true});
    await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>document.body.dataset.bsTheme='light');await page.screenshot({path:out+'/'+view+'-light-1440.png',fullPage:true});
    await page.evaluate(()=>document.body.style.zoom='2');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),view+' zoom 200%');
    await page.evaluate(()=>document.body.style.zoom='');
    if(view==='audit'){
      await page.getByRole('button',{name:'Ver activas',exact:true}).focus();
      assert.equal(await page.getByRole('button',{name:'Ver activas',exact:true}).evaluate(e=>e===document.activeElement),true);
    }
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(out+'/matrix.json',JSON.stringify(matrix,null,2));console.log(matrix.length+' verificaciones: Angular real, claro/oscuro, listas/auditoría/traza/inconclusas; sin API ni cambios operativos.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
