import test from 'node:test';
import assert from 'node:assert/strict';
import {coachPreferences, learnerText, learnerHelp, libraryView, sourceCredit, suggestedQuestion} from '../web/learner-view.js';
import {navigation} from '../web/studio-view.js';

const spokenLocales=['en','hi','bn','ta','te','mr','gu','kn','ml','pa','ur'];
test('each supported coach language supplies its own learner controls and contextual question',()=>{
  const sets=['ask','startVoice','original','translated','send','explain','tools','outro','cloudOff'];
  for(const key of sets)assert.equal(new Set(spokenLocales.map(code=>learnerText(code)[key])).size,spokenLocales.length,key);
  for(const locale of spokenLocales){
    assert.ok(suggestedQuestion('Two red knots.',locale).length>3);
    assert.ok(suggestedQuestion('पट्टी को नीचे ले जाएँ।',locale).length>3);
  }
  assert.equal(suggestedQuestion('Examine the finished cloth.','en'),'');
});

test('learner navigation on home, practice and a shared lesson excludes management screens',()=>{
  for(const screen of ['home','practice','help','shared']){
    const nav=navigation('en',screen,screen==='shared',learnerText('en'));
    assert.doesNotMatch(nav,/workshop\.html|#teacher/);
    assert.match(nav,/#home/);
  }
  assert.match(navigation('en','teacher'),/#teacher/);
});

test('lesson names and source credits are escaped and only HTTPS sources are linked',()=>{
  const book={id:'a"<',title:'<script>',language:'hi',groups:4,description:'needle & yarn'};
  const html=libraryView([book],book.id,'en');
  assert.match(html,/href="#lesson\/a%22%3C"/);
  assert.doesNotMatch(html,/aria-pressed=/);
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/<script>/);
  assert.equal(sourceCredit({url:'javascript:alert(1)',label:'source'},'en'),'');
  assert.match(sourceCredit({url:'https://nios.ac.in/test',label:'A & B'},'en'),/A &amp; B/);
});

test('practice help, command examples and microphone recovery follow the learner language',()=>{
  const keys=['listeningHelp','listeningInfo','findPlace','placeInfo','helpLanguage','helpLanguageInfo','micStalled','micError','serviceError','enableMic'];
  for(const key of keys) assert.equal(new Set(spokenLocales.map(code=>learnerText(code)[key])).size,spokenLocales.length,key);
  for(const code of spokenLocales){
    const labels=learnerText(code),markup=learnerHelp(code);
    assert.ok(markup.includes('lang="'+code+'"'));
    for(const key of [...keys.slice(0,6),'tryOne','tryTwo','tryThree']) assert.ok(markup.includes(labels[key]),code+' '+key);
    if(!['en','hi'].includes(code)) assert.doesNotMatch(markup,/Speaking during practice|Where did I leave off/);
  }
});

test('every voice setting and recovery message describes the API speech path in its learner language',()=>{
  const keys=['consent','voiceConsentNeeded','cloudOff','missingTranscript','narrationError','preparingVoice','retryVoice','voiceOutput','textOutput'];
  for (const key of keys) assert.equal(new Set(spokenLocales.map(code=>learnerText(code)[key])).size,spokenLocales.length,key);
  for (const code of spokenLocales) {
    const copy=learnerText(code);
    const view={available:true,enabled:false,loading:false,languages:[{code,label:code}],replyLanguage:code};
    const settings=coachPreferences(view,code);
    assert.ok(settings.includes(copy.consent) && copy.consent.includes('Google'),code);
    assert.ok(coachPreferences({...view,available:false},code).includes(copy.cloudOff),code);
    assert.ok(learnerHelp(code).includes('Google'),code);
    assert.doesNotMatch(learnerHelp(code)+settings,/offline voice|offline listening|ऑफ़लाइन|অফলাইন|ஆஃப்லை|ఆఫ్‌లైన్|ऑफलाइन|ઑફલાઇન|ಆಫ್‌ಲೈನ್|ഓഫ്‌ലൈൻ|ਔਫਲਾਈਨ|آف لائن/iu);
  }
});
