import { chromium as pw } from 'playwright-core';
import fs from 'node:fs';

// Browser checks for the built page in client/dist/.
// Serve client/dist/ first (bun tests/serve.mjs), then: node tests/browser-test.mjs
// BASE_URL     page to test (default http://127.0.0.1:8765/)
// OUT_DIR      where screenshots and results.json go (default test-results/)
// CHROME_PATH  optional Chromium binary; otherwise Playwright's own Chromium.
const URL0 = process.env.BASE_URL || 'http://127.0.0.1:8765/';
const OUT = process.env.OUT_DIR || 'test-results';
fs.mkdirSync(OUT, { recursive: true });
const res=[]; const rec=(a,n,ok,d='')=>{res.push({a,n,ok,d});console.log((ok?'PASS':'FAIL')+' ['+a+'] '+n+(d?' :: '+d:''));};
const b = await pw.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {}) });
const ctx = await b.newContext({ viewport:{width:1440,height:900}, acceptDownloads:true });
const pg = await ctx.newPage();
const reqs=[], errs=[];
pg.on('request', r=>reqs.push(r.url()));
pg.on('console', m=>{ if(['error','warning'].includes(m.type())) errs.push(m.type()+': '+m.text())});
pg.on('pageerror', e=>errs.push('pageerror: '+e.message));
pg.on('dialog', d=>{errs.push('dialog: '+d.message()); d.dismiss();});
await pg.goto(URL0,{waitUntil:'load'}); await pg.waitForTimeout(1200);
const inv = pg.locator('#inventory');
const countText = async()=> (await inv.locator('p').filter({hasText:/^Showing/}).first().textContent().catch(()=>''));
rec('load','empty state shown', await inv.getByText('No assets yet').isVisible());
rec('load','export buttons disabled when empty', await pg.locator('#overview').getByRole('button',{name:'Export CSV'}).isDisabled());
rec('images','no photo or raster images anywhere on the page', await pg.locator('img').count() === 0, String(await pg.locator('img').count()));
const quick = pg.getByRole('list',{name:'Quick-start assets'});
rec('quick-start','six quick-start tiles on the empty inventory', await quick.getByRole('button').count() === 6);
await quick.getByRole('button',{name:/VPN gateway/}).click(); await pg.waitForTimeout(200);
rec('quick-start','tapping a tile fills the form', await pg.inputValue('#f-name') === 'VPN gateway' && await pg.inputValue('#f-alg') === 'RSA' && await pg.inputValue('#f-key') === '2048-bit');
rec('quick-start','tapping a tile saves nothing', await inv.getByText('No assets yet').isVisible());
for (const id of ['#f-name','#f-system','#f-key']) await pg.fill(id, '');
rec('crossing','migration flow shows empty state', await pg.locator('svg[aria-label^="Migration flow"]').count() === 1);
// sample data
await pg.locator('#overview').getByRole('button',{name:'Load sample inventory'}).click(); await pg.waitForTimeout(300);
let ct = await countText(); rec('sample','10 sample assets loaded', /of 10 assets/.test(ct), ct);
rec('crossing','migration flow counts the sample inventory', await pg.locator('svg[aria-label="Migration: 6 to do, 2 in progress, 2 quantum-safe"]').count() === 1, await pg.locator('svg[aria-label^="Migration"]').first().getAttribute('aria-label'));
await pg.locator('select[aria-label="Rows per page"]').selectOption('50'); await pg.waitForTimeout(200);
const rows = await inv.locator('ul > li').count(); rec('sample','50 rows/page shows all 10', rows===10, String(rows));
const statText = await pg.locator('section[aria-label="Migration readiness"]').innerText();
rec('stats','assets inventoried 10', /ASSETS INVENTORIED[\s\S]*?\n10\n/i.test(statText), statText.replace(/\n/g,' | ').slice(0,300));
rec('stats','quantum-exposed 6', /QUANTUM-EXPOSED ASSETS[\s\S]*?\n6\n/i.test(statText));
rec('stats','critical 5', /CRITICAL RISK COUNT[\s\S]*?\n5\n/i.test(statText));
// risk filter
const sel = async(id,v)=>{await pg.selectOption('#'+id, v); await pg.waitForTimeout(150);};
for (const [r,n] of [['critical',5],['high',1],['moderate',2],['low',2]]) { await sel('flt-risk',r); ct=await countText(); rec('filter',`risk=${r} -> ${n}`, new RegExp(`of ${n} assets`).test(ct), ct); }
await sel('flt-risk','all');
await sel('flt-status','migrated'); ct=await countText(); rec('filter','status migrated -> 2', /of 2 assets/.test(ct), ct); await sel('flt-status','all');
const algOpts = await pg.$$eval('#flt-alg option', o=>o.map(x=>x.value)); rec('filter','algorithm options from inventory', algOpts.includes('RSA') && algOpts.includes('AES-128'), algOpts.join(','));
await sel('flt-alg','RSA'); ct=await countText(); rec('filter','alg RSA -> 3', /of 3 assets/.test(ct), ct); await sel('flt-alg','all');
// search
const search = pg.getByPlaceholder('Search assets, algorithms…').first();
await search.fill('vpn'); await pg.waitForTimeout(200); ct=await countText(); rec('search','"vpn" -> 1', /of 1 assets/.test(ct), ct);
await search.fill('zzzz'); await pg.waitForTimeout(200); rec('search','no-match message', await inv.getByText('No assets match those filters').isVisible());
await pg.getByRole('button',{name:'Filters'}).click(); await pg.waitForTimeout(200); ct=await countText(); rec('filter','Filters button resets all', /of 10 assets/.test(ct), ct);
// add asset - validation
await pg.locator('#asset-form button[type=submit]').click(); await pg.waitForTimeout(200);
rec('form','empty name blocked (browser required)', (await countText()).includes('of 10'));
await pg.fill('#f-name','=HYPERLINK("http://x","click")'); await pg.selectOption('#f-alg','RSA'); await pg.selectOption('#f-purpose','key_exchange'); await pg.selectOption('#f-sens','secret'); await pg.fill('#f-ret','250');
await pg.locator('#asset-form button[type=submit]').click(); await pg.waitForTimeout(300);
const formTxt = await pg.locator('#asset-form').innerText();
rec('form','retention 250 rejected', (await countText()).includes('of 10') , formTxt.match(/[^\n]*200[^\n]*/)?.[0]||'(no message; maybe browser max validation)');
await pg.fill('#f-ret','12'); await pg.locator('#asset-form button[type=submit]').click(); await pg.waitForTimeout(300);
ct=await countText(); rec('form','valid asset added -> 11', /of 11 assets/.test(ct), ct);
await sel('flt-demo','real'); ct=await countText(); rec('filter','real-only -> 1', /of 1 assets/.test(ct), ct);
const realRow = inv.locator('ul > li').first();
rec('risk','own RSA secret 12y rated CRITICAL', /critical/i.test(await realRow.innerText()));
await sel('flt-demo','all');
// expand + status + edit + delete
await pg.getByRole('button',{name:/Expand details for =HYPERLINK/}).click(); await pg.waitForTimeout(200);
const statusSel = inv.locator('select[id^="status-"]').first();
await statusSel.selectOption('migrated'); await pg.waitForTimeout(200);
const st2 = await pg.locator('section[aria-label="Migration readiness"]').innerText();
rec('status','migrating own asset drops critical to 5', /CRITICAL RISK COUNT[\s\S]*?\n5\n/i.test(st2));
await pg.reload({waitUntil:'load'}); await pg.waitForTimeout(800);
await pg.locator('select[aria-label="Rows per page"]').selectOption('50');
ct=await countText(); rec('persist','11 assets survive reload', /of 11 assets/.test(ct), ct);
// CSV export
const [dl] = await Promise.all([pg.waitForEvent('download'), pg.locator('#overview').getByRole('button',{name:'Export CSV'}).click()]);
const csvP = OUT+'/inv.csv'; await dl.saveAs(csvP); const csv = fs.readFileSync(csvP,'utf8');
rec('export','CSV has header + 11 rows', csv.trim().split('\n').length===12, String(csv.trim().split('\n').length));
const hl = csv.split('\n').find(l=>l.includes('HYPERLINK'))||'';
rec('export','CSV formula cell neutralised', !/^"=/.test(hl), hl.slice(0,60));
const [dl2] = await Promise.all([pg.waitForEvent('download'), pg.getByRole('button',{name:'CBOM (JSON)'}).click()]);
await dl2.saveAs(OUT+'/cbom.json'); let cb; try{cb=JSON.parse(fs.readFileSync(OUT+'/cbom.json','utf8'));}catch(e){}
rec('export','CBOM is valid JSON with 11 components', cb && cb.bomFormat==='CycloneDX' && cb.components.length===11);
const [dl3] = await Promise.all([pg.waitForEvent('download'), pg.getByRole('button',{name:/Download report/}).click()]);
await dl3.saveAs(OUT+'/report.md'); const md=fs.readFileSync(OUT+'/report.md','utf8');
rec('export','report has HNDL table w/ 5 rows', (md.split('## Harvest')[1]||'').split('## Asset')[0].split('\n').filter(l=>l.startsWith('| ')&&!l.startsWith('| Asset')&&!l.startsWith('| ---')).length===5);
// checklist
const roadmap = pg.locator('#roadmap');
const boxes = roadmap.locator('input[type=checkbox]'); const nb = await boxes.count(); rec('roadmap','checklist checkboxes visible', nb>0, String(nb));
if (nb>0){ await boxes.first().check(); await pg.waitForTimeout(200);
 const p1 = await pg.locator('section[aria-label="Migration readiness"]').innerText(); rec('roadmap','checking a step -> 1 of 18', /1 of 18 steps/.test(p1));
 await pg.reload({waitUntil:'load'}); await pg.waitForTimeout(800);
 const p2 = await pg.locator('section[aria-label="Migration readiness"]').innerText(); rec('persist','checklist survives reload', /1 of 18 steps/.test(p2)); }
// clear sample keeps real
await pg.locator('#overview').getByRole('button',{name:'Clear sample data only'}).click(); await pg.waitForTimeout(200);
ct=await countText(); rec('sample','clear sample keeps own asset (1 left)', /of 1 assets/.test(ct), ct);
await pg.locator('#overview').getByRole('button',{name:'Load sample inventory'}).click(); await pg.waitForTimeout(200);
await pg.locator('#overview').getByRole('button',{name:/Reload sample inventory/}).click(); await pg.waitForTimeout(200);
await pg.locator('select[aria-label="Rows per page"]').selectOption('50');
ct=await countText(); rec('sample','reloading samples is idempotent (11)', /of 11 assets/.test(ct), ct);
// delete
await pg.getByRole('button',{name:/Expand details for =HYPERLINK/}).click(); await pg.waitForTimeout(150);
await inv.getByRole('button',{name:'Delete',exact:true}).click(); await inv.getByRole('button',{name:'Confirm delete'}).click(); await pg.waitForTimeout(200);
ct=await countText(); rec('delete','confirm delete -> 10', /of 10 assets/.test(ct), ct);
// Mosca
const mosca = pg.getByText(/Mosca/i).first(); rec('mosca','Mosca calculator present', await mosca.count()>0);
// algorithms lab: every card visual is line-art SVG, no photos
const alg = pg.locator('#algorithms');
await alg.scrollIntoViewIfNeeded(); await pg.waitForTimeout(200);
rec('lab','six algorithm cards', (await alg.locator('svg[role=img]').count()) >= 6, String(await alg.locator('svg[role=img]').count()));
rec('lab','no photo images in the lab cards', (await alg.locator('img').count()) === 0, String(await alg.locator('img').count()));
rec('lab','BB84 card drawn as SVG', await alg.locator('svg[aria-label^="BB84 key exchange"]').count() === 1);
rec('lab','QAOA card drawn as SVG', await alg.locator('svg[aria-label^="Max-Cut graph"]').count() === 1);
// sections screenshots
for (const id of ['overview','inventory','risk','roadmap','algorithms','compliance','reports']) {
  const el = pg.locator('#'+id); await el.scrollIntoViewIfNeeded(); await pg.waitForTimeout(300);
  await el.screenshot({path:`${OUT}/sec-${id}.png`}).catch(e=>rec('shot',id,false,e.message));
}
// nav buttons
for (const name of ['Settings','Help & Support']) { const btn=pg.getByRole('button',{name}); if (await btn.count()) { await btn.first().click(); await pg.waitForTimeout(400); rec('nav',`${name} button`, true, 'scrollY='+await pg.evaluate(()=>scrollY)); } }
// phone
const ph = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, isMobile:true, hasTouch:true });
const pp = await ph.newPage(); pp.on('pageerror', e=>errs.push('phone pageerror: '+e.message));
await pp.goto(URL0,{waitUntil:'load'}); await pp.waitForTimeout(1000);
await pp.locator('#overview').getByRole('button',{name:'Load sample inventory'}).click(); await pp.waitForTimeout(300);
const ov = await pp.evaluate(()=>({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth}));
rec('phone','no horizontal overflow at 390px', ov.sw<=ov.cw, JSON.stringify(ov));
const wide = await pp.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.right>document.documentElement.clientWidth+1 && getComputedStyle(e).position!=='fixed' && !e.closest('[class*=overflow-x-auto]') && !e.closest('[class*="overflow-hidden"]')}).slice(0,5).map(e=>e.tagName+'.'+(e.className||'').toString().slice(0,60)+' r='+Math.round(e.getBoundingClientRect().right)));
if (wide.length) console.log('wide elements', wide);
await pp.screenshot({path:OUT+'/phone-top.png'});
await pp.screenshot({path:OUT+'/phone-full.png', fullPage:true});
await ph.close();
const ext=[...new Set(reqs.filter(u=>!u.startsWith(URL0)&&!u.startsWith('blob:')&&!u.startsWith('data:')).map(u=>new URL(u).host))];
rec('network','only font hosts contacted off-site', ext.every(h=>/fonts\.(googleapis|gstatic)\.com/.test(h)), ext.join(','));
rec('console','no errors/warnings', errs.length===0, errs.join(' || ').slice(0,500));
fs.writeFileSync(OUT+'/results.json', JSON.stringify(res,null,1));
console.log(`\n${res.filter(r=>r.ok).length}/${res.length} pass`);
await b.close();
const failed = res.filter(r=>!r.ok);
if (failed.length) { console.error(`${failed.length} check(s) failed`); process.exit(1); }
