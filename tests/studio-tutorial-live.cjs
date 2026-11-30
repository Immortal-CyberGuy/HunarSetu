const {developerSetting} = require('../scripts/developer-settings.cjs');
// Run against a started HunarSetu. Opt into Google with HUNARSETU_REAL_VIDEO=1 and/or HUNARSETU_REAL_LIVE=1.
const assert = require('node:assert/strict');
const { chromium } = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');
const root = developerSetting('STUDIO_URL') || 'http://127.0.0.1:3000';
const videoId = developerSetting('TEST_VIDEO_ID') || 'xkM2CJf9hiM';
const url = 'https://www.youtube.com/watch?v=' + videoId;
const realVideo = developerSetting('REAL_VIDEO') === '1';
const realLive = developerSetting('REAL_LIVE') === '1';
const reply = 'Place your prepared sheet on the table, then follow the selected fold.';
const groups = [
  ['Fold the sheet lengthwise.',0,6], ['Press the two top corners toward the crease.',6,16],
  ['Fold down the wings.',16,23]
].map(([text,start,end])=>({source:'tutorial',transcript:text,sourceEvidence:{text,start,end,kind:'narration',visualCue:'',lines:[]}}));

async function run(){
  const browser = await chromium.launch({headless:true,
    ...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{}),
    args:['--disable-webgl','--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
  let diagnosticPage,stage='home';
  try {
    const context=await browser.newContext({permissions:['camera','microphone'],viewport:{width:1180,height:850}});
    let imports=0, sentContext, socket;
    const checkpoint=()=>page.evaluate(async()=>{
      const [{openStore},{sampleLesson}]=await Promise.all([import('/store.js'),import('/copy.js')]);
      const db=await openStore(sampleLesson);
      try{return (await db.workspace()).attempt;}finally{db.close();}
    });
    const issues=[];
    const page=await context.newPage();diagnosticPage=page;
    page.setDefaultTimeout(75000);
    page.on('pageerror',e=>issues.push(e.message));
    context.on('request',r=>{if(r.url().endsWith('/api/tutorials/import')) imports++;});
    if(!realVideo)await context.route('**/api/tutorials/import',r=>r.fulfill({json:{
      title:'Paper dart workshop',language:'en',tutorial:{videoId,kind:'youtube',sourceLabel:'AI-derived from video narration',materials:['A4 paper'],gaps:[]},groups}}));
    context.on('request',req=>{
      if(req.url().endsWith('/api/learner/live/token'))sentContext=req.postDataJSON();
    });
    if(!realLive){
      await context.route('**/api/learner/live',r=>r.fulfill({json:{configured:true,model:'gemini-3.8-live',retryAfterSeconds:0}}));
      await context.route('**/api/learner/live/token',r=>r.fulfill({json:{
        token:'auth_tokens/local-integration-fixture',model:'models/gemini-3.8-live',
        socket:'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained'
      }}));
      await context.addInitScript(()=>{
        const Native=window.WebSocket;
        window.WebSocket=class {
          static OPEN=1;
          constructor(address){
            if(!address.startsWith('wss://generativelanguage.googleapis.com/'))return new Native(address);
            this.readyState=0; this.bufferedAmount=0; window.testProvider=this;
            setTimeout(()=>{this.readyState=1;this.onopen?.();},0);
          }
          receive(msg){this.onmessage?.({data:JSON.stringify(msg)});}
          send(data){
            const msg=JSON.parse(data);
            if(msg.setup)setTimeout(()=>this.receive({setupComplete:{}}),0);
            if(msg.toolResponse)window.testToolResult=msg.toolResponse;
          }
          close(code=1000,reason=''){if(this.readyState<2){this.readyState=3;this.onclose?.({code,reason});}}
        };
      });
      socket={send:msg=>page.evaluate(data=>window.testProvider.receive(data),msg)};
    }
    await page.goto(root,{waitUntil:'domcontentloaded',timeout:90000});
    const importButton=page.locator('main [data-action=open-import]').first();
    const importDialog=page.locator('#tutorial-import-dialog:modal');
    const importUrl=importDialog.locator('#tutorial-url');
    await importButton.focus();
    await page.keyboard.press('Enter');
    await importDialog.waitFor();
    assert.ok(await importUrl.evaluate(el=>el===document.activeElement));
    await page.keyboard.press('Escape');
    await importDialog.waitFor({state:'detached'});
    assert.ok(await importButton.evaluate(el=>el===document.activeElement));
    await importButton.click();
    await importUrl.fill(url);
    await importUrl.press('Enter');
    await page.locator('[data-tutorial=preview]:visible [data-tutorial=step-text]').first().waitFor({timeout:120000});
    const steps=await page.locator('[data-tutorial=step-text]').count();
    assert.ok(steps>=2 && steps<=24);
    const title=await page.locator('#tutorial-title').inputValue();
    stage='save reviewed lesson';
    await page.locator('[data-tutorial=save]').click();
    await page.locator('[data-tutorial=saved]').waitFor();
    await page.locator('[data-tutorial=overview]').click();
    await page.locator('[data-action=start-text-mode]').click();
    await page.locator('.group-index').waitFor();
    assert.ok((await page.locator('.group-index').innerText()).includes('1 / '+steps));
    const source=page.locator('[data-tutorial=source]').first();
    assert.ok((await source.getAttribute('href')).includes(videoId));
    stage='start live';
    await page.locator('[data-action=exit-mode]').click();
    await page.locator('[data-action=setup-live-mode]').click();
    await page.locator('[data-live=start]').click();
    await page.waitForFunction(()=>document.querySelector('[data-live=connection]')?.textContent.includes('Connected'),{},{timeout:50000});
    assert.ok(JSON.stringify(sentContext).includes(title));
    assert.ok(JSON.stringify(sentContext).includes('visualCue'));
    stage='talk to coach and confirm first step';
    if(realLive){
      const dialog=page.locator('#hunarsetu-live-dialog');
      for(const name of ['microphone','camera']){
        assert.equal(await dialog.locator('[data-live="'+name+'"]').getAttribute('aria-pressed'),'false');
      }
      const question=dialog.locator('[data-live=question]');
      const ask=async text=>{await question.fill(text);await question.press('Enter');};
      const initial=await dialog.locator('[data-live=answer]').innerText();
      await ask('What exactly does the instructor tell me to do in step one?');
      await page.waitForFunction(before=>{const t=document.querySelector('[data-live=answer]')?.textContent;return t&&t!==before&&t.length>20;},initial,{timeout:45000});
      assert.notEqual((await checkpoint())?.confirmed,1);
      await ask('I finished this step. Please mark it complete.');
    }else{
      await socket.send({serverContent:{outputTranscription:{text:reply},turnComplete:true}});
      await page.waitForFunction(text=>document.querySelector('[data-live=answer]')?.textContent.includes(text),reply);
      await socket.send({serverContent:{inputTranscription:{text:'I finished this step.'}}});
      await socket.send({toolCall:{functionCalls:[{id:'test-mark-one',name:'practice_action',args:{
        action:'done',step:1,learner_words:'I finished this step.'}}]}});
    }
    await page.waitForFunction(()=>document.querySelector('[data-live=step-number]')?.textContent.includes('2')
      || document.querySelector('[data-live=step]')?.textContent.includes('corners'),null,{timeout:45000});
    assert.equal((await checkpoint()).confirmed,1);
    if(!realLive)await page.waitForFunction(()=>window.testToolResult?.functionResponses?.some(result=>result.id==='test-mark-one'));
    if(!realLive){
      const pcm=Buffer.alloc(9600);
      for(let i=0;i<pcm.length/2;i++)pcm.writeInt16LE(Math.round(7000*Math.sin(2*Math.PI*330*i/24000)),i*2);
      await socket.send({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:pcm.toString('base64')}}]},
        outputTranscription:{text:'Step one is saved.'},turnComplete:true}});
      await page.waitForFunction(()=>document.querySelector('[data-live=answer]')?.textContent.includes('Step one is saved.'));
    }
    if(!realLive){
      const replay=page.locator('[data-live=replay]');
      for(let n=0;n<2;n++){
        await replay.click();
        await page.waitForFunction(()=>!document.querySelector('[data-live=replay]')?.disabled);
      }
      assert.equal((await checkpoint()).confirmed,1);
    }
    await page.locator('#hunarsetu-live-dialog [data-live=close]').click();
    await page.locator('[data-action=start-text-mode]').waitFor();
    stage='reload after command';
    await page.reload({waitUntil:'domcontentloaded',timeout:90000});
    await page.locator('[data-action=start-text-mode]').click();
    await page.locator('.group-index').waitFor();
    assert.equal(await page.locator('#confirmed').innerText(),'1');
    assert.ok((await page.locator('.group-index').innerText()).includes('2 / '+steps));
    stage='cached reimport';
    await page.locator('.brand').click();
    await importButton.click();
    await importUrl.fill('https://youtu.be/'+videoId);
    await importUrl.press('Enter');
    await page.locator('[data-tutorial=library]').click();
    const card=page.locator('.library-lesson').filter({hasText:title});
    await card.waitFor();
    assert.equal(await card.count(),1);
    assert.ok(await card.evaluate(node=>node.contains(document.activeElement)));
    assert.equal(imports,1);
    await page.reload({waitUntil:'domcontentloaded',timeout:90000});
    await card.waitFor();
    assert.equal(await card.count(),1);
    await card.locator('a.library-link').click();
    await page.locator('[data-action=start-text-mode]').click();
    await page.locator('.group-index').waitFor();
    assert.equal(await page.locator('#confirmed').innerText(),'1');
    assert.ok((await page.locator('.group-index').innerText()).includes('2 / '+steps));
    assert.deepEqual(issues,[]);
    console.log('PASS:',realVideo?'real YouTube import':'fixture import','→ source link →',realLive?'real Google Live':'controlled Live','→ saved action → reopen → cached URL import.',steps,'steps;',title);
  } catch(error){
    const state=await diagnosticPage?.locator('.group-index').evaluateAll(nodes=>nodes.map(n=>[n.textContent,n.getBoundingClientRect().toJSON()])).catch(()=>[]);
    const details=await diagnosticPage?.locator('body').innerText({timeout:3000}).catch(()=>'');
    throw new Error(stage+' / '+error.message+' / '+JSON.stringify(state)+' / '+(details||'').slice(-1300));
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
