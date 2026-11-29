import {liveButtonLabel} from './studio-feature-labels.js';
import {icon} from './studio-view.js';
import {learnerText,languageLabel,libraryCards} from './learner-view.js';
import {exhibitText} from './exhibit-view.js';
import {importCopy} from './tutorial-import-copy.js';
import {studioHomeCopy} from './studio-home-copy.js';
import {languagePicker} from './studio-language.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function studioInstrument(language='en',key='studio-instrument'){
  return '<div class="hero-art practice-exhibit kram-instrument"><div data-loom-stage data-scene="instrument" data-exhibit-key="'+escape(key)+'" data-step="1">'+
    '<img src="/assets/studio/kram-instrument.webp" width="720" height="480" alt="'+escape(exhibitText(language).instrument)+'"></div></div>';
}

function selectedLesson({language,lesson,attempt,name,primary,exhibit,credit},copy,learner) {
  const progress=attempt ? '<span>'+icon('circle-check')+escape(attempt.confirmed)+' / '+escape(attempt.total)+'</span>' : '';
  return '<section class="kram-current home-lesson" aria-labelledby="lesson-name">'+
    '<div class="home-lesson-bar"><span>'+icon('book-open')+escape(copy.selected)+'</span>'+
    '<a href="#lessons">'+escape(copy.browse)+icon('chevron-right')+'</a></div>'+
    '<div class="kram-current-exhibit">'+(exhibit||studioInstrument(language,'home-instrument'))+'</div>'+
    '<div class="kram-current-copy"><h2 id="lesson-name" dir="auto">'+escape(name||lesson.title)+'</h2>'+
    '<div class="lesson-meta"><span>'+icon('layers')+escape(lesson.groups.length)+' '+escape(learner.steps)+'</span>'+
    '<span>'+icon('headphones')+escape(languageLabel(lesson.language,language))+'</span>'+progress+'</div>'+
    '<div class="actions hero-actions">'+primary+'</div>'+credit+'</div></section>';
}

function importWorkspace(language,copy) {
  const importer=importCopy[language] || importCopy.en;
  return '<section class="kram-import-space home-import" aria-labelledby="directory-import-heading">'+
    '<div class="home-import-heading"><span class="home-film-icon" aria-hidden="true">'+icon('play')+'</span><h2 id="directory-import-heading">'+escape(copy.importTitle)+'</h2></div>'+
    '<p>'+escape(copy.importHelp)+'</p><form data-studio-import>'+
    '<div class="directory-source"><label for="studio-tutorial-url">'+escape(copy.url)+'</label>'+
    '<div class="kram-url-row"><input id="studio-tutorial-url" name="url" required type="text" dir="ltr" inputmode="url" autocomplete="url" maxlength="2048" spellcheck="false" placeholder="youtube.com/watch?v=…">'+
    '<button class="kram-find-steps" type="submit">'+escape(copy.create)+icon('chevron-right')+'</button></div></div>'+
    languagePicker({id:'studio-tutorial-language',name:'lessonLanguage',purpose:'lesson',locale:language,value:language,compact:true})+'</form>'+
    '<div class="kram-other-sources"><button type="button" data-action="import-example">'+icon('play')+escape(importer.example)+'</button>'+
    '<button type="button" data-action="open-import">'+icon('book-open')+escape(importer.captions)+'</button></div>'+
    '<p class="home-source-note">'+icon('video')+escape(copy.sourceTime)+'</p></section>';
}

function studioTools(copy,learner) {
  const links=[['/?course=paper-dart#practice','eye',copy.photoCheck],['#teacher','mic',copy.recorder],
    ['/workshop.html','library',copy.workshop],['#settings','settings-2',learner.settings]];
  return '<section class="home-tools" aria-labelledby="directory-tools-heading"><h2 id="directory-tools-heading">'+escape(copy.tools)+'</h2>'+
    '<div class="home-tools-list">'+links.map(([href,glyph,label])=>'<a href="'+href+'"><span>'+icon(glyph)+'</span>'+escape(label)+icon('chevron-right')+'</a>').join('')+'</div></section>';
}

