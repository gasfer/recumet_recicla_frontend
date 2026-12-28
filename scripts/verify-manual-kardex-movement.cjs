'use strict';

const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const base = process.env.MANUAL_KARDEX_UI_URL || 'http://127.0.0.1:43917';
if (new URL(base).hostname !== '127.0.0.1') throw new Error('Only the isolated local frontend is allowed.');
const directory = path.resolve(__dirname, '../tmp/manual-kardex-ui-audit');
const report = { mockedApi: true, requests: [], views: [], errors: [] };
const product = { id: 10, cod: 'MP-AL-LIT-001', name: 'ALUMINIO LITOGRAFÍA', status: true, unit: { name: 'Kilogramo', siglas: 'KGR' }, category: { type: 'RAW_MATERIAL' } };
const storage = { id: 2, name: 'ALMACÉN PRINCIPAL CASA MATRIZ', status: true, id_sucursal: 1 };
const branch = { id: 1, name: 'CASA MATRIZ', status: true, storage: [storage] };

(async () => {
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, '.gitignore'), '*\n');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(() => {
      localStorage.setItem('token', 'mock-token-no-database');
      localStorage.setItem('id_sucursal', '1');
      localStorage.setItem('id_storage', '2');
      localStorage.setItem('recumet-theme', 'light');
    });
    let balance = '312.5000';
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,OPTIONS' };
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === new URL(base).origin && !url.pathname.includes('/api/v1')) return route.continue();
      if (!url.pathname.includes('/api/v1')) return route.abort();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      let body = { ok: true, notifications: [], reviews: [], stock_kardex_irregularities: [], sessions: [] };
      let status = 200;
      if (url.pathname.endsWith('/auth/refresh')) body = { ok: true, token: 'mock-token-no-database', company: { decimals: 2 }, user: { id: 1, full_names: 'Usuario de prueba', role: 'ADMINISTRADOR', assign_permission: [], assign_shift: [], assign_sucursales: [{ id_sucursal: 1, status: true }] } };
      else if (url.pathname.endsWith('/sucursal')) body = { ok: true, sucursales: { data: [branch], total: 1, currentPage: 1 } };
      else if (url.pathname.includes('/product/inventory/select')) body = { ok: true, products: [product] };
      else if (url.pathname.endsWith('/kardex/manual-movement/balance')) body = { physicalStock: balance, availableQuantity: balance };
      else if (url.pathname.endsWith('/kardex/manual-movement') && request.method() === 'POST') {
        const payload = request.postDataJSON();
        report.requests.push(payload);
        balance = payload.physical_quantity;
        body = { ok: true, balance, repeated: false };
        status = 201;
      }
      return route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
    });
    const page = await context.newPage();
    page.on('pageerror', error => report.errors.push(error.message));
    await page.goto(base + '/inventories/kardex-movement-manual');
    const form = page.locator('app-manual-kardex-movement');
    await form.waitFor();
    const choose = async (control, text) => {
      await form.locator(`p-dropdown[formcontrolname="${control}"]`).click();
      await page.getByRole('option').filter({ hasText: text }).first().click();
    };
    if (!await form.locator('p-dropdown[formcontrolname="id_storage"]').innerText().then(text => text.includes('CASA MATRIZ'))) await choose('id_storage', 'CASA MATRIZ');
    await choose('id_product', 'ALUMINIO');
    await page.locator('#manual-quantity').fill('10');
    await page.locator('#manual-reason').fill('Ingreso de material autorizado y documentado');
    await page.locator('#manual-reason').blur();
    await form.screenshot({ path: path.join(directory, 'initial-form.png') });
    await page.getByRole('button', { name: 'Registrar ingreso', exact: true }).click();
    await page.locator('.swal2-confirm').click();
    assert.equal(report.requests[0].direction, 'INPUT');
    assert.equal(report.requests[0].quantity, 10);
    assert.equal(report.requests[0].physical_quantity, '322.5000');
    await page.locator('#manual-direction').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.locator('#manual-quantity').fill('12.5');
    await page.locator('#manual-reason').fill('Salida de material autorizada y documentada');
    await page.locator('#manual-reason').blur();
    await page.getByRole('button', { name: 'Registrar salida', exact: true }).click();
    await page.locator('.swal2-confirm').click();
    assert.equal(report.requests[1].direction, 'OUTPUT');
    assert.equal(report.requests[1].quantity, 12.5);
    assert.equal(report.requests[1].physical_quantity, '310.0000');
    await page.locator('#manual-quantity').fill('400');
    await page.locator('#manual-reason').fill('Salida que supera el saldo disponible');
    await page.locator('#manual-reason').blur();
    assert.equal(await page.getByRole('button', { name: 'Registrar salida', exact: true }).isDisabled(), true);
    await page.locator('#manual-quantity').fill('10');
    await page.locator('#manual-reason').blur();
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => document.body.setAttribute('data-bs-theme', theme), theme);
      for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
        const height = width < 768 ? 568 : 600;
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(120);
        const metrics = await form.evaluate(element => {
          const root = document.documentElement;
          const rect = element.getBoundingClientRect();
          return { overflow: root.scrollWidth > root.clientWidth + 1, left: rect.left, right: rect.right, viewport: root.clientWidth };
        });
        assert.equal(metrics.overflow, false, `${theme} ${width}: document overflow`);
        const button = page.getByRole('button', { name: 'Registrar salida', exact: true });
        await button.scrollIntoViewIfNeeded();
        assert.equal(await button.isVisible(), true);
        await form.screenshot({ path: path.join(directory, `${theme}-${width}.png`) });
        report.views.push({ theme, width, height, ...metrics });
      }
    }
    assert.equal(report.errors.length, 0, report.errors.join('\n'));
    console.log(JSON.stringify({ requests: report.requests.length, responsiveChecks: report.views.length, errors: report.errors.length }));
  } finally {
    fs.writeFileSync(path.join(directory, 'result.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
