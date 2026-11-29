import {replyPreviewLabel} from './studio-workspace-copy.js';
import {studioDashboard,studioInstrument,studioLessons} from './kram-home.js';
import {openLiveCoach} from './live-coach.js';
import {studioHomeCopy} from './studio-home-copy.js';
import {openTutorialImporter,tutorialSourceMarkup} from './tutorial-import.js';
import {liveButtonLabel,sourceButtonLabel,closeSourceLabel} from './studio-feature-labels.js';
import {closeLoom,syncLoom,heading,icon,navigation,studioDestinations,studioText} from './studio-view.js';
import {coachConversation,coachPreferences,languageLabel,learnerHelp,learnerText,sourceCredit,suggestedQuestion,isLearnerExample} from './learner-view.js';
import {exhibitText} from './exhibit-view.js';
import {LessonComposer} from './take-composer.js';
import {openStore,makeMemoryStore} from './store.js';
import {completedSteps,lastMarkedStep,transition} from './core.js';
import {Playback,VoiceInput,microphoneRecorder} from './audio.js';
import {quotaMessage} from './coach-service.js';
import {dartRevision,foldCheckCard,isFoldRequest,openFoldCheck} from './fold-camera.js';
import {coachLanguages,defaultReplyLanguage,textIntent,requestTurn,cloudAction,localCoachReply,statusReply,noticeReply} from './learner-coach.js';
import {phrases} from './learner-phrases.js';
import {builtInLesson,fetchCustomStep,fetchNarration,fetchReplyAudio} from './learner-narration.js';
import {sampleLesson,strings} from './copy.js';
import {describeLesson,hindiLesson,paperDartLesson,lessonAttribution,lessonCaption} from './learner-lessons.js';
import {showVideo,dismissVideo,checkUploadedVideo} from './lesson-video.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const dialog = document.querySelector('#decision');
const player = new Playback();
const voice = new VoiceInput({onMode:setMode,onProblem:voiceProblem});
const esc = val => String(val ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const actionIcons={'open-live':'audio-lines',start:'play',continue:'play','manual-start':'keyboard',repeat:'repeat-2',done:'check',undo:'rotate-ccw',pause:'pause',status:'headphones',enable:'mic','watch-video':'video',publish:'check',teacher:'mic'};
const button = (action,label,cls='',extra='') => '<button type="button" class="'+cls+'" data-action="'+esc(action)+'" '+extra+'>'+(actionIcons[action]?icon(actionIcons[action]):'')+esc(label)+'</button>';
let shelfBooks=[],selectedLearnerBookId='',choosingBook=false,libraryFilter='all';
let db,lesson=sampleLesson,attempt=null,settings={},screen='home',temporary=false,storageIssue=false;
let editor=null,rec=null,take=null,recIndex=null,recTime=0,recTick=null,dirty=false,recProm=null,recGeneration=0;
let session=false,manual=false,busy=false,mode='paused',warning='',latestReply=null,heard='',generation=0;
let lockRelease=null,editingClose=false,failedSave=false,editorLoading=false,lockPending=false;
let pendingFocus=null,recKind='audio',composer=null;
let textSession=false,failedInstruction='';
let studioDialog=null, openingLive=false;
const extractedInstructions=new Map();
function stepKey(index){return JSON.stringify([lesson.id,index]);}
function sourceInstruction(index){return lesson.groups[index]?.transcript?.trim() || extractedInstructions.get(stepKey(index)) || '';}
function L(){return settings.replyLanguage==='hi'?'hi':'en';}
function t(){return strings[L()];}
function title(lesson){return describeLesson({title:lesson.title,revisionId:lesson.id},screen==='teacher'?L():learnerLocale()).title;}
function displayCount(count){return count || learnerText(learnerLocale()).none || t().none;}
function setMode(next){ mode=next; statusElements(); }
function announce(msg){document.querySelector('#notices').textContent=msg;}
function setWarning(msg=''){warning=msg;statusElements();if(msg)announce(msg);}
function setResponse(text,language,speech=null,step=null){
  latestReply={text,language,speech,step,clip:null};
  render();
  if(text)announce(text);
  return latestReply;
}
function statusElements(){
  const indicator=document.querySelector('#mode');
  if(indicator){
    indicator.dataset.voiceState=voiceState();
    indicator.querySelector('[data-mode-label]').textContent=learnerText(learnerLocale())[mode]||t()[mode]||mode;
  }
  const b=document.querySelector('#warning'); if(b){b.hidden=!warning;b.textContent=warning;}
  const h=document.querySelector('#heard'); if(h)h.textContent=heard?learnerText(learnerLocale()).question+' · '+heard:'';
}
function chrome(){
  const code=screen==='teacher'?L():learnerLocale();
  if(document.documentElement.lang!==code)document.documentElement.lang=code;
  document.documentElement.dir=code==='ur'?'rtl':'ltr';
  document.body.dataset.screen=screen;
  document.title=({home:studioDestinations(code).home,lessons:studioDestinations(code).lessons,settings:learnerText(code).settings,teacher:studioText(L()).record,practice:title(lesson),help:learnerText(code).help}[screen] || t().home)+' · Kram Studio';
  const activeNav=screen+'-'+code;
  if(nav.dataset.state!==activeNav){nav.innerHTML=navigation(code,screen,false,learnerText(code));nav.dataset.state=activeNav;}
}
function warningBox(){return '<p id="warning" class="notice" '+(!warning?'hidden':'')+'>'+esc(warning)+'</p>';}
function keepFocus(html){
  const old=document.activeElement;
  const oldField=app.querySelector('#coach-question, #studio-tutorial-url');
  const draft=oldField ? {id:oldField.id,text:oldField.value,turn:oldField.form?.dataset.turn,focus:old===oldField,start:oldField.selectionStart,end:oldField.selectionEnd} : null;
  const sourceLanguage=oldField?.form?.elements.namedItem('lessonLanguage');
  const customImportLanguage=sourceLanguage && !sourceLanguage.selectedOptions[0]?.defaultSelected ? sourceLanguage.value : null;
  const prefId=app.contains(old)&&['coach-language','coach-enabled','studio-tutorial-language'].includes(old?.id)?old.id:null;
  const bookId=old?.dataset?.bookId;
  const key=app.contains(old)?old?.getAttribute('data-action'):null;
  if(key)pendingFocus={screen,key};
  if(old!==document.body&&!app.contains(old))pendingFocus=null;
  const focusedExhibit = old?.dataset?.exhibitKey;
  app.innerHTML=html;
  syncLoom(app,learnerLocale(),focusedExhibit);
  if(pendingFocus?.screen===screen){
    const target=Array.from(app.querySelectorAll('[data-action]')).find(b=>b.dataset.action===pendingFocus.key&&!b.disabled&&(!bookId||b.dataset.bookId===bookId));
    if(target){target.focus({preventScroll:true});pendingFocus=null;}
  }
  const nextField=draft && document.getElementById(draft.id);
  if(nextField && nextField.form?.dataset.turn===draft.turn) {
    nextField.value=draft.text;
    const languageField=nextField.form?.elements.namedItem('lessonLanguage');
    if(languageField && customImportLanguage)languageField.value=customImportLanguage;
    if(draft.focus&&!nextField.disabled){
      nextField.focus({preventScroll:true});
      if(draft.start!==null)nextField.setSelectionRange(draft.start,draft.end);
    }
  }
  if(prefId)document.getElementById(prefId)?.focus({preventScroll:true});
}
function learnerLocale(){
  const reply=coachView().replyLanguage;
  return reply && reply!=='auto' ? reply : (detectedReply?.attempt===attempt?.id?detectedReply?.language:null) || L();
}
function currentCredit(){
  return sourceCredit(lessonAttribution(lesson),learnerLocale());
}
function voicePreferences(standalone=false){
  const view=coachView(), language=learnerLocale(), k=learnerText(language);
  const tag=standalone?'h1':'h2';
  const feedback='<details open><summary>'+k.prefs+'</summary><div class="settings">'+
    '<label>'+k.output+'<select data-pref="spokenFeedback"><option value="voice" '+(settings.spokenFeedback!=='text'?'selected':'')+'>'+esc(k.voiceOutput)+'</option><option value="text" '+(settings.spokenFeedback==='text'?'selected':'')+'>'+esc(k.textOutput)+'</option></select></label></div></details>';
  const controls=coachPreferences(view,language)+feedback;
  let preview='';
  if(standalone){
    const replyLocale=view.effectiveLanguage||language;
    const replyText=learnerText(replyLocale);
    preview='<aside class="voice-preview" aria-labelledby="preview-heading"><div class="voice-preview-title">'+icon('audio-lines')+
      '<h2 id="preview-heading">'+esc(replyPreviewLabel(language))+'</h2></div><div class="preview-turns" lang="'+esc(replyLocale)+'" dir="auto">'+
      '<p class="preview-learner">'+esc(replyText.where||t().where)+'</p><p class="preview-coach"><strong>Kram</strong>'+
      esc(statusReply(replyLocale,attempt?lastMarkedStep(attempt):0,attempt?.lastPlayed))+'</p></div>'+
      '<button class="studio-live-cta" type="button" data-action="open-live">'+icon('audio-lines')+esc(liveButtonLabel(language))+'</button></aside>';
  }
  return '<section class="settings-panel learner-settings'+(standalone?' settings-workspace':'')+'" id="voice-settings" tabindex="-1" aria-labelledby="voice-heading"><div class="panel-heading">'+icon('settings-2')+
    '<'+tag+' id="voice-heading">'+k.settings+'</'+tag+'></div>'+
    (standalone?'<div class="settings-composition">'+preview+'<div class="settings-inputs">'+controls+'</div></div>':controls)+'</section>';
}
function voiceState(){
  if(mode===learnerText(learnerLocale()).preparingVoice)return 'connecting';
  return ['listening','playing','connecting','waiting'].includes(mode)?mode:'paused';
}
function exhibitMarkup(variant,step,key,language,practice=false){
  const text=exhibitText(language);
  const poster=variant==='loom'?'loom':variant+'-'+step;
  const priority=practice?'decoding="async"':'fetchpriority="high"';
  return '<div class="hero-art'+(practice?' practice-exhibit':'')+(variant==='paper-dart'?' dart-exhibit':'')+'"><div data-loom-stage data-scene="'+variant+'" data-exhibit-key="'+esc(key)+'" data-step="'+step+'">'+
    '<img '+priority+' src="/assets/studio/atelier-'+poster+'.webp" width="1080" height="720" alt="'+esc(text[variant])+'"></div></div>';
}
function practiceExhibit(language){
  if(!builtInLesson(lesson.id))return studioInstrument(language,'practice-'+lesson.id);
  const variant=lesson.id===paperDartLesson.id?'paper-dart':lesson.id===hindiLesson.id?'plain-weave':lesson.id===sampleLesson.id?'knots':'loom';
  return exhibitMarkup(variant,attempt.selected,'practice-'+lesson.id,language,true);
}
function render(){
  chrome();
  if(storageIssue){
    keepFocus('<h1>Kram Studio</h1><section><p>'+esc(t().storageStart)+'</p><div class="actions">'+button('reload',t().reload)+(db?.recoverDamagedAttempt?button('recover-attempt',t().recover):'')+button('memory',t().sessionOnly,'primary')+'</div></section>');return;
  }
  if(screen==='teacher'){renderEditor();return;}
  if(screen==='practice'){renderPractice();return;}
  const language=learnerLocale(), k=learnerText(language),c=t();
  if(screen==='settings'){
    const fallback=warning===k.cloudOff ? '<div class="actions">'+button('manual-start',k.manual,'primary')+'</div>' : '';
    keepFocus(warningBox()+fallback+voicePreferences(true));return;
  }
  if(screen==='help'){
    const intro='<header class="help-intro"><div>'+heading(k.help,'')+'<p>'+esc(k.selected)+' · <strong dir="auto">'+esc(title(lesson))+'</strong></p></div><div class="actions">'+
      button('open-live',liveButtonLabel(language),'studio-live-cta')+'<a class="help-lessons" href="#lessons">'+icon('library')+esc(studioDestinations(language).lessons)+'</a></div></header>';
    keepFocus(warningBox()+intro+learnerHelp(language));return;
  }
  const items=shelfBooks.length?shelfBooks.map(book=>describeLesson(book,language)):[{id:lesson.id,title:title(lesson),language:lesson.language,groups:lesson.groups.length}];
  const chosen=selectedLearnerBookId||lesson.id;
  if(screen==='lessons'){
    keepFocus(warningBox()+studioLessons({language,items,selectedId:chosen,filter:libraryFilter}));return;
  }
  const current=items.find(item=>item.id===chosen);
  const name=current?.title||title(lesson);
  const startLabel=attempt?(attempt.complete?k.review||c.review:k.resume||c.resume):k.startVoice;
  const primary=button('start',startLabel,'primary')+button('manual-start',k.manual,'ghost')+
    (attempt?button('restart',k.restart||c.restart,'ghost'):'');
  const exhibit=lesson.id===paperDartLesson.id?exhibitMarkup('paper-dart',6,'home-paper-dart',language):
    lesson.id===sampleLesson.id||lesson.id===hindiLesson.id?exhibitMarkup('loom',1,'home-loom',language):'';
  keepFocus(warningBox()+(temporary?'<p class="notice">'+esc(c.memory)+'</p>':'')+
    studioDashboard({language,lesson,attempt,name,primary,exhibit,credit:currentCredit(),items,selectedId:chosen}));
}
function renderPractice(){
  const language=learnerLocale(), k=learnerText(language),c=t(),a=attempt,view=coachView();
  const intro='<header class="practice-console"><div class="practice-identity"><span class="coach-emblem" aria-hidden="true">'+icon('audio-lines')+'</span>'+
    '<span>'+esc(studioDestinations(language).practice)+'</span></div><div class="practice-title"><h1 dir="auto">'+esc(title(lesson))+'</h1>'+
    '<p>'+esc(a?.complete?k.complete||c.complete:studioHomeCopy(language).liveHelp)+'</p></div>'+
    button('open-live',liveButtonLabel(language),'practice-live-launch',busy||failedSave?'disabled':'')+'</header>';
  if(!a){
    const first=lesson.groups[0]?.transcript?.trim();
    keepFocus(intro+warningBox()+'<div class="practice-landing"><section class="practice-first-step" aria-labelledby="first-step">'+
      '<h2 id="first-step">'+esc(k.step)+' 1 / '+lesson.groups.length+'</h2>'+
      (first?'<p dir="auto" lang="'+esc(lesson.language||'und')+'">'+esc(first)+'</p>':'')+
      '<div class="actions practice-entry">'+button('start',k.startVoice,'primary')+button('manual-start',k.manual)+'</div></section></div>'+
      voicePreferences());return;
  }
  const clip=lesson.groups[a.selected-1], source=sourceInstruction(a.selected-1), locale=view.effectiveLanguage||(view.replyLanguage==='auto'?L():view.replyLanguage);
  const offline=locale!==lesson.language?lessonCaption(lesson,a.selected-1,locale):'';
  const translated=offline && offline!==source?offline:'';
  const cmd=(name,label,cls='')=>button(name,label,cls,(!session||busy||failedSave)?'disabled':'');
  const practiceActions=session
    ? cmd('repeat',k.repeat||c.repeat)+cmd('done',k.done||c.done,'primary')
    : button('continue',k.resume||c.resume,'primary')+button('manual-start',k.manual);
  const marked=new Set(completedSteps(a));
  const stepConfirmed=language==='en'?'Last step you marked complete':noticeReply(language,'confirmed');
  const confirmedLabel=(lesson.id===dartRevision||lesson.tutorial)?stepConfirmed:k.confirmed||c.confirmed;
  const playedLabel=(lesson.id===dartRevision||lesson.tutorial)?noticeReply(language,'played'):k.played||c.played;
  const segments=Array.from({length:a.total},(_,i)=>'<i class="'+(marked.has(i+1)?'confirmed':i+1===a.selected?'current':'')+'"></i>').join('');
  keepFocus(intro+
    warningBox()+(temporary?'<p class="notice">'+esc(c.memory)+'</p>':'')+
    '<div class="learner-practice"><div class="learning-session"><section class="call-panel learner-instruction" aria-labelledby="instruction-heading"><div class="call-top"><h2 id="instruction-heading" class="hero-label"><i aria-hidden="true"></i>'+k.original+'</h2><span id="mode" class="mode" data-voice-state="'+voiceState()+'"><span class="voice-signal" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span data-mode-label>'+esc(k[mode]||c[mode]||mode)+'</span></span></div>'+
    '<p class="group-index">'+k.step+' '+a.selected+' / '+a.total+' · '+esc(languageLabel(lesson.language,language))+'</p><p class="call" dir="auto" lang="'+esc(lesson.language||'und')+'">'+esc(source||k.missingTranscript)+'</p>'+
    '<div class="segments" aria-hidden="true">'+segments+'</div><div class="actions instruction-actions">'+(failedInstruction===coachStamp()?cmd('read-step',k.manual):'')+practiceActions+(clip?.video?button('watch-video',c.watchVideo,'',busy?'disabled':''):'')+'</div>'+currentCredit()+tutorialSourceMarkup(lesson,a.selected-1,language)+'</section>'+
    coachConversation(view,language,a.id+'/'+a.selected,!session||busy||failedSave,heard,latestReply?.text||'',translated,view.translation?view.translationLanguage||'':translated?locale:'',suggestedQuestion(source,language))+
    (lesson.id===dartRevision?foldCheckCard(language,!session||busy||failedSave,a.selected===2):'')+'</div>'+
    '<aside class="learner-aside">'+practiceExhibit(language)+'<section class="progress-panel"><div class="panel-heading">'+icon('layers')+'<h2>'+k.outro+'</h2></div><div class="status-grid"><div class="tile"><span>'+esc(confirmedLabel)+'</span><strong id="confirmed">'+esc(displayCount(lastMarkedStep(a)))+'</strong></div><div class="tile"><span>'+esc(playedLabel)+'</span><strong id="last-played">'+esc(displayCount(a.lastPlayed))+'</strong></div></div></section>'+
    '<section class="controls-panel learner-controls"><div class="panel-heading">'+icon('audio-lines')+'<h2>'+k.tools+'</h2></div><div class="actions">'+cmd('back',k.back||c.back)+cmd('status',k.where||c.where)+cmd('undo',k.undo||c.undo)+'</div>'+
    '<div class="actions spacer">'+(session?button('pause',k.stop||c.stop):'')+(session&&manual?button('enable',k.enableMic):'')+(failedSave?button('reload',c.reload)+(canContinueTemporarily?button('temporary-continue',c.sessionOnly):''):'')+(a.complete?button('restart',k.restart||c.restart):'')+'</div></section></aside></div>'+
    voicePreferences());
}

function renderEditor(){
  const c=t();
  if(editorLoading||!editor){keepFocus('<h1>'+esc(c.lessonEditor)+'</h1>'+warningBox()+'<p>'+esc(c.working)+'</p>');return;}
  const legacyOpen=app.querySelector('.legacy-editor')?.open || recIndex!==null || dirty;
  if(!composer){
    composer=new LessonComposer({
      language:L(),
      mayStart:()=>temporary?'temporary':dirty||recIndex!==null?'legacy':'',
      onActive:active=>{const tools=app.querySelector('.legacy-editor');if(tools)tools.inert=active;},
      publish:async draft=>{
        const saved=await db.importAsNew(draft,null);
        if(screen==='teacher'){
          lesson=saved.lesson;attempt=saved.attempt;
          editor={base:lesson.id,title:lesson.title,groups:lesson.groups.map(group=>({...group}))};
          dirty=false;render();
        }
      }
    });
  }
  keepFocus('<header class="recorder-intro">'+heading(esc(c.lessonEditor),esc(studioText(L()).recordHint))+'<img src="/assets/studio/kram-instrument.webp" width="720" height="480" alt=""></header>'+warningBox()+'<div id="take-mount"></div>'+
   '<details class="legacy-editor" '+(legacyOpen?'open':'')+'><summary>'+esc(L()==='hi'?'मौजूदा पाठ के चरण संपादित करें':'Edit an existing lesson')+'</summary>'+
   '<section class="editor-sheet"><label class="form-grid title-field">'+esc(c.title)+'<input id="lesson-title" maxlength="80" value="'+esc(editor.title)+'"></label>'+
   editor.groups.map((clip,i)=>'<div class="row"><div class="row-info"><span class="group-glyph" aria-hidden="true">'+icon(clip.source==='teacher'?'mic':'headphones')+'</span><div><strong>'+esc(c.group)+' '+(i+1)+'</strong><p class="muted">'+esc(clip.source==='teacher'?c.teacherAudio:c.sample)+(clip.transcript?' · '+esc(clip.transcript):'')+'</p></div></div><div class="actions">'+
    button('preview-'+i,c.preview,'',recIndex!==null?'disabled':'')+button('record-'+i,clip.source==='teacher'?c.replace:c.record,'',recIndex!==null?'disabled':'')+'</div>'+
    '<details class="video-author" '+(recIndex===i&&recKind==='video'?'open':'')+'><summary>'+esc(clip.video?c.editVideo:c.addVideo)+'</summary><p class="muted">'+esc(c.videoHint)+'</p><div class="actions">'+
     button('camera-'+i,c.camera,'',recIndex!==null?'disabled':'')+
     '<label>'+esc(c.chooseVideo)+'<input type="file" id="video-file-'+i+'" data-video-group="'+i+'" accept="video/mp4,video/webm" '+(recIndex!==null?'disabled':'')+'></label>'+
     (clip.video?button('video-preview-'+i,c.previewVideo,'',recIndex!==null?'disabled':'')+button('video-remove-'+i,c.removeVideo,'',recIndex!==null?'disabled':''):'')+'</div></details>'+
    (recIndex===i?'<div class="panel">'+(rec&&recKind==='video'?'<video class="camera-monitor" id="camera-monitor" muted autoplay playsinline></video>':'')+'<p id="rec-status">'+esc(rec?c.recording+' · '+Math.max(0,Math.floor((Date.now()-recTime)/1000))+' '+c.seconds:take?(recKind==='video'?c.videoReady:c.draftPreview):c.working)+'</p><div class="actions">'+
     (rec?button('stop-rec',c.stopRec,'primary'):take?button('preview-take',recKind==='video'?c.previewVideo:c.preview)+button('use-take',recKind==='video'?c.useVideo:c.use,'primary')+button('retake',c.retake):'')+button('discard-take',c.cancel)+'</div></div>':'')+'</div>').join('')+
    '<p class="muted">'+esc(dirty?c.unsaved:c.noneChanges)+'</p><div class="actions">'+button('publish',c.save,'primary',(!dirty||recIndex!==null)?'disabled':'')+button('restore',c.original,'',recIndex!==null?'disabled':'')+'</div></section>'+
    '<a class="share-link" href="/workshop.html#share">'+icon('library')+esc(L()==='hi'?'सहेजा हुआ पाठ साझा करें':'Share saved lesson')+'</a></details>');
  app.querySelector('#take-mount').append(composer.host);
  app.querySelector('.legacy-editor').inert=composer.pending;
  const monitor=document.querySelector('#camera-monitor');
  if(monitor&&rec)monitor.srcObject=rec.stream;
}
async function ask(title,msg,acceptLabel=t().yes,onAccept){
  if(dialog.open)return false;
  document.querySelector('#dialog-title').textContent=title;
  document.querySelector('#dialog-message').textContent=msg;
  document.querySelector('#dialog-cancel').textContent=t().cancel;
  const accept=document.querySelector('#dialog-yes');
  accept.textContent=acceptLabel;
  if(onAccept)accept.addEventListener('click',onAccept,{once:true});
  dialog.returnValue='cancel';dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>{
    if(onAccept)accept.removeEventListener('click',onAccept);
    resolve(dialog.returnValue==='yes');
  },{once:true}));
}
function pauseSession(){
  document.querySelector('.kram-source-dialog')?.close();
  studioDialog?.abort();studioDialog=null;
  stopCoachTurn();
  failedInstruction='';textSession=false;
  generation++; session=false;busy=false;voice.stop();player.stop();dismissVideo();mode='paused';manual=false;
  lockRelease?.();lockRelease=null;
}
async function writer(){
  if(lockRelease)return true;
  if(lockPending)return false;
  if(temporary || !navigator.locks)return true; // In-memory attempts have no shared writer.
  lockPending=true;
  try{
    for(let n=0;n<2;n++){
      const acquired=await new Promise((resolve,reject)=>{
        navigator.locks.request('talim-active-practice',{ifAvailable:true},lock=>{
          if(!lock){resolve(false);return;}
          return new Promise(end=>{lockRelease=end;resolve(true);});
        }).catch(reject);
      });
      if(acquired)return true;
      if(n===0)await new Promise(resolve=>setTimeout(resolve,180));
    }
    return false;
  }finally{lockPending=false;}
}
function voiceProblem(reason){
  manual=true;voice.stop();setMode('waiting');
  const k=learnerText(learnerLocale());
  setWarning(reason==='input-stalled'?k.micStalled:reason==='recognizer'?k.serviceError:k.micError);if(screen==='practice')render();
}
async function refresh(){
  const shelf=await db.learnerShelf([sampleLesson,hindiLesson,paperDartLesson]);
  const state=await db.load();lesson=state.lesson;attempt=state.attempt;settings=state.settings;
  shelfBooks=shelf.books;selectedLearnerBookId=shelf.activeBook;
}
async function boot(memory=false){
  try{
    db=memory?makeMemoryStore(sampleLesson,null,paperDartLesson):await openStore(sampleLesson,paperDartLesson);temporary=memory;storageIssue=false;await refresh();
    const address=new URL(location.href);
    const catalogCourse=new Map([['hi-plain-weave',hindiLesson.id],['knot-practice',sampleLesson.id],['paper-dart',paperDartLesson.id]]).get(address.searchParams.get('course'));
    if(catalogCourse){
      const chosen=shelfBooks.find(book=>book.revisionId===catalogCourse);
      if(chosen && chosen.id!==selectedLearnerBookId){
        await db.selectLearnerBook(chosen.id);await refresh();
      }
      address.searchParams.delete('course');
      history.replaceState(null,'',address);
    }
    await route(location.hash.slice(1)||'home',false,true);
  }catch(e){storageIssue=true;console.error('App initialization failed:',e.name);render();}
}
function feedback(notice,locale){
  if(notice==='status'||notice==='resume')return {kind:'status',text:statusReply(locale,lastMarkedStep(attempt),attempt.lastPlayed)};
  const kinds={finished:'finished','already-finished':'finished',first:'first',last:'last','nothing-to-undo':'nothingToUndo',
    'review-return':'reviewReturn','play-first':'playFirst',undone:'undone',missingVideo:'missingVideo',clarify:'clarify'};
  const kind=kinds[notice];
  return kind?{kind,text:noticeReply(locale,kind)}:null;
}
async function apply(action,value){
  const prev=attempt;const out=transition(prev,action,value);
  if(out.attempt!==prev)attempt=await db.saveAttempt(prev,out.attempt);
  return out;
}
let canContinueTemporarily = false;
let resumeManually = false;

