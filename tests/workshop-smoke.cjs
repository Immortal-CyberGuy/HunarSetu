'use strict';
const {developerSetting} = require('../scripts/developer-settings.cjs');
// Set HUNARSETU_PLAYWRIGHT_MODULE or install Playwright, then run node tests/workshop-smoke.cjs.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const http = require('node:http');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');
const web = path.join(__dirname,'..','web');

async function main() {
  const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.wav':'audio/wav'};
  const server=http.createServer(async(req,res)=>{
    const target=path.resolve(web,'.'+new URL(req.url,'http://test').pathname);
    if (!target.startsWith(web+path.sep)) {res.writeHead(404).end();return;}
    try {const bytes=await fs.readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]??'application/octet-stream'}).end(bytes);}
    catch {res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/workshop.html';
  let browser;
  try {
    browser=await chromium.launch({headless:true,...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{})});
    const context=await browser.newContext({acceptDownloads:true});
    const page=await context.newPage();
    page.setDefaultTimeout(30000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    await page.locator('#workspace').waitFor();
    await page.locator('#tool-device > summary').click();
    await page.locator('#profile input').fill('Workshop pupil');
    await page.locator('#profile button').click();
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Learner added'));
    await page.locator('#motif input[name=name]').fill('Practice border');
    await page.locator('#motif input[name=count]').fill('3');
    await page.locator('#motif button').click();
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('New motif selected'));
    const durable=await page.evaluate(async()=>{
      const {openStore}=await import('/store.js');
      const {sampleLesson}=await import('/copy.js');
      const {transition}=await import('/core.js');
      const first=await openStore(sampleLesson),second=await openStore(sampleLesson);
      const initial=await first.createAttempt(null);
      let a=initial.attempt;
      a=await first.saveAttempt(a,transition(a,'played',1).attempt);
      const stale=(await second.load()).attempt;
      a=await first.saveAttempt(a,transition(a,'done').attempt);
      let conflict=false;try {await second.saveAttempt(stale,transition(stale,'done').attempt);}catch(e){conflict=e.name==='ConflictError';}
      first.close();second.close();
      return {confirmed:a.confirmed,last:a.lastPlayed,conflict,total:a.total};
    });
    assert.deepEqual(durable,{confirmed:1,last:1,conflict:true,total:3});
    await page.reload();
    await page.locator('#workspace').waitFor();
    assert.match(await page.locator('#progress').textContent(),/1 of 3/);
    await page.locator('#tool-inspection > summary').click();
    await page.locator('#inspection input').fill('Checked the yarn at group one.');
    await page.locator('#inspection button').click();
    await page.waitForFunction(()=>document.querySelector('#notes').textContent.includes('Checked the yarn'));
    await page.locator('#tool-phrases > summary').click();
    await page.locator('#phrase select[name=intent]').selectOption('repeat');
    await page.locator('#phrase input').fill('say this group');
    await page.locator('#checkPhrase').click();
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Typed phrase matches'));
    await page.locator('#phrase button').last().click();
    await page.waitForFunction(()=>document.querySelector('#aliases').textContent.includes('say this group'));
    await page.locator('#tool-transfer > summary').click();
    await page.locator('#includeProgress').check();
    const downloadEvent=page.waitForEvent('download');
    await page.locator('#export').click();
    const download=await downloadEvent;
    const exported=await fs.readFile(await download.path());
    assert.equal(JSON.parse(exported).attempt.confirmed,1);
    await page.locator('#import input').setInputFiles({name:'lesson.json',mimeType:'application/json',buffer:exported});
    await page.locator('#import button').click();
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Imported'));
    await page.waitForFunction(()=>!document.querySelector('#workspace').inert && document.querySelector('#books').options.length===3);
    assert.equal(await page.locator('#books option').count(),3);
    const after=await page.evaluate(async()=>{
      const {openStore}=await import('/store.js');const {sampleLesson}=await import('/copy.js');
      const db=await openStore(sampleLesson);const w=await db.workspace(),saved=await db.load();
      const other=w.learners.find(x=>x.name==='First learner');
      await db.selectWorkspace(other.id,w.activeBook);
      const separate=await db.load();
      db.close();
      return {value:saved.attempt.confirmed,isolated:separate.attempt===null,notes:w.observations.length};
    });
    assert.deepEqual(after,{value:1,isolated:true,notes:0});
    await page.fill('#filterBooks','no motif has this title');
    assert.equal(await page.locator('#books option').count(),0);
    await page.fill('#filterBooks','Practice border');
    assert.equal(await page.locator('#books option').count(),2);
    await page.fill('#filterBooks','');
    await page.evaluate(async()=>{
      const {openStore}=await import('/store.js'); const {sampleLesson}=await import('/copy.js');
      const api=await openStore(sampleLesson); const w=await api.workspace();
      await api.selectWorkspace(w.learners[0].id,w.books[0].id);
      const {attempt:existing}=await api.load();const {attempt}=await api.createAttempt(existing);
      await new Promise((resolve,reject)=>{
        const req=indexedDB.open('talim-saathi-device',1);
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{
          const tx=req.result.transaction('records','readwrite');
          tx.objectStore('records').put({...attempt,confirmed:999},'active-attempt');
          tx.oncomplete=()=>{req.result.close();resolve();};tx.onerror=()=>reject(tx.error);
        };
      });
      api.close();
    });
    await page.reload();
    await page.locator('#recover').waitFor();
    page.once('dialog',d=>d.accept());
    await page.locator('#recover').click();
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Fresh attempt ready'));
    assert.match(await page.locator('#progress').textContent(),/0 of 6/);
    assert.deepEqual(errors,[]);
    console.log('PASS real Chromium IndexedDB: profile, variable motif, two concurrent connections/CAS, reload, physical inspection, custom phrase, export/import and per-learner isolation, library search, damaged-attempt recovery.');
    await context.close();
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
