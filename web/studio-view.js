import {exhibitText} from './exhibit-view.js';
const en={
  workspace:'Practice studio',workshop:'Workshop',guide:'Help',record:'Lesson recorder',
  overview:'Voice-guided weaving lessons for carpet apprentices.',
  selected:'Selected lesson',workbench:'Your workbench',groupLabel:'knot groups',
  recordTitle:'Record a lesson',recordHint:'Record once or add an audio file. Review the practice steps made from your voice.',
  libraryTitle:'Lesson library',libraryHint:'Choose a learner, switch motifs, or share a saved lesson.',
  voiceTitle:'Voice settings',voiceHint:'Choose how you speak to the app and hear its replies.',
  collection:'Studio tools',
  progress:'Practice progress',call:'Current call',atLoom:'Practice session',
  controls:'Practice controls',language:'Language and voice',share:'Share saved lesson'
};
const hi={
  workspace:'अभ्यास स्टूडियो',workshop:'कार्यशाला',guide:'सहायता',record:'पाठ रिकॉर्डर',
  overview:'कालीन बुनाई सीखने के लिए आवाज़ से चलने वाले पाठ।',selected:'चुना हुआ पाठ',workbench:'आपकी कार्यशाला',groupLabel:'गाँठ समूह',
  recordTitle:'पाठ रिकॉर्ड करें',recordHint:'पूरा पाठ एक बार रिकॉर्ड करें या ऑडियो चुनें। फिर अपनी आवाज़ से बने हिस्से जाँचें।',
  libraryTitle:'पाठ संग्रह',libraryHint:'विद्यार्थी या डिज़ाइन चुनें और सहेजा हुआ पाठ साझा करें।',
  voiceTitle:'आवाज़ की सेटिंग',voiceHint:'आदेश और उत्तर की भाषा चुनें।',
  collection:'स्टूडियो उपकरण',
  progress:'अभ्यास की प्रगति',call:'मौजूदा निर्देश',atLoom:'अभ्यास सत्र',
  controls:'अभ्यास नियंत्रण',language:'भाषा और आवाज़',share:'सहेजा पाठ साझा करें'
};
export const studioText=lang=>lang==='hi'?hi:en;
export function icon(name){
  return '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="/ui-dist/icons.svg#'+name+'"></use></svg>';
}
const destinations={
  en:['Home','Lessons','Practice','Language'], hi:['होम','पाठ','अभ्यास','भाषा'],
  bn:['হোম','পাঠ','অনুশীলন','ভাষা'], ta:['முகப்பு','பாடங்கள்','பயிற்சி','மொழி'],
  te:['హోమ్','పాఠాలు','అభ్యాసం','భాష'], mr:['मुख्यपृष्ठ','धडे','सराव','भाषा'],
  gu:['મુખ્ય પૃષ્ઠ','પાઠ','અભ્યાસ','ભાષા'], kn:['ಮುಖಪುಟ','ಪಾಠಗಳು','ಅಭ್ಯಾಸ','ಭಾಷೆ'],
  ml:['മുഖപ്പ്','പാഠങ്ങൾ','പരിശീലനം','ഭാഷ'], pa:['ਮੁੱਖ ਪੰਨਾ','ਪਾਠ','ਅਭਿਆਸ','ਭਾਸ਼ਾ'],
  ur:['ہوم','اسباق','مشق','زبان']
};
export function studioDestinations(lang){
  const [home,lessons,practice,language]=destinations[lang]||destinations.en;
  return {home,lessons,practice,language};
}
export function navigation(lang,screen,external=false,learnerLabels=null){
  const t=studioText(lang),prefix=external?'/':'';
  const learner=['home','lessons','practice','settings','help','shared'].includes(screen);
  const d=studioDestinations(lang);
  const links=learner ? [
    [prefix+'#home',d.home,'layout-grid',screen==='home',d.home],
    [prefix+'#lessons',d.lessons,'library',screen==='lessons',d.lessons],
    [prefix+'#practice',d.practice,'play',screen==='practice',d.practice],
    [prefix+'#settings',learnerLabels?.settings||t.language,'settings-2',screen==='settings',d.language],
    [prefix+'#help',learnerLabels?.help||t.guide,'circle-help',screen==='help',learnerLabels?.help||t.guide]
  ]:[
    [prefix+'#home',t.workspace,'layout-grid',false], [prefix+'#teacher',t.record,'mic',screen==='teacher'],
    ['/workshop.html',t.workshop,'layers',screen==='workshop'],[prefix+'#help',t.guide,'circle-help',screen==='help']
  ];
  const short=lang==='hi'?['स्टूडियो','रिकॉर्ड','कार्यशाला','सहायता']:['Studio','Recorder','Workshop','Help'];
  return links.map(([url,label,glyph,active,mobile],i)=>'<a href="'+url+'" '+(active?'aria-current="page"':'')+'>'+icon(glyph)+'<span class="nav-full">'+label+'</span><span class="nav-short">'+(mobile||short[i])+'</span></a>').join('');
}
export function heading(title,description){
  return '<div class="view-heading"><h1>'+title+'</h1>'+(description?'<p>'+description+'</p>':'')+'</div>';
}
// The learner screen contains one main exhibit. Keep its camera and WebGL context
// across updates to the microphone, progress or coach reply.
let activeExhibit = null;