function fault(err){
  canContinueTemporarily = Boolean(attempt && !temporary && err.name !== 'ConflictError');
  resumeManually = manual;
  pauseSession();failedSave=true;
  setWarning(err.name==='ConflictError'?t().otherTab:t().storeError);
  render();
}
function wantsNarration(){return coachEnabled() && !textSession && settings.spokenFeedback!=='text';}
function currentOperation(active,epoch){
  return coachRequest===active && !active.signal.aborted && generation===epoch && session && !document.hidden;
}
function finishOperation(active,epoch){
  if(coachRequest!==active || generation!==epoch || !session)return false;
  coachRequest=null;busy=false;mode=manual?'waiting':'listening';render();
  return true;
}
function narrationFields(kind,language){
  return {kind,language,lessonId:lesson.id,selected:attempt.selected,total:attempt.total,
    confirmed:lastMarkedStep(attempt),lastPlayed:attempt.lastPlayed};
}
function cacheInstruction(index,text){
  const key=stepKey(index);
  if(extractedInstructions.size>=100 && !extractedInstructions.has(key))extractedInstructions.delete(extractedInstructions.keys().next().value);
  extractedInstructions.set(key,text);
}
function speechWarning(error){
  const copy=learnerText(learnerLocale());
  if(error?.name==='NotAllowedError')return copy.allowPlayback;
  if(error?.message==='voice_expired')return copy.expiredReply;
  return quotaMessage(error,learnerLocale(),copy.speechQuota) || copy.narrationError;
}

