import test from 'node:test';
import assert from 'node:assert/strict';
import {TurnAudio,repairedCommand,secondTranscript} from '../web/speech-repair.js';

test('a hearing recheck retains only the latest turn and never sends silence',async()=>{
  const audio=new TurnAudio();
  const blank=new Int16Array(320).buffer;
  const voice=new Int16Array(320).fill(700).buffer;
  for(let i=0;i<420;i++)audio.push(blank);
  assert.equal(audio.take(),null);
  for(let i=0;i<500;i++)audio.push(voice);
  const clip=audio.take();
  assert.ok(clip instanceof Blob);
  const header=new DataView(await clip.arrayBuffer());
  assert.equal(header.getUint32(24,true),16000);
  assert.equal(header.getUint32(40,true),256000);
  assert.equal(clip.size,256044);
  assert.equal(audio.take(),null);
});

test('a recovered phrase can replay instructions but cannot confirm or undo directly',()=>{
  for(const action of ['repeat','status','back','negative','demonstration'])assert.equal(repairedCommand(action),action);
  assert.equal(repairedCommand('done'),'checkNext');
  assert.equal(repairedCommand('undo'),'unclear');
});

test('an unavailable recheck preserves the original decision and a transcript uses the same-origin route',async t=>{
  const original=globalThis.fetch;
  const responder=t.mock.fn();
  globalThis.fetch=responder;
  t.after(()=>{if(original)globalThis.fetch=original;else delete globalThis.fetch;});
  const audio=new Blob([new Uint8Array(10)]);
  responder.mock.mockImplementation(async()=>({ok:true,json:async()=>({text:''})}));
  assert.equal(await secondTranscript(audio), '');
  responder.mock.mockImplementation(async()=>({ok:true,json:async()=>({text:'please repeat'})}));
  assert.equal(await secondTranscript(audio), 'please repeat');
  assert.equal(responder.mock.calls[1].arguments[0],'/api/practice-recheck');
  assert.equal(responder.mock.calls[1].arguments[1].body,audio);
});
