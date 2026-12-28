'use strict';
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.COMPANY_PRECISION_UI_URL || 'http://127.0.0.1:43919';
if (new URL(base).hostname !== '127.0.0.1') throw new Error('Solo se permite el frontend aislado local.');
const company = { id: 1, name: 'Empresa de prueba', decimals: 2, quantity_decimals: 4, price_decimals: 3, money_decimals: 2, status: true, nit: '123456', email: 'prueba@example.com' };
const directory = path.resolve(__dirname, '../tmp/company-precision-ui-audit');
(async () => {
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, '.gitignore'), '*\n');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const checks = []; const errors = []; const requests = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.addInitScript(() => { localStorage.setItem('token', 'mock-token-no-database'); localStorage.setItem('id_sucursal', '1'); });
    await context.route('**/*', async route => {
      const req = route.request(); const url = new URL(req.url());
      if (url.origin === base && !url.pathname.includes('/api/v1')) return route.continue();
      if (!url.pathname.includes('/api/v1')) return route.abort();
      requests.push({ method: req.method(), path: url.pathname });
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,OPTIONS' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      let body = { ok: true, notifications: [], reviews: [], stock_kardex_irregularities: [], sessions: [] };
      if (url.pathname.endsWith('/auth/refresh')) body = { ok: true, token: 'mock-token-no-database', company, user: { id: 1, full_names: 'Usuario de prueba', role: 'ADMINISTRADOR', assign_permission: [], assign_shift: [], assign_sucursales: [{ id_sucursal: 1, status: true }] } };
      if (url.pathname.endsWith('/company')) body = { ok: true, companies: { data: [company], total: 1 } };
      return route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify(body) });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/managements/company');
    await page.locator('#company-quantity_decimals').waitFor();
    for (const [field, value] of [['quantity', '4'], ['price', '3'], ['money', '2']]) assert.equal(await page.locator(`#company-${field}_decimals`).inputValue(), value);
    await page.locator('#company-money_decimals').fill('0');
    await page.locator('#company-money_decimals').press('Tab');
    assert.equal(await page.locator('#company-money_decimals').inputValue(), '0');
    const panel = page.locator('article').filter({ has: page.locator('#company-quantity_decimals') });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => document.body.setAttribute('data-bs-theme', theme), theme);
      for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
        const height = width < 768 ? 568 : 600;
        await page.setViewportSize({ width, height });
        await panel.scrollIntoViewIfNeeded();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
        assert.equal(overflow, false, `${theme}/${width}`);
        for (const field of ['quantity', 'price', 'money']) {
          const input = page.locator(`#company-${field}_decimals`);
          await input.scrollIntoViewIfNeeded(); assert.equal(await input.isVisible(), true);
        }
        await panel.screenshot({ path: path.join(directory, `${theme}-${width}.png`) });
        checks.push({ theme, width, height, overflow });
      }
    }
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.evaluate(() => { document.body.style.zoom = '2'; });
    await panel.scrollIntoViewIfNeeded();
    for (const field of ['quantity', 'price', 'money']) { const input = page.locator(`#company-${field}_decimals`); await input.scrollIntoViewIfNeeded(); assert.equal(await input.isVisible(), true); }
    assert.equal(errors.length, 0, errors.join('\n'));
    assert.equal(requests.some(req => req.method === 'PUT' || req.method === 'DELETE'), false);
    fs.writeFileSync(path.join(directory, 'result.json'), JSON.stringify({ checks, errors, mockedApi: true, cssZoom200: true, databaseWrites: false }, null, 2));
    console.log(JSON.stringify({ responsiveChecks: checks.length, cssZoom200: true, errors: errors.length, databaseWrites: false }));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