// Keep the text, the exact server request that voices it, and at most one audio clip together.
async function playReply(reply,active,valid){
  if(!reply.clip && !reply.speech)return;
  mode=learnerText(learnerLocale()).preparingVoice;statusElements();
  if(!reply.clip){
    const clip=reply.speech.fields
      ?await fetchNarration(reply.speech.fields,active.signal)
      :await fetchReplyAudio(reply.speech.token,active.signal);
    if(!valid()||latestReply!==reply)return;
    reply.clip=clip;
  }
  mode='playing';statusElements();
  let saved;
  try{
    await player.sequence([reply.clip],()=>{
      if(reply.step && valid()){
        failedInstruction='';
        if(!saved && attempt.pending===reply.step){
          saved=apply('played',reply.step).then(()=>{if(valid())render();},error=>{if(valid())fault(error);});
        }
      }
    });
  }finally{if(saved)await saved;}
}

function canReplayReply(reply){
  return Boolean(reply && (!reply.step || session) && (reply.clip || (coachEnabled() && reply.speech)));
}

async function listenToReply(){
  const reply=latestReply;
  if(busy||failedSave||!canReplayReply(reply))return;
  const epoch=generation, active=new AbortController(), wasRunning=session;
  coachRequest=active;busy=true;warning='';voice.pause();render();
  const valid=()=>coachRequest===active && generation===epoch && !active.signal.aborted &&
    screen==='practice' && !document.hidden && latestReply===reply;
  try{
    if(reply.step && attempt.selected===reply.step && attempt.pending!==reply.step && attempt.lastPlayed!==reply.step){
      try{await apply('repeat');}catch(error){if(valid())fault(error);return;}
    }
    if(valid())await playReply(reply,active,valid);
  }catch(error){
    if(valid()){
      if(error.message==='voice_expired')reply.speech=null;
      setWarning(speechWarning(error));
    }
  }finally{
    if(coachRequest===active && generation===epoch){
      coachRequest=null;busy=false;mode=session?(manual?'waiting':'listening'):'paused';render();
      if(wasRunning && session && !manual)listenForLearner();
    }
  }
}

