import test from 'node:test';
import assert from 'node:assert/strict';
import {newAttempt, parseCommand, transition, validateAttempt, lastMarkedStep} from '../web/core.js';
import {makeMemoryStore} from '../web/store.js';

const sample = {id:'sample-v1',title:'Sample', groups:Array.from({length:6},(_,i) => ({url:'/assets/sample/'+(i+1)+'.wav',source:'sample',transcript:'Call '+(i+1)}))};

function apply(state, command, data) { return transition(state,command,data).attempt; }
function completeTo(n) {
  let a = newAttempt(sample.id);
  for (let i=1; i<=n; i++) a = apply(apply(a,'played',i),'done');
  return a;
}

test('fixed whole-utterance vocabulary accepts Hindi, English and mixed commands', () => {
  for (const [phrase,want] of Object.entries({'Phir se!':'repeat','done?':'done','HO GAYA':'done','रिपीट करो':'repeat','current group repeat karo':'repeat','पिछला ग्रुप':'back','Where was I?':'status','मैं कहाँ थी':'status','undo':'undo'})) {
    assert.equal(parseCommand(phrase,0.85),want,phrase);
  }
});
test('negation, background speech and poor confidence cannot mark work complete', () => {
  for (const phrase of ['abhi done nahi hua','done नहीं हुआ','do not say done','कहना मत','I haven’t finished','done? no']) assert.equal(parseCommand(phrase),'negative',phrase);
  for (const phrase of ['he is done next door','done done','done repeat','where highway','',null]) assert.equal(parseCommand(phrase),'unclear');
  for (const score of [0.01, NaN, Infinity, -1, '0.98']) assert.equal(parseCommand('done',score),'unclear');
});
test('no confirmation before a call actually starts, including when the next clip fails', () => {
  let a=newAttempt(sample.id);
  const blocked=transition(a,'done');
  assert.equal(blocked.notice,'play-first');
  assert.equal(blocked.attempt.confirmed,0);
  a=completeTo(4);
  assert.equal(a.lastPlayed,4);
  assert.equal(a.pending,5);
  assert.equal(transition(a,'done').notice,'play-first');
  assert.equal(transition(a,'repeat').play,5);
  assert.equal(apply(a,'played',4),a);
});
test('reading a step can authorize confirmation without changing the last spoken step', async () => {
  const db=makeMemoryStore(sample);
  let {attempt}=await db.createAttempt(null);
  const old={...attempt};
  delete old.lastPresented;
  assert.equal(validateAttempt(old),old);
  assert.equal(apply(old,'presented',2),old);
  const first=apply(old,'played',1);
  const second=apply(first,'done');
  assert.equal(transition(second,'done').notice,'play-first');
  attempt=await db.saveAttempt(attempt,apply(second,'presented',2));
  assert.equal(attempt.lastPlayed,1);
  assert.equal(attempt.lastPresented,2);
  assert.equal(attempt.confirmed,1);
  const {packLesson,unpackLesson}=await import('../web/transfer.js');
  const bundle=await unpackLesson(await packLesson(sample,attempt));
  const copy=await db.importAsNew(bundle.lesson,bundle.attempt);
  assert.equal(apply(copy.attempt,'done').confirmed,2);
  assert.equal(copy.attempt.lastPlayed,1);
  const retry=apply(copy.attempt,'repeat');
  assert.equal(transition(retry,'done').notice,'play-first');
  assert.throws(()=>validateAttempt({...old,lastPresented:99}));
});
test('ten persisted interrupted practice cycles keep played and completed distinct', async () => {
  for(let i=0;i<10;i++) {
    const db=makeMemoryStore(sample);
    let {attempt}=await db.createAttempt(null);
    for(let group=1;group<=5;group++) {
      attempt=await db.saveAttempt(attempt,apply(attempt,'played',group));
      if(group<5) attempt=await db.saveAttempt(attempt,apply(attempt,'done'));
    }
    const saved=(await db.load()).attempt;
    assert.equal(saved.confirmed,4);
    assert.equal(saved.lastPlayed,5);
    assert.equal(transition(saved,'status').attempt,saved);
    assert.equal(transition(saved,'repeat').play,5);
  }
});
test('review does not certify new work and repeat does not increment progress', () => {
  let a=apply(completeTo(4),'played',5);
  a=apply(apply(a,'back'),'played',4);
  assert.equal(a.confirmed,4);
  assert.equal(a.lastPlayed,4);
  const review=transition(a,'done');
  assert.equal(review.notice,'review-return');
  assert.equal(review.play,5);
  assert.equal(review.attempt.confirmed,4);
  a=apply(review.attempt,'played',5);
  for(let i=0;i<2;i++) a=apply(apply(a,'repeat'),'played',5);
  assert.equal(a.confirmed,4);
});
test('previewing a step preserves skipped work across save, transfer, and undo', async () => {
  const db = makeMemoryStore(sample);
  const {attempt} = await db.createAttempt(null);
  let state = apply(attempt, 'played', 1);
  state = apply(state, 'next');
  assert.equal(state.selected, 2);
  assert.equal(state.lastPlayed, 1);
  assert.equal(state.confirmed, 0);
  assert.equal(transition(state, 'done').notice, 'play-first');
  state = apply(apply(state, 'played', 2), 'done');
  assert.equal(state.selected, 3);
  assert.equal(state.confirmed, 1);
  assert.deepEqual(state.completionOrder, [2]);
  await db.saveAttempt(attempt, state);
  const saved = (await db.load()).attempt;
  assert.deepEqual(saved.completionOrder, [2]);
  assert.equal(lastMarkedStep(saved), 2);

  const {packLesson, unpackLesson} = await import('../web/transfer.js');
  const recovered = await unpackLesson(await packLesson(sample, saved));
  const imported = await db.importAsNew(recovered.lesson, recovered.attempt);
  assert.deepEqual(imported.attempt.completionOrder, [2]);
  const undone = apply(imported.attempt, 'undo');
  assert.equal(undone.selected, 2);
  assert.equal(undone.confirmed, 0);
  assert.deepEqual(undone.completionOrder, []);
});