export function studioDashboard({language='en',lesson,attempt,name,primary='',exhibit='',credit=''}) {
  const copy=studioHomeCopy(language), learner=learnerText(language);
  return '<div class="studio-directory-home"><section class="home-coach-hero" aria-labelledby="kram-studio-title">'+
    '<div class="home-coach-intro"><div class="home-coach-name">'+icon('audio-lines')+escape(copy.liveTitle)+'</div>'+
    '<h1 id="kram-studio-title">'+escape(copy.heroTitle)+' <em>'+escape(copy.heroEmphasis)+'</em></h1><p>'+escape(copy.heroHelp)+'</p>'+
    '<div class="home-coach-actions"><button type="button" class="home-live-start" data-action="open-live">'+icon('audio-lines')+escape(copy.live)+'</button>'+
    '<a href="#studio-tutorial-url" class="home-video-jump">'+icon('video')+escape(copy.importTitle)+'</a></div>'+
    '<a class="home-current-link" href="#lessons">'+icon('book-open')+'<span>'+escape(copy.selected)+' · <strong dir="auto">'+escape(name||lesson.title)+'</strong></span>'+icon('chevron-right')+'</a></div>'+
    '<figure class="home-agent-art"><img src="/assets/studio/kram-studio-hero.webp" width="1200" height="800" fetchpriority="high" alt="">'+
    '<figcaption><span class="home-voice-sample">'+icon('mic')+'</span><span><small>'+escape(learner.quick)+'</small><q>'+escape(learner.tryThree)+'</q></span></figcaption></figure></section>'+
    '<div class="home-learning-desks">'+importWorkspace(language,copy)+
    selectedLesson({language,lesson,attempt,name,primary,exhibit,credit},copy,learner)+'</div>'+studioTools(copy,learner)+'</div>';
}

export function studioLessons({language='en',items=[],selectedId,filter='all'}) {
  const copy=studioHomeCopy(language);
  const selected=items.find(item=>item.id===selectedId);
  const artwork={'paper-dart-v1':'atelier-paper-dart','hi-plain-weave-v1':'atelier-plain-weave','sample-v1':'atelier-knots'};
  const poster=artwork[selected?.revisionId]||'kram-instrument';
  const spotlight=selected?'<div class="shelf-live"><img src="/assets/studio/'+poster+'.webp" alt="" width="720" height="480">'+
    '<div><span>'+icon('book-open')+escape(copy.selected)+'</span><strong dir="auto" id="shelf-live-title">'+escape(selected.title)+'</strong></div>'+
    '<button type="button" class="studio-live-cta" data-action="open-live" aria-describedby="shelf-live-title">'+icon('audio-lines')+escape(liveButtonLabel(language))+'</button></div>':'';
  const subsets={all:items,saved:items.filter(item=>item.tutorial),
    progress:items.filter(item=>item.progress && !item.progress.complete && (item.progress.confirmed>0 || item.progress.selected>1 || item.progress.lastPlayed>0 || item.progress.lastPresented>0))};
  const active=Object.hasOwn(subsets,filter)?filter:'all';
  const labels={all:copy.all,saved:copy.savedFilter,progress:copy.progressFilter};
  const filters=Object.entries(labels).map(([value,label])=>
    '<button type="button" data-action="filter-lessons" data-filter="'+value+'" aria-pressed="'+(value===active)+'">'+escape(label)+
    '<span class="directory-count">'+subsets[value].length+'</span></button>').join('');
  const result=subsets[active].length?'<div class="library-grid">'+libraryCards(subsets[active],selectedId,language)+'</div>':
    '<div class="directory-empty">'+icon(active==='saved'?'video':'book-open')+'<p>'+escape(active==='saved'?copy.noSaved:active==='progress'?copy.noProgress:copy.noLessons)+'</p></div>';
  return '<section class="studio-directory-lessons learner-library" aria-labelledby="library-heading"><header class="directory-shelf-heading"><div>'+
    '<h1 id="library-heading">'+escape(copy.library)+'</h1><p>'+escape(copy.libraryHelp)+'</p></div>'+
    '<button type="button" class="directory-add" data-action="open-import">'+icon('video')+escape(copy.importLesson)+'</button></header>'+spotlight+
    '<div class="directory-filter-row" role="group" aria-labelledby="library-heading">'+filters+'</div>'+result+'</section>';
}
