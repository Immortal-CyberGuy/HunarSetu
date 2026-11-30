import {microphoneRecorder} from './audio.js';
import {icon} from './studio-view.js';
import {MAX_SECONDS,readLessonAudio,reviewSegments,waveClip} from './take-audio.js';
import {takeText} from './take-copy.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2,'0');
const secs = time => Number(time.toFixed(3));
const action = (key,label,primary=false,glyph='') => '<button type="button" data-take="'+key+'" class="'+(primary?'primary':'')+'">'+(glyph?icon(glyph):'')+escape(label)+'</button>';

export class LessonComposer {
  constructor({language,publish,mayStart,onActive}) {
    this.copy = takeText(language,MAX_SECONDS);
    this.language = 'auto';
    this.publish = publish;
    this.mayStart = mayStart;
    this.onActive = onActive;
    this.host = document.createElement('section');
    this.host.className = 'lesson-composer';
    this.host.setAttribute('aria-labelledby','take-heading');
    this.host.addEventListener('click',event => {
      const button = event.target.closest('[data-take]');
      if (button && !button.disabled) this.act(button.dataset.take);
    });
    this.host.addEventListener('change',event => {
      const el = event.target;
      if (el.id === 'take-file' && el.files[0]) this.choose(el.files[0]);
      if (el.id === 'take-language') this.language = el.value;
      if (el.dataset.cut !== undefined) this.setCut(Number(el.dataset.cut),Number(el.value));
    });
    this.host.addEventListener('input',event => {
      const el = event.target;
      if (el.id === 'take-name') this.title = el.value;
      if (el.dataset.words !== undefined) {this.parts[Number(el.dataset.words)].transcript = el.value;this.markEdited();}
    });
    this.token = 0;
    this.reset();
  }
  get pending() { return this.state !== 'idle' && this.state !== 'saved'; }
  reset() {
    this.token++; clearTimeout(this.limit); clearTimeout(this.fastTimer); clearInterval(this.tick);
    this.fastController?.abort();this.fastController=null;this.alternative=null;this.suggestions='';this.userEdited=false;
    this.controller?.abort(); this.controller=null;
    this.recorder?.stop(); this.recorder=null;
    this.stopPreview(); this.player?.pause(); this.player=null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url=null; this.audio=null; this.file=null; this.parts=[]; this.title=''; this.notice='';
    this.state='idle'; this.render();
  }
  finishCapture() { this.recorder?.stop(); }
  languageField() {
    const c=this.copy;
    return '<label class="take-field" for="take-language">'+c.audioLanguage+'<select id="take-language">'+
      ['auto','en','hi','other'].map(key=>'<option value="'+key+'" '+(key===this.language?'selected':'')+'>'+c[key]+'</option>').join('')+
      '</select></label>';
  }
  say(key) {
    this.notice=key;
    const node=this.host.querySelector('.take-notice');
    if (node) { node.hidden=!key; node.textContent=this.copy[key]||key; }
  }
  render() {
    const c=this.copy, state=this.state;
    this.stopPreview(); this.player?.pause();
    let content;
    let heading=c.recordTitle;
    if (state==='idle') {
      content='<p>'+c.lead+'</p><div class="take-source">'+this.languageField()+
        '<div class="actions">'+action('record',c.record,true,'mic')+
        '<label class="btn take-file">'+icon('audio-lines')+c.upload+'<input type="file" id="take-file" accept="audio/*,.m4a,.wav,.mp3,.ogg,.webm,.flac,.aac"></label></div></div>'+
        '<p class="take-help">'+c.langHint+'</p><p class="take-help">'+c.limit+' '+c.capturePrivacy+'</p><div class="actions">'+action('sample',c.sample)+'</div>';
    } else if (state==='requesting'||state==='recording') {
      content='<p role="status">'+(state==='recording'?'<span class="record-light"></span> '+c.recording+' <span id="take-time">0:00</span>':c.permission)+'</p><div class="actions">'+
        (state==='recording'?action('stop',c.stop,true):'')+action('cancel',c.cancel)+'</div>';
    } else if (state==='decoding'||state==='analyzing') {
      content='<p role="status">'+(state==='decoding'?c.decode:c.analyse)+'</p><p class="take-help">'+c.wait+'</p><div class="actions">'+(state==='analyzing'&&this.language!=='other'?action('fast',c.reviewNow,true):'')+action('cancel',c.cancel)+'</div>';
    } else if (state==='failed') {
      content=this.languageField()+'<div class="actions">'+action('retry',c.retry,true)+action('replace',c.change)+'</div>';
    } else if (state==='saved') {
      heading=c.saved;
      content='<p><strong>'+escape(this.title)+'</strong> · '+this.parts.length+' '+(this.parts.length===1?c.step.toLocaleLowerCase():c.steps)+'</p>'+
        '<div class="actions"><a class="btn primary" href="/workshop.html#share">'+c.share+'</a><a class="btn" href="#home">'+c.practice+'</a>'+
        action('another',c.another)+'</div><p class="take-help">'+c.editSaved+'</p>';
    } else {
      heading=c.review;
      content='<p>'+c.howReview+'</p><p class="take-help">'+(this.method==='transcript'?c.draft:c.pauses)+'</p>'+
        '<div id="take-suggestions" aria-live="polite"></div><label class="take-field take-name" for="take-name">'+c.title+'<input id="take-name" maxlength="80" required placeholder="'+c.placeholder+'" value="'+escape(this.title)+'"></label>'+
        '<div class="take-timeline"><label for="take-player">'+c.full+' · '+clock(this.audio.duration)+'</label><audio id="take-player" aria-label="'+c.full+'" controls preload="metadata"></audio>'+
        '<div class="actions">'+action('split',c.split)+'</div><p class="take-help">'+c.splitTip+'</p></div>'+
        '<ol class="take-steps">'+this.parts.map((part,i)=>'<li><div class="take-step-head"><h3>'+c.step+' '+(i+1)+'</h3><span>'+clock(part.start)+' – '+clock(part.end)+'</span></div>'+
          '<label class="take-field">'+c.words+'<textarea rows="2" maxlength="1200" data-words="'+i+'">'+escape(part.transcript)+'</textarea></label>'+
          '<div class="take-step-actions">'+(i<this.parts.length-1?'<label class="take-field">'+c.end+'<input type="number" step="any" data-cut="'+i+'" value="'+secs(part.end)+'"></label>':'')+
          '<div class="actions">'+action('play-'+i,c.listen,false,'play')+(i<this.parts.length-1?action('join-'+i,c.merge):'')+'</div></div></li>').join('')+'</ol>'+
        '<div class="actions">'+action('save',state==='saving'?c.saving:c.save,true,'check')+action('replace',c.change)+'</div>';
    }
    const oldTime=this.player?.currentTime||0;
    this.host.innerHTML='<h2 id="take-heading">'+heading+'</h2>'+content+'<p class="notice take-notice" role="alert" hidden></p>';
    this.player=this.host.querySelector('audio');
    if (this.player) {
      const player=this.player;
      player.src=this.url;
      if (oldTime>0) player.addEventListener('loadedmetadata',()=>{player.currentTime=Math.min(oldTime,this.audio?.duration||0);},{once:true});
      player.addEventListener('play',()=>this.stopPreview());
    }
    if (state==='saving') this.host.querySelectorAll('button,input,textarea').forEach(el=>{el.disabled=true;});
    this.say(this.notice); this.renderSuggestions(); this.onActive(this.pending);
  }
  allowed() {
    const issue=this.mayStart();
    if(issue){this.say(issue);return false;}
    return true;
  }
  stopPreview() {
    if (!this.previewAudio) return;
    this.previewAudio.pause(); this.previewAudio.removeAttribute('src'); this.previewAudio.load();
    URL.revokeObjectURL(this.previewUrl); this.previewAudio=null; this.previewUrl=null;
  }
  async sample() {
    if(this.state!=='idle'||!this.allowed())return;
    const token=++this.token;
    this.state='decoding';this.notice='';this.render();
    const request=new AbortController();this.controller=request;
    try{
      const response=await fetch('/assets/lesson-example.wav',{signal:request.signal});
      if(!response.ok)throw new Error('sample');
      const blob=await response.blob();
      if(token!==this.token)return;
      this.title=this.copy.sampleTitle;this.language='en';
      await this.process(blob,token);
    }catch{
      if(token===this.token){this.reset();this.say('sampleError');}
    }finally{if(this.controller===request)this.controller=null;}
  }
  async record() {
    if (this.state!=='idle'||!this.allowed()) return;
    const token=++this.token;
    this.notice=''; this.state='requesting'; this.render();
    try {
      const mic=await microphoneRecorder();
      if(token!==this.token){mic.result.catch(()=>{});mic.stop();return;}
      this.recorder=mic; this.state='recording'; this.render();
      const started=Date.now();
      this.tick=setInterval(()=>{const target=this.host.querySelector('#take-time');if(target)target.textContent=clock((Date.now()-started)/1000);},300);
      this.limit=setTimeout(()=>mic.stop(),MAX_SECONDS*1000-500);
      const blob=await mic.result;
      if(token!==this.token)return;
      clearInterval(this.tick);clearTimeout(this.limit);this.recorder=null;
      this.title=this.copy.newTitle;
      await this.process(blob,token);
    } catch {
      if(token!==this.token)return;
      const wasRecording=this.state==='recording';
      this.reset(); this.say(wasRecording?'captureErr':'permissionErr');
    }
  }
  async choose(file) {
    if(this.state!=='idle'||!this.allowed())return;
    this.title=file.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim().slice(0,80)||this.copy.newTitle;
    await this.process(file,++this.token);
  }
  async process(file,token) {
    this.file=file; this.notice='';
    if(!this.audio){
      this.state='decoding'; this.render();
      try {
        const audio=await readLessonAudio(file);
        if(token!==this.token)return;
        this.audio=audio;
      }catch(error){
        if(token!==this.token)return;
        this.reset();
        this.say(({size:'size',duration:'duration',unsupported:'unsupported'})[error.message]||'decodeErr');return;
      }
    }
    this.state='analyzing'; this.render();
    this.controller=new AbortController();
    const active=this.controller;
    const fastTimer=this.language==='other'?null:setTimeout(()=>this.fastReview(token),10000);
    this.fastTimer=fastTimer;
    const timeout=setTimeout(()=>active.abort(),12*60*1000);
    try {
      const response=await fetch('/api/lesson-draft?language='+encodeURIComponent(this.language),{
        method:'POST',body:this.audio.request,headers:{'Content-Type':'audio/wav'},signal:active.signal
      });
      if(!response.ok)throw new Error(response.status===422?'blank':response.status===413?'duration':response.status===503||response.status===429?'busy':'service');
      const draft=await response.json();
      if(token!==this.token)return;
      if(this.state==='saved'||!this.audio)return;
      const parts=reviewSegments(draft,this.audio.duration);
      this.recognizedLanguage=['en','hi'].includes(draft.language)?draft.language:'und';
      if(this.state==='review'||this.state==='saving'){
        this.alternative=draft.method==='transcript'?{parts}:null;
        this.suggestions=this.alternative?'':'noWords';this.renderSuggestions();
      }else{
        this.parts=parts;this.method=draft.method;this.openReview();
      }
    } catch(error) {
      if(token!==this.token)return;
      if(this.state==='review'||this.state==='saving'){
        this.suggestions='noWords';this.renderSuggestions();
      }else if(this.state!=='saved'){
        this.state='failed';this.notice=['blank','duration','busy','response'].includes(error.message)?error.message:'service';this.render();
      }
    } finally {clearTimeout(timeout);clearTimeout(fastTimer);if(this.controller===active)this.controller=null;}
  }
  renderSuggestions() {
    const host=this.host.querySelector('#take-suggestions'),c=this.copy;
    if(!host)return;
    if(this.alternative){
      host.innerHTML='<details><summary>'+c.readyWords+'</summary><ol>'+
        this.alternative.parts.map(p=>'<li>'+clock(p.start)+' · '+escape(p.transcript)+'</li>').join('')+'</ol></details>'+
        (this.userEdited?'<p>'+c.copyWords+'</p>':action('use-suggestions',c.useWords));
    }else host.textContent=this.suggestions?c[this.suggestions]:'';
  }
  markEdited(){
    if(this.userEdited)return;
    this.userEdited=true;this.renderSuggestions();
  }
  async fastReview(token) {
    if(token!==this.token||this.state!=='analyzing'||this.language==='other'||this.fastController)return;
    const controller=new AbortController();this.fastController=controller;
    const button=this.host.querySelector('[data-take="fast"]');
    if(button)button.disabled=true;
    try {
      const response=await fetch('/api/lesson-draft?language=other',{method:'POST',body:this.audio.request,headers:{'Content-Type':'audio/wav'},signal:controller.signal});
      if(!response.ok)throw new Error('service');
      const draft=await response.json();
      if(token!==this.token||this.state!=='analyzing')return;
      this.parts=reviewSegments(draft,this.audio.duration);this.method='pauses';this.recognizedLanguage='und';
      this.suggestions='pendingWords';this.openReview();
    }catch{
      if(token===this.token&&this.state==='analyzing'&&button)button.disabled=false;
    }finally{if(this.fastController===controller)this.fastController=null;}
  }
  openReview() {
    this.url=URL.createObjectURL(waveClip(this.audio.samples,this.audio.rate));
    this.state='review';this.render();
    this.host.querySelector('#take-name')?.focus({preventScroll:true});
  }
  setCut(index,end) {
    const part=this.parts[index], next=this.parts[index+1];
    if(!part||!next||this.state!=='review')return;
    if(!Number.isFinite(end)||end<part.start+.25||end>next.end-.25){
      this.host.querySelector('[data-cut="'+index+'"]').value=secs(part.end);
      this.say('invalidEnd');return;
    }
    part.end=end; next.start=end;this.markEdited();
    // Preserve keyboard focus and in-progress text edits as a time field loses focus.
    const ranges=this.host.querySelectorAll('.take-step-head span');
    ranges[index].textContent=clock(part.start)+' – '+clock(end);
    ranges[index+1].textContent=clock(end)+' – '+clock(next.end);
    this.say('');
  }
  async act(key) {
    if (key==='record'){await this.record();return;}
    if (key==='sample'){await this.sample();return;}
    if (key==='stop'){this.finishCapture();return;}
    if (key==='fast'){await this.fastReview(this.token);return;}
    if (key==='retry'&&this.state==='failed'){await this.process(this.file,++this.token);return;}
    if (key==='another'||key==='cancel'||key==='replace'){
      if(key==='replace'&&this.state==='review'&&!window.confirm(this.copy.confirmDiscard))return;
      this.reset();return;
    }
    if (this.state!=='review')return;
    if(key==='use-suggestions'&&this.alternative&&!this.userEdited){
      this.parts=this.alternative.parts;this.method='transcript';this.alternative=null;this.suggestions='';
      this.render();return;
    }
    const index=Number(key.split('-')[1]),part=this.parts[index];
    if (key.startsWith('play-')&&part){
      this.stopPreview();this.player.pause();this.player.currentTime=part.start;
      const clip=waveClip(this.audio.samples,this.audio.rate,part.start,part.end);
      this.previewUrl=URL.createObjectURL(clip);
      const preview=new Audio(this.previewUrl);this.previewAudio=preview;
      preview.onended=()=>{if(preview===this.previewAudio)this.stopPreview();};
      try { await preview.play(); }
      catch { if(preview===this.previewAudio){this.stopPreview();this.say('playErr');} }
      return;
    }
    if(key.startsWith('join-')&&part&&this.parts[index+1]){
      this.markEdited();const next=this.parts.splice(index+1,1)[0];
      part.end=next.end;part.transcript=[part.transcript,next.transcript].filter(Boolean).join(' ').slice(0,1200);
      this.notice='';this.render();this.host.querySelector('[data-take="play-'+index+'"]')?.focus();return;
    }
    if(key==='split'){
      if(this.parts.length>=6){this.say('six');return;}
      const time=secs(this.player.currentTime);
      const i=this.parts.findIndex(item=>time>=item.start+.25&&time<=item.end-.25);
      if (i<0){this.say('minCut');return;}
      this.markEdited();const p=this.parts[i];
      this.parts.splice(i+1,0,{start:time,end:p.end,transcript:''}); p.end=time;
      this.notice='';this.render();this.host.querySelector('[data-words="'+(i+1)+'"]')?.focus();return;
    }
    if(key==='save'){
      const title=this.title.trim(), token=this.token;
      if(!title){this.say('noTitle');this.host.querySelector('#take-name').focus();return;}
      this.state='saving';this.notice='';this.render();
      try {
        const groups=this.parts.map(({start,end,transcript})=>({source:'teacher',transcript:transcript.trim(),blob:waveClip(this.audio.samples,this.audio.rate,start,end)}));
        await this.publish({title,groups,language:['en','hi'].includes(this.language)?this.language:this.recognizedLanguage});
        if(token!==this.token)return;
        this.title=title;this.state='saved';this.audio=null;this.file=null;this.controller?.abort();this.fastController?.abort();
        URL.revokeObjectURL(this.url);this.url=null;
      } catch {if(token!==this.token)return;this.state='review';this.notice='saveErr';}
      this.render();
      if(this.state==='saved')this.host.querySelector('.btn.primary')?.focus({preventScroll:true});
    }
  }
}