test('a skipped group is offered after the last group, and old checkpoints can resume', () => {
  let state = newAttempt(sample.id, 3);
  state = apply(apply(state, 'played', 1), 'next');
  state = apply(apply(state, 'played', 2), 'done');
  state = apply(apply(state, 'played', 3), 'done');
  assert.deepEqual(state.completionOrder, [2, 3]);
  assert.equal(state.selected, 1);
  assert.equal(state.complete, false);
  state = apply(apply(state, 'played', 1), 'done');
  assert.deepEqual(state.completionOrder, [2, 3, 1]);
  assert.equal(state.complete, true);
  assert.equal(transition(state, 'undo').play, 1);

  const legacy = {...completeTo(2)};
  delete legacy.completionOrder;
  assert.equal(validateAttempt(legacy), legacy);
  const reopened = apply(apply(legacy, 'played', 3), 'done');
  assert.deepEqual(reopened.completionOrder, [1, 2, 3]);
  for (const order of [[1,1,3], [1,2,7], [1,2]]) {
    assert.throws(() => validateAttempt({...reopened,completionOrder:order}));
  }
});

test('duplicate callbacks cannot advance even after the next call starts', () => {
  let a=apply(newAttempt('a'),'played',1);
  const event={eventId:'test-session:1'};
  a=apply(apply(a,'done',event),'played',2);
  const duplicate=transition(a,'done',event);
  assert.equal(duplicate.notice,'duplicate');
  assert.equal(duplicate.play,null);
  assert.equal(duplicate.attempt,a);
  assert.equal(a.confirmed,1);
});
test('boundary and correction behavior remain valid through the final group', () => {
  const initial=newAttempt('a');
  assert.equal(transition(initial,'back').notice,'first');
  assert.equal(transition(initial,'undo').notice,'nothing-to-undo');
  const done=completeTo(6);
  assert.equal(done.complete,true);
  assert.equal(transition(done,'done').notice,'already-finished');
  const undone=transition(done,'undo');
  assert.equal(undone.play,6);
  assert.equal(undone.attempt.confirmed,5);
  assert.equal(undone.attempt.complete,false);
  assert.equal(apply(apply(undone.attempt,'played',6),'done').complete,true);
  for(const corrupt of [{confirmed:10},{selected:0},{total:0},{recentEvents:null},{version:-1}]) assert.throws(()=>validateAttempt({...done,...corrupt}));
});
test('editing is atomic; an older attempt remains bound to its teacher recording revision', async () => {
  const db=makeMemoryStore(sample);
  const {attempt:first}=await db.createAttempt(null);
  const groups=structuredClone(sample.groups);
  groups[0]={blob:new Blob(['teacher audio'],{type:'audio/webm'}),source:'teacher'};
  const revised=await db.publishLesson(sample.id,'New sample',groups);
  assert.equal((await db.load()).lesson.id,sample.id);
  assert.notEqual((await db.currentLesson()).id,sample.id);
  const {attempt:second}=await db.createAttempt(first);
  assert.equal(second.revisionId,revised.id);
  await assert.rejects(db.publishLesson(sample.id,'stale',sample.groups),{name:'ConflictError'});
  await db.restoreSample(revised.id);
  assert.equal((await db.load()).attempt.revisionId,revised.id);
  await assert.rejects(db.publishLesson(sample.id,'invalid',[]));
  assert.equal((await db.currentLesson()).id,sample.id);
});
test('only one stale writer wins a race including across deliberate resets', async () => {
  const db=makeMemoryStore(sample);
  const {attempt}=await db.createAttempt(null);
  const jobs=await Promise.allSettled([db.saveAttempt(attempt,apply(attempt,'played',1)),db.saveAttempt(attempt,apply(attempt,'played',1))]);
  assert.equal(jobs.filter(x=>x.status==='fulfilled').length,1);
  const failure=jobs.find(x=>x.status==='rejected');
  assert.equal(failure.reason.name,'ConflictError');
  await assert.rejects(db.createAttempt(attempt),{name:'ConflictError'});
  await assert.rejects(db.createAttempt(null),{name:'ConflictError'});
  assert.equal((await db.load()).attempt.version,1);
});

