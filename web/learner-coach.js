import {parseCommand} from './core.js';
import {phrases} from './learner-phrases.js';
import progressCopy from './assets/learner-progress.json' with {type:'json'};

export const coachLanguages=[{code:'auto',label:'Automatic · स्वतः'},...Object.entries(phrases).map(([code,{label}])=>({code,label}))];
const basic=text=>String(text||'').normalize('NFC').toLowerCase().replace(/[’']/gu,'').replace(/[^\p{L}\p{M}\p{N}\s]+/gu,' ').trim().replace(/\s+/gu,' ');
const exact=new Map();
for(const [language,entry] of Object.entries(phrases)){
  for(const intent of ['repeat','status','yes','done','no','undo','back','translate','explain']){
    for(const phrase of entry[intent].split('|')) exact.set(basic(phrase),{intent,language});
  }
}
const scripts=[['bn',/\p{Script=Bengali}/u],['ta',/\p{Script=Tamil}/u],['te',/\p{Script=Telugu}/u],
  ['gu',/\p{Script=Gujarati}/u],['kn',/\p{Script=Kannada}/u],['ml',/\p{Script=Malayalam}/u],
  ['pa',/\p{Script=Gurmukhi}/u],['ur',/\p{Script=Arabic}/u],['hi',/\p{Script=Devanagari}/u]];
export function defaultReplyLanguage(setting,fallback,text=''){
  if(Object.hasOwn(phrases,setting))return setting;
  return exact.get(basic(text))?.language || scripts.find(([,re])=>re.test(text))?.[0] || fallback || 'en';
}
export function textIntent(text,{awaiting=false,aliases}={}){
  const normalized=basic(text);
  const known=exact.get(normalized)?.intent;
  if(known==='no')return 'negative';
  if(/^(?:which strip (?:goes|comes) (?:under|over)|how many knots|कितनी (?:गाँठ|गांठ)|कौन\s*सी पट्टी|कौन सी पट्टी|कौनसी पट्टी)/u.test(normalized))return 'explain';
  if(known)return known;
  if(/^(?:please |can you |could you )?(?:translate\b|say (?:it|that|this) in\b)|(?:अनुवाद|भाषांतर) (?:कर|बत)/u.test(normalized))return 'translate';
  if(/^(?:please |can you |could you )?(?:explain\b|what does (?:this|that) mean\b|what do i (?:do|tie)\b|how many knots\b)|(?:समझा(?:ओ|इए)|समझ में नहीं आया)/u.test(normalized))return 'explain';
  return parseCommand(text,1,aliases,{awaitingAnswer:awaiting});
}
const actions=new Set(['answer','translate','repeat','status','back','demonstration','checkNext','done','negative','undo','checkUndo','clarify']);
export async function requestTurn({audio,text,context,replyLanguage,signal}) {
  const body={replyLanguage,context};
  if(audio){
    if(audio.size>480044)throw new Error('utterance-too-long');
    const bytes=new Uint8Array(await audio.arrayBuffer());
    let raw='';
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    body.audio=btoa(raw);
  }else body.text=text;
  const r=await fetch('/api/learner/turn',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  if(!r.ok){let code='';try{code=(await r.json()).detail?.code||'';}catch{}
    const error=new Error(code||'coach-service'); error.status=r.status; throw error;}
  const result=await r.json();
  if(!actions.has(result.action)||typeof result.transcript!=='string'||typeof result.reply!=='string')throw new Error('coach-protocol');
  const locale=/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(result.language||'')?result.language:'en';
  return {...result,reply:result.reply.trim().slice(0,1400),transcript:result.transcript.trim().slice(0,800),language:locale};
}
export function matchingVoice(language) {
  const lang=String(language||'').toLowerCase().split('-')[0];
  try{return globalThis.speechSynthesis?.getVoices().find(voice=>voice.localService===true&&voice.lang.toLowerCase().split('-')[0]===lang)||null;}
  catch{return null;}
}
let endSpeech=null;
export function cancelCoachSpeech(){endSpeech?.();}
export function sayLocally(text,language,onStart) {
  const voice=matchingVoice(language);
  if(!voice||!text||!globalThis.SpeechSynthesisUtterance)return Promise.resolve(false);
  cancelCoachSpeech();
  return new Promise(resolve=>{
    const speech=new SpeechSynthesisUtterance(text);
    let started=false, finished=false;
    const finish=ok=>{
      if(finished)return;finished=true;clearTimeout(timer);
      speech.onstart=speech.onend=speech.onerror=null;endSpeech=null;resolve(ok);
    };
    const cancel=()=>{finish(false);try{speechSynthesis.cancel();}catch{}};
    // A device without a functioning speech engine must release the microphone again.
    const timer=setTimeout(cancel,Math.min(60000,Math.max(5000,text.length*145+2500)));
    endSpeech=cancel;speech.voice=voice;speech.lang=voice.lang;speech.rate=.98;
    speech.onstart=()=>{started=true;onStart?.();};
    speech.onend=()=>finish(started);speech.onerror=()=>finish(false);
    try{speechSynthesis.speak(speech);}catch{finish(false);}
  });
}
export function cloudAction(action,pending,transcript=''){
  if(action!=='done' && action!=='undo')return action;
  const phrase=basic(transcript);
  const intent=textIntent(phrase,{awaiting:true});
  if(intent==='negative')return 'negative';
  const positive=intent==='yes'||intent==='done';
  if(action==='done')return pending==='done' && positive ? 'done':'checkNext';
  if(action==='undo')return pending==='undo' && positive ? 'undo':'checkUndo';
  return action;
}
export function statusReply(locale,confirmed,lastPlayed){
  const p=progressCopy[locale]||progressCopy.en;
  const marked=confirmed?p.status_completed:p.status_none_completed;
  const heard=lastPlayed?p.status_played:p.status_none_played;
  if(marked && heard)return marked.replace('{step}',String(confirmed))+' '+heard.replace('{step}',String(lastPlayed));
  return p.confirmed+' · '+confirmed+'. '+p.played+' · '+(lastPlayed??0)+'.';
}
export function localCoachReply({text,intent,language,context,pending,caption}){
  const p=phrases[language]||phrases.en;
  let action=intent||textIntent(text,{awaiting:Boolean(pending)});
  if(action==='yes')action=pending==='done'?'done':pending==='undo'?'undo':'clarify';
  else if(action==='done'||action==='undo')action=cloudAction(action,null);
  let reply='';
  switch(action){
    case 'status':reply=statusReply(language,context.confirmed,context.lastPlayed);break;
    case 'translate': reply=caption||p.missing;break;
    case 'explain': action='answer';reply=caption||context.instruction||p.absent;break;
    case 'checkNext':reply=p.check;break;
    case 'checkUndo':reply=p.undoCheck;break;
    case 'negative':reply=p.stay;break;
    case 'clarify':case 'unclear':case 'choice': action='clarify';reply=p.help;break;
  }
  return {action,transcript:text,language,reply};
}
