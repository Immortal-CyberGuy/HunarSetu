import test from 'node:test';
import assert from 'node:assert/strict';
import {studioDashboard,studioInstrument} from '../web/kram-home.js';
import {libraryView} from '../web/learner-view.js';

test('the workspace exposes both entry points and keeps existing lesson controls',()=>{
  for(const language of ['en','hi','bn','ta','te','mr','gu','kn','ml','pa','ur']){
    const html=studioDashboard({language,lesson:{title:'<mixed>',groups:[{}],language:'en'},primary:'<button data-action="manual-start">Start</button>',items:[]});
    for(const action of ['open-live','open-import','import-example','manual-start'])assert.ok(html.includes('data-action="'+action+'"'));
    assert.ok(html.includes('id="lesson-name" dir="auto">&lt;mixed&gt;'));
    assert.ok(html.includes('class="library-grid"'));
    assert.ok(html.includes('data-studio-import'));
    assert.ok(html.includes('id="studio-tutorial-url" name="url"'));
    assert.ok(html.includes('name="lessonLanguage"'));
    assert.ok(html.includes('value="'+language+'" selected'));
    assert.equal((html.match(/<option /g)||[]).length,11);
    assert.ok(html.includes('type="submit"'));
    assert.ok(html.indexOf('data-studio-import')<html.indexOf('id="library-heading"'));
    assert.ok(!html.includes('undefined'));
    assert.ok(!html.includes('Talim'));
  }
});
test('a custom lesson uses the studio instrument with its own keyboard-accessible 3D renderer and poster',()=>{
  const book={id:'session',revisionId:'custom-1',title:'Fold a sleeve',language:'en',groups:4};
  const html=libraryView([book],book.id,'en');
  assert.ok(html.includes('/assets/studio/kram-instrument.webp'));
  assert.ok(!html.includes('atelier-loom'));
  assert.match(studioInstrument('hi','custom-"course'),/data-scene="instrument" data-exhibit-key="custom-&quot;course"/);
});
test('saved tutorials lead the visual library with trusted source artwork and learner progress',()=>{
  const builtin={id:'known',title:'Paper dart',revisionId:'paper-dart-v1',groups:6,language:'en'};
  const old={id:'saved-b',title:'Garden',revisionId:'tutorial-b',groups:5,language:'hi',tutorial:{videoId:'xkM2CJf9hiM',kind:'youtube'},progress:{confirmed:2,total:5}};
  const newest={...old,id:'saved-a',title:'Second lesson',tutorial:{videoId:'https://untrusted.test',kind:'caption'}};
  const html=libraryView([builtin,old,newest],old.id,'en');
  assert.ok(html.indexOf('data-book-id="saved-a"')<html.indexOf('data-book-id="saved-b"'));
  assert.ok(html.indexOf('data-book-id="saved-b"')<html.indexOf('data-book-id="known"'));
  assert.ok(html.includes('https://i.ytimg.com/vi/xkM2CJf9hiM/mqdefault.jpg'));
  assert.ok(html.includes('/assets/studio/kram-instrument.webp'));
  assert.ok(html.includes('2 / 5'));
  assert.equal((html.match(/data-open-tutorial/g)||[]).length,2);
  assert.ok(html.includes('class="library-practise"'));
  assert.ok(!html.includes('untrusted.test'));
});
