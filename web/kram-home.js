import {icon} from './studio-view.js';
import {learnerText,languageLabel,libraryView} from './learner-view.js';
import {exhibitText} from './exhibit-view.js';
import {importCopy} from './tutorial-import-copy.js';
import {studioHomeCopy} from './studio-home-copy.js';
import {tutorialLanguageLabel} from './tutorial-import.js';
import {phrases} from './learner-phrases.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function studioInstrument(language='en',key='studio-instrument'){
  return '<div class="hero-art practice-exhibit kram-instrument"><div data-loom-stage data-scene="instrument" data-exhibit-key="'+escape(key)+'" data-step="1">'+
    '<img src="/assets/studio/kram-instrument.webp" width="720" height="480" alt="'+escape(exhibitText(language).instrument)+'"></div></div>';
}

export function studioDashboard({language='en',lesson,attempt,name,primary='',items=[],selectedId,exhibit='',credit=''}) {
  const copy=studioHomeCopy(language);
  const learner=learnerText(language);
  const importer=importCopy[language] || importCopy.en;
  const languageOptions=Object.entries(phrases).map(([code,choice])=>
    '<option lang="'+code+'" value="'+code+'"'+(code===language?' selected':'')+'>'+escape(choice.label)+'</option>').join('');
  const progress=attempt ? '<span>'+icon('circle-check')+attempt.confirmed+' / '+attempt.total+'</span>' : '';
  const selected='<section class="kram-current" aria-labelledby="lesson-name"><div class="kram-current-copy">'+
    '<div class="kram-section-label">'+icon('book-open')+escape(copy.selected)+'</div>'+
    '<h3 id="lesson-name" dir="auto">'+escape(name||lesson.title)+'</h3><div class="lesson-meta"><span>'+icon('layers')+
    lesson.groups.length+' '+escape(learner.steps)+'</span><span>'+icon('headphones')+escape(languageLabel(lesson.language,language))+'</span>'+progress+'</div>'+
    '<div class="actions hero-actions">'+primary+'</div>'+credit+'</div>'+
    '<div class="kram-current-exhibit">'+(exhibit||studioInstrument(language,'home-instrument'))+'</div></section>';

  return '<div class="kram-workspaces"><section class="kram-import-space" aria-labelledby="kram-studio-title">'+
    '<div class="kram-film-mark" aria-hidden="true"><i></i></div>'+
    '<h1 id="kram-studio-title">'+escape(copy.importTitle)+'</h1><p>'+escape(copy.importHelp)+'</p>'+
    '<form data-studio-import><div class="kram-source-fields"><label for="studio-tutorial-url">'+escape(copy.url)+'</label>'+
    '<label class="kram-lesson-language" for="studio-tutorial-language"><span>'+escape(tutorialLanguageLabel(language))+'</span>'+
    '<select name="lessonLanguage" id="studio-tutorial-language">'+languageOptions+'</select></label></div><div class="kram-url-row">'+
    '<input id="studio-tutorial-url" name="url" required type="text" dir="ltr" inputmode="url" autocomplete="url" maxlength="2048" spellcheck="false" placeholder="youtube.com/watch?v=…">'+
    '<button class="kram-find-steps" type="submit">'+escape(copy.create)+icon('chevron-right')+'</button></div></form>'+
    '<div class="kram-other-sources"><button type="button" data-action="import-example">'+icon('play')+escape(importer.example)+'</button>'+
    '<button type="button" data-action="open-import">'+icon('book-open')+escape(importer.captions)+'</button></div></section>'+
    '<section class="kram-live-space" aria-labelledby="kram-live-title"><div class="kram-live-art" aria-hidden="true">'+
    '<img src="/assets/studio/kram-studio-hero.webp" width="1200" height="800" fetchpriority="high" alt=""></div><div class="kram-live-copy"><h2 id="kram-live-title">'+escape(copy.liveTitle)+'</h2>'+
    '<p>'+escape(copy.liveHelp)+'</p><button class="kram-live-action" type="button" data-action="open-live">'+icon('audio-lines')+escape(copy.live)+'</button></div></section></div>'+
    libraryView(items,selectedId,language,selected);
}
