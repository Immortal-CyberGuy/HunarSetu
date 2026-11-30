import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sampleLesson} from '../web/copy.js';
import {describeLesson,hindiLesson,paperDartLesson,lessonAudio,lessonCaption,lessonAttribution} from '../web/learner-lessons.js';
import {makeMemoryStore} from '../web/store.js';
import {transition} from '../web/core.js';
import {packLesson,unpackLesson} from '../web/transfer.js';

test('installing a learner catalog preserves an older attempt and each lesson resumes independently',async()=>{
  const db=makeMemoryStore(sampleLesson);
  const {attempt}=await db.createAttempt(null);
  const started=await db.saveAttempt(attempt,transition(attempt,'start').attempt);
  const heard=await db.saveAttempt(started,transition(started,'played',1).attempt);
  await db.saveAttempt(heard,transition(heard,'done').attempt);
  const catalog=[sampleLesson,hindiLesson];
  const shelf=await db.learnerShelf(catalog);
  assert.equal(shelf.books.length,2);
  assert.deepEqual(await db.learnerShelf(catalog),shelf);
  assert.equal((await db.load()).attempt.id,attempt.id);
  const hi=shelf.books.find(book=>book.revisionId===hindiLesson.id);
  const preview=await db.load(hi.id);
  assert.equal(preview.lesson.id,hindiLesson.id);
  assert.equal(preview.attempt,null);
  assert.equal((await db.load()).attempt.id,attempt.id,'A preview must not move the active writer.');
  await db.selectLearnerBook(hi.id);
  assert.equal((await db.load()).attempt,null);
  const newOne=await db.createAttempt(null);
  assert.equal(newOne.lesson.language,'hi');
  await db.selectLearnerBook(shelf.activeBook);
  assert.equal((await db.load()).attempt.confirmed,1);
  await db.selectLearnerBook(hi.id);
  assert.equal((await db.load()).attempt.id,newOne.attempt.id);
  assert.equal((await db.load()).attempt.confirmed,0);
});

test('installing the catalog retains a teacher revision and the unedited original is accessible',async()=>{
  const db=makeMemoryStore(sampleLesson);
  const older=await db.publishLesson(sampleLesson.id,'My practice',sampleLesson.groups);
  const shelf=await db.learnerShelf([sampleLesson,hindiLesson]);
  assert.equal(shelf.books.length,3);
  assert.equal((await db.load()).lesson.id,older.id);
  const external=describeLesson(shelf.books.find(book=>book.revisionId===older.id),'hi');
  assert.equal(external.title,'My practice');
  assert.equal(external.sourceUrl,undefined);
});

test('both built-in lessons have 11 caption languages and playable original and translated WAVs',async()=>{
  const langs=['en','hi','bn','ta','te','mr','gu','kn','ml','pa','ur'];
  const catalog=JSON.parse(await readFile(new URL('../web/assets/lessons/catalog.json',import.meta.url),'utf8'));
  for(const lesson of [sampleLesson,hindiLesson]){
    for(let i=0;i<lesson.groups.length;i++){
      for(const locale of langs){
        const caption=lessonCaption(lesson,i,locale);
        assert.ok(caption.trim(),locale);assert.equal(caption,catalog[lesson.id][locale][i]);
      }
      for(const locale of ['hi','en']){
        const location=lessonAudio(lesson,i,locale);
        const wav=await readFile(new URL('../web'+location,import.meta.url));
        assert.equal(wav.toString('ascii',0,4),'RIFF');assert.ok(wav.length>8000);
      }
      assert.equal(lessonCaption(lesson,i,lesson.language),lesson.groups[i].transcript);
      assert.equal(lessonAudio(lesson,i,'ta'),null);
    }
  }
  assert.match(lessonAttribution(hindiLesson).url,/nios\.ac\.in/);
  assert.equal(lessonAttribution(sampleLesson),null);
  const data=await unpackLesson(await packLesson(hindiLesson,null));
  assert.deepEqual(data.lesson.groups.map(g=>g.url),hindiLesson.groups.map(g=>g.url));
});

test('paper dart installs alongside older lessons and keeps a portable six-step revision',async()=>{
  const db=makeMemoryStore(sampleLesson);
  const shelf=await db.learnerShelf([sampleLesson,hindiLesson,paperDartLesson]);
  const item=shelf.books.find(book=>book.revisionId===paperDartLesson.id);
  assert.ok(item);
  await db.selectLearnerBook(item.id);
  assert.equal((await db.createAttempt(null)).attempt.total,6);
  const packed=await unpackLesson(await packLesson(paperDartLesson,null));
  assert.deepEqual(packed.lesson.groups.map(group=>group.url),paperDartLesson.groups.map(group=>group.url));
  const catalog=JSON.parse(await readFile(new URL('../web/assets/lessons/catalog.json',import.meta.url)));
  const captions=catalog[paperDartLesson.id];
  assert.deepEqual(Object.keys(captions).sort(),Object.keys(catalog[hindiLesson.id]).sort());
  for(const [language,lines] of Object.entries(captions)){
    assert.equal(lines.length,6);
    assert.ok(describeLesson(item,language).description);
    lines.forEach((line,index)=>{
      assert.ok(line.trim());
      assert.equal(lessonCaption(paperDartLesson,index,language),line);
    });
  }
  for(const [i,group] of paperDartLesson.groups.entries()){
    assert.equal(group.url,lessonAudio(paperDartLesson,i,'en'));
    assert.equal(lessonAudio(paperDartLesson,i,'hi'),null);
    const wav=await readFile(new URL('../web'+group.url,import.meta.url));
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.ok(wav.length>8000);
  }
});