async function presentInstruction(index,locale,active,epoch){
  const valid=()=>currentOperation(active,epoch);
  const spoken=wantsNarration();
  const group=index-1;
  const original=sourceInstruction(group);
  let text=lessonCaption(lesson,group,locale);
  let token=null;
  if(!builtInLesson(lesson.id) && coachEnabled() && (spoken||!text)){
    try{
      const step=await fetchCustomStep({language:locale,sourceLanguage:lesson.language,instruction:original,clip:lesson.groups[group]},active.signal);
      if(!valid())return;
      cacheInstruction(group,step.instruction);
      text=step.translation;token=step.speechToken;
      pinnedTranslation={key:coachStamp(),text,language:locale};render();
    }catch(error){
      if(!valid())return;
      if(original)setResponse(original,lesson.language);
      if(spoken||!original)throw error;
      setWarning(learnerText(learnerLocale()).cloudOff);
    }
  }
  if(!(text || original)){setWarning(learnerText(learnerLocale()).missingTranscript);return;}
  const language=text?locale:lesson.language;
  const speech=builtInLesson(lesson.id)?{fields:narrationFields('instruction',language)}:token?{token}:null;
  const reply=setResponse(text||original,language,speech,index);
  if(!spoken){
    if(valid())try{await apply('presented',index);}catch(err){if(valid())fault(err);}
    return;
  }
  if(!speech)throw new Error('voice-ticket');
  await playReply(reply,active,valid);
}
async function perform(action,language){
  if(!session||busy||failedSave)return;
  const epoch=generation,active=new AbortController();
  coachRequest=active;
  if(action!=='clarify')coachPending=null;
  failedInstruction='';
  const valid=()=>currentOperation(active,epoch);
  busy=true;voice.pause();mode='playing';render();
  let outcome;
  try{
    outcome=['missingVideo','clarify'].includes(action)?{notice:action}:await apply(action);
  }catch(err){if(valid())fault(err);return;}
  try {
    if(!valid())return;
    render();
    const locale=language||coachView().effectiveLanguage;
    const message=feedback(outcome.notice,locale);
    if(message && !outcome.play){
      const reply=setResponse(message.text,locale,{fields:narrationFields(message.kind,locale)});
      if(wantsNarration())await playReply(reply,active,valid);
    }
    if(outcome.play && valid())await presentInstruction(outcome.play,locale,active,epoch);
  }catch(err){
    if(valid()){
      if(outcome.play){
        failedInstruction=coachStamp();
        if(latestReply?.step===outcome.play && latestReply.text && attempt.pending===outcome.play){
          // The fallback is visible even though the speaker never delivered this instruction.
          try{await apply('presented',outcome.play);}catch(error){if(valid())fault(error);return;}
        }
      }
      if(valid())setWarning(speechWarning(err));
    }
  }finally{
    if(finishOperation(active,epoch) && !manual)listenForLearner();
  }
}
async function watchDemonstration() {
  if(screen!=='practice'||busy||!attempt)return;
  const clip=lesson.groups[attempt.selected-1]?.video;
  if(!clip){
    if(lesson.tutorial&&sourceMoment())return;
    await perform('missingVideo');return;
  }
  const epoch=generation;
  const wasListening=session&&!manual;
  busy=true;voice.pause();player.stop();mode='paused';render();
  try {await showVideo(clip,t(),attempt.selected,true,true);}
  finally {
    if(epoch===generation && screen==='practice'){
      busy=false;mode=session?(manual?'waiting':'listening'):'paused';render();
      if(wasListening && session && !document.hidden)listenForLearner();
      document.querySelector('[data-action="watch-video"]')?.focus({preventScroll:true});
    }
  }
}
async function startSession(fresh=false,manualOnly=false,quiet=false){
  if(busy||lockPending)return;
  if(!manualOnly && !coachEnabled()){
    const startScreen=screen, startGeneration=generation, k=learnerText(learnerLocale());
    if(!cloudAvailable)await loadCoachAvailability();
    if(screen!==startScreen||generation!==startGeneration)return;
    if(!cloudAvailable){
      if(screen==='home')await route('settings');
      setWarning(k.cloudOff);render();
      document.getElementById('voice-settings')?.focus();
      return;
    }
    const accepted=await ask(k.startVoice,k.consent,k.startVoice,()=>{
      if(settings.spokenFeedback!=='text')player.unlock();
    });
    if(!accepted||screen!==startScreen||generation!==startGeneration||document.hidden)return;
    cloudAccepted=true;
  }
  if(fresh&&attempt&&!await ask(t().restartQ,t().restartM))return;
  pauseSession();textSession=quiet;const epoch=generation;
  if(!await writer()){setWarning(t().otherTab);return;}
  if(epoch!==generation){lockRelease?.();lockRelease=null;return;}
  warning='';failedSave=false;latestReply=null;heard='';
  try{
    await refresh();const isNew=fresh||!attempt;
    if(isNew){const next=await db.createAttempt(attempt);lesson=next.lesson;attempt=next.attempt;}
    if(location.hash!=='#practice')history.pushState(null,'','#practice');
    screen='practice';
    session=true;busy=true;mode='connecting';render();
    if(manualOnly){manual=true;}else{try{await voice.enable();}catch(e){if(epoch!==generation)return;manual=true;warning=learnerText(learnerLocale()).micError;}}
    if(epoch!==generation)return;
    busy=false;await perform(isNew||attempt.pending!=null?'start':'resume');
  }catch(err){if(epoch===generation)fault(err);}
}
function clearRecording(){
  recGeneration++; clearInterval(recTick);recTick=null;
  if(rec)rec.stop();rec=null;take=null;recIndex=null;recProm=null;
}
async function beginRecord(i,kind='audio'){
  if(!editor||i<0||i>=editor.groups.length)return;
  clearRecording();player.stop();
  recIndex=i;recKind=kind;const token=recGeneration;warning='';render();
  try{
    const entry=await microphoneRecorder(kind);
    if(token!==recGeneration||screen!=='teacher'){entry.result.catch(()=>{});entry.stop();return;}
    rec=entry;recTime=Date.now();recProm=entry.result.then(blob=>{
      if(token!==recGeneration)return;
      clearInterval(recTick);recTick=null;rec=null;take=blob;render();announce(kind==='video'?t().videoReady:t().draftPreview);
    }).catch(error=>{
      if(token!==recGeneration)return;
      clearRecording();setWarning(error.name==='RecordingLimitError'?t().clipLimit:kind==='video'?t().videoFailed:t().recordFail);render();
    });
    recTick=setInterval(()=>{
      const active=document.querySelector('#rec-status');
      if(active)active.textContent=t().recording+' · '+Math.floor((Date.now()-recTime)/1000)+' '+t().seconds;
    },500);render();
  }catch{
    if(token===recGeneration){clearRecording();setWarning(kind==='video'?t().videoFailed:t().recordFail);render();}
  }
}
async function chooseVideo(index,file){
  if(!file||screen!=='teacher'||!editor||recIndex!==null||!editor.groups[index])return;
  player.stop();recIndex=index;recKind='video';const token=++recGeneration;warning='';render();
  try {
    await checkUploadedVideo(file);
    if(token!==recGeneration||screen!=='teacher')return;
    take=file;render();announce(t().videoReady);
  }catch{
    if(token===recGeneration){clearRecording();setWarning(t().badVideo);render();}
  }
}
async function openEditor(){
  editorLoading=true;editor=null;render();
  try{
    const latest=await db.currentLesson();
    if(screen!=='teacher')return;
    editor={base:latest.id,title:latest.title,groups:latest.groups.map(g=>({...g}))};dirty=false;
  }finally{editorLoading=false;if(screen==='teacher')render();}
}
async function preview(clip){
  player.stop();setWarning('');
  try{await player.sequence([clip]);}catch{setWarning(t().audioError);}
}
async function publish(){
  if(!editor||recIndex!==null||!dirty)return;
  if(!editor.title.trim() || editor.title.trim().length>80){setWarning(t().draftEmpty);return;}
  try{
    const revision=await db.publishLesson(editor.base,editor.title,editor.groups);
    editor.base=revision.id;dirty=false;warning='';await refresh();
    render();setWarning(t().saved);
  }catch(e){setWarning(e.name==='ConflictError'?t().otherTab:t().publishFailed);}
}
async function route(next,push=true,force=false){
  if(next==='voice-settings')next='settings';
  if(!['home','lessons','practice','settings','teacher','help'].includes(next))next='home';
  if(!force&&next===screen)return;
  if(!force&&screen==='teacher'&&(dirty||recIndex!==null||composer?.pending)){
    if(editingClose)return;
    editingClose=true;const leave=await ask(t().discardQ,t().discardM);editingClose=false;
    if(!leave){history.replaceState(null,'','#teacher');return;}
  }
  if(screen==='teacher'){clearRecording();composer?.reset();composer=null;}
  pauseSession();dirty=false;warning='';latestReply=null;heard='';failedSave=false;screen=next;
  if(push&&location.hash!=='#'+next)history.pushState(null,'','#'+next);
  try{
    await refresh();
    if(next==='teacher')await openEditor();else render();
    if(push){app.focus({preventScroll:true});window.scrollTo(0,0);}
  }catch(e){warning=t().screenError;render();}
}
async function importTutorial(initialUrl='',initialLanguage=learnerLocale()){
  const origin=screen;
  if(studioDialog||!['home','lessons'].includes(origin)||openingLive||choosingBook)return;
  const active=new AbortController();
  studioDialog=active;
  let result;
  try{
    result=await openTutorialImporter({
      database:db,language:learnerLocale(),signal:active.signal,initialUrl,initialLanguage,generateOnOpen:Boolean(initialUrl),
      onLesson:async()=>{
        if(active.signal.aborted||screen!==origin)return;
        await refresh();
        if(!active.signal.aborted&&screen===origin){
          const linkField=app.querySelector('#studio-tutorial-url');
          if(linkField)linkField.value='';
          render();
        }
      }
    });
  }finally{if(studioDialog===active)studioDialog=null;}
  if(active.signal.aborted||screen!==origin)return;
  if(result?.destination==='practice')await startSession(false,true);
  if(result?.destination==='library'){
    libraryFilter='all';
    if(screen!=='lessons')await route('lessons');else render();
    const card=Array.from(app.querySelectorAll('[data-action="choose-lesson"]'))
      .find(element=>element.dataset.bookId===selectedLearnerBookId);
    card?.focus({preventScroll:true});
    card?.scrollIntoView({block:'center'});
  }
}

