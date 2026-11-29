import {quotaMessage,serviceError} from '../web/coach-service.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {captureContext,VoiceInput} from '../web/audio.js';
import {UtteranceCapture} from '../web/utterance-capture.js';
import {textIntent,localCoachReply,cloudAction,coachLanguages,requestTurn,statusReply} from '../web/learner-coach.js';

function packet(value) {return new Int16Array(320).fill(value).buffer;}
const context={confirmed:2,selected:3,lastPlayed:3,total:6,instruction:'Tie three blue knots.'};
test('multilingual audio opens on sustained speech, closes at silence, includes the onset and never sends a truncated request',async()=>{
  const vad=new UtteranceCapture();
  for(let i=0;i<70;i++)assert.equal(vad.push(packet(12)),null);
  for(let i=0;i<25;i++)assert.equal(vad.push(packet(950)),null);
  let result;
  for(let i=0;i<42;i++){const r=vad.push(packet(10));if(r)result=r;}
  assert.equal(result.audio.type,'audio/wav');
  const bytes=new DataView(await result.audio.arrayBuffer());
  assert.equal(bytes.getUint32(24,true),16000);
  assert.equal(bytes.getUint32(40,true),result.audio.size-44);
  assert(result.audio.size<640*60);
  vad.reset();for(let i=0;i<749;i++)assert.equal(vad.push(packet(600)),null);
  assert.deepEqual(vad.push(packet(600)),{tooLong:true});
});
test('local questions work in each offered language and a confirmation is bound to the pending action',()=>{
  for(const [locale,command] of Object.entries({en:'repeat',hi:'फिर से',bn:'আবার বলুন',ta:'மீண்டும் சொல்லுங்கள்',te:'మళ్లీ చెప్పండి',mr:'पुन्हा सांगा',gu:'ફરી કહો',kn:'ಮತ್ತೆ ಹೇಳಿ',ml:'വീണ്ടും പറയൂ',pa:'ਫੇਰ ਦੱਸੋ',ur:'دوبارہ بتائیں'})){
    assert(coachLanguages.some(item=>item.code===locale));
    assert.equal(textIntent(command),'repeat');
  }
  const reply=(text,pending,language='en')=>localCoachReply({text,pending,language,context}).action;
  assert.equal(reply('done',null),'done');
  assert.equal(reply('yes',null),'clarify');assert.equal(reply('yes','done'),'done');
  assert.equal(reply('हाँ','undo','hi'),'undo');assert.equal(reply('না','done','bn'),'negative');
  assert.equal(reply('I have not finished this step',null),'negative');
  assert.equal(cloudAction('done',null),'checkNext');assert.equal(cloudAction('undo','done'),'checkUndo');
  assert.equal(localCoachReply({text:'translate this step',language:'ta',caption:'தமிழ் அறிவுரை',context}).reply,'தமிழ் அறிவுரை');
});
test('typed lesson requests follow the meaning of the whole sentence in Hindi and Hinglish', () => {
  const reply = (text,pending) => localCoachReply({text,language:'hi',context,pending}).action;
  assert.equal(reply('हो गया, अगला बताओ',null),'done');
  assert.equal(reply('अगला बताओ','done'),'next');
  assert.equal(reply('हाँ, लेकिन फिर से सुनाओ','done'),'repeat');
  assert.equal(reply('Ho gaya, next wala batao',null),'done');
  assert.equal(reply('pause','done'),'pause');
});

test('cloud turns contain a bounded WAV or text and only allow known learner actions',async t=>{
  const original=globalThis.fetch;
  const responder=t.mock.fn();
  globalThis.fetch=responder;t.after(()=>{if(original)globalThis.fetch=original;else delete globalThis.fetch;});
  const result={action:'answer',transcript:'What colour?',reply:'Blue.',language:'en'};
  responder.mock.mockImplementation(async()=>({ok:true,json:async()=>result}));
  const audio=new Blob([packet(420)]);
  assert.equal((await requestTurn({audio,context,replyLanguage:'hi'})).reply,'Blue.');
  const args=responder.mock.calls[0].arguments;
  assert.equal(args[0],'/api/learner/turn');
  assert.equal(JSON.parse(args[1].body).replyLanguage,'hi');
  assert.equal(JSON.parse(args[1].body).context.selected,3);
  assert.equal(atob(JSON.parse(args[1].body).audio).length,640);
  responder.mock.mockImplementation(async()=>({ok:true,json:async()=>({...result,action:'jumpToEnd'})}));
  await assert.rejects(requestTurn({text:'hello',context,replyLanguage:'en'}),/protocol/);
});

test('saved-place receipts use the same confirmed and last-played sentences as the narrator',async()=>{
  const fs=await import('node:fs/promises');
  const labels=JSON.parse(await fs.readFile(new URL('../web/assets/learner-progress.json',import.meta.url),'utf8'));
  for(const [locale,p] of Object.entries(labels)){
    assert.equal(statusReply(locale,2,3),p.status_completed.replace('{step}','2')+' '+p.status_played.replace('{step}','3'));
    assert.equal(statusReply(locale,0,null),p.status_none_completed+' '+p.status_none_played);
  }
});

