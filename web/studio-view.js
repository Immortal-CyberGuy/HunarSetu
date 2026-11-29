import {exhibitText} from './exhibit-view.js';
const en={
  workspace:'Practice studio',workshop:'Workshop',guide:'Help',record:'Lesson recorder',
  overview:'Voice-guided weaving lessons for carpet apprentices.',
  selected:'Selected lesson',workbench:'Your workbench',groupLabel:'knot groups',
  recordTitle:'Record a lesson',recordHint:'Record once or add an audio file. Review the practice steps made from your voice.',
  libraryTitle:'Lesson library',libraryHint:'Choose a learner, switch motifs, or share a saved lesson.',
  voiceTitle:'Voice settings',voiceHint:'Choose how you speak to the app and hear its replies.',
  explore:'View in 3D',close3d:'Close 3D',loading:'Opening 3D…',model:'Illustrative woven motif',
  rotate:'Drag to rotate, or use the arrow keys. Home resets the view.',
  no3d:'This device can display the still preview.',collection:'Studio tools',
  progress:'Practice progress',call:'Current call',atLoom:'Practice session',
  controls:'Practice controls',language:'Language and voice',share:'Share saved lesson'
};
const hi={
  workspace:'अभ्यास स्टूडियो',workshop:'कार्यशाला',guide:'सहायता',record:'पाठ रिकॉर्डर',
  overview:'कालीन बुनाई सीखने के लिए आवाज़ से चलने वाले पाठ।',selected:'चुना हुआ पाठ',workbench:'आपकी कार्यशाला',groupLabel:'गाँठ समूह',
  recordTitle:'पाठ रिकॉर्ड करें',recordHint:'पूरा पाठ एक बार रिकॉर्ड करें या ऑडियो चुनें। फिर अपनी आवाज़ से बने हिस्से जाँचें।',
  libraryTitle:'पाठ संग्रह',libraryHint:'विद्यार्थी या डिज़ाइन चुनें और सहेजा हुआ पाठ साझा करें।',
  voiceTitle:'आवाज़ की सेटिंग',voiceHint:'आदेश और उत्तर की भाषा चुनें।',
  explore:'3D में देखें',close3d:'3D बंद करें',loading:'3D खुल रहा है…',model:'बुने हुए डिज़ाइन का उदाहरण',
  rotate:'घुमाने के लिए खींचें या तीर कुंजियाँ दबाएँ। Home से दृश्य रीसेट करें।',
  no3d:'इस डिवाइस पर स्थिर चित्र दिखाया गया है।',collection:'स्टूडियो उपकरण',
  progress:'अभ्यास की प्रगति',call:'मौजूदा निर्देश',atLoom:'अभ्यास सत्र',
  controls:'अभ्यास नियंत्रण',language:'भाषा और आवाज़',share:'सहेजा पाठ साझा करें'
};
export const studioText=lang=>lang==='hi'?hi:en;
export function icon(name){
  return '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="/ui-dist/icons.svg#'+name+'"></use></svg>';
}
export function navigation(lang,screen,external=false,learnerLabels=null){
  const t=studioText(lang),prefix=external?'/':'';
  const learner=['home','practice','help','shared'].includes(screen);
  const links=learner ? [
    [prefix+'#home',learnerLabels?.home||t.workspace,'layout-grid',screen==='home'||screen==='practice'],
    ...(['home','practice'].includes(screen)?[['#voice-settings',learnerLabels?.settings||t.language,'settings-2',false]]:[]),
    [prefix+'#help',learnerLabels?.help||t.guide,'circle-help',screen==='help']
  ]:[
    [prefix+'#home',t.workspace,'layout-grid',false], [prefix+'#teacher',t.record,'mic',screen==='teacher'],
    ['/workshop.html',t.workshop,'layers',screen==='workshop'],[prefix+'#help',t.guide,'circle-help',screen==='help']
  ];
  const short=learner ? links.map(link=>link[1]) : (lang==='hi'?['स्टूडियो','रिकॉर्ड','कार्यशाला','सहायता']:['Studio','Recorder','Workshop','Help']);
  return links.map(([url,label,glyph,active],i)=>'<a href="'+url+'" '+(active?'aria-current="page"':'')+'>'+icon(glyph)+'<span class="nav-full">'+label+'</span><span class="nav-short">'+short[i]+'</span></a>').join('');
}
export function heading(title,description){
  return '<div class="view-heading"><h1>'+title+'</h1>'+(description?'<p>'+description+'</p>':'')+'</div>';
}
let activeExhibit=null;
let requestVersion=0;

