import test from 'node:test';
import assert from 'node:assert/strict';
import {studioDashboard,studioInstrument,studioLessons,studioPracticeHub,studioLessonOverview} from '../web/hunarsetu-home.js';
import {libraryView} from '../web/learner-view.js';
import {modeCopy} from '../web/studio-mode-copy.js';
import {hindiLesson,describeLesson} from '../web/learner-lessons.js';

const locales=['en','hi','bn','ta','te','mr','gu','kn','ml','pa','ur'];
const paper={id:'paper',revisionId:'paper-dart-v1',title:'Paper dart',groups:6,language:'en',progress:null};
const knot={id:'knot',revisionId:'sample-v1',title:'First knot',groups:6,language:'en',progress:{total:6,selected:2,confirmed:1,lastPresented:2}};
const weave={id:'weave',revisionId:hindiLesson.id,title:'Plain weave',groups:4,language:'hi'};
const garden={id:'garden',title:'Garden',groups:4,language:'en',tutorial:{kind:'caption'},progress:{total:4,confirmed:4,selected:4,complete:true}};

test('Home and Practice browse genuine lessons; resume appears only for an unfinished checkpoint',()=>{
  for(const language of locales){
    const fresh=studioDashboard({language,items:[paper,weave]});
    for(const href of ['#lessons','#teacher','/workshop.html','#lesson/paper','#lesson/weave'])assert.ok(fresh.includes('href="'+href+'"'));
    assert.match(fresh,/data-action="open-import"/);
    assert.doesNotMatch(fresh,/open-live|manual-start|restart|catalog-resume|data-loom-stage/);
    const active=studioDashboard({language,items:[paper,knot]});
    assert.match(active,/catalog-resume/);
    const hub=studioPracticeHub({language,items:[paper,knot,weave,garden],selectedId:'garden'});
    assert.equal((hub.match(/class="library-lesson"/g)||[]).length,3);
    assert.equal((hub.match(/href="#lesson\/knot"/g)||[]).length,1);
    assert.match(hub,/class="catalog-inline-link" href="#lesson\/knot"/);
    assert.doesNotMatch(hub,/data-action="(?:start|open-live|manual-start)"/);
    assert.ok(!fresh.includes('undefined'));
  }
});

test('Home explains shop training in every language and keeps the counter example separate from real lessons',()=>{
  const scripts={hi:/\p{Script=Devanagari}/u,bn:/\p{Script=Bengali}/u,ta:/\p{Script=Tamil}/u,
    te:/\p{Script=Telugu}/u,mr:/\p{Script=Devanagari}/u,gu:/\p{Script=Gujarati}/u,
    kn:/\p{Script=Kannada}/u,ml:/\p{Script=Malayalam}/u,pa:/\p{Script=Gurmukhi}/u,ur:/\p{Script=Arabic}/u};
  for(const language of locales){
    const html=studioDashboard({language,items:[garden]});
    const hero=html.slice(html.indexOf('<h1')).split('</section>')[0];
    const heading=hero.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
    assert.match(hero,/href="#teacher"/,language+' recorder in hero');
    assert.match(hero,/href="#lessons"/,language+' library in hero');
    const example=html.match(/<([a-z]+)\b[^>]*\bclass="[^"]*\bhome-counter-example\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/);
    assert.ok(example,language+' counter example');
    assert.doesNotMatch(example[0],/<(?:a|audio|video|button|input|form)\b|data-action=/);
    if(language==='en')assert.equal(heading,'Teach a new teammate how your shop works.');
    else {
      assert.match(heading,scripts[language],language+' shop headline');
      assert.match(example[2].replace(/<[^>]*>/g,''),scripts[language],language+' counter example');
    }
    assert.match(html,/href="#lesson\/garden"/);
    const lessonLinks=[...html.matchAll(/href="#lesson\/([^"]+)"/g)].map(match=>match[1]);
    assert.deepEqual([...new Set(lessonLinks)],['garden']);
    const empty=studioDashboard({language,items:[]});
    assert.doesNotMatch(empty,/href="#lesson\/|catalog-resume/);
    assert.match(empty,/data-action="open-import"/);
    assert.match(empty,/href="\/workshop\.html"/);
  }
});

