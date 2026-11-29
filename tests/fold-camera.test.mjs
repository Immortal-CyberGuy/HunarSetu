import test from 'node:test';
import assert from 'node:assert/strict';
import {foldCheckCard,isFoldRequest} from '../web/fold-camera.js';
import labels from '../web/assets/fold-camera.json' with {type:'json'};

test('the photo dialog has an explicit request in all learner languages',()=>{
  assert.equal(Object.keys(labels).length,11);
  for(const [locale,copy] of Object.entries(labels)){
    assert.equal(isFoldRequest(copy.check),true,locale);
    assert.equal(copy.views.length,3);
    assert.equal(copy.examplesText.length,3);
    assert.deepEqual(Object.keys(copy).sort(),Object.keys(labels.en).sort());
    assert.match(copy.privacy,/Google Gemini/);
    assert.match(foldCheckCard(locale,true),/data-action="fold-check" disabled/);
  }
  for(const request of ['Could you look at mine?', 'ये देखो', 'Mera fold dekho'])assert.equal(isFoldRequest(request),true);
  for(const other of ['Done','please do not look at mine','can I look at mine later',''])assert.equal(isFoldRequest(other),false);
});