export function closeLoom() {
  const record = activeExhibit;
  if (!record) return;
  activeExhibit = null;
  record.observer?.disconnect();
  record.events.abort();
  record.dispose?.();
}

function describeStage(record) {
  const {stage, language} = record;
  const text = exhibitText(language);
  if (record.dispose) {
    stage.tabIndex = 0;
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', text[stage.dataset.scene] + '. ' + text.rotate);
    stage.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Home');
  } else {
    stage.removeAttribute('tabindex');
    stage.removeAttribute('role');
    stage.removeAttribute('aria-label');
    stage.removeAttribute('aria-keyshortcuts');
    if (stage.dataset.exhibitState === 'fallback') {
      stage.querySelector('img')?.setAttribute('title', text.no3d);
    }
  }
}

function usePoster(record) {
  record.dispose?.();
  record.dispose = null;
  record.stage.dataset.exhibitState = 'fallback';
  record.observer?.disconnect();
  record.events.abort();
  describeStage(record);
}

function canDraw(record) {
  return activeExhibit === record && record.stage.isConnected && record.visible && !document.hidden;
}

async function refreshExhibit(record) {
  const {stage} = record;
  if (!canDraw(record) || stage.dataset.exhibitState === 'fallback') return;
  try {
    if (!record.dispose) {
      if (record.loading) return;
      record.loading = true;
      stage.dataset.exhibitState = 'loading';
      try {
        const {mountLoom} = await import('/ui-dist/loom-scene.js');
        if (!canDraw(record)) {
          stage.dataset.exhibitState = 'waiting';
          return;
        }
        record.dispose = mountLoom(stage);
        record.renderedStep = stage.dataset.step;
        stage.dataset.exhibitState = 'ready';
        describeStage(record);
      } finally {
        record.loading = false;
      }
    } else if (record.renderedStep !== stage.dataset.step) {
      record.dispose.updateStep(stage.dataset.step);
      record.renderedStep = stage.dataset.step;
    }
  } catch {
    if (activeExhibit === record) usePoster(record);
  }
}

export function syncLoom(root, language, focusedKey) {
  const wanted = root.querySelector('[data-loom-stage]');
  const existing = activeExhibit;
  if (wanted && existing && wanted.dataset.exhibitKey === existing.stage.dataset.exhibitKey &&
      wanted.dataset.scene === existing.stage.dataset.scene) {
    const {stage} = existing;
    const oldPoster = stage.querySelector('img');
    const newPoster = wanted.querySelector('img');
    if (oldPoster.getAttribute('src') !== newPoster.getAttribute('src')) oldPoster.src = newPoster.src;
    oldPoster.alt = newPoster.alt;
    stage.dataset.step = wanted.dataset.step;
    existing.language = language;
    wanted.replaceWith(stage);
    existing.dispose?.reattach();
    describeStage(existing);
    if (existing.dispose && focusedKey === stage.dataset.exhibitKey) stage.focus({preventScroll:true});
    void refreshExhibit(existing);
    return;
  }

  closeLoom();
  if (!wanted) return;
  const record = {stage:wanted, language, visible:false, loading:false, dispose:null,
    observer:null, events:new AbortController()};
  activeExhibit = record;
  wanted.dataset.exhibitState = 'waiting';
  const options = {signal:record.events.signal};
  wanted.addEventListener('loomcontextlost', () => usePoster(record), options);
  document.addEventListener('visibilitychange', () => refreshExhibit(record), options);
  if (typeof IntersectionObserver !== 'function') {
    record.visible = true;
    void refreshExhibit(record);
    return;
  }
  record.observer = new IntersectionObserver(entries => {
    record.visible = entries[entries.length - 1].isIntersecting;
    if (record.visible) void refreshExhibit(record);
  }, {rootMargin:'64px'});
  record.observer.observe(wanted);
}
