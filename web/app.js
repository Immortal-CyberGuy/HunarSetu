import {closeLoom,heading,icon,navigation,studioText,toggleLoom} from './studio-view.js';
import {coachConversation,coachPreferences,languageLabel,learnerHelp,learnerText,libraryView,sourceCredit,suggestedQuestion,isLearnerExample} from './learner-view.js';
import {LessonComposer} from './take-composer.js';
import {openStore,makeMemoryStore} from './store.js';
import {transition,parseCommand} from './core.js';
import {Playback,VoiceInput,microphoneRecorder} from './audio.js';
import {secondTranscript,repairedCommand} from './speech-repair.js';
import {coachLanguages,defaultReplyLanguage,textIntent,requestTurn,matchingVoice,sayLocally,cancelCoachSpeech,cloudAction,localCoachReply,statusReply} from './learner-coach.js';
import {phrases} from './learner-phrases.js';
import {fetchNarration} from './learner-narration.js';
import {sampleLesson,strings} from './copy.js';
import {describeLesson,hindiLesson,lessonAttribution,lessonAudio,lessonCaption} from './learner-lessons.js';
import {showVideo,dismissVideo,checkUploadedVideo} from './lesson-video.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const dialog = document.querySelector('#decision');
let speechCheck=null;
const player = new Playback();
const voice = new VoiceInput({onFinal:voiceCommand,onMode:setMode,onProblem:voiceProblem});
const esc = val => String(val ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const actionIcons={start:'play',continue:'play','manual-start':'keyboard',repeat:'repeat-2',done:'check',undo:'rotate-ccw',pause:'pause',status:'headphones',enable:'mic','watch-video':'video',publish:'check',teacher:'mic'};
const button = (action,label,cls='',extra='') => '<button type="button" class="'+cls+'" data-action="'+esc(action)+'" '+extra+'>'+(actionIcons[action]?icon(actionIcons[action]):'')+esc(label)+'</button>';
let shelfBooks=[],selectedLearnerBookId='';
let db,lesson=sampleLesson,attempt=null,settings={},screen='home',temporary=false,storageIssue=false;
let editor=null,rec=null,take=null,recIndex=null,recTime=0,recTick=null,dirty=false,recProm=null,recGeneration=0;
let session=false,manual=false,busy=false,mode='paused',warning='',response='',heard='',unclear=0,generation=0;
let lockRelease=null,editingClose=false,failedSave=false,editorLoading=false,lockPending=false;
let pendingFocus=null,recKind='audio',composer=null;
let nextQuestion=null;
function L(){return settings.replyLanguage==='hi'?'hi':'en';}
function lang(){
  if(['en','hi'].includes(settings.commandLanguage))return settings.commandLanguage;
  const preferred=(navigator.languages || [navigator.language]).map(value=>value.toLowerCase().split('-')[0]);
  return preferred.find(value=>value==='hi'||value==='en') || 'en';
}
function t(){return strings[L()];}
function title(lesson){return describeLesson({title:lesson.title,revisionId:lesson.id},screen==='teacher'?L():learnerLocale()).title;}
function displayCount(count){return count || learnerText(learnerLocale()).none || t().none;}
function setMode(next){ mode=next; statusElements(); }
function announce(msg){document.querySelector('#notices').textContent=msg;}
function setWarning(msg=''){warning=msg;statusElements();if(msg)announce(msg);}
function setResponse(msg='',spoken=false){response=msg;statusElements();if(msg&&(!spoken||settings.spokenFeedback==='text'))announce(msg);}
function statusElements(){
  const m=document.querySelector('#mode'); if(m)m.textContent=learnerText(learnerLocale())[mode]||t()[mode]||mode;
  const a=document.querySelector('#response'); if(a)a.textContent=response;
  const b=document.querySelector('#warning'); if(b){b.hidden=!warning;b.textContent=warning;}
  const h=document.querySelector('#heard'); if(h)h.textContent=heard?learnerText(learnerLocale()).question+' · '+heard:'';
}
function chrome(){
  const code=screen==='teacher'?L():learnerLocale();
  if(document.documentElement.lang!==code)document.documentElement.lang=code;
  document.documentElement.dir=code==='ur'?'rtl':'ltr';
  document.body.dataset.screen=screen;
  document.title=({home:learnerText(code).home,teacher:studioText(L()).record,practice:title(lesson),help:learnerText(code).help}[screen] || t().home)+' · Talim Saathi';
  const activeNav=screen+'-'+code;
  if(nav.dataset.state!==activeNav){nav.innerHTML=navigation(L(),screen,false,learnerText(code));nav.dataset.state=activeNav;}
}
function warningBox(){return '<p id="warning" class="notice" '+(!warning?'hidden':'')+'>'+esc(warning)+'</p>';}
function keepFocus(html){
  const old=document.activeElement;
  const oldField=app.querySelector('#coach-question');
  const question=oldField ? {text:oldField.value,turn:oldField.form.dataset.turn,focus:old===oldField,start:oldField.selectionStart,end:oldField.selectionEnd} : null;
  const prefId=app.contains(old)&&['coach-language','coach-enabled','commandLanguage','replyLanguage'].includes(old?.id)?old.id:null;
  const bookId=old?.dataset?.bookId;
  const key=app.contains(old)?old?.getAttribute('data-action'):null;
  if(key)pendingFocus={screen,key};
  if(old!==document.body&&!app.contains(old))pendingFocus=null;
  closeLoom();
  app.innerHTML=html;
  if(pendingFocus?.screen===screen){
    const target=Array.from(app.querySelectorAll('[data-action]')).find(b=>b.dataset.action===pendingFocus.key&&!b.disabled&&(!bookId||b.dataset.bookId===bookId));
    if(target){target.focus({preventScroll:true});pendingFocus=null;}
  }
  const nextField=app.querySelector('#coach-question');
  if(question && nextField?.form?.dataset.turn===question.turn) {
    nextField.value=question.text;
    if(question.focus&&!nextField.disabled){nextField.focus({preventScroll:true});nextField.setSelectionRange(question.start,question.end);}
  }
  if(prefId)document.getElementById(prefId)?.focus({preventScroll:true});
}
function opts(type,value,label){
  const choices=[['en','English'],['hi','हिन्दी']];
  return '<label>'+esc(label||(type==='replyLanguage'?t().reply:t().commands))+'<select id="'+type+'" data-pref="'+type+'">'+choices.map(([v,n])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
}
function learnerLocale(){
  const reply=coachView().replyLanguage;
  return reply && reply!=='auto' ? reply : L();
}
function currentCredit(){
  return sourceCredit(lessonAttribution(lesson),learnerLocale());
}
function voicePreferences(){
  const view=coachView(), language=learnerLocale(), k=learnerText(language), c=t();
  return '<section class="settings-panel learner-settings" id="voice-settings" tabindex="-1" aria-labelledby="voice-heading"><div class="panel-heading">'+icon('settings-2')+'<h2 id="voice-heading">'+k.settings+'</h2></div>'+
    coachPreferences(view,language)+'<details open><summary>'+k.prefs+'</summary><div class="settings">'+
    opts('replyLanguage',L(),k.display)+opts('commandLanguage',lang(),k.listening)+'<label>'+k.output+'<select data-pref="spokenFeedback"><option value="voice" '+(settings.spokenFeedback!=='text'?'selected':'')+'>'+esc(c.voiceReplies)+'</option><option value="text" '+(settings.spokenFeedback==='text'?'selected':'')+'>'+esc(c.readerReplies)+'</option></select></label></div></details></section>';
}
function render(){
  chrome();
  if(storageIssue){
    keepFocus('<h1>Talim Saathi</h1><section><p>'+esc(t().storageStart)+'</p><div class="actions">'+button('reload',t().reload)+(db?.recoverDamagedAttempt?button('recover-attempt',t().recover):'')+button('memory',t().sessionOnly,'primary')+'</div></section>');return;
  }
  if(screen==='teacher'){renderEditor();return;}
  if(screen==='practice'){renderPractice();return;}
  const language=learnerLocale(), k=learnerText(language),c=t();
  if(screen==='help'){
    keepFocus(heading(k.help,'')+learnerHelp(language)+'<div class="actions spacer">'+button('home',k.home)+'</div>');return;
  }
  const u=studioText(L());
  const items=shelfBooks.length?shelfBooks.map(book=>describeLesson(book,language)):[{id:lesson.id,title:title(lesson),language:lesson.language,groups:lesson.groups.length}];
  const chosen=selectedLearnerBookId||lesson.id;
  const current=items.find(item=>item.id===chosen);
  const name=current?.title||title(lesson);
  const progress=attempt?'<span>'+icon('circle-check')+esc(attempt.confirmed)+' / '+esc(attempt.total)+'</span>':'';
  const startLabel=attempt?(attempt.complete?k.review||c.review:k.resume||c.resume):k.startVoice;
  keepFocus(heading(k.home,'')+warningBox()+(temporary?'<p class="notice">'+esc(c.memory)+'</p>':'')+
    '<section class="lesson-hero learning-hero" aria-labelledby="lesson-name"><div class="hero-copy"><div class="hero-label"><i aria-hidden="true"></i>'+k.selected+'</div>'+
    '<h2 id="lesson-name" dir="auto">'+esc(name)+'</h2><p class="hero-hint">'+k.begin+'</p>'+
    '<div class="lesson-meta"><span>'+icon('layers')+lesson.groups.length+' '+k.steps+'</span><span>'+icon('headphones')+esc(languageLabel(lesson.language,language))+'</span>'+progress+'</div>'+
    '<div class="actions hero-actions">'+button('start',startLabel,'primary')+button('manual-start',k.manual,'ghost')+(attempt?button('restart',k.restart||c.restart,'ghost'):'')+'</div>'+currentCredit()+'</div>'+
    '<div class="hero-art"><div data-loom-stage><img fetchpriority="high" src="/assets/studio/loom-hero.webp" width="1000" height="690" alt="'+u.model+'"></div>'+
    '<div class="art-controls"><span role="status" class="art-status"></span><button type="button" data-loom-toggle aria-pressed="false">'+icon('box')+'<span>'+u.explore+'</span></button></div></div></section>'+
    libraryView(items,chosen,language)+voicePreferences());
}
function renderPractice(){
  const language=learnerLocale(), k=learnerText(language),c=t(),a=attempt,view=coachView();
  if(!a){keepFocus(heading(k.home,'')+warningBox()+button('start',k.startVoice,'primary'));return;}
  const clip=lesson.groups[a.selected-1], locale=view.effectiveLanguage||(view.replyLanguage==='auto'?L():view.replyLanguage);
  const offline=locale!==lesson.language?lessonCaption(lesson,a.selected-1,locale):'';
  const translated=offline && offline!==clip?.transcript?offline:'';
  const cmd=(name,label,cls='')=>button(name,label,cls,(!session||busy||failedSave)?'disabled':'');
  const segments=Array.from({length:a.total},(_,i)=>'<i class="'+(i<a.confirmed?'confirmed':i+1===a.selected?'current':'')+'"></i>').join('');
  keepFocus(heading(esc(title(lesson)),a.complete?esc(k.complete||c.complete):'')+
    warningBox()+(temporary?'<p class="notice">'+esc(c.memory)+'</p>':'')+
    '<div class="learner-practice"><div class="learning-session"><section class="call-panel learner-instruction" aria-labelledby="instruction-heading"><div class="call-top"><h2 id="instruction-heading" class="hero-label"><i aria-hidden="true"></i>'+k.original+'</h2><span id="mode" class="mode">'+esc(k[mode]||c[mode]||mode)+'</span></div>'+
    '<p class="group-index">'+k.step+' '+a.selected+' / '+a.total+' · '+esc(languageLabel(lesson.language,language))+'</p><p class="call" dir="auto" lang="'+esc(lesson.language||'und')+'">'+esc(clip?.transcript||c.customTranscript)+'</p>'+
    '<div class="segments" aria-hidden="true">'+segments+'</div><div class="actions instruction-actions"><button type="button" data-coach-original-now hidden>'+k.originalNow+'</button>'+cmd('repeat',k.repeat||c.repeat)+cmd('done',k.done||c.done,'primary')+(clip?.video?button('watch-video',c.watchVideo,'',busy?'disabled':''):'')+'</div>'+currentCredit()+'</section>'+
    coachConversation(view,language,a.id+'/'+a.selected,!session||busy||failedSave,heard,response,translated,view.translation?view.translationLanguage||'':translated?locale:'',suggestedQuestion(clip?.transcript||'',language))+'</div>'+
    '<aside class="learner-aside"><section class="progress-panel"><div class="panel-heading">'+icon('layers')+'<h2>'+k.outro+'</h2></div><div class="status-grid"><div class="tile"><span>'+esc(k.confirmed||c.confirmed)+'</span><strong id="confirmed">'+esc(displayCount(a.confirmed))+'</strong></div><div class="tile"><span>'+esc(k.played||c.played)+'</span><strong id="last-played">'+esc(displayCount(a.lastPlayed))+'</strong></div></div></section>'+
    '<section class="controls-panel learner-controls"><div class="panel-heading">'+icon('audio-lines')+'<h2>'+k.tools+'</h2></div><div class="actions">'+cmd('back',k.back||c.back)+cmd('status',k.where||c.where)+cmd('undo',k.undo||c.undo)+'</div>'+
    '<div class="actions spacer">'+(session?button('pause',k.stop||c.stop):button('continue',k.resume||c.resume,'primary'))+(session&&manual?button('enable',k.enableMic):'')+(failedSave?button('reload',c.reload)+(canContinueTemporarily?button('temporary-continue',c.sessionOnly):''):'')+(a.complete?button('restart',k.restart||c.restart):'')+'</div></section></aside></div>'+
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
  keepFocus(heading(esc(c.lessonEditor),'')+warningBox()+'<div id="take-mount"></div>'+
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
async function ask(title,msg){
  if(dialog.open)return false;
  document.querySelector('#dialog-title').textContent=title;
  document.querySelector('#dialog-message').textContent=msg;
  document.querySelector('#dialog-cancel').textContent=t().cancel;
  document.querySelector('#dialog-yes').textContent=t().yes;
  dialog.returnValue='cancel';dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='yes'),{once:true}));
}
function pauseSession(){
  stopCoachTurn();
  speechCheck?.abort();speechCheck=null;
  nextQuestion=null;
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
  nextQuestion=null;
  manual=true;voice.stop();setMode('waiting');
  const k=learnerText(learnerLocale());
  setWarning(reason==='input-stalled'?k.micStalled:reason==='recognizer'?k.serviceError:k.micError);if(screen==='practice')render();
}
async function refresh(){
  const shelf=await db.learnerShelf([sampleLesson,hindiLesson]);
  const state=await db.load();lesson=state.lesson;attempt=state.attempt;settings=state.settings;
  shelfBooks=shelf.books;selectedLearnerBookId=shelf.activeBook;
}
async function boot(memory=false){
  try{
    db=memory?makeMemoryStore(sampleLesson):await openStore(sampleLesson);temporary=memory;storageIssue=false;await refresh();
    const address=new URL(location.href);
    const catalogCourse=new Map([['hi-plain-weave',hindiLesson.id],['knot-practice',sampleLesson.id]]).get(address.searchParams.get('course'));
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
function feedback(notice){
  const c=t();
  if(notice==='status'||notice==='resume'){
    const selected=settings.coachLanguage==='auto'||!settings.coachLanguage?(detectedReply?.attempt===attempt.id?detectedReply.language:L()):settings.coachLanguage;
    const a=attempt;
    const keys=(selected==='en'||selected==='hi')?[a.confirmed?'confirmed-'+a.confirmed:'noneConfirmed',a.lastPlayed?'heard-'+a.lastPlayed:'nonePlayed']:[];
    return {text:statusReply(selected,a.confirmed,a.lastPlayed),keys,locale:selected};
  }
  if(notice==='checkNext')return {text:c.checkNext,keys:['checkNext']};
  if(notice==='confirmed')return {text:c.lastConfirmed(attempt.confirmed)+' '+c.next(attempt.selected),keys:[]};
  const map={
    finished:[c.finished,['finished']], 'already-finished':[c.finishedAlready,['finished']], first:[c.first,['first']],
    undone:[c.undone,[]], 'nothing-to-undo':[c.noUndo,['undoEmpty']],
    'review-return':[c.reviewReturn,[]], 'play-first':[c.replayFirst,[]], unclear:[c.again,['unclear']],
    choice:[c.choose,['which']], negative:[c.negative,['stay']]
  };
  const entry=map[notice];return entry?{text:entry[0],keys:entry[1]}:{text:'',keys:[]};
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
async function perform(action,eventId){
  if(!session||busy||failedSave)return;
  const epoch=generation;
  nextQuestion=null;coachPending=null;
  busy=true;voice.pause();mode='playing';render();
  let outcome;
  try{
    if(action==='checkNext'){
      outcome={notice:attempt.complete?'status':'checkNext',play:null};
    }else if(['negative','unclear','choice'].includes(action)){
      if(action!=='negative')unclear++;
      outcome={notice:action==='choice'?'choice':action,play:null};
      if(unclear>=2)setWarning(t().useControls);
    }else{
      const previous=attempt;
      unclear=0;outcome=await apply(action,eventId?{eventId}:undefined);
      // Show the saved confirmation before playing the next instruction.
      if(epoch===generation && (attempt.confirmed!==previous.confirmed || attempt.selected!==previous.selected)) render();
    }
  }catch(err){if(epoch===generation)fault(err);return;}
  try {
    if(epoch!==generation)return;
    const fb=feedback(outcome.notice);
    let questionDelivered = settings.spokenFeedback==='text';
    if(fb.text)setResponse(fb.text,fb.keys.length>0);
    if(fb.keys.length&&settings.spokenFeedback!=='text') {
      try {
        const ok=await player.sequence(fb.keys.map(key=>'/assets/prompts/'+(fb.locale||L())+'/'+key+'.wav'));
        if(!ok||epoch!==generation)return;
        questionDelivered=true;
      } catch(error) {
        if(epoch!==generation)return;
        if(!outcome.play)throw error;
        // Completion is already saved. A failed acknowledgement must not skip the next instruction.
        setWarning(t().audioError);
      }
    }
    if(fb.locale && !fb.keys.length && settings.spokenFeedback!=='text'){
      if(matchingVoice(fb.locale))await sayLocally(fb.text,fb.locale);
      else {
        const clip=await preparedNarration('status',fb.locale);
        if(clip && epoch===generation)await player.sequence([clip]);
      }
    }
    if(epoch!==generation)return;
    if(outcome.notice==='checkNext' && questionDelivered && !manual)nextQuestion={attempt:attempt.id,group:attempt.selected,expires:Date.now()+45000};
    if(outcome.play){
      const index=outcome.play;
      const clip=lesson.groups[index-1];
      let committed=Promise.resolve();let saveError=null;
      const chosen=coachView().effectiveLanguage;
      const translated=settings.spokenFeedback!=='text' && chosen!=='auto' && chosen!==lesson.language?translatedCaption(index-1,chosen):'';
      let dubbed=translated?translatedAudio(index-1,chosen):null;
      if(translated && !dubbed && !matchingVoice(chosen) && coachEnabled()){
        mode=L()==='hi'?'निर्देश की आवाज़ तैयार हो रही है…':'Preparing the spoken instruction…';statusElements();
        const originalControl=document.querySelector('[data-coach-original-now]');
        if(originalControl)originalControl.hidden=false;
        try{dubbed=await preparedNarration('instruction',chosen);}
        finally{if(originalControl)originalControl.hidden=true;}
        if(epoch!==generation)return;
        if(!dubbed)setWarning(L()==='hi'?'अनुवाद स्क्रीन पर है। अब मूल रिकॉर्डिंग सुनें।':'The translation is on screen. Playing the original recording.');
      }
      let audible=false;
      const started=()=>{
        if(audible || epoch!==generation)return;
        audible=true;
        committed=apply('played',index).then(()=>{if(epoch===generation)render();}).catch(err=>{saveError=err;});
      };
      let ok;
      if(translated && !dubbed && matchingVoice(chosen)){
        ok=await sayLocally(translated,chosen,started);
        if(!ok && !audible && generation===epoch)ok=await player.sequence([clip.blob||clip.url],started);
      }else{
        ok=await player.sequence([dubbed || clip.blob || clip.url],started);
      }
      await committed;
      if(saveError){if(epoch===generation)fault(saveError);return;}
      if(!ok||epoch!==generation)return;
      if(warning===t().audioError)setWarning('');
    }
  }catch(err){if(epoch===generation)setWarning(t().audioError);}
  finally{
    if(epoch===generation){
      busy=false; mode=manual?'waiting':'listening';render();
      if(!manual&&session)listenForLearner();
    }
  }
}
async function watchDemonstration() {
  nextQuestion=null;
  if(screen!=='practice'||busy||!attempt)return;
  const clip=lesson.groups[attempt.selected-1]?.video;
  if(!clip){setResponse(t().missingVideo);return;}
  const epoch=generation;
  const wasListening=session&&!manual;
  busy=true;voice.pause();player.stop();mode='paused';render();
  try {await showVideo(clip,t(),attempt.selected,true);}
  finally {
    if(epoch===generation && screen==='practice'){
      busy=false;mode=session?(manual?'waiting':'listening'):'paused';render();
      if(wasListening && session && !document.hidden)listenForLearner();
      document.querySelector('[data-action="watch-video"]')?.focus({preventScroll:true});
    }
  }
}
async function voiceCommand(text,confidence,eventId,meanConfidence){
  if(!session||busy||manual)return;
  const ordinary=isLearnerExample(text)?'explain':textIntent(text,{aliases:settings.commandAliases?.[lang()]});
  if(coachPending||['translate','explain'].includes(ordinary)){
    await runCoachTurn({text,localOnly:true});return;
  }
  const awaitingAnswer=nextQuestion?.attempt===attempt.id && nextQuestion.group===attempt.selected && Date.now()<=nextQuestion.expires;
  nextQuestion=null;
  heard=text;let action=parseCommand(text,confidence,settings.commandAliases?.[lang()],{meanConfidence,awaitingAnswer});
  const heardRepeat=/repeat|again|फिर से|रिपीट|phir se|दोहराओ/i.test(text);
  const heardDone=/\bdone\b|हो गया|ho gaya|पूरा/i.test(text);
  if(action==='unclear'&&heardRepeat&&heardDone)action='choice';
  if(action==='unclear'&&!awaitingAnswer){
    const audio=voice.turnAudio.take();
    if(audio){
      const epoch=generation, controller=new AbortController();
      speechCheck=controller;
      busy=true;voice.pause();
      mode=L()==='hi'?'आपकी बात फिर सुन रहे हैं…':'Checking what you said…';
      render();
      const deadline=setTimeout(()=>controller.abort(),7000);
      try {
        const textAgain=await secondTranscript(audio,controller.signal);
        if(textAgain && !controller.signal.aborted && epoch===generation && speechCheck===controller){
          const repaired=repairedCommand(parseCommand(textAgain,1,settings.commandAliases?.[lang()]));
          if(repaired!=='unclear'){heard=textAgain;action=repaired;}
        }
      }catch{ /* Continue with the ordinary repeat prompt when the recheck is unavailable. */ }
      finally{clearTimeout(deadline);}
      if(epoch!==generation||speechCheck!==controller)return;
      speechCheck=null;busy=false;
    }
  }
  if(action==='demonstration'){watchDemonstration().catch(()=>setWarning(t().videoPlaybackError));return;}
  perform(action,eventId);
}
async function startSession(fresh=false,manualOnly=false){
  if(busy||lockPending)return;
  if(fresh&&attempt&&!await ask(t().restartQ,t().restartM))return;
  pauseSession();const epoch=generation;
  if(!await writer()){setWarning(t().otherTab);return;}
  if(epoch!==generation){lockRelease?.();lockRelease=null;return;}
  warning='';failedSave=false;response='';heard='';unclear=0;
  try{
    await refresh();const isNew=fresh||!attempt;
    if(isNew){const next=await db.createAttempt(attempt);lesson=next.lesson;attempt=next.attempt;}
    screen='practice';history.replaceState(null,'','#practice');
    session=true;busy=true;mode='connecting';render();
    if(manualOnly){manual=true;}else{try{await voice.enable();}catch(e){if(epoch!==generation)return;manual=true;warning=learnerText(learnerLocale()).micError;}}
    if(epoch!==generation)return;
    busy=false;await perform(isNew?'start':'resume');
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
  if(!['home','practice','teacher','help'].includes(next))next='home';
  if(!force&&next===screen)return;
  if(!force&&screen==='teacher'&&(dirty||recIndex!==null||composer?.pending)){
    if(editingClose)return;
    editingClose=true;const leave=await ask(t().discardQ,t().discardM);editingClose=false;
    if(!leave){history.replaceState(null,'','#teacher');return;}
  }
  if(screen==='teacher'){clearRecording();composer?.reset();composer=null;}
  pauseSession();dirty=false;warning='';response='';heard='';failedSave=false;screen=next;
  if(push&&location.hash!=='#'+next)history.pushState(null,'','#'+next);
  try{
    await refresh();
    if(next==='teacher')await openEditor();else render();
    if(push){app.focus({preventScroll:true});window.scrollTo(0,0);}
  }catch(e){warning=t().screenError;render();}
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
    case 'restart': await startSession(true);break;
    case 'manual-start': await startSession(false,true);break;
    case 'home':case 'teacher':case 'help': await route(action);break;
    case 'repeat':case 'status':case 'done':case 'back':case 'undo': await perform(action);break;
    case 'enable': await startSession();break;
    case 'pause': pauseSession();setResponse(t().readyStart);render();break;
    case 'stop-rec': rec?.stop();break;
    case 'discard-take': clearRecording();player.stop();render();break;
    case 'retake': if(recIndex!==null)await beginRecord(recIndex,recKind);break;
    case 'watch-video': await watchDemonstration();break;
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
  if(session){pauseSession();response=t().readyStart;render();}
  if(rec)rec.stop();
  composer?.finishCapture();
});
document.addEventListener('click',event=>{
  if(event.target.closest('.skip')){event.preventDefault();app.focus();return;}
  const example=event.target.closest('[data-coach-example]');
  if(example && !example.disabled){
    const form=document.getElementById('coach-form'), field=form?.elements.namedItem('question');
    if(field && !field.disabled){field.value=example.dataset.coachExample;form.requestSubmit();}
    return;
  }
  const toggle=event.target.closest('[data-loom-toggle]');
  if(toggle){toggleLoom(toggle,L());return;}
  if(event.target.closest('a[href="#voice-settings"]')){
    event.preventDefault();const panel=document.querySelector('#voice-settings');
    if(panel){panel.focus({preventScroll:true});panel.scrollIntoView({block:'center'});}return;
  }
  const internal=event.target.closest('a[href^="#"]');
  if(internal){event.preventDefault();route(internal.getAttribute('href').slice(1)).catch(()=>setWarning(t().screenError));return;}
  const choice=event.target.closest('[data-action="choose-lesson"]');
  if(choice && screen==='home'){
    if(choice.disabled || !choice.dataset.bookId || choice.dataset.bookId===selectedLearnerBookId)return;
    choice.disabled=true;
    db.selectLearnerBook(choice.dataset.bookId).then(refresh).then(()=>{
      warning='';response='';heard='';render();
      announce(title(lesson));
    }).catch(()=>{choice.disabled=false;setWarning(t().screenError);});
    return;
  }
  const b=event.target.closest('[data-action]');
  if(b&&!b.disabled){handle(b.dataset.action).catch(err=>{console.error('Screen action failed:',err.name);setWarning(t().screenError);});}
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
  if(!['commandLanguage','replyLanguage','spokenFeedback'].includes(field))return;
  if(field==='spokenFeedback' && event.target.value==='text'){narrationRequest?.abort();cancelCoachSpeech();}
  const wasLanguage=lang();
  try{
    settings=await db.setSettings({[field]:event.target.value});
      if(field==='commandLanguage' && lang()!==wasLanguage){
      nextQuestion=null;
      if(session && !manual && !busy)listenForLearner();
    }
    render();
  }catch{setWarning(t().storeError);}
});
window.addEventListener('popstate',()=>route(location.hash.slice(1)||'home',false).catch(()=>setWarning(t().screenError)));
window.addEventListener('hashchange',()=>{if(screen!==location.hash.slice(1))route(location.hash.slice(1)||'home',false).catch(()=>setWarning(t().screenError));});
window.addEventListener('beforeunload',e=>{if(screen==='teacher'&&(dirty||recIndex!==null||composer?.pending)){e.preventDefault();e.returnValue='';}});
window.addEventListener('pagehide',()=>{closeLoom();pauseSession();clearRecording();composer?.reset();composer=null;db?.close();});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){
    if(screen==='practice'&&session){pauseSession();response=t().readyStart;render();}
    dismissVideo();
    if(screen==='teacher'){if(rec)rec.stop();composer?.finishCapture();}
  }
});
let cloudAvailable=false, cloudChecking=true, cloudAccepted=false;
let coachRequest=null, narrationRequest=null, coachPending=null, pinnedTranslation=null, detectedReply=null;
const coachStamp=()=>attempt && [attempt.id,attempt.revisionId,attempt.selected].join('/');
const coachEnabled=()=>cloudAvailable && cloudAccepted;
function coachView(){
  const key=coachStamp();
  const choice=settings.coachLanguage||'auto';
  const detected=detectedReply?.attempt===attempt?.id?detectedReply?.language:null;
  return {effectiveLanguage:choice==='auto'?(detected||lesson?.language||L()):choice,available:cloudAvailable,configured:cloudAvailable,loading:cloudChecking,enabled:coachEnabled(),
    replyLanguage:settings.coachLanguage||'auto',languages:coachLanguages,
    translationLanguage:key && key===pinnedTranslation?.key?pinnedTranslation.language:'',
    translation:key && key===pinnedTranslation?.key?pinnedTranslation.text:''};
}
async function loadCoachAvailability(){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500);
  try{
    const res=await fetch('/api/learner/coach',{signal:controller.signal});
    if(res.ok)cloudAvailable=(await res.json()).available===true;
  }catch{cloudAvailable=false;}
  finally{
    clearTimeout(timer);cloudChecking=false;
    if(db && ['home','practice'].includes(screen) && !storageIssue)render();
  }
}
function listenForLearner(){
  if(!coachEnabled()){voice.listen(lang());return;}
  voice.listenForUtterance(packet=>{
    if(packet.tooLong){
      setResponse(L()==='hi'?'थोड़ा छोटा सवाल पूछिए। आपकी जगह वही है।':'Try a shorter question. Your place is saved.');
      listenForLearner();return;
    }
    runCoachTurn({audio:packet.audio}).catch(()=>setWarning(learnerText(learnerLocale()).serviceError));
  });
}
function coachContext(pending){
  return {title:String(lesson.title||'').slice(0,160),
    instruction:String(lesson.groups[attempt.selected-1]?.transcript||'').slice(0,1200),
    selected:attempt.selected,total:attempt.total,confirmed:attempt.confirmed,lastPlayed:attempt.lastPlayed,
    awaitingConfirmation:pending==='done',awaitingUndo:pending==='undo'};
}
async function preparedNarration(kind,language){
  if(!coachEnabled()||!attempt||settings.spokenFeedback==='text')return null;
  narrationRequest?.abort();
  const request=new AbortController();
  narrationRequest=request;
  try{return await fetchNarration({kind,language,lessonId:lesson.id,selected:attempt.selected,total:attempt.total,
    confirmed:attempt.confirmed,lastPlayed:attempt.lastPlayed},request.signal);}
  finally{if(narrationRequest===request)narrationRequest=null;}
}
function stopCoachTurn(){
  narrationRequest?.abort();narrationRequest=null;
  coachPending=null;coachRequest?.abort();coachRequest=null;cancelCoachSpeech();
}
function requestedLocale(text, fallback){
  const names={english:'en',hindi:'hi',tamil:'ta',telugu:'te',bengali:'bn',marathi:'mr',gujarati:'gu',kannada:'kn',malayalam:'ml',punjabi:'pa',urdu:'ur'};
  const match=/\b(?:in|into|to)\s+(english|hindi|tamil|telugu|bengali|marathi|gujarati|kannada|malayalam|punjabi|urdu)\b/i.exec(text);
  return match?names[match[1].toLowerCase()]:fallback;
}
function translatedCaption(index,locale){
  return typeof lessonCaption==='function'?lessonCaption(lesson,index,locale):'';
}
function translatedAudio(index,locale){
  return typeof lessonAudio==='function'?lessonAudio(lesson,index,locale):null;
}
async function deliverCoachReply(result, locale, {audio=null, signal}={}){
  const reply=result.reply;
  if(!reply || settings.spokenFeedback==='text' || signal.aborted)return;
  if(audio){await player.sequence([audio]);return;}
  if(matchingVoice(locale)){await sayLocally(reply,locale);return;}
  if(!coachEnabled() || !result.speechToken || !/^[\w-]{12,160}$/.test(result.speechToken))return;
  const controller=new AbortController();
  const stop=()=>controller.abort();
  signal.addEventListener('abort',stop,{once:true});
  const timeout=setTimeout(stop,30000);
  try{
    const res=await fetch('/api/learner/speech/'+encodeURIComponent(result.speechToken),{method:'POST',signal:controller.signal});
    if(!res.ok)return;
    const clip=await res.blob();
    if(settings.spokenFeedback==='text' || signal.aborted || controller.signal.aborted || clip.size>3*1024*1024 || !/^audio\//i.test(clip.type))return;
    clearTimeout(timeout);
    await player.sequence([clip]);
  }catch{ /* The written answer remains available. */ }
  finally{clearTimeout(timeout);signal.removeEventListener('abort',stop);}
}
async function runCoachTurn({audio=null,text='',kind='',localOnly=false}={}){
  text=String(text||'').trim().slice(0,500);
  if(!session||busy||failedSave||screen!=='practice'||!attempt||(!text&&!audio&&!kind))return;
  const epoch=generation,key=coachStamp();
  const pending=coachPending?.key===key && Date.now()<coachPending.expires?coachPending.action:null;
  coachPending=null;nextQuestion=null;
  const context=coachContext(pending), selectedLocale=coachView().replyLanguage;
  let localLocale=defaultReplyLanguage(selectedLocale,L(),text);
  const active=new AbortController();
  coachRequest=active;
  busy=true;voice.pause();mode=L()==='hi'?'आपकी बात समझ रहे हैं…':'Thinking…';
  if(text)heard=text;
  render();
  const valid=()=>coachRequest===active && epoch===generation && key===coachStamp() && session && !document.hidden;
  const deadline=setTimeout(()=>active.abort(),25000);
  let actionToPlay=null;
  try{
    const inferred=kind||(isLearnerExample(text)?'explain':textIntent(text,{awaiting:Boolean(pending),aliases:settings.commandAliases?.[lang()]}));
    if(inferred==='translate')localLocale=requestedLocale(text,localLocale);
    const index=attempt.selected-1;
    const curated=translatedCaption(index,localLocale);
    let result;
    if(coachEnabled() && !localOnly && !(kind==='translate' && curated)){
      try{
        const turnText=kind==='translate'?'Translate only the current instruction into '+(phrases[localLocale]?.label||localLocale)+'.'
          :kind==='explain'?'Explain how to do the current step in simple words.':text;
        result=await requestTurn({audio,text:turnText,context,replyLanguage:kind==='translate'?localLocale:selectedLocale,signal:active.signal});
        if(active.signal.aborted)return;
      }catch(error){
        if(!valid())return;
        cloudAccepted=false;
        setWarning(learnerText(learnerLocale()).cloudOff);
        if(audio){return;}
      }
    }
    clearTimeout(deadline);
    if(!valid())return;
    const fromCloud=Boolean(result);
    if(!result)result=localCoachReply({text,intent:inferred,language:localLocale,context,pending,caption:curated});
    heard=result.transcript||text;
    const language=result.language||localLocale;
    const locale=language.toLowerCase().split('-')[0];
    if(selectedLocale==='auto' && Object.hasOwn(phrases,locale))detectedReply={attempt:attempt.id,language:locale};
    const action=fromCloud?cloudAction(result.action,pending,text || result.transcript):result.action;
    // Every mutating cloud action requires a new, explicit answer on the same turn context.
    if(['done','undo','back','repeat','demonstration'].includes(action)){
      actionToPlay=action;return;
    }
    let clip=null,spokenLocale=locale;
    if(action==='translate'){
      const target=requestedLocale(heard,locale);
      spokenLocale=target;
      const vetted=translatedCaption(index,target);
      const translated=vetted||(fromCloud?result.reply:'');
      result.reply=translated || (phrases[target]||phrases.en).missing;
      pinnedTranslation=translated?{key,text:translated,language:target}:null;
      if(vetted){clip=translatedAudio(index,target);result.speechToken=null;}
    }
    if(action==='checkNext'||action==='checkUndo'){
      if(action==='checkUndo' && !attempt.confirmed || action==='checkNext'&&attempt.complete){
        result.reply=localCoachReply({text,intent:'status',language:locale,context,pending:null}).reply;
        result.speechToken=null;
      }else{
        // Never use an action acknowledgment as the question when correcting a model proposal.
        if(!result.reply || action!==result.action){
          result.reply=(phrases[locale]||phrases.en)[action==='checkNext'?'check':'undoCheck'];result.speechToken=null;
        }
        if(action==='checkNext' && (locale==='en'||locale==='hi')){
          result.reply=phrases[locale].check;clip='/assets/prompts/'+locale+'/checkNext.wav';
        }
        coachPending={key,action:action==='checkNext'?'done':'undo',expires:Date.now()+60000};
      }
    }
    if(action==='status' && phrases[locale]){
      const safe=localCoachReply({text,intent:'status',language:locale,context,pending:null}).reply;
      if(result.reply!==safe)result.speechToken=null;
      result.reply=safe;
    }
    if(!result.reply)result.reply=(phrases[locale]||phrases.en).help;
    setResponse(result.reply);mode='playing';render();
    if(!clip && !matchingVoice(spokenLocale) && settings.spokenFeedback!=='text' && coachEnabled()){
      if(action==='status')clip=await preparedNarration('status',locale);
      else if(coachPending && action==='checkNext')clip=await preparedNarration('confirmDone',locale);
      else if(coachPending && action==='checkUndo')clip=await preparedNarration('confirmUndo',locale);
      else if(action==='translate' && translatedCaption(index,spokenLocale))clip=await preparedNarration('instruction',spokenLocale);
    }
    if(valid())await deliverCoachReply(result,spokenLocale,{audio:clip,signal:active.signal});
  }catch{
    if(valid())setWarning(t().audioError);
  }finally{
    clearTimeout(deadline);
    if(valid()){
      coachRequest=null;busy=false;mode=manual?'waiting':'listening';render();
      if(actionToPlay==='demonstration'){
        if(lesson.groups[attempt.selected-1]?.video)await watchDemonstration();
        else{setResponse(t().missingVideo);if(!manual)listenForLearner();}
      }else if(actionToPlay){await perform(actionToPlay);}
      else if(!manual)listenForLearner();
    }
  }
}
document.addEventListener('submit',event=>{
  if(event.target.id!=='coach-form')return;
  event.preventDefault();
  const input=event.target.elements.namedItem('question');
  if(!busy&&session&&input?.value.trim()){const text=input.value;input.value='';runCoachTurn({text});}
});
document.addEventListener('click',event=>{
  if(event.target.closest('[data-coach-original-now]')){
    event.preventDefault();narrationRequest?.abort();return;
  }
  const b=event.target.closest('[data-coach-translate],[data-coach-explain]');
  if(b && !b.disabled){event.preventDefault();runCoachTurn({kind:b.hasAttribute('data-coach-translate')?'translate':'explain'});}
});
document.addEventListener('change',async event=>{
  const el=event.target;
  if(!['coach-enabled','coach-language'].includes(el.id))return;
  // Invalidate pending network/TTS work immediately, including on consent withdrawal.
  narrationRequest?.abort();
  const interrupted=Boolean(coachRequest);
  if(interrupted){stopCoachTurn();player.stop();busy=false;}
  coachPending=null;nextQuestion=null;pinnedTranslation=null;
  if(el.id==='coach-enabled'){
    cloudAccepted=cloudAvailable && el.checked;
  }else{
    const choice=el.value;
    if(choice!=='auto'&&!Object.hasOwn(phrases,choice))return;
    try{settings=await db.setSettings({coachLanguage:choice});}catch{setWarning(t().storeError);return;}
  }
  if(session&&!manual&&!busy){voice.pause();listenForLearner();}
  if(session&&manual&&!busy)mode='waiting';
  render();
});


boot();
loadCoachAvailability();