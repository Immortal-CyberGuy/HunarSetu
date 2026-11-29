import test from 'node:test';
import assert from 'node:assert/strict';
import {studioDashboard,studioInstrument} from '../web/kram-home.js';
import {libraryView} from '../web/learner-view.js';

test('the workspace exposes both entry points and keeps existing lesson controls',()=>{
  for(const language of ['en','hi','bn','ta','te','mr','gu','kn','ml','pa','ur']){
    const html=studioDashboard({language,lesson:{title:'<mixed>',groups:[{}],language:'en'},primary:'<button data-action="manual-start">Start</button>',library:'<section class="library-grid"></section>'});
    for(const action of ['open-live','open-import','manual-start'])assert.ok(html.includes('data-action="'+action+'"'));
    assert.ok(html.includes('id="lesson-name" dir="auto">&lt;mixed&gt;'));
    assert.ok(html.includes('class="library-grid"'));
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