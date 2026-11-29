import test from 'node:test';
import assert from 'node:assert/strict';
import {base64Bytes,canApplyAction,closeMessage,extendCaption,liveContext} from '../web/live-coach-session.js';

const context={lessonId:'dart',title:'Fold',steps:['Fold one corner','Check the other corner'],selected:1,confirmed:0,language:'hi'};

test('live lesson controls require an actual fresh utterance and the exact current step',()=>{
  const done={action:'done',step:1,learner_words:'I finished this step'};
  assert.equal(canApplyAction(done,context,'I finished this step.'),true);
  assert.equal(canApplyAction(done,context,''),false);
  assert.equal(canApplyAction(done,context,'What if I finished this step?'),false);
  assert.equal(canApplyAction({...done,step:2},context,'I finished this step.'),false);
  assert.equal(canApplyAction({...done,learner_words:'नहीं हुआ'},context,'नहीं हुआ'),false);
  assert.equal(canApplyAction({...done,action:'source',learner_words:'Show me the source'},context,'Show me the source'),true);
  assert.equal(canApplyAction({...done,action:'delete'},context,done.learner_words),false);
});

test('a bare affirmation cannot mark work done and skipped checkpoints can still be completed',()=>{
  for(const words of ['Yes','हाँ','yep']){
    const result=canApplyAction({action:'done',step:1,learner_words:words},context,words);
    assert.equal(result,false,words);
  }
  const words='I finished this step';
  assert.equal(canApplyAction({action:'done',step:1,learner_words:words},{...context,confirmed:1},words),true);
});

test('a quoted completion clause is usable only when the whole utterance also requests completion',()=>{
  const done={action:'done',step:1,learner_words:'I finished this step'};
  assert.equal(canApplyAction(done,context,'I finished this step. Please mark it complete.'),true);
  for(const utterance of [
    'I finished this step, but I am not sure I did it right.',
    'I finished this step? Please mark it complete.',
    'I finished this step. Tell me a joke.',
    'Maybe I finished this step. Please mark it complete.',
  ]) assert.equal(canApplyAction(done,context,utterance),false,utterance);
});

test('live context carries bounded instructor evidence and PCM is base64 encoded',()=>{
  const out=liveContext({...context,sources:[{evidence:'a'.repeat(1200),visualCue:'two corners',start:8}]});
  assert.equal(out.sources[0].evidence.length,900);
  assert.equal(out.sources[0].start,8);
  assert.equal(base64Bytes(new Uint8Array([192,0,32])), 'wAAg');
  assert.equal(extendCaption('Look',' carefully.'),'Look carefully.');
  assert.equal(extendCaption('Look','Look carefully.'),'Look carefully.');
  assert.match(closeMessage({code:1013}),/service limit/);
});

test('all eleven live locales provide device controls, consent and usable error states',async()=>{
  const {liveCopy,liveLocales}=await import('../web/live-coach-copy.js');
  assert.equal(liveLocales.length,11);
  const count=Object.keys(liveCopy('en')).length;
  for(const key of liveLocales){
    const c=liveCopy(key);assert.equal(Object.keys(c).length,count);
    assert.ok(Object.values(c).every(value=>typeof value==='string'&&value.trim().length));
    assert.ok(c.consent.includes('Google'));assert.ok(c.step.includes('{n}'));
  }
  assert.equal(liveCopy('auto','hi').start,liveCopy('hi').start);
});
