import {icon} from './studio-view.js';
import {serviceError,quotaMessage} from './coach-service.js';
import {foldCopy,foldLabels} from './fold-copy.js';

export const dartRevision='paper-dart-v1';
const states=['one_corner','both_corners','unclear'];
const reference=state=>'/assets/paper-dart/'+state+'.png';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stopStream=stream=>stream?.getTracks().forEach(track=>track.stop());

export function foldCheckCard(language,disabled=false,atCheckpoint=true) {
  const c=foldCopy(language);
  return '<section class="fold-check-card" aria-labelledby="fold-check-title"><div class="fold-card-art" aria-hidden="true"><img src="'+reference('one_corner')+'" alt="" width="160" height="108"></div>'+
    '<div class="fold-card-copy"><h2 id="fold-check-title">'+escape(c.title)+'</h2><p>'+escape(c.intro)+'</p>'+
    '<button type="button" data-action="fold-check"'+(disabled?' disabled':'')+'>'+icon('eye')+escape(atCheckpoint?c.check:c.examples)+'</button></div></section>';
}

export function isFoldRequest(text) {
  const phrase=String(text).normalize('NFC').toLowerCase().replace(/[.,!?।؟]/gu,' ').trim().replace(/\s+/gu,' ');
  if(foldLabels.some(label=>label.normalize('NFC').toLowerCase()===phrase))return true;
  return /^(?:(?:please |can you |could you )?(?:look at mine|look at (?:my|this) (?:paper|plane|fold)|check my (?:fold|plane|paper))(?: please)?|(?:ये|यह|मेरा|इसे) (?:वाला |फोल्ड |कागज़ |कागज )?(?:देखो|देखिए|देखें)|(?:mera|ye|yeh|isko) (?:fold |paper )?dekho)$/u.test(phrase);
}

function action(name,label,primary=false,disabled=false) {
  return '<button type="button" data-fold-action="'+name+'"'+(primary?' class="primary"':'')+(disabled?' disabled':'')+'>'+escape(label)+'</button>';
}

