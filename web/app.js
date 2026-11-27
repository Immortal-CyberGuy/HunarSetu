import {openStore,makeMemoryStore} from './store.js';
import {transition,parseCommand} from './core.js';
import {Playback,VoiceInput,microphoneRecorder} from './audio.js';
import {sampleLesson,strings,numberKeys} from './copy.js';
import {showVideo,dismissVideo,checkUploadedVideo} from './lesson-video.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const dialog = document.querySelector('#decision');
const player = new Playback();
const voice = new VoiceInput({onFinal:voiceCommand,onMode:setMode,onProblem:voiceProblem});
const esc = val => String(val ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (action,label,cls='',extra='') => '<button type="button" class="'+cls+'" data-action="'+esc(action)+'" '+extra+'>'+esc(label)+'</button>';
let db,lesson=sampleLesson,attempt=null,settings={},screen='home',temporary=false,storageIssue=false;
let editor=null,rec=null,take=null,recIndex=null,recTime=0,recTick=null,dirty=false,recProm=null,recGeneration=0;
let session=false,manual=false,busy=false,mode='paused',warning='',response='',heard='',unclear=0,generation=0;
let lockRelease=null,editingClose=false,failedSave=false,editorLoading=false,lockPending=false;
let pendingFocus=null,recKind='audio';
function L(){return settings.replyLanguage==='hi'?'hi':'en';}
function lang(){return settings.commandLanguage==='hi'?'hi':'en';}
function t(){return strings[L()];}
function title(lesson){return lesson.id===sampleLesson.id?t().sampleTitle:lesson.title;}
function displayCount(count){return count || t().none;}
function setMode(next){ mode=next; statusElements(); }
function announce(msg){document.querySelector('#notices').textContent=msg;}
function setWarning(msg=''){warning=msg;statusElements();if(msg)announce(msg);}
function setResponse(msg='',spoken=false){response=msg;statusElements();if(msg&&(!spoken||settings.spokenFeedback==='text'))announce(msg);}
function statusElements(){
  const m=document.querySelector('#mode'); if(m)m.textContent=t()[mode]||mode;
  const a=document.querySelector('#response'); if(a)a.textContent=response;
  const b=document.querySelector('#warning'); if(b){b.hidden=!warning;b.textContent=warning;}
  const h=document.querySelector('#heard'); if(h)h.textContent=heard?t().heard+' · '+heard:'';
}
function chrome(){
  document.documentElement.lang=L();
  nav.innerHTML='<a href="#home">'+esc(t().home)+'</a><a href="#teacher">'+esc(t().teacher)+'</a><a href="#help">'+esc(t().help)+'</a>';
}
function warningBox(){return '<p id="warning" class="notice" '+(!warning?'hidden':'')+'>'+esc(warning)+'</p>';}
function keepFocus(html){
  const old=document.activeElement;
  const key=app.contains(old)?old?.getAttribute('data-action'):null;
  if(key)pendingFocus={screen,key};
  if(old!==document.body&&!app.contains(old))pendingFocus=null;
  app.innerHTML=html;
  if(pendingFocus?.screen===screen){
    const target=Array.from(app.querySelectorAll('[data-action]')).find(b=>b.dataset.action===pendingFocus.key&&!b.disabled);
    if(target){target.focus({preventScroll:true});pendingFocus=null;}
  }
}
function opts(type,value){
  const choices=[['en','English'],['hi','हिन्दी']];
  return '<label>'+esc(type==='replyLanguage'?t().reply:t().commands)+'<select id="'+type+'" data-pref="'+type+'">'+choices.map(([v,n])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
}
function render(){
  chrome();
  if(storageIssue){
    keepFocus('<h1>Talim Saathi</h1><section><p>'+esc(t().storageStart)+'</p><div class="actions">'+button('reload',t().reload)+(db?.recoverDamagedAttempt?button('recover-attempt',t().recover):'')+button('memory',t().sessionOnly,'primary')+'</div></section>');return;
  }
  if(screen==='teacher'){renderEditor();return;}
  if(screen==='practice'){renderPractice();return;}
  if(screen==='help'){keepFocus('<h1>'+esc(t().help)+'</h1><section><h2>'+esc(t().quick)+'</h2><p>'+esc(t().helpText)+'</p><p>'+esc(t().privacy)+'</p><p>'+esc(t().micPrivacy)+'</p><p>'+esc(t().micError)+'</p>'+button('home',t().goHome)+'</section>');return;}
  const c=t();
  keepFocus('<p class="eyebrow">'+esc(c.lesson)+'</p><h1>'+esc(title(lesson))+'</h1><p>'+esc(c.firstHint)+'</p>'+warningBox()+
    (temporary?'<p class="notice">'+esc(c.memory)+'</p>':'')+
    '<section><h2>'+esc(lesson.id===sampleLesson.id?c.sample:c.teacherAudio)+'</h2><p>'+lesson.groups.length+' '+esc(c.groups)+(attempt?' · '+esc(c.savedVersion)+' · '+attempt.confirmed+'/'+attempt.total:'')+'</p>'+
    '<div class="actions">'+button('start',attempt?(attempt.complete?c.review:c.resume):c.start,'primary')+button('teacher',c.teacher)+button('manual-start',c.manual)+(attempt?button('restart',c.restart):'')+'</div></section>'+
    '<section><h2>'+esc(c.preferences)+'</h2><div class="settings">'+opts('replyLanguage',L())+opts('commandLanguage',lang())+'<label>'+esc(c.appReplies)+'<select data-pref="spokenFeedback"><option value="voice" '+(settings.spokenFeedback!=='text'?'selected':'')+'>'+esc(c.voiceReplies)+'</option><option value="text" '+(settings.spokenFeedback==='text'?'selected':'')+'>'+esc(c.readerReplies)+'</option></select></label></div><p class="muted spacer">'+esc(c.languageHint)+'</p></section>'+
    '<a href="/workshop.html">'+(L()==='hi'?'कार्यशाला उपकरण':'Workshop tools')+'</a>');
}
function renderPractice(){
  const c=t();const a=attempt;
  if(!a){keepFocus('<h1>'+esc(c.practice)+'</h1>'+warningBox()+button('start',c.start,'primary'));return;}
  const clip=lesson.groups[a.selected-1];
  const cmd=(name,label,cls='')=> button(name,label,cls,(!session||busy||failedSave)?'disabled':'');
  keepFocus('<p class="eyebrow">'+esc(title(lesson))+'</p><h1>'+esc(a.complete?c.complete:c.practice)+'</h1>'+
    warningBox()+(temporary?'<p class="notice">'+esc(c.memory)+'</p>':'')+
    '<section><p id="mode" class="mode">'+esc(c[mode]||mode)+'</p><div class="status-grid"><div class="tile"><span>'+esc(c.confirmed)+'</span><strong id="confirmed">'+esc(displayCount(a.confirmed))+'</strong></div><div class="tile"><span>'+esc(c.played)+'</span><strong id="last-played">'+esc(displayCount(a.lastPlayed))+'</strong></div></div>'+
    '<p class="eyebrow">'+esc(c.selected)+' '+a.selected+' / '+a.total+'</p><p class="call">'+esc(clip?.transcript||c.customTranscript)+'</p><p class="statusline" id="response">'+esc(response)+'</p><small id="heard">'+(heard?esc(c.heard+' · '+heard):'')+'</small></section>'+
    '<section><h2>'+esc(c.chooseMode)+'</h2><div class="actions">'+cmd('repeat',c.repeat)+cmd('done',c.done,'primary')+cmd('back',c.back)+cmd('status',c.where)+cmd('undo',c.undo)+(clip?.video ? button('watch-video',c.watchVideo,'',busy?'disabled':'') : '')+'</div>'+
    '<div class="actions spacer">'+(session?button('pause',c.stop):button('continue',c.resume,'primary'))+(session&&manual?button('enable',c.mic):'')+(failedSave?button('reload',c.reload):'')+(a.complete?button('restart',c.restart):'')+'</div>'+
    '<details><summary>'+esc(c.quick)+'</summary><p>'+esc(c.helpText)+' '+esc(c.videoHelp)+'</p><p>'+esc(c.privacy)+'</p></details></section>');
}
function renderEditor(){
  const c=t();
  if(editorLoading||!editor){keepFocus('<h1>'+esc(c.lessonEditor)+'</h1>'+warningBox()+'<p>'+esc(c.working)+'</p>');return;}
  keepFocus('<p class="eyebrow">'+esc(c.teacherHint)+'</p><h1>'+esc(c.lessonEditor)+'</h1><p>'+esc(c.editorHint)+'</p>'+warningBox()+
   '<section><label class="form-grid">'+esc(c.title)+'<input id="lesson-title" maxlength="80" value="'+esc(editor.title)+'"></label>'+
   editor.groups.map((clip,i)=>'<div class="row"><div><strong>'+esc(c.group)+' '+(i+1)+'</strong><p class="muted">'+esc(clip.source==='teacher'?c.teacherAudio:c.sample)+(clip.transcript?' · '+esc(clip.transcript):'')+'</p></div><div class="actions">'+
    button('preview-'+i,c.preview,'',recIndex!==null?'disabled':'')+button('record-'+i,clip.source==='teacher'?c.replace:c.record,'',recIndex!==null?'disabled':'')+'</div>'+
    '<details class="video-author" '+(recIndex===i&&recKind==='video'?'open':'')+'><summary>'+esc(clip.video?c.editVideo:c.addVideo)+'</summary><p class="muted">'+esc(c.videoHint)+'</p><div class="actions">'+
     button('camera-'+i,c.camera,'',recIndex!==null?'disabled':'')+
     '<label>'+esc(c.chooseVideo)+'<input type="file" id="video-file-'+i+'" data-video-group="'+i+'" accept="video/mp4,video/webm" '+(recIndex!==null?'disabled':'')+'></label>'+
     (clip.video?button('video-preview-'+i,c.previewVideo,'',recIndex!==null?'disabled':'')+button('video-remove-'+i,c.removeVideo,'',recIndex!==null?'disabled':''):'')+'</div></details>'+
    (recIndex===i?'<div class="panel">'+(rec&&recKind==='video'?'<video class="camera-monitor" id="camera-monitor" muted autoplay playsinline></video>':'')+'<p id="rec-status">'+esc(rec?c.recording+' · '+Math.max(0,Math.floor((Date.now()-recTime)/1000))+' '+c.seconds:take?(recKind==='video'?c.videoReady:c.draftPreview):c.working)+'</p><div class="actions">'+
     (rec?button('stop-rec',c.stopRec,'primary'):take?button('preview-take',recKind==='video'?c.previewVideo:c.preview)+button('use-take',recKind==='video'?c.useVideo:c.use,'primary')+button('retake',c.retake):'')+button('discard-take',c.cancel)+'</div></div>':'')+'</div>').join('')+
    '<p class="muted">'+esc(dirty?c.unsaved:c.noneChanges)+'</p><div class="actions">'+button('publish',c.save,'primary',(!dirty||recIndex!==null)?'disabled':'')+button('restore',c.original,'',recIndex!==null?'disabled':'')+'</div></section>'+
    '<a href="/workshop.html#share">'+esc(L()==='hi'?'सहेजा हुआ पाठ साझा करें':'Share saved lesson')+'</a>');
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
  generation++; session=false;busy=false;voice.stop();player.stop();dismissVideo();mode='paused';manual=false;
  lockRelease?.();lockRelease=null;
}
async function writer(){
  if(lockRelease)return true;
  if(lockPending)return false;
  if(!navigator.locks)return true; // store's version check remains active.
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
  setWarning(reason==='recognizer'?t().serviceError:t().micError);if(screen==='practice')render();
}
async function refresh(){
  const state=await db.load();lesson=state.lesson;attempt=state.attempt;settings=state.settings;
}
async function boot(memory=false){
  try{
    db=memory?makeMemoryStore(sampleLesson):await openStore(sampleLesson);temporary=memory;storageIssue=false;await refresh();
    await route(location.hash.slice(1)||'home',false,true);
  }catch(e){storageIssue=true;console.error('App initialization failed:',e.name);render();}
}
function announceStatus(){
  const c=t();const a=attempt;const nk=n=>numberKeys[n]||null;
  return {
    text:(a.confirmed?c.lastConfirmed(a.confirmed):c.empty)+' '+(a.lastPlayed?c.lastPlayed(a.lastPlayed):c.noPlayed),
    keys:[...(a.confirmed?['confirmed',nk(a.confirmed)]:['noneConfirmed']),...(a.lastPlayed?['lastPlayed',nk(a.lastPlayed)]:['nonePlayed'])].filter(Boolean)
  };
}
function feedback(notice){
  const c=t();
  if(notice==='status')return announceStatus();
  if(notice==='confirmed')return {text:c.lastConfirmed(attempt.confirmed)+' '+c.next(attempt.selected),keys:['confirmed',numberKeys[attempt.confirmed],'next',numberKeys[attempt.selected]].filter(Boolean)};
  const map={
    finished:[c.finished,['finished']], 'already-finished':[c.finishedAlready,['finished']], first:[c.first,['first']],
    undone:[c.undone,[]], 'nothing-to-undo':[c.noUndo,['undoEmpty']], resume:[c.askStatus,[]],
    'review-return':[c.reviewReturn,[]], 'play-first':[c.replayFirst,[]], unclear:[c.again,['unclear']],
    choice:[c.choose,['which']], negative:[c.negative,[]]
  };
  const entry=map[notice];return entry?{text:entry[0],keys:entry[1]}:{text:'',keys:[]};
}
async function apply(action,value){
  const prev=attempt;const out=transition(prev,action,value);
  if(out.attempt!==prev)attempt=await db.saveAttempt(prev,out.attempt);
  return out;
}
function fault(err){
  pauseSession();failedSave=true;
  setWarning(err.name==='ConflictError'?t().otherTab:t().storeError);
  render();
}
async function perform(action,eventId){
  if(!session||busy||failedSave)return;
  const epoch=generation;
  busy=true;voice.pause();mode='playing';render();
  let outcome;
  try{
    if(['negative','unclear','choice'].includes(action)){
      if(action!=='negative')unclear++;
      outcome={notice:action==='choice'?'choice':action,play:null};
      if(unclear>=2)setWarning(t().useControls);
    }else{
      unclear=0;outcome=await apply(action,eventId?{eventId}:undefined);
    }
  }catch(err){if(epoch===generation)fault(err);return;}
  try {
    if(epoch!==generation)return;
    const fb=feedback(outcome.notice);
    if(fb.text)setResponse(fb.text,fb.keys.length>0);
    if(fb.keys.length&&settings.spokenFeedback!=='text') {
      const ok=await player.sequence(fb.keys.map(key=>'/assets/prompts/'+L()+'/'+key+'.wav'));
      if(!ok||epoch!==generation)return;
    }
    if(outcome.play){
      const index=outcome.play;
      const clip=lesson.groups[index-1];
      let committed=Promise.resolve();let saveError=null;
      const ok=await player.sequence([clip.blob||clip.url],()=>{
        committed=apply('played',index).then(()=>{if(epoch===generation)render();}).catch(err=>{saveError=err;});
      });
      await committed;
      if(saveError){if(epoch===generation)fault(saveError);return;}
      if(!ok||epoch!==generation)return;
      if(warning===t().audioError)setWarning('');
    }
  }catch(err){if(epoch===generation)setWarning(t().audioError);}
  finally{
    if(epoch===generation){
      busy=false; mode=manual?'waiting':'listening';render();
      if(!manual&&session)voice.listen(lang());
    }
  }
}
async function watchDemonstration() {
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
      if(wasListening && session && !document.hidden)voice.listen(lang());
      document.querySelector('[data-action="watch-video"]')?.focus({preventScroll:true});
    }
  }
}
function voiceCommand(text,confidence,eventId){
  if(!session||busy||manual)return;
  heard=text;let action=parseCommand(text,confidence,settings.commandAliases?.[lang()]);
  const heardRepeat=/repeat|again|फिर से|रिपीट|phir se|दोहराओ/i.test(text);
  const heardDone=/\bdone\b|हो गया|ho gaya|पूरा/i.test(text);
  if(action==='unclear'&&heardRepeat&&heardDone)action='choice';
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
    if(manualOnly){manual=true;}else{try{await voice.enable();}catch(e){if(epoch!==generation)return;manual=true;warning=t().micError;}}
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
  if(!force&&screen==='teacher'&&(dirty||recIndex!==null)){
    if(editingClose)return;
    editingClose=true;const leave=await ask(t().discardQ,t().discardM);editingClose=false;
    if(!leave){history.replaceState(null,'','#teacher');return;}
  }
  if(screen==='teacher')clearRecording();
  pauseSession();dirty=false;warning='';response='';heard='';failedSave=false;screen=next;
  if(push&&location.hash!=='#'+next)history.pushState(null,'','#'+next);
  try{
    await refresh();
    if(next==='teacher')await openEditor();else render();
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
document.addEventListener('click',event=>{
  const internal=event.target.closest('a[href^="#"]');
  if(internal){event.preventDefault();route(internal.getAttribute('href').slice(1)).catch(()=>setWarning(t().screenError));return;}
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
  try{settings=await db.setSettings({[field]:event.target.value});render();}catch{setWarning(t().storeError);}
});
window.addEventListener('popstate',()=>route(location.hash.slice(1)||'home',false).catch(()=>setWarning(t().screenError)));
window.addEventListener('hashchange',()=>{if(screen!==location.hash.slice(1))route(location.hash.slice(1)||'home',false).catch(()=>setWarning(t().screenError));});
window.addEventListener('beforeunload',e=>{if(screen==='teacher'&&(dirty||recIndex!==null)){e.preventDefault();e.returnValue='';}});
window.addEventListener('pagehide',()=>{pauseSession();clearRecording();db?.close();});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){
    if(screen==='practice'&&session){pauseSession();response=t().readyStart;render();}
    dismissVideo();
    if(screen==='teacher'&&rec)rec.stop();
  }
});
boot();