function sourceMoment(active){
  const evidence=tutorialSourceMarkup(lesson,attempt.selected-1,learnerLocale());
  if(!evidence||document.querySelector('.kram-source-dialog'))return false;
  const panel=document.createElement('dialog');
  panel.className='kram-source-dialog';
  panel.setAttribute('aria-label',sourceButtonLabel(learnerLocale()));
  const close=document.createElement('button');
  close.type='button';close.autofocus=true;close.textContent=closeSourceLabel(learnerLocale());
  close.addEventListener('click',()=>panel.close());
  panel.innerHTML=evidence;panel.append(close);document.body.append(panel);
  const dismiss=()=>panel.close();
  active?.signal.addEventListener('abort',dismiss,{once:true});
  panel.addEventListener('close',()=>{active?.signal.removeEventListener('abort',dismiss);panel.remove();},{once:true});
  panel.showModal();return true;
}

async function startStudioLive(){
  if(openingLive||studioDialog||choosingBook||busy||failedSave||!['home','lessons','practice','settings','help'].includes(screen))return;
  openingLive=true;
  let active;
  try{
    if(!session||screen!=='practice')await startSession(false,true,true);
    if(screen!=='practice'||!session||!attempt||failedSave||document.hidden)return;
    stopCoachTurn();voice.stop();player.stop();manual=true;textSession=true;
    active=new AbortController();studioDialog=active;
    const lessonId=lesson.id,attemptId=attempt.id;
    const current=()=>!active.signal.aborted&&session&&screen==='practice'&&lesson.id===lessonId&&attempt?.id===attemptId;
    const getContext=()=>({
      lessonId,title:title(lesson),selected:attempt.selected,confirmed:attempt.confirmed,
      lastConfirmedStep:lastMarkedStep(attempt)||null,lastPlayedStep:attempt.lastPlayed||null,
      language:learnerLocale(),replyLanguage:coachView().replyLanguage,lessonLanguage:lesson.language,
      steps:lesson.groups.map((group,i)=>sourceInstruction(i)||lessonCaption(lesson,i,learnerLocale())||''),
      sources:lesson.groups.map(group=>group.sourceEvidence?{
        evidence:group.sourceEvidence.text||'',visualCue:group.sourceEvidence.visualCue||'',
        start:group.sourceEvidence.start??null
      }:null)
    });
    const onCommand=async(action,expectedStep)=>{
      if(!current()||busy||failedSave||expectedStep!==attempt.selected)return false;
      if(action==='source')return sourceMoment(active);
      if(!['done','next','back','repeat'].includes(action))return false;
      if(action==='next'&&expectedStep===attempt.total||action==='back'&&expectedStep===1)return false;
      if(action==='done'&&completedSteps(attempt).includes(expectedStep))return false;
      const before=attempt.confirmed;
      await perform(action,coachView().effectiveLanguage);
      return current()&&!failedSave&&(action!=='done'||attempt.confirmed===before+1);
    };
    await openLiveCoach({
      getContext,onCommand,signal:active.signal,
      onReplyLanguage:async code=>{
        if(!current() || (code!=='auto' && !Object.hasOwn(phrases,code)))return;
        settings=await db.setSettings({coachLanguage:code});
        if(current())render();
      },
      onReply:(text,language)=>{
        if(current()&&typeof text==='string'&&text.trim())setResponse(text,language||learnerLocale());
      },
      onReplyAudio:(clip,text)=>{
        if(current()&&latestReply?.text===text&&clip instanceof Blob&&clip.size){
          latestReply.clip=clip;
          render();
        }
      }
    });
  }finally{
    active?.abort();if(studioDialog===active)studioDialog=null;
    openingLive=false;
    if(screen==='practice'&&session){textSession=false;mode='waiting';render();}
  }
}

