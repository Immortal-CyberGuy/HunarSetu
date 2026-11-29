import test from 'node:test';
import assert from 'node:assert/strict';
import {languagePicker} from '../web/studio-language.js';
import {phrases} from '../web/learner-phrases.js';

test('lesson output and coach preferences keep distinct choices, labels and submitted values in every locale', () => {
  for (const locale of Object.keys(phrases)) {
    const lesson = languagePicker({id:'output',name:'lessonLanguage',purpose:'lesson',locale,value:locale,compact:true});
    const coach = languagePicker({id:'replies',purpose:'coach',label:'Coach',locale,value:'auto'});
    assert.ok(lesson.includes('for="output"') && lesson.includes('aria-describedby="output-hint"'));
    assert.ok(lesson.includes('name="lessonLanguage"') && lesson.includes('value="'+locale+'" selected'));
    assert.ok(coach.includes('for="replies"') && coach.includes('value="auto" selected'));
    assert.equal((lesson.match(/<option /g)||[]).length, 11);
    assert.equal((coach.match(/<option /g)||[]).length, 12);
    assert.ok(!lesson.includes('value="auto"'));
    if (locale !== 'en') assert.ok(!coach.includes('Automatic follows the language you speak.'));
  }
  const live = languagePicker({id:'during-live',purpose:'live',locale:'en',label:'Reply language',value:'hi'});
  assert.ok(live.includes('data-live="language"') && live.includes('हिन्दी · Hindi'));
  assert.match(live, /<option value="hi" selected/);
});
