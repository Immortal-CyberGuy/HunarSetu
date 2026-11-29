import test from 'node:test';
import assert from 'node:assert/strict';
import {Playback, VoiceInput} from '../web/audio.js';
import {makeMemoryStore} from '../web/store.js';
import {newAttempt, transition} from '../web/core.js';

test('failed playback recovers on inactivity and an active long lesson runs to its natural end',async t=>{
  const previousAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
  let audio;
  class FakeAudio {
    constructor(){this.currentTime=0;audio=this;}
    play(){return Promise.resolve();}
    pause(){}
    removeAttribute(){}
    load(){}
  }
  Object.defineProperty(globalThis,'Audio',{configurable:true,value:FakeAudio});
  t.after(()=>{if(previousAudio)Object.defineProperty(globalThis,'Audio',previousAudio);else delete globalThis.Audio;});
  const timers=new Map();
  t.mock.method(globalThis,'setTimeout',(fn,ms)=>{
    const id=Symbol();timers.set(id,{fn,ms});return id;
  });
  t.mock.method(globalThis,'clearTimeout',id=>timers.delete(id));
  const fire=async ms=>{
    const timer=[...timers].find(([,entry])=>entry.ms===ms);
    assert.ok(timer,'Expected a '+ms+' ms playback deadline.');
    timers.delete(timer[0]);timer[1].fn();
    await Promise.resolve();
  };
  const player=new Playback();
  let started=0;
  const cold=assert.rejects(player.sequence(['never-started.wav'],()=>started++),/did not start/);
  const first=audio;
  await fire(25000);
  assert.notEqual(audio,first,'Only an unheard call gets a new element and one retry.');
  await fire(45000);
  await cold;
  assert.equal(started,0);
  assert.equal(timers.size,0);

  const broken=assert.rejects(player.sequence(['began.wav'],()=>started++),/stopped responding/);
  const audible=audio;
  audio.onplaying();
  await fire(12000);
  await broken;
  assert.equal(audio,audible,'A call that began playing must never restart automatically.');
  assert.equal(started,1);

  const working=player.sequence(['other.wav']);
  audio.onplaying();
  for(let i=1;i<=4;i++){
    audio.currentTime=i*10;
    await fire(12000); // Devices may advance normally while timeupdate callbacks are delayed.
  }
  const warmElement=audio;
  audio.onended();
  assert.equal(await working,true);
  const following=player.sequence(['next.wav']);
  assert.equal(audio,warmElement,'Successive prompt fragments share a warm media element.');
  audio.onplaying();audio.onended();await following;
  assert.equal(timers.size,0);
});

test('a temporary checkpoint retains its teacher revision, progress and language settings',async()=>{
  const sample={id:'seed',title:'Sample',groups:[{url:'/assets/sample/1.wav'}]};
  const lesson={id:'teacher-revision',title:'My teaching clip',groups:[
    {blob:new Blob(['practice clip'],{type:'audio/webm'})},{url:'/assets/sample/2.wav'}
  ]};
  const heard=transition(newAttempt(lesson.id,2),'played',1).attempt;
  const saved=transition(heard,'done').attempt;
  const temp=makeMemoryStore(sample,{lesson,attempt:saved,settings:{replyLanguage:'hi'}});
  const reopened=await temp.load();
  assert.equal(reopened.lesson.id,lesson.id);
  assert.equal(await reopened.lesson.groups[0].blob.text(),'practice clip');
  assert.equal(reopened.settings.replyLanguage,'hi');
  assert.deepEqual(reopened.attempt,saved);
  const progressed=transition(saved,'played',2).attempt;
  await temp.saveAttempt(saved,progressed);
  assert.equal((await temp.load()).attempt.lastPlayed,2);
  assert.equal(saved.lastPlayed,1);
});