/** Opens a camera only after the learner chooses it. Resolves with a server reply or null. */
export function openFoldCheck({language,configured,atCheckpoint,signal}) {
  if(signal.aborted)return Promise.resolve(null);
  const c=foldCopy(language);
  const panel=document.createElement('dialog');
  panel.id='fold-camera-dialog';panel.className='fold-dialog';
  panel.setAttribute('aria-labelledby','fold-dialog-title');
  panel.innerHTML='<div class="fold-dialog-body"><header><span class="fold-emblem" aria-hidden="true">'+icon('eye')+'</span>'+
    '<h2 id="fold-dialog-title">'+escape(c.title)+'</h2><button type="button" data-fold-action="close" aria-label="'+escape(c.close)+'">'+icon('x')+'</button></header>'+
    '<div class="fold-stage"></div><p role="status" class="fold-status"></p><div class="fold-actions"></div></div>';
  document.body.append(panel);
  const stage=panel.querySelector('.fold-stage'), actions=panel.querySelector('.fold-actions'), notice=panel.querySelector('.fold-status');
  let stream=null, image='', request=null, serial=0,closed=false,resolveResult;
  const result=new Promise(resolve=>{resolveResult=resolve;});
  const clearCamera=()=>{
    stopStream(stream);stream=null;
    const video=stage.querySelector('video');
    if(video)video.srcObject=null;
  };
  function finish(value=null) {
    if(closed)return;
    closed=true;serial++;clearCamera();image='';request?.abort();
    signal.removeEventListener('abort',onAbort);
    if(panel.open)panel.close();
    panel.remove();resolveResult(value);
  }
  const onAbort=()=>finish();
  signal.addEventListener('abort',onAbort,{once:true});
  panel.addEventListener('cancel',event=>{event.preventDefault();finish();});
  panel.addEventListener('close',()=>finish());
  function setStage(html,buttons,message='',focus='') {
    stage.innerHTML=html;actions.innerHTML=buttons;notice.textContent=message;
    if(focus)panel.querySelector('[data-fold-action="'+focus+'"]')?.focus();
  }
  function showIntro(error='') {
    clearCamera();image='';
    setStage('<div class="fold-intro"><img src="'+reference('both_corners')+'" width="600" height="400" alt=""><p>'+escape(c.privacy)+'</p></div>',
      action('open',c.open,true)+action('examples',c.examples),error||(!configured?c.keyless:''),'open');
  }
  function showExamples() {
    image='';clearCamera();
    const examples=states.map((state,i)=>'<figure><img alt="" src="'+reference(state)+'"><figcaption><strong>'+escape(c.views[i])+'</strong><span>'+escape(c.examplesText[i])+'</span></figcaption></figure>').join('');
    const heading=(atCheckpoint?'':'<p>'+escape(c.intro)+'</p>')+'<p class="fold-examples-label">'+escape(c.exampleLabel)+'</p>';
    setStage(heading+'<div class="fold-examples">'+examples+'</div>',atCheckpoint?action('back',c.back):action('close',c.close),'',atCheckpoint?'back':'close');
  }
  async function start() {
    if(!atCheckpoint)return;
    clearCamera();image='';
    const current=++serial;
    setStage('<div class="fold-wait">'+escape(c.starting)+'</div>',action('close',c.close));
    try {
      if(!navigator.mediaDevices?.getUserMedia){showIntro(c.cameraError);return;}
      const camera=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
      if(closed||current!==serial){stopStream(camera);return;}
      stream=camera;
      setStage('<div class="fold-frame"><video playsinline muted autoplay aria-label="'+escape(c.preview)+'"></video></div><p>'+escape(c.frame)+'</p>',action('capture',c.capture,true,true)+action('close',c.close));
      const video=stage.querySelector('video');
      const ready=()=>{if(!closed&&current===serial&&video.videoWidth&&video.videoHeight){const capture=actions.querySelector('[data-fold-action="capture"]');if(capture)capture.disabled=false;}};
      video.addEventListener('loadeddata',ready);video.addEventListener('canplay',ready);
      camera.getVideoTracks()[0]?.addEventListener('ended',()=>{if(!closed&&stream===camera)showIntro(c.cameraError);},{once:true});
      video.srcObject=camera;
      await video.play();ready();
    } catch { if(!closed&&current===serial)showIntro(c.cameraError); }
  }
  function capture() {
    const video=stage.querySelector('video');
    if(!video?.videoWidth||!video.videoHeight||!stream)return;
    try {
      const scale=Math.min(1,800/Math.max(video.videoWidth,video.videoHeight));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
      canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
      const jpeg=canvas.toDataURL('image/jpeg',0.8);
      if(!jpeg.startsWith('data:image/jpeg;base64,')||jpeg.length>550000)throw new Error('photo-format');
      serial++;image=jpeg;
      clearCamera();
      setStage('<div class="fold-frame"><img alt="'+escape(c.preview)+'"></div><p>'+escape(c.review)+'</p>',
        action('send',c.send,true,!configured)+action('retake',c.retake)+action('close',c.close),configured?'':c.keyless,configured?'send':'retake');
      stage.querySelector('.fold-frame img').src=image;
    } catch {showIntro(c.cameraError);}
  }
  async function send() {
    if(!image||!configured||request)return;
    const controller=new AbortController();request=controller;
    const timer=setTimeout(()=>controller.abort(),45000);
    actions.innerHTML=action('close',c.close);notice.textContent=c.checking;
    try {
      const response=await fetch('/api/learner/fold-check',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:controller.signal,
        body:JSON.stringify({image:image.slice(image.indexOf(',')+1),language})});
      if(!response.ok)throw await serviceError(response,'fold-service');
      const data=await response.json();
      if(!states.includes(data.state)||typeof data.reply!=='string'||!data.reply.trim()||data.reply.length>1400||data.language!==language)throw new Error('fold-protocol');
      finish(data);
    } catch(error) {
      if(!closed){
        notice.textContent=quotaMessage(error,language,c.unavailable)||c.unavailable;
        actions.innerHTML=action('send',c.send,true)+action('retake',c.retake)+action('close',c.close);
        actions.querySelector('button')?.focus();
      }
    } finally {clearTimeout(timer);request=null;}
  }
  panel.addEventListener('click',event=>{
    const button=event.target.closest('[data-fold-action]');
    if(!button||button.disabled)return;
    switch(button.dataset.foldAction){
      case 'close': finish();break;
      case 'back':showIntro();break;
      case 'examples':showExamples();break;
      case 'retake':case 'open':start();break;
      case 'capture':capture();break;
      case 'send':send();break;
    }
  });
  panel.showModal();
  if(atCheckpoint)showIntro();else showExamples();
  return result;
}
