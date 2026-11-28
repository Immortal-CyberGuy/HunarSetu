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
export function navigation(lang,screen,external=false){
  const t=studioText(lang),prefix=external?'/':'',short=lang==='hi'?['स्टूडियो','रिकॉर्ड','कार्यशाला','सहायता']:['Studio','Recorder','Workshop','Help'];
  return [[prefix+'#home',t.workspace,'layout-grid',screen==='home'||screen==='practice'],
    [prefix+'#teacher',t.record,'mic',screen==='teacher'],
    ['/workshop.html',t.workshop,'layers',screen==='workshop'],
    [prefix+'#help',t.guide,'circle-help',screen==='help']]
    .map(([url,label,glyph,active],i)=>'<a href="'+url+'" '+(active?'aria-current="page"':'')+'>'+icon(glyph)+'<span class="nav-full">'+label+'</span><span class="nav-short">'+short[i]+'</span></a>').join('');
}
export function heading(title,description){
  return '<div class="view-heading"><h1>'+title+'</h1>'+(description?'<p>'+description+'</p>':'')+'</div>';
}
export function toolsSection(t){
  const tools=[
    ['#teacher','mic','saffron',t.recordTitle,t.recordHint],
    ['/workshop.html','library','indigo',t.libraryTitle,t.libraryHint],
    ['#voice-settings','settings-2','sage',t.voiceTitle,t.voiceHint]
  ];
  return '<section class="workbench" aria-labelledby="workbench-title"><h2 id="workbench-title">'+t.workbench+'</h2><div class="tool-grid">'+
    tools.map(([href,glyph,swatch,title,description])=>'<a href="'+href+'" class="tool-card '+swatch+'"><div class="tool-art" aria-hidden="true"><img decoding="async" loading="lazy" src="/assets/studio/swatch-'+swatch+'.webp" alt=""><span class="tool-icon">'+icon(glyph)+'</span></div><div class="tool-details"><h3>'+title+'</h3><p>'+description+'</p></div></a>').join('')+'</div></section>';
}

let disposeScene=null;
export function closeLoom(){
  disposeScene?.();disposeScene=null;
}
export async function toggleLoom(button,lang){
  const art=button.closest('.hero-art'),stage=art.querySelector('[data-loom-stage]'),label=button.querySelector('span'),status=art.querySelector('[role=status]'),t=studioText(lang);
  if(button.getAttribute('aria-pressed')==='true'){
    closeLoom();stage.removeAttribute('tabindex');stage.removeAttribute('role');stage.removeAttribute('aria-label');
    button.setAttribute('aria-pressed','false');label.textContent=t.explore;status.textContent='';return;
  }
  button.disabled=true;label.textContent=t.loading;
  try {
    const {mountLoom}=await import('/ui-dist/loom-scene.js');
    if (!stage.isConnected) return;
    const stop=await mountLoom(stage);
    if (typeof stop!=='function') throw new Error('Renderer unavailable');
    if (!stage.isConnected) {stop();return;}
    function lost(){
      closeLoom();
      stage.removeAttribute('tabindex');stage.removeAttribute('role');stage.removeAttribute('aria-label');
      button.setAttribute('aria-pressed','false');label.textContent=t.explore;status.textContent=t.no3d;
    }
    stage.addEventListener('loomcontextlost',lost,{once:true});
    disposeScene=()=>{stage.removeEventListener('loomcontextlost',lost);stop();};stage.tabIndex=0;stage.setAttribute('role','group');stage.setAttribute('aria-label',t.model+'. '+t.rotate);
    button.setAttribute('aria-pressed','true');label.textContent=t.close3d;status.textContent=t.rotate;stage.focus({preventScroll:true});
  } catch {
    if (stage.isConnected) {label.textContent=t.explore;status.textContent=t.no3d;}
  } finally {button.disabled=false;}
}