async function handle(action){
  if(action.startsWith('camera-')){await beginRecord(Number(action.slice(7)),'video');return;}
  if(action.startsWith('video-preview-')){
    const index=Number(action.slice(14)),clip=editor?.groups[index]?.video;
    if(clip){player.stop();await showVideo(clip,t(),index+1);}
    return;
  }
  if(action.startsWith('video-remove-')){
    const index=Number(action.slice(13)),group=editor?.groups[index];
    if(group?.video){delete group.video;dirty=true;render();setWarning(t().videoChanged);}
    return;
  }
  if(action.startsWith('preview-')&&action!=='preview-take'){
    const clip=editor?.groups[Number(action.slice(8))];if(clip)await preview(clip.blob||clip.url);return;
  }
  if(action.startsWith('record-')){await beginRecord(Number(action.slice(7)));return;}
  switch(action){
    case 'open-live': await startStudioLive();break;
    case 'open-import': await importTutorial();break;
    case 'import-example': await importTutorial('https://www.youtube.com/watch?v=xkM2CJf9hiM',app.querySelector('[name=lessonLanguage]')?.value||learnerLocale());break;
    case 'recover-attempt':
      if(db?.recoverDamagedAttempt&&await ask(t().recover,t().recoverExplain)){
        try{await db.recoverDamagedAttempt();await refresh();storageIssue=false;await route('home',true,true);}
        catch{announce(t().storeError);const message=document.createElement('p');message.className='notice';message.textContent=t().storeError;app.querySelector('section')?.append(message);}
      }
      break;
    case 'memory': await boot(true);break;
    case 'temporary-continue':
      if (failedSave && canContinueTemporarily) {
        const memory = makeMemoryStore(sampleLesson, {lesson,attempt,settings});
        db.close();
        db=memory;temporary=true;failedSave=false;canContinueTemporarily=false;
        await startSession(false,resumeManually);
      }
      break;
    case 'reload': location.reload();break;
    case 'start':case 'continue': await startSession();break;
    case 'restart': await startSession(true,manual||!coachEnabled());break;
    case 'manual-start': await startSession(false,true);break;
    case 'read-step':
      if(!session||busy||failedInstruction!==coachStamp())break;
      voice.stop();manual=true;textSession=true;warning='';
      await perform('repeat');break;
    case 'home':case 'lessons':case 'practice':case 'settings':case 'teacher':case 'help': await route(action);break;
    case 'repeat':case 'status':case 'done':case 'back':case 'undo': await perform(action);break;
    case 'enable': await startSession();break;
    case 'pause': pauseSession();render();break;
    case 'listen-reply': await listenToReply();break;
    case 'stop-rec': rec?.stop();break;
    case 'discard-take': clearRecording();player.stop();render();break;
    case 'retake': if(recIndex!==null)await beginRecord(recIndex,recKind);break;
    case 'watch-video': await watchDemonstration();break;
    case 'fold-check': await inspectFold();break;
    case 'preview-take':
      if(take && recKind==='video'){player.stop();await showVideo(take,t(),recIndex+1);}
      else if(take)await preview(take);
      break;
    case 'use-take':
      if(take&&recIndex!==null){
        const group=editor.groups[recIndex],video=recKind==='video';
        if(video)group.video=take;
        else {delete group.url;group.blob=take;group.source='teacher';group.transcript='';}
        dirty=true;clearRecording();player.stop();render();setWarning(video?t().videoChanged:t().audioChanged);
      }
      break;
    case 'publish': await publish();break;
    case 'restore':
      if(editor&&await ask(t().restoreQ,t().restoreM)){
        try{await db.restoreSample(editor.base);await openEditor();setWarning(t().restored);}catch{setWarning(t().publishFailed);}
      }
      break;
  }
}
window.addEventListener('talim:command-guide-open',()=>{
  if(session){pauseSession();render();}
  if(rec)rec.stop();
  composer?.finishCapture();
});
async function chooseShelfLesson(control){
  const bookId=control.dataset.bookId;
  if(choosingBook||studioDialog||openingLive||control.disabled||!bookId)return;
  choosingBook=true;control.disabled=true;
  try{
    if(bookId!==selectedLearnerBookId){
      await db.selectLearnerBook(bookId);
      await refresh();
    }
    if(screen!=='lessons')return;
    warning='';latestReply=null;heard='';
    await startSession(false,true);
  }finally{choosingBook=false;control.disabled=false;}
}

