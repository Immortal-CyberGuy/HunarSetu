import {importCopy} from './tutorial-import-copy.js';
import {quotaMessage, serviceError} from './coach-service.js';

const languages = {en:'English',hi:'हिन्दी',bn:'বাংলা',ta:'தமிழ்',te:'తెలుగు',mr:'मराठी',gu:'ગુજરાતી',kn:'ಕನ್ನಡ',ml:'മലയാളം',pa:'ਪੰਜਾਬੀ',ur:'اردو'};
const labels = {
  en:['Import a tutorial','YouTube link','Use a transcript','Lesson language','Find the steps','Review your lesson','Save and practise','Source'],
  hi:['ट्यूटोरियल से सीखें','YouTube लिंक','ट्रांसक्रिप्ट इस्तेमाल करें','पाठ की भाषा','चरण खोजें','अपना पाठ देखें','सहेजें और अभ्यास करें','स्रोत'],
  bn:['টিউটোরিয়াল আনুন','YouTube লিঙ্ক','প্রতিলিপি ব্যবহার করুন','পাঠের ভাষা','ধাপ খুঁজুন','পাঠ দেখুন','সংরক্ষণ ও অনুশীলন','উৎস'],
  ta:['பயிற்சியை இறக்குமதி செய்','YouTube இணைப்பு','உரைப் பதிவைப் பயன்படுத்து','பாட மொழி','படிகளைக் கண்டறி','பாடத்தைச் சரிபார்','சேமித்து பயிற்சி செய்','மூலம்'],
  te:['ట్యుటోరియల్‌ను జోడించండి','YouTube లింక్','ట్రాన్స్‌క్రిప్ట్ వాడండి','పాఠం భాష','దశలు కనుగొనండి','పాఠాన్ని చూడండి','భద్రపరిచి సాధన చేయండి','మూలం'],
  mr:['ट्युटोरियल आयात करा','YouTube लिंक','प्रतिलेख वापरा','धड्याची भाषा','पायऱ्या शोधा','धडा तपासा','जतन करा आणि सराव करा','स्रोत'],
  gu:['ટ્યુટોરિયલ ઉમેરો','YouTube લિંક','ટ્રાન્સક્રિપ્ટ વાપરો','પાઠની ભાષા','પગલાં શોધો','પાઠ તપાસો','સાચવો અને અભ્યાસ કરો','સ્રોત'],
  kn:['ಟ್ಯುಟೋರಿಯಲ್ ಸೇರಿಸಿ','YouTube ಲಿಂಕ್','ಪ್ರತಿಲಿಪಿ ಬಳಸಿ','ಪಾಠದ ಭಾಷೆ','ಹಂತಗಳನ್ನು ಹುಡುಕಿ','ಪಾಠ ಪರಿಶೀಲಿಸಿ','ಉಳಿಸಿ ಮತ್ತು ಅಭ್ಯಾಸ ಮಾಡಿ','ಮೂಲ'],
  ml:['ട്യൂട്ടോറിയൽ ചേർക്കുക','YouTube ലിങ്ക്','ട്രാൻസ്‌ക്രിപ്റ്റ് ഉപയോഗിക്കുക','പാഠത്തിന്റെ ഭാഷ','ഘട്ടങ്ങൾ കണ്ടെത്തുക','പാഠം പരിശോധിക്കുക','സൂക്ഷിച്ച് പരിശീലിക്കുക','ഉറവിടം'],
  pa:['ਟਿਊਟੋਰਿਅਲ ਜੋੜੋ','YouTube ਲਿੰਕ','ਪ੍ਰਤੀਲਿਪੀ ਵਰਤੋ','ਪਾਠ ਦੀ ਭਾਸ਼ਾ','ਕਦਮ ਲੱਭੋ','ਪਾਠ ਵੇਖੋ','ਸੰਭਾਲੋ ਤੇ ਅਭਿਆਸ ਕਰੋ','ਸਰੋਤ'],
  ur:['ٹیوٹوریل شامل کریں','YouTube لنک','تحریری نقل استعمال کریں','سبق کی زبان','مراحل تلاش کریں','سبق کا جائزہ لیں','محفوظ کریں اور مشق کریں','ماخذ']
};
const ids = /^[A-Za-z0-9_-]{11}$/;
const escape = v => String(v??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const languageCode = value => Object.hasOwn(languages,String(value||'').split('-')[0]) ? String(value).split('-')[0] : 'en';

export function tutorialVideoId(value) {
  const raw=String(value||'').trim();
  if(!raw)return null;
  let url;
  try {url=new URL(raw.includes('://')?raw:'https://'+raw);} catch {throw new Error('invalid_url');}
  let id='';
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.port) throw new Error('invalid_url');
  if(url.hostname==='youtu.be')id=url.pathname.slice(1).replace(/\/$/,'');
  else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)){
    if(url.pathname==='/watch' && url.searchParams.getAll('v').length===1)id=url.searchParams.get('v');
    else id=url.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
  }
  if(!ids.test(id||''))throw new Error('invalid_url');
  return id;
}
const duration = s => (s>=3600?Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0');
export function tutorialSourceMarkup(lesson, stepIndex, locale=lesson?.language) {
  const c=importCopy[languageCode(locale)];
  const source=lesson?.tutorial;
  const e=lesson?.groups?.[stepIndex]?.sourceEvidence;
  if(!source||!e)return '';
  const hasVideo=typeof source.videoId==='string'&&ids.test(source.videoId);
  const timed=Number.isSafeInteger(e.start)&&e.start>=0;
  const span=timed?duration(e.start)+(Number.isSafeInteger(e.end)&&e.end>e.start?'–'+duration(e.end):'')
    :Array.isArray(e.lines)?c.span+' '+(e.lines[0]===e.lines[1]?e.lines[0]:e.lines.join('–')):c.sourceVideo;
  const title=e.kind==='shown'?c.shown:e.kind==='caption'?c.supplied:c.narration;
  const video=hasVideo?'https://www.youtube.com/watch?v='+source.videoId+(timed?'&t='+e.start+'s':''):'';
  const inside=video?'<a data-tutorial="source" rel="noopener noreferrer" target="_blank" href="'+escape(video)+'">'+escape(span)+' <span aria-hidden="true">↗</span></a>':'<span data-tutorial="source">'+escape(span)+'</span>';
  return '<aside class="tutorial-source-note" aria-label="'+escape(c.sourceVideo)+'"><div class="tutorial-evidence-line"><strong>'+escape((lesson.groups[stepIndex].edited?c.edited+' · ':'')+title)+'</strong>'+inside+'</div>'
    +(e.text?'<p dir="auto">'+escape(e.text)+'</p>':'')+(e.visualCue?'<p class="tutorial-visual" dir="auto"><strong>'+escape(c.look)+'</strong> '+escape(e.visualCue)+'</p>':'')+'</aside>';
}

export async function tutorialIdentity(videoId,transcript,language) {
  const material=JSON.stringify([videoId||'',transcript.trim().replace(/\r\n?/g,'\n'),language]);
  if(!globalThis.crypto?.subtle)return 'tutorial-'+globalThis.crypto.getRandomValues(new Uint32Array(4)).join('-');
  const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(material));
  return 'tutorial-'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

const errorKeys = {
  missing_source:'missing',invalid_url:'badUrl',invalid_captions:'badCaptions',invalid_tutorial:'badSteps',
  unavailable:'unavailable',nonprocedural:'nonprocedural',insufficient:'badSteps',import_not_configured:'noKey',
  credential_rejected:'noKey',model_unavailable:'noKey',provider_error:'generic',provider_timeout:'timeout',
  import_busy:'busy',too_large:'tooLarge',provider_network:'network'
};
function errorMessage(error,language) {
  const c=importCopy[languageCode(language)];
  return quotaMessage(error,language,c.limited) || c[errorKeys[error.message]] || (error.name==='TypeError'?c.network:c.generic);
}
function validDraft(lesson) {
  if(!lesson?.tutorial||!Array.isArray(lesson.groups)||lesson.groups.length<2||lesson.groups.length>24||
     !lesson.groups.every(g=>g.source==='tutorial'&&g.transcript?.trim()&&g.sourceEvidence?.text))throw new Error('invalid_tutorial');
  return lesson;
}

export async function saveTutorial(database, lesson) {
  const shelf=await database.learnerShelf([lesson]);
  const book=shelf.books.find(b=>b.revisionId===lesson.id);
  if(!book)throw new Error('The lesson could not be saved on this device.');
  await database.selectLearnerBook(book.id);
  return database.load();
}
export function openTutorialImporter({database,language='en',signal,onLesson=()=>{}}) {
  if(signal?.aborted)return Promise.resolve(null);
  const loc=languageCode(language), L=labels[loc], c=importCopy[loc];
  const existing=document.querySelector('#tutorial-import-dialog');
  if(existing)return Promise.resolve(null);
  const dialog=document.createElement('dialog');
  dialog.id='tutorial-import-dialog';dialog.className='tutorial-import';dialog.lang=loc;dialog.dir=loc==='ur'?'rtl':'ltr';dialog.setAttribute('aria-labelledby','tutorial-heading');
  const langOptions=Object.entries(languages).map(([id,name])=>'<option value="'+id+'"'+(id===loc?' selected':'')+'>'+escape(name)+'</option>').join('');
  dialog.innerHTML='<div class="tutorial-top"><span class="tutorial-emblem" aria-hidden="true">▤</span><h2 id="tutorial-heading">'+escape(L[0])+'</h2><button aria-label="'+escape(c.close)+'" data-tutorial="close" class="tutorial-close" type="button">×</button></div>'+
    '<form data-tutorial="form"><p class="tutorial-description">'+escape(c.description)+'</p>'+
    '<label for="tutorial-url">'+escape(L[1])+'</label><input id="tutorial-url" type="text" dir="ltr" inputmode="url" autocomplete="url" spellcheck="false" maxlength="2048" placeholder="https://www.youtube.com/watch?v=…">'+
    '<button type="button" class="tutorial-example" data-tutorial="example">'+escape(c.example)+'</button>'+
    '<details data-tutorial="captions"><summary data-tutorial="transcript-toggle">'+escape(L[2])+'</summary><label for="tutorial-transcript">'+escape(c.captions)+'</label>'+
    '<textarea id="tutorial-transcript" dir="auto" rows="5" maxlength="60000" placeholder="00:05 Fold the paper lengthwise."></textarea>'+
    '<label class="tutorial-file-label" for="tutorial-file">'+escape(c.pickFile)+'</label><input id="tutorial-file" type="file" accept=".srt,.vtt,.txt,text/plain,text/vtt"></details>'+
    '<label for="tutorial-language">'+escape(L[3])+'</label><select id="tutorial-language">'+langOptions+'</select>'+
    '<p class="tutorial-hint">'+escape(c.privacy)+'</p>'+
    '<button data-tutorial="generate" class="tutorial-primary" type="submit">'+escape(L[4])+'</button></form>'+
    '<div data-tutorial="preview" hidden></div><p data-tutorial="status" class="tutorial-status" role="status" aria-live="polite"></p>';
  document.body.append(dialog);
  const find=s=>dialog.querySelector(s);
  const form=find('form'),preview=find('[data-tutorial="preview"]'),status=find('[data-tutorial="status"]');
  let resolveDone,closed=false,processing=false,controller=null,draft=null,epoch=0;
  const done=new Promise(resolve=>{resolveDone=resolve;});
  function close(value=null){
    if(closed)return;
    closed=true;epoch++;controller?.abort();
    signal?.removeEventListener('abort',abort);
    if(dialog.open)dialog.close();
    dialog.remove();resolveDone(value);
  }
  const abort=()=>close();
  signal?.addEventListener('abort',abort,{once:true});
  function setBusy(flag) {
    processing=flag;
    const area=form.hidden?preview:form;
    for(const el of area.querySelectorAll('button,input,select,textarea'))el.disabled=flag;
    area.setAttribute('aria-busy',String(flag));
  }
  async function enter(selection){
    if(closed)return;
    await onLesson(selection);
    if(!closed)close(selection);
  }
  function showPreview(result) {
    draft=result;form.hidden=true;preview.hidden=false;status.textContent='';
    const t=result.tutorial;
    const list=items=>items.map(v=>'<li>'+escape(v)+'</li>').join('');
    const steps=result.groups.map((g,i)=>'<li><label for="tutorial-step-'+i+'">'+escape(c.step)+' '+(i+1)+'</label><textarea data-tutorial="step-text" id="tutorial-step-'+i+'" dir="auto" rows="2" maxlength="700" required>'+escape(g.transcript)+'</textarea>'+tutorialSourceMarkup(result,i,loc)+'</li>').join('');
    preview.innerHTML='<h3 tabindex="-1">'+escape(L[5])+'</h3><p class="tutorial-description">'+result.groups.length+' '+escape(c.steps)+' · '+escape(languages[result.language]||result.language)+' · '+escape(t.kind==='captions'?c.supplied:t.sourceLabel==='Shown in video'?c.shown:c.narration)+'</p>'+
      '<label for="tutorial-title">'+escape(c.title)+'</label><input dir="auto" id="tutorial-title" maxlength="80" required value="'+escape(result.title)+'">'+
      (t.materials.length?'<h4>'+escape(c.materials)+'</h4><ul class="tutorial-materials">'+list(t.materials)+'</ul>':'')+
      '<ol class="tutorial-review-steps">'+steps+'</ol>'+
      (t.gaps.length?'<div class="tutorial-gaps"><h4>'+escape(c.gaps)+'</h4><ul>'+list(t.gaps)+'</ul></div>':'')+
      '<div class="tutorial-footer"><button type="button" data-tutorial="back">'+escape(c.back)+'</button><button type="button" class="tutorial-primary" data-tutorial="save">'+escape(L[6])+'</button></div>';
    preview.querySelector('h3').focus();
  }
  form.addEventListener('submit',async evt=>{
    evt.preventDefault();if(processing)return;
    const token=++epoch;
    const text=find('#tutorial-transcript').value.trim(),language=find('#tutorial-language').value;
    try {
      const id=tutorialVideoId(find('#tutorial-url').value);
      if(!id&&!text)throw new Error('missing_source');
      setBusy(true);status.textContent=c.loading;
      const key=await tutorialIdentity(id,text,language);
      const shelf=await database.learnerShelf([]);
      if(closed||token!==epoch)return;
      const saved=shelf.books.find(book=>book.revisionId===key);
      if(saved){
        await database.selectLearnerBook(saved.id);
        await enter(await database.load());return;
      }
      controller=new AbortController();
      const timer=setTimeout(()=>controller?.abort(),110000);
      let result;
      try {
        const response=await fetch('/api/tutorials/import',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({url:id?'https://www.youtube.com/watch?v='+id:'',transcript:text,language}),
          cache:'no-store',signal:controller.signal});
        if(!response.ok)throw await serviceError(response,'tutorial_unavailable');
        result=validDraft(await response.json());
      } finally {clearTimeout(timer);}
      if(closed||token!==epoch)return;
      setBusy(false);showPreview({...result,id:key});
    } catch(error) {
      if(closed||token!==epoch)return;
      status.textContent=error.name==='AbortError'?c.timeout:errorMessage(error,loc);
      if(['unavailable','import_not_configured','provider_request','provider_timeout','provider_busy'].includes(error.message))find('[data-tutorial="captions"]').open=true;
    } finally {if(!closed&&token===epoch)setBusy(false);}
  });
  const example=find('[data-tutorial="example"]'), urlField=find('#tutorial-url'), transcriptField=find('#tutorial-transcript');
  function updateExample(){
    example.hidden=Boolean(urlField.value.trim() || transcriptField.value.trim());
  }
  urlField.addEventListener('input',updateExample);
  transcriptField.addEventListener('input',updateExample);
  find('#tutorial-file').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(file.size>240000){status.textContent=c.tooLarge;return;}
    try{const txt=await file.text();if(closed)return;
      if(txt.length>60000){status.textContent=c.tooLarge;return;}
      transcriptField.value=txt;updateExample();status.textContent=c.loaded;}
    catch{if(!closed)status.textContent=c.fileError;}
  });
  dialog.addEventListener('click',async e=>{
    const action=e.target.closest('button')?.dataset.tutorial;
    if(action==='close'){close();return;}
    if(processing)return;
    if(action==='example' && !example.hidden){
      urlField.value='https://www.youtube.com/watch?v=xkM2CJf9hiM';
      updateExample();urlField.focus();status.textContent='';return;
    }
    if(action==='back'){
      draft=null;preview.hidden=true;form.hidden=false;status.textContent='';find('#tutorial-url').focus();return;
    }
    if(action!=='save'||!draft)return;
    const title=find('#tutorial-title').value.trim();
    const fields=[...preview.querySelectorAll('[data-tutorial="step-text"]')];
    if(!title||fields.some(field=>!field.value.trim())){status.textContent=c.complete;return;}
    setBusy(true);status.textContent=c.saving;
    try {
      const groups=draft.groups.map((g,i)=>({...g,transcript:fields[i].value.trim(),edited:fields[i].value.trim()!==g.transcript}));
      await enter(await saveTutorial(database,{...draft,title,groups}));
    } catch(error){if(!closed)status.textContent=errorMessage(error,loc);}
    finally{if(!closed)setBusy(false);}
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('close',abort);
  dialog.showModal();find('#tutorial-url').focus();
  return done;
}