test('capture-only audio uses a silent sink when supported and falls back on restricted devices',()=>{
  class Silent {setSinkId(){} constructor(options){this.options=options;}}
  class Restricted extends Silent {constructor(options){if(options)throw new TypeError();super();}}
  class Legacy {constructor(options){this.options=options;}}
  assert.deepEqual(captureContext(Silent).options,{sinkId:{type:'none'}});
  assert.equal(captureContext(Restricted).options,undefined);
  assert.equal(captureContext(Legacy).options,undefined);
});

test('missing microphone packets offer recovery, silent frames stay legal, and pausing cancels the check',t=>{
  let tick;const events=[];
  t.mock.method(globalThis,'setInterval',fn=>{tick=fn;return 1;});
  t.mock.method(globalThis,'clearInterval',()=>{});
  const voice=new VoiceInput({onProblem:reason=>events.push(reason),onMode:()=>{},onFinal:()=>{}});
  voice.stream={};voice.context={};
  voice.listenForUtterance(()=>assert.fail('silence cannot dispatch an utterance'));
  voice.captureUtteranceFrame(new Int16Array(320).buffer);
  tick();assert.deepEqual(events,[]);
  tick();assert.deepEqual(events,['input-stalled']);
  voice.listenForUtterance(()=>{});const abandoned=tick;voice.pause();abandoned();
  assert.deepEqual(events,['input-stalled']);
});

test('direct completion and scoped assent have different authority',()=>{
  assert.equal(cloudAction('done',null,true,'direct'),'done');
  assert.equal(cloudAction('done','undo',true,'direct'),'done');
  assert.equal(cloudAction('done','done',true,'pending'),'done');
  assert.equal(cloudAction('done','undo',true,'pending'),'checkNext');
  assert.equal(cloudAction('done',null,true,'pending'),'checkNext');
  assert.equal(cloudAction('done',null,true),'checkNext');
  assert.equal(cloudAction('done','done',false,'direct'),'checkNext');
  assert.equal(cloudAction('undo','undo',true,'pending'),'undo');
  assert.equal(cloudAction('undo','done',true,'pending'),'checkUndo');
  for (const action of ['next','repeat','pause','status','negative','answer']) {
    assert.equal(cloudAction(action,'done',false),action);
  }
});

test('built-in voices and custom instructions obtain audio only from the provider API',async t=>{
  const {fetchNarration,fetchCustomStep,fetchReplyAudio}=await import('../web/learner-narration.js');
  const controller=new AbortController();
  const clip=new Blob(['sample'],{type:'audio/wav'});
  const calls=[];
  let available=true;
  t.mock.method(globalThis,'fetch',async(path,options)=>{
    calls.push({path,body:options.body?JSON.parse(options.body):null});
    if(!available)return {ok:false,status:503};
    if(path==='/api/learner/lesson-step')return {ok:true,json:async()=>({instruction:'One knot',translation:'एक गाँठ',language:'hi',speechToken:'issued-lesson-ticket'})};
    return {ok:true,blob:async()=>clip};
  });
  const request={kind:'instruction',lessonId:'sample-v1',selected:1,language:'en',total:6,confirmed:0,lastPlayed:null};
  for(const language of ['en','hi','bn'])assert.equal(await fetchNarration({...request,language},controller.signal),clip);
  const custom=await fetchCustomStep({language:'hi',sourceLanguage:'en',instruction:'One knot'},controller.signal);
  assert.equal(custom.translation,'एक गाँठ');
  assert.deepEqual(calls.at(-1),{path:'/api/learner/lesson-step',body:{language:'hi',sourceLanguage:'en',instruction:'One knot'}});
  assert.equal(await fetchReplyAudio(custom.speechToken,controller.signal),clip);
  available=false;
  await assert.rejects(fetchNarration(request,controller.signal),/503/);
  assert.equal(calls.at(-1).path,'/api/learner/narration');
  controller.abort();
  await assert.rejects(fetchNarration(request,controller.signal),{name:'AbortError'});
  assert.equal(calls.length,6);
});

test('the learner sees Google’s retry window separately from a busy local coach',async()=>{
  const google=await serviceError(new Response(JSON.stringify({detail:{code:'provider_busy',retryAfterSeconds:17}}),{status:429}),'voice-service');
  assert.equal(google.retrySeconds,17);
  assert.match(quotaMessage(google,'en','try later'),/17 seconds/);
  assert.match(quotaMessage(google,'hi','try later'),/Google/);
  const local=await serviceError(new Response(JSON.stringify({detail:{code:'busy'}}),{status:429}),'voice-service');
  assert.match(quotaMessage(local,'en','Google quota'),/coach is busy/i);
  assert.doesNotMatch(quotaMessage(local,'en','Google quota'),/Google|quota/i);
  const header=await serviceError(new Response('',{status:429,headers:{'Retry-After':'65'}}),'provider_busy');
  assert.match(quotaMessage(header,'en','try later'),/2 minutes/);
});
