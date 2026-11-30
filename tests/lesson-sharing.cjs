'use strict';
const {developerSetting} = require('../scripts/developer-settings.cjs');
// Run against a fresh, private server and two isolated browser profiles.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');
const root = path.resolve(__dirname,'..');
const click = (page,action) => page.locator('[data-action="'+action+'"]').first().click();

async function main() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),'talim-share-test-'));
  const python = developerSetting('TEST_PYTHON') || (process.platform==='win32'?path.join(root,'.venv/Scripts/python.exe'):'python');
  const launch = [
    'import os,socket,uvicorn,threading,time',
    'from pathlib import Path',
    'from server.app import app',
    's=socket.socket(); s.bind(("127.0.0.1",0)); s.listen(128)',
    'print(s.getsockname()[1],flush=True)',
    'server=uvicorn.Server(uvicorn.Config(app,log_level="warning"))',
    'def stop():',
    '    marker=Path(os.environ["HUNARSETU_LESSON_DIR"])/"stop"',
    '    deadline=time.monotonic()+600',
    '    while not marker.exists() and time.monotonic()<deadline: time.sleep(0.1)',
    '    server.should_exit=True',
    'threading.Thread(target=stop,daemon=True).start()',
    'server.run(sockets=[s])'
  ].join('\n');
  const service = spawn(python,['-B','-c',launch],{cwd:root,env:{...process.env,HUNARSETU_LESSON_DIR:dir},windowsHide:true,stdio:['ignore','pipe','inherit']});
  const exited = once(service,'exit');
  let browser;
  try {
    const port = await Promise.race([once(service.stdout,'data').then(([chunk])=>Number(chunk.toString().trim())),exited.then(()=>{throw new Error('Lesson server exited during startup.');})]);
    assert.ok(Number.isInteger(port) && port>0);
    const origin = 'http://127.0.0.1:'+port;
    browser = await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'],...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{})});
    const master = await browser.newContext({permissions:['microphone','camera']});
    const pupil = await browser.newContext();
    const teacher = await master.newPage(), learner = await pupil.newPage();
    master.setDefaultTimeout(65000); pupil.setDefaultTimeout(65000);
    const errors=[];
    for (const page of [teacher,learner]) page.on('pageerror',e=>errors.push(e.message));
    await teacher.goto(origin+'/workshop.html',{waitUntil:'commit'});
    await teacher.locator('#tool-device > summary').click();
    await teacher.locator('#motif input[name=name]').fill('Apprentice border lesson');
    await teacher.locator('#motif input[name=count]').fill('2');
    await teacher.locator('#motif button').click();
    await teacher.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('New motif selected'));
    await teacher.goto(origin+'/#teacher',{waitUntil:'commit'});
    await teacher.locator('.legacy-editor>summary').click();
    const recordTake = async action=>{
      await click(teacher,action);
      await teacher.locator('[data-action=stop-rec]').waitFor();
      // Give the fake capture devices time to produce multiple audio / video frames.
      await teacher.waitForTimeout(1500);
      await click(teacher,'stop-rec');
      await click(teacher,'use-take');
    };
    await recordTake('record-0');
    await teacher.locator('.video-author summary').first().click();
    if(developerSetting('TEST_VIDEO')){
      await teacher.locator('#video-file-0').setInputFiles(developerSetting('TEST_VIDEO'));
      await click(teacher,'use-take');
    }else{
      await recordTake('camera-0');
    }
    await click(teacher,'publish');
    await teacher.waitForFunction(()=>document.querySelector('[data-action=publish]')?.disabled);
    await teacher.locator('a[href="/workshop.html#share"]').click();
    await teacher.reload();
    await teacher.waitForFunction(()=>document.querySelectorAll('#revisions li').length>=2);
    await teacher.locator('#publishLink').click();
    await teacher.locator('#linkResult').waitFor();
    const link=await teacher.locator('#lessonLink').inputValue();
    const id=new URL(link).searchParams.get('lesson');
    const contents=await (await teacher.request.get(origin+'/api/lessons/'+id)).json();
    assert.equal(contents.version,2);
    assert.deepEqual(Object.keys(contents).sort(),['format','lesson','version']);
    assert.ok(contents.lesson.groups[0].audio.length>100);
    assert.ok(contents.lesson.groups[0].video.data.length>100);
    const narratedSteps=[];
    const fixture=await fs.readFile(path.join(root,'web','assets','sample','1.wav'));
    await pupil.route('**/api/learner/coach',r=>r.fulfill({json:{available:true,provider:'gemini'}}));
    await pupil.route('**/api/learner/lesson-step',r=>{
      const body=r.request().postDataJSON();
      narratedSteps.push(body);
      return r.fulfill({json:{instruction:'Tie a knot.',translation:'एक गाँठ लगाइए।',language:'hi',speechToken:'shared-step-fixture-token'}});
    });
    await pupil.route('**/api/learner/narration',r=>r.fulfill({body:fixture,contentType:'audio/wav'}));
    await pupil.route('**/api/learner/speech/**',r=>r.fulfill({body:fixture,contentType:'audio/wav'}));
    await learner.goto(link,{waitUntil:'commit'});
    await learner.locator('#openShared').click();
    await learner.getByRole('heading',{name:'Apprentice border lesson'}).waitFor();
    const lessonUrl=learner.url();
    await learner.locator('#nav a[href="#settings"]').click();
    await learner.locator('#coach-language').selectOption('hi');
    await learner.locator('#coach-enabled').check();
    await learner.goBack();
    await learner.waitForURL(lessonUrl);
    await click(learner,'start-voice-mode');
    await learner.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='1');
    assert.equal(narratedSteps[0].language,'hi');
    assert.ok(narratedSteps[0].audio || narratedSteps[0].instruction);
    const beforeWatching=await learner.locator('#confirmed').innerText();
    await learner.evaluate(()=>{
      document.addEventListener('timeupdate',event=>{
        const video=event.target;
        if (video.matches?.('#lesson-video-dialog video') && video.videoWidth>0 && video.currentTime>0) {
          document.body.dataset.playedDemonstration='true';
        }
      },true);
    });
    await click(learner,'watch-video');
    await learner.waitForFunction(()=>document.body.dataset.playedDemonstration==='true',null,{timeout:30000});
    await learner.evaluate(()=>document.querySelector('[data-close-video]')?.click());
    await learner.locator('#lesson-video-dialog').waitFor({state:'hidden'});
    assert.equal(await learner.locator('#confirmed').innerText(),beforeWatching);
    assert.equal(await learner.locator('#last-played').innerText(),'1');
    await click(learner,'done');
    await learner.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1' && document.querySelector('#last-played')?.textContent==='2');
    await pupil.route('**/api/lessons/**',route=>route.abort());
    await learner.goto(link,{waitUntil:'commit'});
    await learner.locator('#openShared').click();
    await learner.getByRole('heading',{name:'Apprentice border lesson'}).waitFor();
    await click(learner,'start-text-mode');
    assert.equal(await learner.locator('#confirmed').innerText(),'1');
    await learner.goto(origin+'/workshop.html',{waitUntil:'commit'});
    await learner.locator('#workspace').waitFor();
    assert.equal(await learner.locator('#books option').filter({hasText:'Apprentice border lesson'}).count(),1);
    await pupil.unroute('**/api/lessons/**');
    await learner.goto(origin+'/workshop.html?lesson='+'a'.repeat(32),{waitUntil:'commit'});
    await learner.locator('#openShared').click();
    await learner.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('unavailable'));
    assert.deepEqual(errors,[]);
    console.log('PASS master records audio and attaches a demonstration, publishes to server, isolated learner hears API narration in Hindi, watches without advancing, reopens saved lesson without downloading or resetting, and sees a missing-link error.');
  } finally {
    await browser?.close();
    await fs.writeFile(path.join(dir,'stop'),'');
    await exited.catch(()=>{});
    if(path.dirname(dir)===os.tmpdir() && path.basename(dir).startsWith('talim-share-test-')) await fs.rm(dir,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