test('actual decoder variants map narrowly to repeat, back and undo', () => {
  for(const phrase of ['say again','play again','repeat the group','repeat please']) assert.equal(parseCommand(phrase),'repeat');
  for(const phrase of ['take it back','take that back','undo last group']) assert.equal(parseCommand(phrase),'undo');
  assert.equal(parseCommand('previous group'),'back');
  assert.equal(parseCommand('not done'),'negative');
});

test('separate learner and motif combinations retain their own attempts and observations', async () => {
  const db=makeMemoryStore(sample);
  const original=await db.workspace();
  const {attempt}=await db.createAttempt(null);
  await db.addObservation(attempt.id,0,'Needs another look','Look at blue group');
  const learner=await db.addLearner('Apprentice B');
  assert.equal((await db.load()).attempt,null);
  const second=await db.createAttempt(null);
  const motif=await db.forkLesson('Short sample',3);
  const active=(await db.workspace()).activeBook;
  assert.equal((await db.load()).attempt,null);
  const {attempt:third}=await db.createAttempt(null);
  assert.equal(third.total,3);
  assert.equal(motif.groups.length,3);
  await db.selectWorkspace(original.activeLearner,original.activeBook);
  assert.equal((await db.load()).attempt.id,attempt.id);
  assert.equal((await db.workspace()).observations.length,1);
  await db.selectWorkspace(learner.id,original.activeBook);
  assert.equal((await db.load()).attempt.id,second.attempt.id);
  assert.equal((await db.workspace()).observations.length,0);
  await db.selectWorkspace(learner.id,active);
  assert.equal((await db.load()).attempt.id,third.id);
});

test('portable package preserves teacher audio and imports a separate motif without overwriting state', async () => {
  const {packLesson,unpackLesson}=await import('../web/transfer.js');
  const db=makeMemoryStore(sample);
  const groups=structuredClone(sample.groups);
  groups[0]={source:'teacher',blob:new Blob(['individual recording'],{type:'audio/webm;codecs=opus'}),transcript:''};
  await db.publishLesson(sample.id,'Master’s calls',groups);
  const {attempt}=await db.createAttempt(null);
  const heard=await db.saveAttempt(attempt,apply(attempt,'played',1));
  await db.saveAttempt(heard,apply(heard,'done'));
  const source=await db.transferSource(true);
  const bundle=await packLesson(source.lesson,source.attempt);
  const decoded=await unpackLesson(bundle);
  const imported=await db.importAsNew(decoded.lesson,decoded.attempt);
  assert.notEqual(imported.attempt.id,attempt.id);
  assert.notEqual(imported.lesson.id,source.lesson.id);
  assert.equal(imported.attempt.confirmed,1);
  assert.equal(imported.attempt.lastPlayed,1);
  assert.equal(await imported.lesson.groups[0].blob.text(),'individual recording');
  const old=await db.workspace();
  await assert.rejects(db.importAsNew(decoded.lesson,{...decoded.attempt,confirmed:100}));
  assert.equal((await db.workspace()).books.length,old.books.length);
  const raw=JSON.parse(await bundle.text());
  raw.lesson.groups[0]={sample:'https://example.com/arbitrary.wav',transcript:'test'};
  await assert.rejects(unpackLesson(new Blob([JSON.stringify(raw)])));
});

test('custom aliases keep protected meanings, reject negatives and never bypass low confidence', async () => {
  const {validateAlias}=await import('../web/core.js');
  const phrase=validateAlias('Please mark complete','done');
  assert.equal(parseCommand(phrase,0.9,{[phrase]:'done'}),'done');
  assert.equal(parseCommand(phrase,0.1,{[phrase]:'done'}),'unclear');
  assert.throws(()=>validateAlias('not done','done'));
  assert.throws(()=>validateAlias('repeat','done'));
  assert.throws(()=>validateAlias('yes','done'));
  assert.equal(parseCommand('done',1,{done:'back'}),'done');
});