test('voice negotiation ignores stale results and bounds cold loading while older hosts still reconnect',t=>{
  const previousWS=Object.getOwnPropertyDescriptor(globalThis,'WebSocket');
  const previousLocation=Object.getOwnPropertyDescriptor(globalThis,'location');
  const sockets=[],modes=[],problems=[],finals=[];
  class Socket {
    static OPEN=1;
    static CLOSING=2;
    constructor(){this.readyState=1;this.sent=[];sockets.push(this);}
    send(raw){this.sent.push(JSON.parse(raw));}
    close(){this.readyState=3;this.closed=true;}
    emit(message){this.onmessage({data:JSON.stringify(message)});}
  }
  Object.defineProperty(globalThis,'WebSocket',{configurable:true,value:Socket});
  Object.defineProperty(globalThis,'location',{configurable:true,value:{protocol:'http:',host:'localhost'}});
  t.after(()=>{
    if(previousWS)Object.defineProperty(globalThis,'WebSocket',previousWS);else delete globalThis.WebSocket;
    if(previousLocation)Object.defineProperty(globalThis,'location',previousLocation);else delete globalThis.location;
  });
  const deadlines=new Map();
  t.mock.method(globalThis,'setTimeout',(callback,ms)=>{
    const id=Symbol();deadlines.set(id,{callback,ms});return id;
  });
  t.mock.method(globalThis,'clearTimeout',id=>deadlines.delete(id));
  let now=0;t.mock.method(Date,'now',()=>now);
  const voice=new VoiceInput({onMode:m=>modes.push(m),onProblem:e=>problems.push(e),onFinal:value=>finals.push(value)});
  voice.stream={getTracks:()=>[]};voice.context={state:'closed'};
  voice.listen('en');
  const first=sockets[0]; first.onopen();
  assert.equal(first.sent[0].turnReset,true);
  first.emit({type:'loading'});
  assert.equal(modes.at(-1),'loadingModel');
  first.emit({type:'ready',turnReset:true});
  first.emit({type:'final',id:1,text:'repeat'});
  voice.pause();
  first.emit({type:'final',id:2,text:'done'});
  voice.listen('en');
  assert.equal(sockets.length,1);
  const currentTurn=first.sent.at(-1).turn;
  first.emit({type:'listening',turn:'incorrect'});
  first.emit({type:'final',id:3,text:'done'});
  first.emit({type:'listening',turn:currentTurn});
  first.emit({type:'final',id:4,text:'back'});
  assert.deepEqual(finals,['repeat','back']);
  voice.pause();
  first.onclose();
  assert.deepEqual(problems,[]);
  voice.listen('hi');
  const legacy=sockets[1];legacy.onopen();legacy.emit({type:'ready'});
  voice.pause();assert.equal(legacy.closed,true);
  voice.listen('hi');
  legacy.emit({type:'final',id:5,text:'done'});
  assert.deepEqual(finals,['repeat','back']);
  const cold=sockets[2];cold.onopen();
  now=299000;cold.emit({type:'loading'});
  const bound=[...deadlines.values()][0];
  assert.equal(bound.ms,1000);
  now=300000;bound.callback();
  assert.deepEqual(problems,['recognizer']);
  cold.emit({type:'ready'});assert.equal(voice.ready,false);
  voice.stop();assert.equal(deadlines.size,0);
});

test('a user tap unlocks one player for delayed API audio and never records the silent primer as heard', async t => {
  const created = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
  class Media {
    constructor() { created.push(this); this.currentTime = 0; this.starts = []; }
    async play() { this.starts.push(this.src); }
    pause() {}
    load() {}
    removeAttribute() { this.src = ''; }
  }
  Object.defineProperty(globalThis, 'Audio', {configurable:true, value:Media});
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'Audio', original);
    else delete globalThis.Audio;
  });

  const player = new Playback();
  let heard = 0;
  player.unlock();
  const media = created[0];
  assert.match(media.starts[0], /^data:audio\/wav;base64,/);
  player.stop(); // Starting or resuming practice cancels old work.
  await Promise.resolve();
  assert.equal(media.onplaying, undefined);
  assert.equal(heard, 0);

  const clip = new Blob(['server reply'], {type:'audio/wav'});
  const first = player.sequence([clip], () => heard++);
  player.unlock();
  assert.equal(created.length, 1);
  assert.equal(media.starts.length, 2);
  assert.match(media.starts[1], /^blob:/);
  media.onplaying();
  assert.equal(heard, 1);
  player.stop();
  assert.equal(await first, false);

  const second = player.sequence([clip], () => heard++);
  assert.equal(created.length, 1);
  media.onplaying(); media.onended();
  assert.equal(await second, true);
  assert.equal(heard, 2);

  // A decoder can end a clip without ever producing a playing event.
  const failed = assert.rejects(player.sequence([clip], () => heard++), /Audio did not start/);
  media.onended();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(created.length, 2);
  created[1].onended();
  await failed;
  assert.equal(heard, 2);
});
