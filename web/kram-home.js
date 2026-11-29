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
  return '<section class="kram-current directory-current" aria-labelledby="lesson-name">'+
    '<div class="kram-current-exhibit">'+(exhibit||studioInstrument(language,'home-instrument'))+'</div>'+
    '<div class="kram-current-copy"><div class="kram-section-label">'+icon('book-open')+escape(copy.selected)+'</div>'+
    '<h2 id="lesson-name" dir="auto">'+escape(name||lesson.title)+'</h2><div class="lesson-meta"><span>'+icon('layers')+
    escape(lesson.groups.length)+' '+escape(learner.steps)+'</span><span>'+icon('headphones')+escape(languageLabel(lesson.language,language))+'</span>'+progress+'</div>'+
    '<div class="actions hero-actions">'+primary+'</div>'+credit+'</div></section>';
}

function importWorkspace(language,copy) {
  const importer=importCopy[language] || importCopy.en;
  return '<section class="kram-import-space" aria-labelledby="directory-import-heading">'+
    '<div class="directory-feature-heading"><div class="kram-film-mark" aria-hidden="true"><i></i></div><h2 id="directory-import-heading">'+escape(copy.importTitle)+'</h2></div>'+
    '<p>'+escape(copy.importHelp)+' '+escape(copy.sourceTime)+'</p><form data-studio-import>'+
    '<div class="directory-source"><label for="studio-tutorial-url">'+escape(copy.url)+'</label>'+
    '<div class="kram-url-row"><input id="studio-tutorial-url" name="url" required type="text" dir="ltr" inputmode="url" autocomplete="url" maxlength="2048" spellcheck="false" placeholder="youtube.com/watch?v=…">'+
    '<button class="kram-find-steps" type="submit">'+escape(copy.create)+icon('chevron-right')+'</button></div></div>'+
    languagePicker({id:'studio-tutorial-language',name:'lessonLanguage',purpose:'lesson',locale:language,value:language,compact:true})+'</form>'+
    '<div class="kram-other-sources"><button type="button" data-action="import-example">'+icon('play')+escape(importer.example)+'</button>'+
    '<button type="button" data-action="open-import">'+icon('book-open')+escape(importer.captions)+'</button></div></section>';
}

function studioTools(copy) {
  const links=[['#teacher','mic',copy.recorder],['/workshop.html','library',copy.workshop],['/?course=paper-dart#practice','eye',copy.photoCheck]];
  return '<section class="directory-tools" aria-labelledby="directory-tools-heading"><h2 id="directory-tools-heading">'+escape(copy.tools)+'</h2>'+
    links.map(([href,glyph,label])=>'<a href="'+href+'">'+icon(glyph)+escape(label)+'</a>').join('')+'</section>';
}

export function studioDashboard({language='en',lesson,attempt,name,primary='',exhibit='',credit=''}) {
  const copy=studioHomeCopy(language), learner=learnerText(language);
  return '<div class="studio-directory-home"><div class="directory-overview"><section class="directory-intro" aria-labelledby="kram-studio-title">'+
    '<h1 id="kram-studio-title">'+escape(copy.heroTitle)+'</h1><p>'+escape(copy.heroHelp)+'</p><div class="directory-portal-links">'+
    '<a class="directory-primary-link" href="#lessons">'+icon('library')+escape(copy.browse)+icon('chevron-right')+'</a>'+
    '<a class="directory-language-link" href="#settings">'+icon('settings-2')+escape(learner.settings)+'</a></div></section>'+
    selectedLesson({language,lesson,attempt,name,primary,exhibit,credit},copy,learner)+'</div>'+
    '<div class="kram-workspaces directory-workspaces">'+importWorkspace(language,copy)+
    '<section class="kram-live-space" aria-labelledby="kram-live-title"><div class="kram-live-art" aria-hidden="true">'+
    '<img src="/assets/studio/kram-studio-hero.webp" width="1200" height="800" decoding="async" alt=""></div><div class="kram-live-copy"><h2 id="kram-live-title">'+escape(copy.liveTitle)+'</h2>'+
    '<p>'+escape(copy.liveHelp)+'</p><button class="kram-live-action" type="button" data-action="open-live">'+icon('audio-lines')+escape(copy.live)+'</button></div></section></div>'+studioTools(copy)+'</div>';
}

export function studioLessons({language='en',items=[],selectedId,filter='all'}) {
  const copy=studioHomeCopy(language);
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
    '<button type="button" class="directory-add" data-action="open-import">'+icon('video')+escape(copy.importLesson)+'</button></header>'+
    '<div class="directory-filter-row" role="group" aria-labelledby="library-heading">'+filters+'</div>'+result+'</section>';
}