test('the catalog leads with its full collection, native title links, meaningful counts and relevant filters',()=>{
  const startedAtFirst={...paper,progress:{total:6,selected:1,confirmed:0,lastPresented:1}};
  for(const language of locales){
    const opts={language,items:[startedAtFirst,garden,weave]};
    const html=studioLessons(opts);
    assert.equal((html.match(/class="library-lesson"/g)||[]).length,3);
    assert.match(html,/<h2 class="library-title"><a [^>]+href="#lesson\/weave"/);
    assert.doesNotMatch(html,/shelf-live|open-live/);
    assert.match(html,/class="catalog-count"/);
    const saved=studioLessons({...opts,filter:'saved'});
    assert.match(saved,/href="#lesson\/garden"/);assert.doesNotMatch(saved,/href="#lesson\/paper"/);
    const progress=studioLessons({...opts,filter:'progress'});
    assert.match(progress,/href="#lesson\/paper"/);assert.doesNotMatch(progress,/href="#lesson\/(?:garden|weave)"/);
    assert.match(studioLessons({language,filter:'saved'}),/class="directory-empty"/);
  }
});

test('a silent multilingual overview exposes all three independent starts, a real outline and relevant materials',()=>{
  for(const language of locales){
    const html=studioLessonOverview({language,item:describeLesson(weave,language),lesson:hindiLesson});
    const m=modeCopy(language);
    for(const [i,label] of [['start-text-mode',m.text],['start-voice-mode',m.voice],['setup-live-mode',m.live]]){
      assert.ok(html.includes('data-action="'+i+'"'));assert.ok(html.includes(label.replace('&','&amp;')));
    }
    assert.ok(html.includes(m.weaveMaterials));
    assert.match(html,/class="overview-outline"/);assert.match(html,/<ol><li><p/);
    assert.doesNotMatch(html,/<(?:audio|video) |data-action="(?:done|repeat|manual-start)"/);
    assert.ok(!html.includes('undefined'));
  }
  const custom={id:'custom',title:'<maker>',language:'hi',tutorial:{materials:['<needle>']},groups:[{transcript:'<step>'},{}]};
  const preview=studioLessonOverview({language:'en',item:{id:'book'},lesson:custom});
  for(const text of ['&lt;maker&gt;','&lt;needle&gt;','&lt;step&gt;','Recorded instruction'])assert.ok(preview.includes(text));
});

test('the library safely labels saved media and custom lessons and retains visible progress',()=>{
  const old={id:'saved-b',title:'Garden',revisionId:'tutorial-b',groups:5,language:'hi',tutorial:{videoId:'xkM2CJf9hiM',kind:'youtube'},progress:{confirmed:2,total:5}};
  const newest={...old,id:'saved-a',title:'Second lesson',tutorial:{videoId:'https://untrusted.test',kind:'caption'}};
  const html=libraryView([paper,old,newest],old.id,'en');
  assert.ok(html.indexOf('data-book-id="saved-a"')<html.indexOf('data-book-id="saved-b"'));
  assert.ok(html.indexOf('data-book-id="saved-b"')<html.indexOf('data-book-id="paper"'));
  assert.ok(html.includes('https://i.ytimg.com/vi/xkM2CJf9hiM/mqdefault.jpg'));
  assert.ok(html.includes('/assets/studio/hunarsetu-instrument.webp'));assert.ok(html.includes('2 / 5'));
  assert.equal((html.match(/data-open-tutorial/g)||[]).length,2);
  assert.ok(!html.includes('untrusted.test'));
  assert.match(studioInstrument('hi','custom-"course'),/data-scene="instrument" data-exhibit-key="custom-&quot;course"/);
});