document.addEventListener('click',event=>{
  if(event.target.closest('a') && (event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey))return;
  if(event.target.closest('.skip')){event.preventDefault();app.focus();return;}
  const example=event.target.closest('[data-coach-example]');
  if(example && !example.disabled){
    const form=document.getElementById('coach-form'), field=form?.elements.namedItem('question');
    if(field && !field.disabled){field.value=example.dataset.coachExample;form.requestSubmit();}
    return;
  }
  if(event.target.closest('a[href="#studio-tutorial-url"]') && screen==='home'){
    const field=document.getElementById('studio-tutorial-url');
    if(field){event.preventDefault();field.focus({preventScroll:true});field.scrollIntoView({block:'center'});}
    return;
  }
  if(event.target.closest('a[href="#voice-settings"]')){
    event.preventDefault();const panel=document.querySelector('#voice-settings');
    if(panel){panel.focus({preventScroll:true});panel.scrollIntoView({block:'center'});}
    else route('settings').catch(()=>setWarning(t().screenError));
    return;
  }
  const internal=event.target.closest('a[href^="#"]');
  if(internal){event.preventDefault();route(internal.getAttribute('href').slice(1)).catch(()=>setWarning(t().screenError));return;}
  const choice=event.target.closest('[data-action="choose-lesson"]');
  if(choice && screen==='lessons'){
    chooseShelfLesson(choice).catch(()=>setWarning(t().screenError));
    return;
  }
  const filter=event.target.closest('[data-action="filter-lessons"]');
  if(filter && screen==='lessons' && ['all','saved','progress'].includes(filter.dataset.filter)){
    libraryFilter=filter.dataset.filter;
    render();
    app.querySelector('[data-filter="'+libraryFilter+'"]')?.focus({preventScroll:true});
    return;
  }
  const b=event.target.closest('[data-action]');
  if(b&&!b.disabled){
    if(b.dataset.action==='listen-reply' || (wantsNarration() &&
      ['start','continue','enable','restart','manual-start','repeat','status','done','back','undo','fold-check'].includes(b.dataset.action)))player.unlock();
    handle(b.dataset.action).catch(err=>{console.error('Screen action failed:',err.name);setWarning(t().screenError);});
  }
});
document.addEventListener('input',event=>{
  if(event.target.id!=='lesson-title'||!editor)return;
  editor.title=event.target.value;dirty=true;
  const publish=document.querySelector('[data-action="publish"]');
  if(publish)publish.disabled=recIndex!==null;
});
document.addEventListener('change',async event=>{
  const index=event.target.dataset.videoGroup;
  if(index!==undefined){await chooseVideo(Number(index),event.target.files?.[0]);return;}
  const field=event.target.dataset.pref;
  if(field!=='spokenFeedback')return;
  if(event.target.value==='voice' && coachEnabled())player.unlock();
  await changeLearnerPreferences(field,event.target.value);
});
window.addEventListener('popstate',()=>route(location.hash.slice(1)||'home',false).catch(()=>setWarning(t().screenError)));
window.addEventListener('hashchange',()=>{if(screen!==location.hash.slice(1))route(location.hash.slice(1)||'home',false).catch(()=>setWarning(t().screenError));});
window.addEventListener('beforeunload',e=>{if(screen==='teacher'&&(dirty||recIndex!==null||composer?.pending)){e.preventDefault();e.returnValue='';}});
window.addEventListener('pagehide',()=>{closeLoom();pauseSession();clearRecording();composer?.reset();composer=null;db?.close();});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){
    if(screen==='practice'&&session){pauseSession();render();}
    dismissVideo();
    if(screen==='teacher'){if(rec)rec.stop();composer?.finishCapture();}
  }
});
let cloudAvailable=false, cloudChecking=true, cloudAccepted=false;
let coachRequest=null, coachPending=null, pinnedTranslation=null, detectedReply=null;
const coachStamp=()=>attempt && [attempt.id,attempt.revisionId,attempt.selected].join('/');
const coachEnabled=()=>cloudAvailable && cloudAccepted;
function coachView(){
  const key=coachStamp();
  const choice=settings.coachLanguage||'auto';
  const detected=detectedReply?.attempt===attempt?.id?detectedReply?.language:null;
  const source=String(lesson?.language||'').toLowerCase().split('-')[0];
  return {effectiveLanguage:choice==='auto'?(detected||(Object.hasOwn(phrases,source)?source:L())):choice,available:cloudAvailable,configured:cloudAvailable,loading:cloudChecking,enabled:coachEnabled(),
    replyLanguage:settings.coachLanguage||'auto',languages:coachLanguages,
    responseLanguage:latestReply?.language,
    canListenReply:canReplayReply(latestReply),
    replyBusy:busy||failedSave,
    translationLanguage:key && key===pinnedTranslation?.key?pinnedTranslation.language:'',
    translation:key && key===pinnedTranslation?.key?pinnedTranslation.text:''};
}
async function loadCoachAvailability(){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
    const res=await fetch('/api/learner/coach',{signal:controller.signal});
    if(res.ok)cloudAvailable=(await res.json()).available===true;
  }catch{cloudAvailable=false;}
  finally{
    clearTimeout(timer);cloudChecking=false;
    if(db && ['home','practice','settings'].includes(screen) && !storageIssue)render();
  }
}
function listenForLearner(){
  if(!coachEnabled()||manual||!session){voice.stop();return;}
  voice.listenForUtterance(packet=>{
    if(packet.tooLong){
      perform('clarify').catch(()=>setWarning(learnerText(learnerLocale()).serviceError));return;
    }
    runCoachTurn({audio:packet.audio}).catch(()=>setWarning(learnerText(learnerLocale()).serviceError));
  });
}
async function inspectFold(){
  if(screen!=='practice'||lesson.id!==dartRevision||!session||busy||failedSave)return;
  const locale=coachView().effectiveLanguage||learnerLocale(),epoch=generation,key=coachStamp();
  const active=new AbortController();coachRequest=active;coachPending=null;
  busy=true;voice.pause();player.stop();mode='paused';render();
  const valid=()=>currentOperation(active,epoch)&&coachStamp()===key;
  let received=false;
  try{
    const photo=await openFoldCheck({language:locale,configured:cloudAvailable,atCheckpoint:attempt.selected===2,signal:active.signal});
    if(!photo||!valid())return;
    received=true;setWarning('');
    const speech=photo.speechToken?{token:photo.speechToken}:null;
    const reply=setResponse(photo.reply,photo.language,speech);
    if(wantsNarration()&&speech)await playReply(reply,active,valid);
  }catch(error){
    if(valid())setWarning(received?speechWarning(error):learnerText(learnerLocale()).serviceError);
  }finally{
    if(finishOperation(active,epoch)){
      if(!manual)listenForLearner();
      document.querySelector(received?'#coach-reply-heading':'[data-action="fold-check"]')?.focus({preventScroll:true});
    }
  }
}
function coachContext(pending){
  return {...(lesson.id===dartRevision?{lessonId:dartRevision}:{}),title:String(lesson.title||'').slice(0,120),
    instruction:sourceInstruction(attempt.selected-1).slice(0,1600),
    selected:attempt.selected,total:attempt.total,confirmed:lastMarkedStep(attempt),lastPlayed:attempt.lastPlayed,
    awaitingConfirmation:pending==='done',awaitingUndo:pending==='undo'};
}
function stopCoachTurn(){
  coachRequest?.abort();coachRequest=null;coachPending=null;
}
function requestedLocale(text, fallback){
  const names={english:'en',hindi:'hi',tamil:'ta',telugu:'te',bengali:'bn',marathi:'mr',gujarati:'gu',kannada:'kn',malayalam:'ml',punjabi:'pa',urdu:'ur'};
  const match=/\b(?:in|into|to)\s+(english|hindi|tamil|telugu|bengali|marathi|gujarati|kannada|malayalam|punjabi|urdu)\b/i.exec(text);
  return match?names[match[1].toLowerCase()]:fallback;
}
async function runCoachTurn({audio=null,text='',kind=''}={}){
  text=String(text||'').trim().slice(0,500);
  if(!session || busy || failedSave || screen!=='practice' || !attempt || (!text&&!audio&&!kind) || (audio&&!coachEnabled()))return;
  if(text && lesson.id===dartRevision && isFoldRequest(text)){
    heard=text;
    if(coachView().replyLanguage==='auto')detectedReply={attempt:attempt.id,language:defaultReplyLanguage('auto',coachView().effectiveLanguage,text)};
    await inspectFold();return;
  }
  const epoch=generation,key=coachStamp(),active=new AbortController();
  const outstanding=coachPending?.key===key && Date.now()<coachPending.expires ? coachPending : null;
  const pending=outstanding?.action;
  coachRequest=active;coachPending=null;
  const valid=()=>currentOperation(active,epoch)&&key===coachStamp();
  const view=coachView(),index=attempt.selected-1;
  const inferred=kind||(isLearnerExample(text)?'explain':textIntent(text,{awaiting:Boolean(pending)}));
  let locale=defaultReplyLanguage(view.replyLanguage,view.effectiveLanguage,text);
  if(inferred==='translate')locale=requestedLocale(text,locale);
  busy=true;voice.pause();mode='connecting';warning='';
  if(text)heard=text;
  render();
  let nextAction=null;
  try{
    let result,fromCloud=coachEnabled();
    if(fromCloud){
      const turnText=kind==='translate'?'Translate the current instruction into '+(phrases[locale]?.label||locale)+'.'
        :kind==='explain'?'Explain how to do the current step in simple words.':text;
      if(!builtInLesson(lesson.id) && !sourceInstruction(index)){
        const step=await fetchCustomStep({language:locale,sourceLanguage:lesson.language,clip:lesson.groups[index]},active.signal);
        if(!valid())return;
        cacheInstruction(index,step.instruction);
      }
      try {
        result=await requestTurn({audio,text:turnText,context:coachContext(pending),replyLanguage:kind==='translate'?locale:view.replyLanguage,signal:active.signal});
      }catch(error){
        if(!valid())return;
        const copy=learnerText(learnerLocale());
        const wait=quotaMessage(error,learnerLocale(),copy.speechQuota);
        if(wait){
          if(outstanding)coachPending=outstanding;
          setWarning(wait);
          return;
        }
        manual=true;voice.stop();cloudAccepted=false;
        setWarning(copy.cloudOff);
        return;
      }
    }else{
      result=localCoachReply({text,intent:inferred,language:locale,context:coachContext(pending),pending,caption:lessonCaption(lesson,index,locale)});
    }
    if(!valid())return;
    heard=result.transcript||text;
    locale=result.language.toLowerCase().split('-')[0];
    if(!Object.hasOwn(phrases,locale))locale=view.effectiveLanguage;
    if(view.replyLanguage==='auto' && fromCloud)detectedReply={attempt:attempt.id,language:locale};
    const action=fromCloud?cloudAction(result.action,pending,result.confirmed===true,result.authorization):result.action;
    if(action==='inspect' && lesson.id===dartRevision){nextAction='inspect';return;}
    if(['done','next','undo','back','repeat','demonstration','pause'].includes(action)){
      if(action==='pause'){
        setResponse(result.reply||phrases[locale].stay,locale,result.speechToken?{token:result.speechToken}:null);
      }else if(action==='demonstration' && result.reply){
        setResponse(result.reply,locale,result.speechToken?{token:result.speechToken}:null);
      }
      nextAction=action;return;
    }
    if(action==='clarify' && !heard.trim() && outstanding)coachPending=outstanding;
    let kindToSpeak=null;
    if(action==='translate'){
      const target=requestedLocale(heard,locale);
      if(Object.hasOwn(phrases,target))locale=target;
      const curated=builtInLesson(lesson.id)?lessonCaption(lesson,index,locale):'';
      if(curated){result.reply=curated;kindToSpeak='instruction';}
      if(result.reply)pinnedTranslation={key,text:result.reply,language:locale};
    }else if(action==='status' || action==='checkUndo'&&!attempt.confirmed || action==='checkNext'&&attempt.complete){
      result.reply=statusReply(locale,lastMarkedStep(attempt),attempt.lastPlayed);kindToSpeak='status';
    }else if(action==='checkNext'||action==='checkUndo'){
      kindToSpeak=action==='checkNext'?'confirmDone':'confirmUndo';
      result.reply=noticeReply(locale,kindToSpeak);
      coachPending={key,action:action==='checkNext'?'done':'undo',expires:Date.now()+90000};
    }
    if(!result.reply){result.reply=noticeReply(locale,'clarify');kindToSpeak='clarify';}
    const speech=kindToSpeak?{fields:narrationFields(kindToSpeak,locale)}:result.speechToken?{token:result.speechToken}:null;
    const reply=setResponse(result.reply,locale,speech);
    if(wantsNarration() && speech)await playReply(reply,active,valid);
  }catch(error){
    if(valid())setWarning(speechWarning(error));
  }finally{
    if(finishOperation(active,epoch)){
      if(nextAction==='pause'){
        const speak=wantsNarration();
        pauseSession();render();
        if(speak)await listenToReply();
      }
      else if(nextAction==='inspect')await inspectFold();
      else if(nextAction==='demonstration')await watchDemonstration();
      else if(nextAction)await perform(nextAction,locale);
      else if(!manual)listenForLearner();
    }
  }
}
document.addEventListener('submit',event=>{
  if(event.target.matches('[data-studio-import]')){
    event.preventDefault();
    const values=new FormData(event.target);
    const url=String(values.get('url')||'').trim();
    const selectedLanguage=values.get('lessonLanguage');
    if(url)importTutorial(url,Object.hasOwn(phrases,selectedLanguage)?selectedLanguage:learnerLocale())
      .catch(()=>setWarning(t().screenError));
    return;
  }
  if(event.target.id!=='coach-form')return;
  event.preventDefault();
  const input=event.target.elements.namedItem('question');
  if(!busy&&session&&input?.value.trim()){
    if(wantsNarration())player.unlock();
    const text=input.value;input.value='';runCoachTurn({text});
  }
});
document.addEventListener('click',event=>{
  const b=event.target.closest('[data-coach-translate],[data-coach-explain]');
  if(b && !b.disabled){
    event.preventDefault();
    if(wantsNarration())player.unlock();
    runCoachTurn({kind:b.hasAttribute('data-coach-translate')?'translate':'explain'});
  }
});
async function changeLearnerPreferences(field,value){
  const consent=field==='coach-enabled';
  if(!consent && field!=='spokenFeedback' && value!=='auto'&&!Object.hasOwn(phrases,value))return;
  const running=session,previous=settings[field];
  const epoch=++generation;
  const wasVoice=running&&!manual;
  stopCoachTurn();player.stop();failedInstruction='';pinnedTranslation=null;
  if(wasVoice)voice.pause();
  busy=running;
  try{
    if(consent){
      cloudAccepted=cloudAvailable&&value;
      if(!cloudAccepted){
        voice.stop();manual=true;
        if(running)warning=learnerText(learnerLocale()).voiceConsentNeeded;
      }else{warning='';textSession=false;}
    }else{
      // Present the language immediately even if a consent click follows before IndexedDB resolves.
      settings={...settings,[field]:value};
      const updated=await db.setSettings({[field]:value});
      if(epoch!==generation)return;
      settings=updated;
      if(field==='spokenFeedback' && value==='voice')textSession=false;
    }
  }catch{
    if(!consent && settings[field]===value)settings={...settings,[field]:previous};
    if(epoch===generation)setWarning(t().storeError);
  }
  if(epoch!==generation)return;
  busy=false;mode=running?(manual?'waiting':'listening'):'paused';render();
  if(running && !consent && !attempt.complete){await perform('repeat');return;}
  if(running && !manual)listenForLearner();
}
document.addEventListener('change',async event=>{
  const el=event.target;
  if(el.id==='coach-enabled'){
    if(el.checked && cloudAvailable && settings.spokenFeedback!=='text')player.unlock();
    await changeLearnerPreferences(el.id,el.checked);
  }else if(el.id==='coach-language'){
    if(wantsNarration())player.unlock();
    await changeLearnerPreferences('coachLanguage',el.value);
  }
});

boot();
loadCoachAvailability();
