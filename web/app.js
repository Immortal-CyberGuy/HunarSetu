import {replyPreviewLabel} from './studio-workspace-copy.js';
import {studioDashboard,studioInstrument,studioLessons,studioPracticeHub,studioLessonOverview} from './hunarsetu-home.js';
import {modeCopy} from './studio-mode-copy.js';
import {lessonPath,studioRoute} from './studio-routes.js';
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
import {dartRevision,foldCheckCard,openFoldCheck} from './fold-camera.js';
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
let shelfBooks=[],selectedLearnerBookId='',libraryFilter='all';
let activePath='',activePracticeMode=null,viewVersion=0,startingMode=null;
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
  const navPage=screen==='lesson'?'lessons':screen;
  document.body.dataset.screen=navPage;
  document.body.dataset.view=screen;
  if(activePracticeMode)document.body.dataset.practiceMode=activePracticeMode;
  else delete document.body.dataset.practiceMode;
  document.title=({home:studioDestinations(code).home,lessons:studioDestinations(code).lessons,settings:learnerText(code).settings,teacher:studioText(L()).record,lesson:title(lesson),practice:activePracticeMode?title(lesson):studioDestinations(code).practice,help:learnerText(code).help}[screen] || t().home)+' · HunarSetu';
  const activeNav=navPage+'-'+code;
  if(nav.dataset.state!==activeNav){nav.innerHTML=navigation(code,navPage,false,learnerText(code));nav.dataset.state=activeNav;}
}
function warningBox(){return '<p id="warning" class="notice" '+(!warning?'hidden':'')+'>'+esc(warning)+'</p>';}
function keepFocus(html){
  const old=document.activeElement;
  const sameScreen=app.dataset.renderedScreen===activePath;
  if(!sameScreen)pendingFocus=null;
  const expanded=new Map(Array.from(app.querySelectorAll('details[data-keep-open]'), item=>[item.dataset.keepOpen,item.open]));
  const summaryKey=old?.closest('summary')?.parentElement?.dataset.keepOpen;
  const oldField=sameScreen?app.querySelector('#coach-question'):null;
  const draft=oldField ? {id:oldField.id,text:oldField.value,turn:oldField.form?.dataset.turn,focus:old===oldField,start:oldField.selectionStart,end:oldField.selectionEnd} : null;
  const prefId=sameScreen&&app.contains(old)&&['coach-language','coach-enabled','coach-playback'].includes(old?.id)?old.id:null;
  const bookId=old?.dataset?.bookId;
  const key=app.contains(old)?old?.getAttribute('data-action'):null;
  if(key&&sameScreen)pendingFocus={screen,key};
  if(old!==document.body&&!app.contains(old))pendingFocus=null;
  const focusedExhibit = old?.dataset?.exhibitKey;
  app.innerHTML=html;
  app.dataset.renderedScreen=activePath;
  for(const item of app.querySelectorAll('details[data-keep-open]')){
    const id=item.dataset.keepOpen;
    if(sameScreen&&expanded.has(id))item.open=expanded.get(id);
    if(sameScreen&&id===summaryKey)item.querySelector('summary')?.focus({preventScroll:true});
  }
  syncLoom(app,learnerLocale(),focusedExhibit);
  if(pendingFocus?.screen===screen){
    const target=Array.from(app.querySelectorAll('[data-action]')).find(b=>b.dataset.action===pendingFocus.key&&!b.disabled&&(!bookId||b.dataset.bookId===bookId));
    if(target){target.focus({preventScroll:true});pendingFocus=null;}
  }
  const nextField=draft && document.getElementById(draft.id);
  if(nextField && nextField.form?.dataset.turn===draft.turn) {
    nextField.value=draft.text;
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
  const feedback='<div class="settings audio-preference"><label>'+k.output+'<select id="coach-playback" data-pref="spokenFeedback"><option value="voice" '+(settings.spokenFeedback!=='text'?'selected':'')+'>'+esc(k.voiceOutput)+'</option><option value="text" '+(settings.spokenFeedback==='text'?'selected':'')+'>'+esc(k.textOutput)+'</option></select></label></div>';
  let preview='';
  if(standalone){
    const replyLocale=view.effectiveLanguage||language;
    const replyText=learnerText(replyLocale);
    preview='<aside class="voice-preview" aria-labelledby="preview-heading"><div class="voice-preview-title">'+icon('audio-lines')+
      '<h2 id="preview-heading">'+esc(replyPreviewLabel(language))+'</h2></div><div class="preview-turns" lang="'+esc(replyLocale)+'" dir="auto">'+
      '<p class="preview-learner">'+esc(replyText.where||t().where)+'</p><p class="preview-coach"><strong>HunarSetu</strong>'+
      esc(statusReply(replyLocale,attempt?lastMarkedStep(attempt):0,attempt?.lastPlayed))+'</p></div>'+
      '<a class="help-lessons" href="#lessons">'+esc(studioHomeCopy(language).browse)+'</a></aside>';
  }
  return '<section class="settings-panel learner-settings'+(standalone?' settings-workspace':'')+'" id="voice-settings" tabindex="-1" aria-labelledby="voice-heading"><div class="panel-heading">'+icon('settings-2')+
    '<'+tag+' id="voice-heading">'+k.settings+'</'+tag+'></div>'+
    coachPreferences(view,language,preview,feedback)+'</section>';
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
  return exhibitMarkup(variant,attempt?.selected||1,'practice-'+lesson.id,language,true);
}
function render(){
  chrome();
  if(storageIssue){
    keepFocus('<h1>HunarSetu</h1><section><p>'+esc(t().storageStart)+'</p><div class="actions">'+button('reload',t().reload)+(db?.recoverDamagedAttempt?button('recover-attempt',t().recover):'')+button('memory',t().sessionOnly,'primary')+'</div></section>');return;
  }
  if(screen==='teacher'){renderEditor();return;}
  if(screen==='practice'&&activePracticeMode){renderPractice();return;}
  const language=learnerLocale(), k=learnerText(language);
  if(screen==='settings'){keepFocus(warningBox()+voicePreferences(true));return;}
  if(screen==='help'){
    const intro='<header class="help-intro">'+heading(k.help,'')+'<a class="help-lessons" href="#lessons">'+icon('library')+esc(studioHomeCopy(language).browse)+'</a></header>';
    keepFocus(warningBox()+intro+learnerHelp(language));return;
  }
  const items=shelfBooks.map(book=>describeLesson(book,language)), selectedId=selectedLearnerBookId;
  const item=items.find(book=>book.id===selectedId);
  let content;
  if(screen==='lessons')content=studioLessons({language,items,selectedId,filter:libraryFilter});
  else if(screen==='lesson')content=studioLessonOverview({language,item,lesson,attempt,credit:currentCredit(),exhibit:''});
  else if(screen==='practice')content=studioPracticeHub({language,items,selectedId});
  else content=studioDashboard({language,items,selectedId,lesson,attempt});
  keepFocus(warningBox()+(temporary?'<p class="notice">'+esc(t().memory)+'</p>':'')+content);
}
function renderPractice(){
  const language=learnerLocale(), k=learnerText(language), c=t(), labels=modeCopy(language), a=attempt, view=coachView();
  const active=activePracticeMode;
  const voiceMode=active==='voice', liveMode=active==='live';
  const heading='<header class="practice-console"><div class="practice-title"><p class="practice-mode-name">'+esc(labels[active])+'</p><h1 dir="auto">'+esc(title(lesson))+'</h1>'+
    (a?.complete?'<p>'+esc(k.complete||c.complete)+'</p>':'')+'</div>'+button('exit-mode',labels.changeMode,'mode-back')+'</header>';
  const step=a?.selected||1, total=lesson.groups.length, clip=lesson.groups[step-1];
  const source=sourceInstruction(step-1), locale=view.effectiveLanguage||language;
  const caption=locale!==lesson.language?lessonCaption(lesson,step-1,locale):'';
  const translated=caption && caption!==source?caption:'';
  const stepHeading='<h2 id="instruction-heading" class="group-index">'+esc(k.step)+' '+step+' / '+total+' <span>· '+esc(languageLabel(lesson.language,language))+'</span></h2>';
  const instruction='<p class="call" dir="auto" lang="'+esc(lesson.language||'und')+'">'+esc(source||translated||k.missingTranscript)+'</p>';
  const exitToText=button('start-text-mode',labels.continueText,'ghost');
  const alerts=warningBox()+(temporary?'<p class="notice">'+esc(c.memory)+'</p>':'');
  if(liveMode){
    const answer=latestReply?.text?'<section class="coach-messages" aria-labelledby="coach-reply-heading"><h2 id="coach-reply-heading" tabindex="-1">'+esc(k.replyHeading)+'</h2><p id="response" dir="auto" lang="'+esc(latestReply.language||language)+'">'+esc(latestReply.text)+'</p></section>':'';
    keepFocus(heading+alerts+'<div class="practice-landing"><section class="practice-first-step">'+stepHeading+instruction+
      '<div class="actions practice-entry">'+button('setup-live-mode',labels.live,'primary')+'</div>'+answer+
      (session&&lesson.id===dartRevision&&step===2?foldCheckCard(language,busy||failedSave,true):'')+'</section><div class="practice-visual">'+practiceExhibit(language)+'</div></div>');return;
  }
  const preferences=voiceMode?voicePreferences():'<section class="learner-settings" aria-label="'+esc(k.settings)+'">'+coachPreferences(view,language,'','',true)+'</section>';
  const prefTitle=voiceMode?k.settings:k.assistantSettings;
  const settingsPanel='<details class="practice-preferences" id="practice-preferences" data-keep-open="practice-'+active+'-settings"'+(!view.enabled&&(voiceMode||view.available)?' open':'')+'><summary>'+
    icon('settings-2')+'<span>'+esc(prefTitle)+'</span></summary>'+preferences+'</details>';
  if(!a||!session){
    const start=voiceMode?button('start-voice-mode',k.startVoice,'primary'):button('start-text-mode',labels.text,'primary');
    keepFocus(heading+alerts+'<div class="practice-landing"><section class="practice-first-step">'+stepHeading+instruction+
      '<div class="actions practice-entry">'+start+(voiceMode&&warning?exitToText:'')+'</div>'+
      (a?'<p class="mode-checkpoint">'+esc(k.confirmed||c.confirmed)+' · <strong id="confirmed">'+esc(displayCount(lastMarkedStep(a)))+'</strong></p>':'')+'</section><div class="practice-visual">'+practiceExhibit(language)+'</div></div>'+settingsPanel+
      (failedSave?'<div class="actions">'+button('reload',c.reload)+(canContinueTemporarily?button('temporary-continue',c.sessionOnly):'')+'</div>':''));return;
  }
  const cmd=(name,label,cls='')=>button(name,label,cls,busy||failedSave?'disabled':'');
  const marked=new Set(completedSteps(a));
  const segments=Array.from({length:total},(_,i)=>'<i class="'+(marked.has(i+1)?'confirmed':i+1===step?'current':'')+'"></i>').join('');
  const status=voiceMode?'<span id="mode" class="mode" data-voice-state="'+voiceState()+'"><span class="voice-signal" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span data-mode-label>'+esc(k[mode]||c[mode]||mode)+'</span></span>':'';
  const tools='<div class="actions">'+cmd('back',k.back||c.back)+cmd('status',k.where||c.where)+cmd('undo',k.undo||c.undo)+'</div>';
  const speechRecovery=voiceMode&&manual?'<div class="actions">'+button('start-voice-mode',k.retryVoice)+exitToText+'</div>':'';
  const preferencesLink=voiceMode?'<a href="#voice-settings">'+esc(k.output)+'</a>':'';
  const replyView=voiceMode?view:{...view,canListenReply:false};
  keepFocus(heading+alerts+'<div class="learner-practice"><section class="call-panel learner-instruction" aria-labelledby="instruction-heading"><div class="call-top">'+stepHeading+status+'</div>'+instruction+
    '<div class="segments" aria-hidden="true">'+segments+'</div><div class="actions instruction-actions">'+
    (voiceMode?cmd('repeat',k.repeat||c.repeat):'')+cmd('done',k.done||c.done,'primary')+(clip?.video?button('watch-video',c.watchVideo,'',busy?'disabled':''):'')+preferencesLink+
    '</div>'+speechRecovery+currentCredit()+tutorialSourceMarkup(lesson,step-1,language)+'</section><div class="practice-visual">'+practiceExhibit(language)+'</div><div class="learning-session">'+
    coachConversation(replyView,language,a.id+'/'+step,busy||failedSave,heard,latestReply?.text||'',translated,view.translation?view.translationLanguage||'':translated?locale:'',suggestedQuestion(source,language),!voiceMode && latestReply?.step===step && latestReply.text===source && !heard)+
    '</div><aside class="learner-aside"><section class="progress-panel"><div class="panel-heading"><h2>'+esc(k.outro)+'</h2></div><div class="status-grid"><div class="tile"><span>'+esc(k.confirmed||c.confirmed)+'</span><strong id="confirmed">'+esc(displayCount(lastMarkedStep(a)))+'</strong></div>'+
    (voiceMode?'<div class="tile"><span>'+esc(k.played||c.played)+'</span><strong id="last-played">'+esc(displayCount(a.lastPlayed))+'</strong></div>':'')+'</div></section>'+
    '<section class="controls-panel learner-controls"><div class="panel-heading"><h2>'+esc(k.tools)+'</h2></div>'+tools+'<div class="actions spacer">'+(voiceMode?button('pause',k.stop||c.stop):'')+button('restart',k.restart||c.restart)+'</div></section></aside></div>'+settingsPanel);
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
  keepFocus('<header class="recorder-intro">'+heading(esc(studioText(L()).recordTitle),'')+'<img src="/assets/studio/hunarsetu-instrument.webp" width="720" height="480" alt=""></header>'+warningBox()+'<div id="take-mount"></div>'+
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
  document.querySelector('.hunarsetu-source-dialog')?.close();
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
async function refresh(version=viewVersion,bookId){
  const shelf=await db.learnerShelf([sampleLesson,hindiLesson,paperDartLesson]);
  const state=await db.load(bookId);if(version!==viewVersion)return;
  lesson=state.lesson;attempt=state.attempt;settings=state.settings;
  shelfBooks=shelf.books;selectedLearnerBookId=state.bookId;
}
async function boot(memory=false){
  try{
    db=memory?makeMemoryStore(sampleLesson,null,paperDartLesson):await openStore(sampleLesson,paperDartLesson);temporary=memory;storageIssue=false;await refresh();
    const address=new URL(location.href);
    const catalogCourse=new Map([['hi-plain-weave',hindiLesson.id],['knot-practice',sampleLesson.id],['paper-dart',paperDartLesson.id]]).get(address.searchParams.get('course'));
    if(catalogCourse){
      const chosen=shelfBooks.find(book=>book.revisionId===catalogCourse);
      if(chosen && address.hash==='#teacher' && chosen.id!==selectedLearnerBookId){
        await db.selectLearnerBook(chosen.id);await refresh();
      }
      if(chosen && (!address.hash||address.hash==='#practice'||address.hash==='#home'))address.hash=lessonPath(chosen.id);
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
  if(out.attempt!==prev){
    const saved=await db.saveAttempt(prev,out.attempt);
    if(attempt===prev)attempt=saved;
  }
  return out;
}
let canContinueTemporarily = false;

function fault(err){
  canContinueTemporarily = Boolean(attempt && !temporary && err.name !== 'ConflictError');
  pauseSession();failedSave=true;
  setWarning(err.name==='ConflictError'?t().otherTab:t().storeError);
  render();
}
function wantsNarration(){return activePracticeMode==='voice' && coachEnabled() && !textSession && settings.spokenFeedback!=='text';}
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
  return Boolean(activePracticeMode==='voice' && reply && (!reply.step || session) && (reply.clip || (coachEnabled() && reply.speech)));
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
  if(!builtInLesson(lesson.id) && coachEnabled() && (original||activePracticeMode==='voice') && (spoken||!text)){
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
async function beginAttempt(epoch,fresh=false){
  if(!await writer()){if(epoch===generation)setWarning(t().otherTab);return false;}
  if(epoch!==generation){lockRelease?.();lockRelease=null;return false;}
  try{
    await db.selectLearnerBook(selectedLearnerBookId);
    if(epoch!==generation)return false;
    const state=await db.load();
    if(epoch!==generation)return false;
    if(state.lesson.id!==lesson.id || state.bookId!==selectedLearnerBookId){
      const error=new Error('Lesson changed');error.name='ConflictError';throw error;
    }
    attempt=state.attempt;
    const isNew=fresh||!attempt;
    if(isNew){
      const next=await db.createAttempt(attempt);
      if(epoch!==generation)return false;
      lesson=next.lesson;attempt=next.attempt;
    }
    session=true;busy=false;failedSave=false;
    return isNew?'start':attempt.pending!=null?'start':'resume';
  }catch(error){if(epoch===generation)fault(error);return false;}
}

async function startTextPractice(fresh=false){
  pauseSession();
  const epoch=generation; manual=true;textSession=true;busy=true;render();
  const instruction=await beginAttempt(epoch,fresh);
  if(!instruction){if(epoch===generation){busy=false;render();}return;}
  await perform(instruction);
}

async function startVoicePractice(fresh=false){
  pauseSession();
  const epoch=generation, k=learnerText(learnerLocale());
  busy=true;render();
  try{
    if(!cloudAvailable)await loadCoachAvailability();
    if(epoch!==generation)return;
    if(!cloudAvailable){setWarning(k.cloudOff);return;}
    if(!coachEnabled()){
      const accepted=await ask(k.startVoice,k.consent,k.startVoice,()=>{if(settings.spokenFeedback!=='text')player.unlock();});
      if(!accepted||epoch!==generation||document.hidden)return;
      cloudAccepted=true;
    }
    try{await voice.enable();}
    catch{if(epoch===generation){voice.stop();setWarning(k.micError);}return;}
    if(epoch!==generation)return;
    const instruction=await beginAttempt(epoch,fresh);
    if(!instruction){if(epoch===generation)voice.stop();return;}
    manual=false;textSession=false;
    await perform(instruction);
  }finally{if(epoch===generation&&!session){busy=false;render();}}
}

async function enterMode(chosen,fresh=false){
  if(!selectedLearnerBookId||lockPending)return;
  const target=lessonPath(selectedLearnerBookId,chosen);
  if(startingMode?.target===target)return;
  if(fresh&&attempt&&!await ask(t().restartQ,t().restartM))return;
  const ticket={target};startingMode=ticket;
  try{
    if(target!==activePath)await route(target);
    if(activePath!==target||document.hidden)return;
    warning='';latestReply=null;heard='';
    if(chosen==='text')await startTextPractice(fresh);
    else if(chosen==='voice')await startVoicePractice(fresh);
    else if(chosen==='live')await startStudioLive();
  }finally{if(startingMode===ticket)startingMode=null;}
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
function leaveMode(){
  const overview=lessonPath(selectedLearnerBookId);
  if(history.state?.returnTo===overview){history.back();return;}
  return route(overview,'replace');
}
async function route(path,push=true,force=false){
  let next=studioRoute(path);
  if(next.bookId&&!shelfBooks.some(book=>book.id===next.bookId))next=studioRoute('lessons');
  if(!force&&next.path===activePath)return;
  if(!force&&screen==='teacher'&&(dirty||recIndex!==null||composer?.pending)){
    if(editingClose)return;
    editingClose=true;const leave=await ask(t().discardQ,t().discardM);editingClose=false;
    if(!leave){history.replaceState(null,'','#teacher');return;}
  }
  if(push&&screen==='lessons')history.replaceState({libraryFilter,scrollY:window.scrollY,bookId:document.activeElement?.dataset.bookId},'');
  const restore=!push?history.state:null;
  if(screen==='teacher'){clearRecording();composer?.reset();composer=null;}
  const version=++viewVersion, previousPath=activePath;
  const switchingModes=Boolean(activePracticeMode && next.mode && selectedLearnerBookId===next.bookId);
  const returnTo=next.mode && (previousPath===lessonPath(next.bookId)?previousPath:switchingModes?history.state?.returnTo:null);
  if(startingMode?.target!==next.path)startingMode=null;
  if(dialog.open)dialog.close('cancel');
  pauseSession();dirty=false;warning='';latestReply=null;heard='';failedSave=false;
  screen=next.screen;activePath=next.path;activePracticeMode=next.mode||null;
  if(location.hash!=='#'+next.path&&(push||location.hash)){
    const method=push===true&&!switchingModes?'pushState':'replaceState';
    history[method](returnTo?{returnTo}:null,'','#'+next.path);
  }
  try{
    // Looking at another lesson must not switch the writer in a different tab.
    await refresh(version,next.bookId);
    if(version!==viewVersion)return;
    if(next.screen==='lessons'&&restore?.libraryFilter)libraryFilter=restore.libraryFilter;
    if(next.screen==='teacher')await openEditor();else render();
    if(version!==viewVersion)return;
    if(next.screen==='lessons'&&restore){
      const link=Array.from(app.querySelectorAll('a[data-book-id]')).find(el=>el.dataset.bookId===restore.bookId);
      (link||app).focus({preventScroll:true});window.scrollTo(0,Number(restore.scrollY)||0);
    }else{
      const heading=app.querySelector('h1');
      if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
      window.scrollTo(0,0);
    }
  }catch(error){if(version===viewVersion){warning=t().screenError;render();}}
}
async function importTutorial(){
  const origin=screen;
  if(studioDialog||!['home','lessons'].includes(origin)||openingLive)return;
  const active=new AbortController();
  studioDialog=active;
  let result;
  try{
    result=await openTutorialImporter({
      database:db,language:learnerLocale(),signal:active.signal,
      onLesson:async()=>{
        if(active.signal.aborted||screen!==origin)return;
        await refresh();
        if(!active.signal.aborted&&screen===origin)render();
      }
    });
  }finally{if(studioDialog===active)studioDialog=null;}
  if(active.signal.aborted||screen!==origin)return;
  if(!result && !app.contains(document.activeElement))app.querySelector('[data-action="open-import"]')?.focus({preventScroll:true});
  if(result?.destination==='overview')await route(lessonPath(result.bookId||selectedLearnerBookId));
  if(result?.destination==='library'){
    libraryFilter='all';
    if(screen!=='lessons')await route('lessons');else render();
    const card=Array.from(app.querySelectorAll('a[data-book-id]'))
      .find(element=>element.dataset.bookId===selectedLearnerBookId);
    card?.focus({preventScroll:true});
    card?.scrollIntoView({block:'center'});
  }
}

function sourceMoment(active){
  const evidence=tutorialSourceMarkup(lesson,attempt.selected-1,learnerLocale());
  if(!evidence||document.querySelector('.hunarsetu-source-dialog'))return false;
  const panel=document.createElement('dialog');
  panel.className='hunarsetu-source-dialog';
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
  if(openingLive||studioDialog||busy||activePracticeMode!=='live')return;
  openingLive=true;
  pauseSession();
  const active=new AbortController(), epoch=generation;
  studioDialog=active;manual=true;textSession=true;render();
  const current=()=>!active.signal.aborted&&generation===epoch&&activePracticeMode==='live';
  const getContext=()=>({
    lessonId:lesson.id,title:title(lesson),selected:attempt?.selected||1,confirmed:attempt?.confirmed||0,
    lastConfirmedStep:attempt?lastMarkedStep(attempt)||null:null,lastPlayedStep:attempt?.lastPlayed||null,
    language:learnerLocale(),replyLanguage:coachView().replyLanguage,lessonLanguage:lesson.language,
    steps:lesson.groups.map((group,i)=>sourceInstruction(i)||lessonCaption(lesson,i,learnerLocale())||''),
    sources:lesson.groups.map(group=>group.sourceEvidence?{evidence:group.sourceEvidence.text||'',visualCue:group.sourceEvidence.visualCue||'',start:group.sourceEvidence.start??null}:null)
  });
  const start=async()=>{
    if(!current())return false;
    if(session)return true;
    const move=await beginAttempt(epoch);
    if(!move||!current())return false;
    // Live owns instruction output. Record the visible step without starting regular narration or listening.
    const result=await apply(move);
    if(current()&&result.play)await apply('presented',result.play);
    return current();
  };
  let destination;
  try{
    destination=await openLiveCoach({
      getContext,onStart:start,allowFoldCheck:lesson.id===dartRevision,signal:active.signal,
      onCommand:async(action,expectedStep)=>{
        if(!current()||!session||busy||failedSave||expectedStep!==attempt.selected)return false;
        if(action==='source')return sourceMoment(active);
        if(!['done','next','back','repeat'].includes(action))return false;
        if(action==='next'&&expectedStep===attempt.total||action==='back'&&expectedStep===1)return false;
        if(action==='done'&&completedSteps(attempt).includes(expectedStep))return false;
        const before=attempt.confirmed;
        busy=true;
        try{
          const result=await apply(action);
          if(current()&&result.play)await apply('presented',result.play);
          return current()&&(action!=='done'||attempt.confirmed===before+1);
        }catch(error){if(current())fault(error);return false;}
        finally{if(current()){busy=false;render();}}
      },
      onReplyLanguage:async code=>{
        if(!current()||(code!=='auto'&&!Object.hasOwn(phrases,code)))return;
        settings=await db.setSettings({coachLanguage:code});if(current())render();
      },
      onReply:(text,language)=>{if(current()&&text?.trim())setResponse(text,language||learnerLocale());},
      onReplyAudio:(clip,text)=>{if(current()&&latestReply?.text===text)latestReply.clip=clip;}
    });
  }finally{
    if(studioDialog===active)studioDialog=null;
    openingLive=false;
    if(!current()){active.abort();return;}
    active.abort();
  }
  if(destination==='photo'&&lesson.id===dartRevision&&attempt?.selected===2){
    if(!session && !await beginAttempt(epoch))return;
    await inspectFold();return;
  }
  if(destination==='text'){
    await route(lessonPath(selectedLearnerBookId,'text'));
    if(activePracticeMode==='text')await startTextPractice();
  }else await leaveMode();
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
    case 'start-text-mode': await enterMode('text');break;
    case 'start-voice-mode': await enterMode('voice');break;
    case 'setup-live-mode': await enterMode('live');break;
    case 'exit-mode': if(selectedLearnerBookId)await leaveMode();break;
    case 'open-import': await importTutorial();break;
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
        const fallbackMode=activePracticeMode||'text';
        await refresh();
        await route(lessonPath(selectedLearnerBookId,fallbackMode),'replace',true);
        await enterMode(fallbackMode);
      }
      break;
    case 'reload': location.reload();break;
    case 'restart': if(activePracticeMode==='text'||activePracticeMode==='voice')await enterMode(activePracticeMode,true);break;
    case 'read-step':
      if(!session||busy||failedInstruction!==coachStamp())break;
      voice.stop();manual=true;textSession=true;warning='';
      await perform('repeat');break;
    case 'home':case 'lessons':case 'practice':case 'settings':case 'teacher':case 'help': await route(action);break;
    case 'repeat':case 'status':case 'done':case 'back':case 'undo': await perform(action);break;
    case 'enable': if(activePracticeMode==='voice')await enterMode('voice');break;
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
window.addEventListener('hunarsetu:command-guide-open',()=>{
  if(session){pauseSession();render();}
  if(rec)rec.stop();
  composer?.finishCapture();
});
document.addEventListener('click',event=>{
  if(event.target.closest('a') && (event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey))return;
  if(event.target.closest('.skip')){event.preventDefault();app.focus();return;}
  const example=event.target.closest('[data-coach-example]');
  if(example && !example.disabled){
    const form=document.getElementById('coach-form'), field=form?.elements.namedItem('question');
    if(field && !field.disabled){field.value=example.dataset.coachExample;form.requestSubmit();}
    return;
  }
  if(event.target.closest('a[href="#voice-settings"]')){
    event.preventDefault();const panel=document.querySelector('#voice-settings');
    if(panel){
      const disclosure=panel.closest('details');
      if(disclosure)disclosure.open=true;
      panel.focus({preventScroll:true});panel.scrollIntoView({block:'center'});
    }
    else route('settings').catch(()=>setWarning(t().screenError));
    return;
  }
  const internal=event.target.closest('a[href^="#"]');
  if(internal){event.preventDefault();route(internal.getAttribute('href').slice(1)).catch(()=>setWarning(t().screenError));return;}
  const filter=event.target.closest('[data-action="filter-lessons"]');
  if(filter && screen==='lessons' && ['all','saved','progress'].includes(filter.dataset.filter)){
    libraryFilter=filter.dataset.filter;
    render();
    app.querySelector('[data-filter="'+libraryFilter+'"]')?.focus({preventScroll:true});
    return;
  }
  const b=event.target.closest('[data-action]');
  if(b&&!b.disabled){
    if((activePracticeMode==='voice'&&b.dataset.action==='listen-reply') || (coachEnabled()&&b.dataset.action==='start-voice-mode'&&settings.spokenFeedback!=='text') || (wantsNarration() &&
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
  if(activePracticeMode==='voice'&&event.target.value==='voice'&&coachEnabled())player.unlock();
  await changeLearnerPreferences(field,event.target.value);
});
window.addEventListener('popstate',()=>route(location.hash.slice(1)||'home',false).catch(()=>setWarning(t().screenError)));
window.addEventListener('hashchange',()=>{if(activePath!==location.hash.slice(1))route(location.hash.slice(1)||'home',false).catch(()=>setWarning(t().screenError));});
window.addEventListener('beforeunload',e=>{if(screen==='teacher'&&(dirty||recIndex!==null||composer?.pending)){e.preventDefault();e.returnValue='';}});
window.addEventListener('pagehide',()=>{closeLoom();pauseSession();clearRecording();composer?.reset();composer=null;db?.close();});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){
    if(screen==='practice'&&(session||busy||studioDialog)){pauseSession();render();}
    dismissVideo();
    if(screen==='teacher'){if(rec)rec.stop();composer?.finishCapture();}
  }
});
let cloudAvailable=false, cloudChecking=true, cloudAccepted=false, writtenAccepted=null;
let coachRequest=null, coachPending=null, pinnedTranslation=null, detectedReply=null;
const coachStamp=()=>attempt && [attempt.id,attempt.revisionId,attempt.selected].join('/');
const coachEnabled=()=>cloudAvailable && (activePracticeMode==='text'?(writtenAccepted??cloudAccepted):cloudAccepted);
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
  if(activePracticeMode!=='voice'||!coachEnabled()||manual||!session){voice.stop();return;}
  voice.listenForUtterance(packet=>{
    if(packet.tooLong){
      perform('clarify').catch(()=>setWarning(learnerText(learnerLocale()).serviceError));return;
    }
    runCoachTurn({audio:packet.audio}).catch(()=>setWarning(learnerText(learnerLocale()).serviceError));
  });
}
async function inspectFold(){
  if(screen!=='practice'||activePracticeMode!=='live'||lesson.id!==dartRevision||attempt?.selected!==2||!session||busy||failedSave)return;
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
  if(!session || activePracticeMode==='live' || busy || failedSave || screen!=='practice' || !attempt || (!text&&!audio&&!kind) || (audio&&!coachEnabled()))return;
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
      if(activePracticeMode==='voice' && !builtInLesson(lesson.id) && !sourceInstruction(index)){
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
        manual=true;voice.stop();
        if(activePracticeMode==='text')writtenAccepted=false;else cloudAccepted=false;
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
      else if(nextAction==='demonstration')await watchDemonstration();
      else if(nextAction)await perform(nextAction,locale);
      else if(!manual)listenForLearner();
    }
  }
}
document.addEventListener('submit',event=>{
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
    if(consent&&activePracticeMode==='text'){
      writtenAccepted=cloudAvailable&&value;
      warning='';
    }else if(consent){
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
    if(activePracticeMode==='voice'&&el.checked && cloudAvailable && settings.spokenFeedback!=='text')player.unlock();
    await changeLearnerPreferences(el.id,el.checked);
  }else if(el.id==='coach-language'){
    if(wantsNarration())player.unlock();
    await changeLearnerPreferences('coachLanguage',el.value);
  }
});

boot();
loadCoachAvailability();
