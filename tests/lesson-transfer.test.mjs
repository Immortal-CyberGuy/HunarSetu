import test from 'node:test';
import assert from 'node:assert/strict';
import {newAttempt, transition} from '../web/core.js';
import {makeMemoryStore} from '../web/store.js';
import {packLesson, unpackLesson, validateVideoClip, MAX_VIDEO_BYTES} from '../web/transfer.js';

const sample = {
  id:'original', title:'Flower border', language:'ks',
  groups:[1,2].map(n => ({source:'sample', url:'/assets/sample/' + n + '.wav', transcript:'Group ' + n}))
};
const shareId = '0123456789abcdefghijklmn';

test('audio-only transfers stay at v1 and v2 carries each video beside its own call', async () => {
  const db = makeMemoryStore(sample);
  assert.equal(JSON.parse(await (await packLesson(sample)).text()).version, 1);
  const {attempt:original} = await db.createAttempt(null);
  const groups = structuredClone(sample.groups);
  groups[0].video = new Blob(['first demo'], {type:'video/webm;codecs=vp8,opus'});
  groups[1] = {
    source:'teacher', transcript:'Second call', blob:new Blob(['master voice'], {type:'audio/mp4'}),
    video:new Blob(['second demo'], {type:'video/mp4'})
  };
  const revised = await db.publishLesson(sample.id, 'Master’s motif', groups);
  assert.equal((await db.load()).lesson.groups[0].video, undefined);
  const pinned = await db.transferSource(true);
  assert.equal(pinned.attempt.id, original.id);
  const fork = await db.forkLesson('One-group drill', 1, 'ks');
  assert.equal(await fork.groups[0].video.text(), 'first demo');
  const file = await packLesson(revised);
  const payload = JSON.parse(await file.text());
  assert.equal(payload.version, 2);
  assert.equal(Object.hasOwn(payload, 'attempt'), false);
  const incoming = await unpackLesson(file);
  const {lesson} = await db.importAsNew(incoming.lesson, null);
  assert.equal(lesson.groups[0].url, groups[0].url);
  assert.equal(lesson.groups[0].video.type, groups[0].video.type);
  assert.equal(await lesson.groups[0].video.text(), 'first demo');
  assert.equal(await lesson.groups[1].blob.text(), 'master voice');
  assert.equal(await lesson.groups[1].video.text(), 'second demo');
  const withAttempt = await unpackLesson(await packLesson(revised, newAttempt(revised.id, 2)));
  assert.equal(withAttempt.attempt.confirmed, 0);
  assert.equal(withAttempt.attempt.total, 2);
});

test('invalid or oversized video entries are rejected before they reach storage', async () => {
  for (const video of [new Blob([], {type:'video/mp4'}), new Blob(['x'], {type:'text/html'}), {}]) {
    assert.throws(() => validateVideoClip(video));
  }
  const buffer = new Uint8Array(MAX_VIDEO_BYTES);
  const big = new Blob([buffer, 'x'], {type:'video/webm'});
  assert.throws(() => validateVideoClip(big), /8 MiB/);
  const db = makeMemoryStore(sample);
  await assert.rejects(db.publishLesson(sample.id, sample.title, sample.groups.map(g => ({...g, video:big}))), /8 MiB/);
  assert.equal((await db.currentLesson()).id, sample.id);
  const full = new Blob([buffer], {type:'video/webm'});
  await assert.rejects(packLesson({...sample, groups:Array(5).fill({...sample.groups[0], video:full})}), /50 MiB/);
  const raw = JSON.parse(await (await packLesson(sample)).text());
  raw.lesson.groups[0].video = {mime:'video/webm', data:'eA=='};
  const read = () => unpackLesson(new Blob([JSON.stringify(raw)]));
  await assert.rejects(read(), /version/);
  raw.version = 2;
  raw.lesson.groups[0].video.mime = 'image/png';
  await assert.rejects(read(), /video/);
  raw.lesson.groups[0].video = {mime:'video/mp4', data:'*'};
  await assert.rejects(read(), /encoding/);
});

test('a shared link reopens one downloaded lesson, retaining each learner’s own progress', async () => {
  const db = makeMemoryStore(sample);
  assert.equal(await db.openShared(shareId), false);
  const [a,b] = await Promise.all([db.importAsNew(sample,null,shareId), db.importAsNew(sample,null,shareId)]);
  assert.equal(a.lesson.id,b.lesson.id);
  const initial = await db.workspace();
  assert.equal(initial.books.length, 2);
  const {attempt} = await db.createAttempt(null);
  const heard = await db.saveAttempt(attempt, transition(attempt,'played',1).attempt);
  const completed = await db.saveAttempt(heard, transition(heard,'done').attempt);
  await db.addLearner('Second apprentice');
  assert.equal(await db.openShared(shareId), true);
  assert.equal((await db.load()).attempt, null);
  await db.createAttempt(null);
  await db.selectWorkspace(initial.activeLearner,initial.books[0].id);
  assert.equal(await db.openShared(shareId), true);
  assert.equal((await db.load()).attempt.id, completed.id);
  const again = await db.importAsNew(sample,null,shareId);
  assert.equal(again.attempt.confirmed, 1);
  assert.equal((await db.workspace()).books.length, 2);
  await assert.rejects(db.importAsNew(sample,attempt,shareId), /progress/);
  await assert.rejects(db.openShared('broken'), /Invalid/);
  await db.importAsNew(sample,null);
  assert.equal((await db.workspace()).books.length, 3);
});
