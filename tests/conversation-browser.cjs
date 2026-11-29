const assert=require('node:assert/strict');
const {chromium}=require(process.env.TALIM_PLAYWRIGHT_MODULE || 'playwright');
async function run() {
  const browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
  try {
    const context=await browser.newContext({permissions:['microphone'],locale:'hi-IN'});
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const languages=[];let socket=null,id=0;
    await context.routeWebSocket('**/ws/commands',ws=>ws.onMessage(raw=>{
      if(typeof raw!=='string')return;
      const msg=JSON.parse(raw);
      if(msg.type==='start'){languages.push(msg.language);socket=ws;ws.send(JSON.stringify({type:'ready',turnReset:true}));}
      if(msg.type==='reset')ws.send(JSON.stringify({type:'listening',turn:msg.turn}));
    }));
    await page.addInitScript(()=>{const original=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){this.playbackRate=3;return original.apply(this,arguments);};});
    await page.goto(process.env.TALIM_STUDIO_URL||'http://127.0.0.1:3000/');
    await page.locator('[data-pref=spokenFeedback]').selectOption('text');
    await page.locator('[data-action=start]').click();
    const waitReady=()=>page.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Listening for your command',null,{timeout:70000});
    const verify=async(c,p)=>{await waitReady();assert.equal(await page.locator('#confirmed').innerText(),c);assert.equal(await page.locator('#last-played').innerText(),p);};
    const say=async (phrase,conf=.98,mean=conf)=>{
      await waitReady();socket.send(JSON.stringify({type:'final',id:++id,text:phrase,confidence:conf,meanConfidence:mean}));
      await page.waitForFunction(t=>document.querySelector('#heard')?.textContent.endsWith(t),phrase);
      await waitReady();
    };
    await verify('None yet','1');assert.equal(languages.at(-1),'hi');
    await page.locator('[data-pref=commandLanguage]').selectOption('en');
    await page.waitForFunction(()=>document.querySelector('[data-pref=commandLanguage]')?.value==='en');
    await waitReady();
    assert.deepEqual(languages,['hi','en']);
    await say('Can you tell me where I left off?');
    const words=require('../web/assets/learner-progress.json').en;
    assert.equal(await page.locator('#response').innerText(),words.status_none_completed+' '+words.status_played.replace('{step}','1'));
    await say('What should I do next?');assert.match(await page.locator('#response').innerText(),/Have you finished/);
    await say('no');await verify('None yet','1');
    await say('yes');await verify('None yet','1');
    await say('I have finish this step',.58,.81);assert.match(await page.locator('#response').innerText(),/Have you finished/);
    await say('yes');await verify('1','2');
    await say('I did not catch that');await verify('1','2');
    await say('I have not finished this step');await verify('1','2');
    await say('What comes next?');await page.locator('[data-action=pause]').click();
    await page.locator('[data-action=continue]').click();await waitReady();
    await say('yes');await verify('1','2');
    assert.deepEqual(errors,[]);console.log('PASS: browser locale, live language switch, natural status/replay and safe next/yes/no/expired-session confirmations.');
  } finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
