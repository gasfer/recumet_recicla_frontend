import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { compile } from 'sass';
import { chromium } from '@playwright/test';

const read = file => fs.readFileSync(file, 'utf8');
const directory = 'tmp/profile-permissions';
fs.mkdirSync(directory, { recursive: true });
const template = read('src/app/pages/profile/profile.component.html');
const styles = compile('src/app/pages/profile/profile.component.scss').css;
const source = `
import 'zone.js';
import '@angular/compiler';
import { Component, NgZone, inject, ɵresolveComponentResources as resources } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { RouterModule, provideRouter, Router } from '@angular/router';
import { bootstrapApplication } from '@angular/platform-browser';
import { of } from 'rxjs';
import { ProfileComponent } from './src/app/pages/profile/profile.component';
import { AuthService } from './src/app/auth/auth.service';
import { NotificationsService } from './src/app/services/notifications.service';
const user = {id:1,full_names:'Usuario de prueba',role:'ADMINISTRADOR',status:true,email:'prueba@example.invalid',assign_permission:[],assign_shift:[],assign_sucursales:[]};
class Harness extends ProfileComponent { constructor(){super(inject(AuthService),inject(FormBuilder),inject(NotificationsService),inject(Router));} }
Component({selector:'app-profile',standalone:true,imports:[CommonModule,FormsModule,ReactiveFormsModule,RouterModule],template:${JSON.stringify(template)},styles:[${JSON.stringify(styles)}]})(Harness);
resources(url=>Promise.resolve(url.endsWith('.html')?${JSON.stringify(template)}:${JSON.stringify(styles)})).then(()=>bootstrapApplication(Harness,{providers:[provideRouter([]),{provide:AuthService,useValue:{getProfile:()=>of({ok:true,user}),getActiveSessions:()=>of({sessions:[]})}},{provide:NotificationsService,useValue:{}}]})).then(app=>{window.profile=app.components[0].instance;window.run=fn=>app.injector.get(NgZone).run(fn);});
`;
const js = (await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'browser',target:'es2022',tsconfig:'tsconfig.json',logLevel:'silent'})).outputFiles[0].contents;
const root = path.resolve('dist/frontend_recumet');
const css = read(path.join(root, fs.readdirSync(root).find(file=>/^styles.*\.css$/.test(file)))) + '\n' + read('src/assets/scss/design-system/form-tokens.css');
const server = http.createServer((req,res)=>{
  if(req.url==='/harness.js') {res.setHeader('Content-Type','application/javascript');res.end(js);return;}
  if(req.url==='/styles.css') {res.setHeader('Content-Type','text/css');res.end(css);return;}
  const asset=path.resolve(root,'.'+req.url);
  if(asset.startsWith(root+path.sep)&&fs.existsSync(asset)&&fs.statSync(asset).isFile()){res.end(fs.readFileSync(asset));return;}
  res.setHeader('Content-Type','text/html');
  res.end('<html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><base href="/"><link rel="stylesheet" href="/styles.css"><style>body{padding:12px;background:var(--color-bg)}</style></head><body data-bs-theme="light"><app-profile></app-profile><script src="/harness.js"></script></body></html>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage();
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error') console.error(message.text());});
try {
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(()=>window.profile?.permissionCount()>0);
  const adminCount=await page.evaluate(()=>window.profile.permissionCount());
  assert.ok(adminCount>50,'Administrador sin asignaciones visualiza catálogo');
  assert.equal(await page.locator('.permission-table tbody tr').count(),adminCount);
  assert.equal(await page.locator('.permission-state:not(.permission-state--granted)').count(),0);
  const matrix=[];
  for(const theme of ['light','dark']) {
    await page.evaluate(theme=>document.body.setAttribute('data-bs-theme',theme),theme);
    for(const width of [320,375,390,768,1024,1280,1440,1920]) for(const height of [568,600]) {
      await page.setViewportSize({width,height});
      const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('div,section,table,input')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,10).map(e=>({tag:e.tagName,classes:e.className,width:e.getBoundingClientRect().width}))}));
      if(dimensions.scroll>dimensions.width+1) await page.screenshot({path:directory+'/overflow.png',fullPage:true});
      assert.ok(dimensions.scroll<=dimensions.width+1,JSON.stringify({theme,width,height,dimensions}));
      matrix.push({theme,width,height});
    }
    await page.setViewportSize({width:1440,height:900});
    await page.screenshot({path:`${directory}/${theme}-desktop.png`,fullPage:true});
  }
  await page.locator('#profile-permission-search').fill('caja mayor');
  assert.equal(await page.locator('.permission-table tbody tr').count(),1);
  await page.locator('#profile-permission-search').fill('sin coincidencia');
  await page.getByText('No hay módulos que coincidan con la búsqueda.').waitFor();
  await page.locator('#profile-permission-search').fill('');
  await page.evaluate(()=>window.run(()=>window.profile.user.update(user=>({...user,role:'OPERADOR',assign_permission:[
    {id:1,module:'CAJA_MAYOR',status:true,view:true,create:false},
    {id:2,module:'PRODUCTOS',status:false,view:true},
    {id:3,module:'VENTAS',status:true,create:true,view:false},
    {id:4,module:'COMPRAS',status:true,view:false,create:false},
    {id:5,module:'PERSONALIZADO',status:true,reports:true},
  ]}))));
  await page.waitForFunction(()=>window.profile.permissionCount()===3);
  assert.equal(await page.locator('.permission-table tbody tr').count(),3);
  assert.equal(await page.locator('.permission-state--granted').count(),3);
  assert.equal(await page.getByText('Acceso por rol',{exact:true}).count(),0);
  const groups=await page.evaluate(()=>window.profile.permissionGroups().map(group=>group.name));
  assert.ok(groups.includes('ADMINISTRACIÓN DE CAJA')&&groups.includes('OTROS MÓDULOS'));
  await page.evaluate(()=>window.run(()=>window.profile.user.update(user=>({...user,assign_permission:[]}))));
  await page.getByText('No tienes permisos operativos activos asignados. Solicita su habilitación a Administración.').waitFor();
  assert.equal(await page.locator('.permission-table tbody tr').count(),0);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(`${directory}/results.json`,JSON.stringify({adminCount,matrix,checks:'admin sin filas, permisos activos e inactivos, acciones parciales, búsqueda, desconocidos, vacío',errors},null,2));
  console.log(JSON.stringify({adminCount,matrixChecks:matrix.length,errors:errors.length}));
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