function sceneName(stage) {
  return ['knots','plain-weave'].includes(stage.dataset.scene)?stage.dataset.scene:'loom';
}

function parts(art) {
  return {art,stage:art.querySelector('[data-loom-stage]'),button:art.querySelector('[data-loom-toggle]'),
    status:art.querySelector('.art-status') || art.querySelector('[role=status]')};
}

function display(record,open,notice='') {
  const {stage,button,status,language}=record;
  const t=exhibitText(language);
  button?.setAttribute('aria-pressed',String(open));
  const label=button?.querySelector('span');
  if(label)label.textContent=open?t.close3d:t.explore;
  if(status)status.textContent=notice;
  if(open){
    stage.tabIndex=0;
    stage.setAttribute('role','group');
    stage.setAttribute('aria-label',t[sceneName(stage)]+'. '+t.rotate);
  }else{
    stage.removeAttribute('tabindex');stage.removeAttribute('role');stage.removeAttribute('aria-label');
  }
}

export function closeLoom(){
  requestVersion++;
  const old=activeExhibit;
  if(!old)return;
  activeExhibit=null;
  old.stage.removeEventListener('loomcontextlost',old.onLost);
  old.dispose();display(old,false);
}

export function detachLoom(){
  // The renderer and orbit belong to the lesson, so a microphone/status rerender can reuse them.
  requestVersion++;
  return activeExhibit?{record:activeExhibit,focused:document.activeElement===activeExhibit.stage}:null;
}

export function restoreLoom(snapshot,root,language){
  if(!snapshot || activeExhibit!==snapshot.record)return;
  const old=snapshot.record;
  const key=old.stage.dataset.exhibitKey;
  const wanted=[...root.querySelectorAll('[data-loom-stage]')].find(stage=>
    stage.dataset.exhibitKey===key && sceneName(stage)===sceneName(old.stage));
  if(!wanted){closeLoom();return;}
  const art=wanted.closest('.hero-art');
  if(!art){closeLoom();return;}
  const next=parts(art);
  wanted.replaceWith(old.stage);
  const canvas=old.stage.querySelector('canvas');
  for(const child of [...old.stage.childNodes])if(child!==canvas)child.remove();
  for(const fallback of [...wanted.childNodes])old.stage.insertBefore(fallback,canvas);
  if(wanted.hasAttribute('data-step'))old.stage.dataset.step=wanted.dataset.step;
  old.art=next.art;old.button=next.button;old.status=next.status;old.language=language;
  try{
    old.dispose.updateStep?.(old.stage.dataset.step);
    display(old,true,exhibitText(language).rotate);
    if(snapshot.focused)old.stage.focus({preventScroll:true});
  }catch{
    closeLoom();
    if(next.status)next.status.textContent=exhibitText(language).no3d;
  }
}

export async function toggleLoom(button,language){
  const art=button.closest('.hero-art');
  if(!art)return;
  const view=parts(art),t=exhibitText(language);
  if(!view.stage)return;
  if(activeExhibit?.stage===view.stage){closeLoom();return;}
  closeLoom();
  const version=++requestVersion;
  button.disabled=true;
  const label=button.querySelector('span');
  if(label)label.textContent=t.loading;
  try{
    const {mountLoom}=await import('/ui-dist/loom-scene.js');
    if(!view.stage.isConnected||version!==requestVersion)return;
    const dispose=mountLoom(view.stage);
    if(typeof dispose!=='function')throw Error('Renderer unavailable');
    if(!view.stage.isConnected||version!==requestVersion){dispose();return;}
    const record={...view,language,dispose,onLost:null};
    record.onLost=()=>{
      if(activeExhibit!==record)return;
      closeLoom();
      if(record.status)record.status.textContent=exhibitText(record.language).no3d;
    };
    activeExhibit=record;
    view.stage.addEventListener('loomcontextlost',record.onLost,{once:true});
    display(record,true,t.rotate);view.stage.focus({preventScroll:true});
  }catch{
    if(view.stage.isConnected&&version===requestVersion)display({...view,language},false,t.no3d);
  }finally{button.disabled=false;}
}
