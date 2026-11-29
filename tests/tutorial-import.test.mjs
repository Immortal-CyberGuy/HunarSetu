import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMemoryStore} from '../web/store.js';
import {sampleLesson} from '../web/copy.js';
import {transition} from '../web/core.js';
import {saveTutorial,tutorialIdentity,tutorialSourceMarkup,tutorialVideoId} from '../web/tutorial-import.js';

const id='gZQI1Z_viNg';
function lesson(key) {
  return {id:key,title:'Edited sleeve',language:'en',tutorial:{kind:'youtube',videoId:id,materials:[],gaps:[]},
    groups:['Fold the right edge.','Press the crease.'].map((transcript,i)=>({transcript,source:'tutorial',
      sourceEvidence:{kind:'narration',start:i*65,end:i*65+8,text:'Paper <edge> & crease',visualCue:'A bent paper edge.'}}))};
}

test('YouTube source normalization accepts watch, share and Shorts and rejects other origins',()=>{
  for(const url of ['youtu.be/'+id,'https://www.youtube.com/watch?v='+id+'&t=5','https://m.youtube.com/shorts/'+id])assert.equal(tutorialVideoId(url),id);
  for(const url of ['https://youtube.com.bad.org/watch?v='+id,'javascript:alert(1)','https://youtu.be/'+id+'/more'])assert.throws(()=>tutorialVideoId(url));
});
test('saved tutorial practises from generated text and retains source, edits and checkpoint on reimport',async()=>{
  const db=makeMemoryStore(sampleLesson);
  const key=await tutorialIdentity(id,'','en');
  assert.equal(key,await tutorialIdentity(id,'','en'));
  assert.notEqual(key,await tutorialIdentity(id,'','hi'));
  const edited=lesson(key);
  const saved=await saveTutorial(db,edited);
  assert.equal(saved.lesson.groups[0].url,undefined);
  assert.equal(saved.lesson.groups[1].sourceEvidence.start,65);
  const {attempt}=await db.createAttempt(null);
  const started=await db.saveAttempt(attempt,transition(attempt,'start').attempt);
  const presented=await db.saveAttempt(started,transition(started,'played',1).attempt);
  await db.saveAttempt(presented,transition(presented,'done').attempt);
  const repeated=await saveTutorial(db,{...edited,title:'Regenerated title'});
  assert.equal(repeated.lesson.title,'Edited sleeve');
  assert.equal(repeated.attempt.confirmed,1);
  assert.equal((await db.learnerShelf([])).books.filter(b=>b.revisionId===key).length,1);
});
test('two imported videos retain separate cards and learner-specific practice positions',async()=>{
  const db=makeMemoryStore(sampleLesson);
  const first=lesson('first-video'),second=lesson('second-video');
  second.tutorial.videoId='uz6rjbw0ZA0';second.title='Fold a shirt';
  const a=await saveTutorial(db,first);
  const {attempt}=await db.createAttempt(null);
  const started=await db.saveAttempt(attempt,transition(attempt,'start').attempt);
  const presented=await db.saveAttempt(started,transition(started,'played',1).attempt);
  await db.saveAttempt(presented,transition(presented,'done').attempt);
  const [b,c]=await Promise.all([saveTutorial(db,second),saveTutorial(db,{...second,title:'Duplicate'})]);
  assert.equal(b.bookId,c.bookId);
  let videos=(await db.learnerShelf([])).books.filter(book=>book.tutorial);
  assert.deepEqual(videos.map(book=>[book.title,book.tutorial.videoId,book.progress?.confirmed||0]),
    [['Edited sleeve',id,1],['Fold a shirt','uz6rjbw0ZA0',0]]);
  await db.addLearner('Another learner');
  videos=(await db.learnerShelf([])).books.filter(book=>book.tutorial);
  assert.ok(videos.every(book=>book.progress===null));
  assert.equal((await db.openTutorialLesson(first.id)).bookId,a.bookId);
  assert.equal((await db.openTutorialLesson(first.id)).attempt,null);
});

test('evidence markup escapes content and links only to canonical timestamps; untimed captions show cue spans',()=>{
  const x=lesson('test');
  const html=tutorialSourceMarkup(x,1);
  assert.match(html,/youtube\.com\/watch\?v=gZQI1Z_viNg&amp;t=65s/);
  assert.ok(html.includes('1:05–1:13'));
  assert.ok(html.includes('Paper &lt;edge&gt; &amp; crease'));
  x.tutorial.videoId=null;x.groups[1].sourceEvidence={kind:'caption',text:'From the source.',lines:[2,4],start:null,end:null};
  const plain=tutorialSourceMarkup(x,1);
  assert.match(plain,/Transcript cue 2–4/);assert.ok(!plain.includes('href='));
  assert.equal(tutorialSourceMarkup(sampleLesson,0),'');
});

test('the importer covers all consent, status and evidence labels in every lesson language',async()=>{
  const {importCopy}=await import('../web/tutorial-import-copy.js');
  assert.equal(Object.keys(importCopy).length,11);
  const keys=Object.keys(importCopy.en).sort();
  for(const [locale,copy] of Object.entries(importCopy)){
    assert.deepEqual(Object.keys(copy).sort(),keys);
    for(const key of keys)assert.ok(copy[key].trim() && (locale==='en'||copy[key]!==importCopy.en[key]),locale+' '+key);
  }
});
