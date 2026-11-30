import {icon,studioDestinations} from './studio-view.js';
import {hasPracticeProgress,languageLabel,learnerText,lessonArtwork,lessonHref,libraryCards} from './learner-view.js';
import {describeLesson,lessonCaption} from './learner-lessons.js';
import {exhibitText} from './exhibit-view.js';
import {studioHomeCopy} from './studio-home-copy.js';
import {homeWorkshopCopy} from './home-workshop-copy.js';
import {modeCopy} from './studio-mode-copy.js';
import {importCopy} from './tutorial-import-copy.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function studioInstrument(language='en',key='studio-instrument'){
  return '<div class="hero-art practice-exhibit hunarsetu-instrument"><div data-loom-stage data-scene="instrument" data-exhibit-key="'+escape(key)+'" data-step="1">'+
    '<img src="/assets/studio/hunarsetu-instrument.webp" width="720" height="480" alt="'+escape(exhibitText(language).instrument)+'"></div></div>';
}

function currentPractice(items, selectedId) {
  const unfinished = items.filter(item => hasPracticeProgress(item.progress) && !item.progress.complete);
  return unfinished.find(item => item.id === selectedId) || unfinished[0];
}

function resumeLesson(item, language) {
  if (!item) return '';
  const copy = modeCopy(language), c = learnerText(language);
  return '<section class="catalog-resume"><div><h2>'+escape(copy.continueLesson)+'</h2>'+
    '<p><bdi>'+escape(item.title)+'</bdi> · '+escape(c.step)+' '+escape(item.progress.selected)+' / '+escape(item.progress.total)+'</p></div>'+
    '<a class="catalog-inline-link" href="'+escape(lessonHref(item.id))+'" data-action="choose-lesson" data-book-id="'+escape(item.id)+'" aria-label="'+escape((c.resume||copy.continueLesson)+' · '+item.title)+'">'+escape(c.resume||copy.continueLesson)+icon('chevron-right')+'</a></section>';
}

export function studioDashboard({language='en', items=[], selectedId}) {
  const copy = studioHomeCopy(language);
  const story = homeWorkshopCopy(language);
  const builtIn = ['sample-v1', 'hi-plain-weave-v1', 'paper-dart-v1'];
  const starters = builtIn.map(id => items.find(item => item.revisionId === id)).filter(Boolean);
  const featured = [...starters, ...items.filter(item => !starters.includes(item))].slice(0,3);
  const introduction = escape(story.lead).replace(/\[\[(.*?)\]\]/, '<a href="/workshop.html">$1</a>');

  return `<div class="studio-directory-home">
    <section class="home-coach-hero" aria-labelledby="hunarsetu-studio-title">
      <div class="home-coach-intro">
        <h1 id="hunarsetu-studio-title">${escape(story.title)}</h1>
        <p>${introduction}</p>
        <div class="home-coach-actions">
          <a class="home-primary" href="#teacher">${icon('mic')}${escape(copy.recorder)}</a>
          <a class="home-secondary" href="#lessons">${escape(copy.browse)}${icon('chevron-right')}</a>
        </div>
      </div>
      <figure class="home-counter-example">
        <img src="/assets/studio/packing-counter.webp" width="1110" height="740" fetchpriority="high" alt="">
        <figcaption>
          <h2>${escape(story.example)}</h2>
          <dl>
            <div><dt>${escape(story.learner)}</dt><dd>${escape(story.question)}</dd></div>
            <div><dt>${escape(story.coach)}</dt><dd>${escape(story.reply)}</dd></div>
          </dl>
        </figcaption>
      </figure>
    </section>
    ${resumeLesson(currentPractice(items,selectedId),language)}
    <section class="home-video" aria-labelledby="home-video-title">
      <div>
        <h2 id="home-video-title">${escape(story.video)}</h2>
        <p>${escape(copy.importHelp)}</p>
      </div>
      <button type="button" class="home-import-action" data-action="open-import">${icon('video')}${escape(copy.importTitle)}</button>
    </section>
    <section class="home-starters catalog-surface" aria-labelledby="home-starters-title">
      <h2 id="home-starters-title">${escape(story.starters)}</h2>
      ${featured.length ? '<p>'+escape(story.modes)+'</p>'+collection(featured,language,true) : '<p>'+escape(copy.noLessons)+'</p>'}
    </section>
  </div>`;
}

function collection(items, language, subheadings = false) {
  return '<ul class="library-grid" role="list">'+libraryCards(items,null,language,{subheadings})+'</ul>';
}

export function studioLessons({language='en', items=[], filter='all'}) {
  const copy = studioHomeCopy(language);
  const subsets = {all:items, saved:items.filter(item => item.tutorial), progress:items.filter(item => hasPracticeProgress(item.progress) && !item.progress.complete)};
  const active = Object.hasOwn(subsets,filter) ? filter : 'all';
  const labels = {all:copy.all, saved:copy.savedFilter, progress:copy.progressFilter};
  const filters = Object.entries(labels).map(([value,label]) =>
    '<button type="button" data-action="filter-lessons" data-filter="'+value+'" aria-pressed="'+(value===active)+'">'+escape(label)+
    '<span class="catalog-count">'+new Intl.NumberFormat(language).format(subsets[value].length)+'</span></button>').join('');
  const result = subsets[active].length ? collection(subsets[active],language) :
    '<div class="directory-empty"><p>'+escape(active==='saved'?copy.noSaved:active==='progress'?copy.noProgress:copy.noLessons)+'</p></div>';
  return '<section class="studio-directory-lessons learner-library catalog-surface" aria-labelledby="library-heading">'+
    '<header class="directory-shelf-heading"><h1 id="library-heading">'+escape(copy.library)+'</h1>'+
    '<button class="directory-add" type="button" data-action="open-import">'+icon('video')+escape(copy.importLesson)+'</button></header>'+
    '<div class="directory-filter-row" role="group" aria-labelledby="library-heading">'+filters+'</div>'+result+'</section>';
}

