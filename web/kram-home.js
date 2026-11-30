import {liveButtonLabel} from './studio-feature-labels.js';
import {icon} from './studio-view.js';
import {learnerText,languageLabel,libraryCards} from './learner-view.js';
import {exhibitText} from './exhibit-view.js';
import {studioHomeCopy} from './studio-home-copy.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function studioInstrument(language='en',key='studio-instrument'){
  return '<div class="hero-art practice-exhibit kram-instrument"><div data-loom-stage data-scene="instrument" data-exhibit-key="'+escape(key)+'" data-step="1">'+
    '<img src="/assets/studio/kram-instrument.webp" width="720" height="480" alt="'+escape(exhibitText(language).instrument)+'"></div></div>';
}

function selectedLesson({language,lesson,attempt,name,primary,exhibit,credit},copy,learner) {
  const progress=attempt ? '<span>'+icon('circle-check')+escape(attempt.confirmed)+' / '+escape(attempt.total)+'</span>' : '';
  return '<section class="kram-current home-lesson" aria-labelledby="lesson-name">'+
    '<div class="kram-current-exhibit">'+(exhibit||studioInstrument(language,'home-instrument'))+'</div>'+
    '<div class="kram-current-copy"><p class="home-lesson-label">'+escape(copy.selected)+'</p>'+
    '<h2 id="lesson-name" dir="auto">'+escape(name||lesson.title)+'</h2>'+
    '<div class="lesson-meta"><span>'+escape(lesson.groups.length)+' '+escape(learner.steps)+'</span>'+
    '<span>'+escape(languageLabel(lesson.language,language))+'</span>'+progress+'</div>'+
    '<div class="actions hero-actions">'+primary+'</div>'+credit+'</div>'+
    '<a class="home-browse" href="#lessons">'+escape(copy.browse)+icon('chevron-right')+'</a></section>';
}

function studioTools(copy,learner) {
  const links=[['/?course=paper-dart#practice',copy.photoCheck],['#teacher',copy.recorder],
    ['/workshop.html',copy.workshop],['#settings',learner.settings]];
  return '<section class="home-tools" aria-labelledby="directory-tools-heading"><h2 id="directory-tools-heading">'+escape(copy.tools)+'</h2>'+
    '<div class="home-tools-list">'+links.map(([href,label])=>'<a href="'+href+'">'+escape(label)+icon('chevron-right')+'</a>').join('')+'</div></section>';
}

export function studioDashboard({language='en',lesson,attempt,name,primary='',exhibit='',credit=''}) {
  const copy=studioHomeCopy(language), learner=learnerText(language);
  return '<div class="studio-directory-home"><section class="home-coach-hero" aria-labelledby="kram-studio-title">'+
    '<div class="home-coach-intro"><h1 id="kram-studio-title">'+escape(copy.heroTitle)+' <em>'+escape(copy.heroEmphasis)+'</em></h1>'+
    '<p>'+escape(copy.heroHelp)+'</p>'+
    '<div class="home-coach-actions"><button type="button" class="home-live-start" data-action="open-live" aria-describedby="lesson-name">'+icon('audio-lines')+escape(copy.live)+'</button>'+
    '<button type="button" class="home-video-jump" data-action="open-import">'+escape(copy.importTitle)+icon('chevron-right')+'</button></div></div>'+
    '<figure class="home-agent-art"><img src="/assets/studio/kram-studio-hero.webp" width="1200" height="800" fetchpriority="high" alt=""></figure></section>'+
    '<div class="home-learning-desks">'+selectedLesson({language,lesson,attempt,name,primary,exhibit,credit},copy,learner)+'</div>'+
    studioTools(copy,learner)+'</div>';
}

export function studioLessons({language='en',items=[],selectedId,filter='all'}) {
  const copy=studioHomeCopy(language);
  const selected=items.find(item=>item.id===selectedId);
  const spotlight=selected?'<div class="shelf-live"><div><span>'+escape(copy.selected)+'</span>'+
    '<strong dir="auto" id="shelf-live-title">'+escape(selected.title)+'</strong></div>'+
    '<button type="button" class="studio-live-cta" data-action="open-live" aria-describedby="shelf-live-title">'+icon('audio-lines')+escape(liveButtonLabel(language))+'</button></div>':'';
  const subsets={all:items,saved:items.filter(item=>item.tutorial),
    progress:items.filter(item=>item.progress && !item.progress.complete && (item.progress.confirmed>0 || item.progress.selected>1 || item.progress.lastPlayed>0 || item.progress.lastPresented>0))};
  const active=Object.hasOwn(subsets,filter)?filter:'all';
  const labels={all:copy.all,saved:copy.savedFilter,progress:copy.progressFilter};
  const filters=Object.entries(labels).map(([value,label])=>
    '<button type="button" data-action="filter-lessons" data-filter="'+value+'" aria-pressed="'+(value===active)+'">'+escape(label)+'</button>').join('');
  const result=subsets[active].length?'<div class="library-grid">'+libraryCards(subsets[active],selectedId,language)+'</div>':
    '<div class="directory-empty">'+icon(active==='saved'?'video':'book-open')+'<p>'+escape(active==='saved'?copy.noSaved:active==='progress'?copy.noProgress:copy.noLessons)+'</p></div>';
  return '<section class="studio-directory-lessons learner-library" aria-labelledby="library-heading"><header class="directory-shelf-heading"><div>'+
    '<h1 id="library-heading">'+escape(copy.library)+'</h1></div>'+
    '<button type="button" class="directory-add" data-action="open-import">'+icon('video')+escape(copy.importLesson)+'</button></header>'+spotlight+
    '<div class="directory-filter-row" role="group" aria-labelledby="library-heading">'+filters+'</div>'+result+'</section>';
}