export function studioPracticeHub({language='en', items=[], selectedId}) {
  const copy = studioHomeCopy(language), m = modeCopy(language);
  const resume = currentPractice(items,selectedId);
  const others = items.filter(item => item.id !== resume?.id);
  const title = resume ? studioDestinations(language).practice : m.chooseLesson;
  const picker = others.length && resume ? '<h2 class="hub-alternatives">'+escape(learnerText(language).available)+'</h2>' : '';
  return '<section class="practice-hub catalog-surface" aria-labelledby="hub-heading"><header class="directory-shelf-heading"><h1 id="hub-heading">'+escape(title)+'</h1></header>'+
    resumeLesson(resume,language)+picker+
    (others.length?collection(others,language,Boolean(resume)):items.length?'':'<p>'+escape(copy.noLessons)+'</p>')+'</section>';

}

const modeActions = [
  ['text', 'start-text-mode', 'keyboard'],
  ['voice', 'start-voice-mode', 'mic'],
  ['live', 'setup-live-mode', 'video']
];
const recorded = {
  en:'Recorded instruction',hi:'रिकॉर्ड किया हुआ निर्देश',bn:'রেকর্ড করা নির্দেশ',ta:'பதிவுசெய்த வழிமுறை',
  te:'రికార్డు చేసిన సూచన',mr:'रेकॉर्ड केलेली सूचना',gu:'રેકોર્ડ કરેલી સૂચના',kn:'ರೆಕಾರ್ಡ್ ಮಾಡಿದ ಸೂಚನೆ',
  ml:'റെക്കോർഡ് ചെയ്ത നിർദേശം',pa:'ਰਿਕਾਰਡ ਕੀਤੀ ਹਦਾਇਤ',ur:'ریکارڈ شدہ ہدایت'
};

export function studioLessonOverview({language='en', item, lesson, attempt, credit=''}) {
  const home = studioHomeCopy(language), m = modeCopy(language), c = learnerText(language);
  const importer = importCopy[language] || importCopy.en;
  const pinned = describeLesson({...item, revisionId:lesson.id, title:lesson.title, language:lesson.language, tutorial:lesson.tutorial},language);
  const builtInMaterials = {'paper-dart-v1':m.dartMaterials,'sample-v1':m.knotMaterials,'hi-plain-weave-v1':m.weaveMaterials};
  const materials = lesson.tutorial?.materials || (builtInMaterials[lesson.id] ? [builtInMaterials[lesson.id]] : []);
  const number = new Intl.NumberFormat(language);
  const rows = lesson.groups.map((step,index) => {
    const localized = lessonCaption(lesson,index,language);
    const text = localized || step.transcript || recorded[language] || recorded.en;
    const lang = localized || !step.transcript ? language : lesson.language || 'und';
    return '<li><p lang="'+escape(lang)+'" dir="auto">'+escape(text)+'</p></li>';
  }).join('');
  const choices = modeActions.map(([key,action,glyph]) =>
    '<button type="button" class="overview-mode" data-action="'+action+'" aria-labelledby="mode-'+key+'-title" aria-describedby="mode-'+key+'-hint">'+
    '<span class="overview-mode-icon" aria-hidden="true">'+icon(glyph)+'</span><span class="mode-name" id="mode-'+key+'-title">'+escape(m[key])+'</span>'+
    '<span class="mode-hint" id="mode-'+key+'-hint">'+escape(m[key+'Help'])+'</span>'+icon('chevron-right')+'</button>').join('');
  return '<article class="lesson-overview catalog-surface" aria-labelledby="overview-title"><a class="catalog-back" href="#lessons">'+icon('chevron-right')+escape(home.library)+'</a>'+
    '<header class="overview-heading"><div><h1 id="overview-title" dir="auto">'+escape(pinned.title)+'</h1>'+
    '<p class="overview-meta">'+escape(m.sourceLanguage)+' · <bdi>'+escape(languageLabel(lesson.language,language))+'</bdi> · '+number.format(lesson.groups.length)+' '+escape(c.steps)+'</p>'+
    (pinned.description?'<p class="overview-description">'+escape(pinned.description)+'</p>':'')+
    (hasPracticeProgress(attempt)?'<p class="overview-progress">'+icon('circle-check')+escape(c.outro)+' · '+number.format(attempt.confirmed)+' / '+number.format(attempt.total)+'</p>':'')+'</div>'+
    lessonArtwork(pinned,true)+'</header>'+
    '<section class="overview-modes" aria-labelledby="overview-mode-heading"><h2 id="overview-mode-heading">'+escape(m.chooseMode)+'</h2><div class="overview-mode-list">'+choices+'</div></section>'+
    '<div class="overview-details">'+(materials.length?'<section class="overview-materials"><h2>'+escape(importer.materials)+'</h2><ul>'+materials.map(v=>'<li dir="auto">'+escape(v)+'</li>').join('')+'</ul></section>':'')+
    '<details class="overview-outline" data-keep-open="outline-'+escape(item?.id||lesson.id)+'"><summary>'+escape(m.outline)+' <span>('+number.format(lesson.groups.length)+')</span></summary><ol>'+rows+'</ol></details>'+
    credit+'</div></article>';
}
