import {parseCommand} from './core.js';
import {phrases} from './learner-phrases.js';
import progressCopy from './assets/learner-progress.json' with {type:'json'};

export const coachLanguages=[{code:'auto',label:'Automatic · स्वतः'},...Object.entries(phrases).map(([code,{label}])=>({code,label}))];
const basic=text=>String(text||'').normalize('NFC').toLowerCase().replace(/[’']/gu,'').replace(/[^\p{L}\p{M}\p{N}\s]+/gu,' ').trim().replace(/\s+/gu,' ');
const exact=new Map();
for(const [language,entry] of Object.entries(phrases)){
  for(const intent of ['repeat','status','yes','done','no','undo','back','translate','explain','next','pause']){
    if(entry[intent])for(const phrase of entry[intent].split('|'))exact.set(basic(phrase),{intent,language});
  }
}
const scripts=[['bn',/\p{Script=Bengali}/u],['ta',/\p{Script=Tamil}/u],['te',/\p{Script=Telugu}/u],
  ['gu',/\p{Script=Gujarati}/u],['kn',/\p{Script=Kannada}/u],['ml',/\p{Script=Malayalam}/u],
  ['pa',/\p{Script=Gurmukhi}/u],['ur',/\p{Script=Arabic}/u],['hi',/\p{Script=Devanagari}/u]];
export function defaultReplyLanguage(setting,fallback,text=''){
  if(Object.hasOwn(phrases,setting))return setting;
  return exact.get(basic(text))?.language || scripts.find(([,re])=>re.test(text))?.[0] || fallback || 'en';
}
function clauseIntent(text,options){
  const normalized=basic(text);
  const known=exact.get(normalized)?.intent;
  if(known==='no')return 'negative';
  if(/^(?:which strip (?:goes|comes) (?:under|over)|how many knots|कितनी (?:गाँठ|गांठ)|कौन\s*सी पट्टी|कौन सी पट्टी|कौनसी पट्टी)/u.test(normalized))return 'explain';
  if(known)return known;
  if(/^(?:please do|i did|i have|thats right|thats correct|that is correct|haan ji|ji haan|बिलकुल|बिल्कुल|जी बिल्कुल)$/u.test(normalized))return 'yes';
  if(/^(?:pause|stop|hold on|wait|wait a (?:minute|moment)|pause (?:the |my )?(?:lesson|practice)|ruko|ruk jao|रुको|अभी रुको)$/u.test(normalized))return 'pause';
  if(/^(?:जो कहा|वही|वो|इसे) (?:फिर से|दोबारा) (?:सुनाओ|बताओ|बोलो)$/u.test(normalized))return 'repeat';
  if(/^(?:skip|preview)(?: (?:this|the|one|to the next) (?:one|step|group))?$/u.test(normalized))return 'next';
  if(/^(?:pura|poora|पूरा|शायद (?:हो गया|पूरा हो गया)|shayad (?:ho gaya|pura ho gaya)|maybe (?:im |i am )?(?:done|finished)|i think (?:im |i am |this one is |ive |i have )?(?:done|finished)(?: this step)?)$/u.test(normalized))return 'checkNext';
  if(/^(?:i (?:did|completed) (?:it|this|this one)|i(?:ve| have)? (?:tied|finished tying) (?:both|all|the|these|those|two|three|four)(?: (?:red|blue|cream|two|three|four))? knots|(?:मैंने |maine )?(?:दोनों गाँठें बाँध लीं|dono ganthe bandh li))$/u.test(normalized))return 'done';
  if(/^(?:please |can you |could you )?(?:translate\b|say (?:it|that|this) in\b)|(?:अनुवाद|भाषांतर) (?:कर|बत)/u.test(normalized))return 'translate';
  if(/^(?:please |can you |could you )?(?:explain\b|what does (?:this|that) mean\b|what do i (?:do|tie)\b|how many knots\b)|(?:समझा(?:ओ|इए)|समझ में नहीं आया)/u.test(normalized))return 'explain';
  return parseCommand(text,1,options.aliases,{awaitingAnswer:false,separateNavigation:true});
}
// Gemini interprets unrestricted speech. The key-free text controls accept short
// compound requests too, giving the learner's correction precedence over a leading yes.
export function textIntent(text,options={}){
  const input=String(text||'').trim();
  if(!input)return 'unclear';
  const clauses=input.split(/[,;.!।]+|\s+(?:but|instead|lekin|magar|लेकिन|मगर|पर|and then|and|और|aur)\s+/iu).map(basic).filter(Boolean);
  const commands=clauses.map(clause=>{
    const intent=clauseIntent(clause,options);
    if(intent!=='unclear')return intent;
    const request=clause.replace(/^(?:yes|yeah|yep|no|haan|han|nahi|हाँ|हां|नहीं)(?: जी| ji)?\s+/u,'');
    if(request!==clause)return clauseIntent(request,options);
    const combined=/^(.+?)\s+((?:next|agla|agli|अगला|अगली)\s*.*)$/u.exec(clause);
    if(combined && clauseIntent(combined[1],options)==='done' && clauseIntent(combined[2],options)==='next')return 'done';
    return intent;
  });
  const last=commands.at(-1)||'unclear';
  // A follow-up "next" can accompany an explicit report of work just completed.
  // A negation, hypothetical, or intervening request never authorizes that shortcut.
  if(last==='next' && commands.length===2 && commands[0]==='done')return 'done';
  if(last==='done'){
    if(commands.slice(0,-1).some(action=>!['yes','done'].includes(action)))return 'clarify';
    if(/[?？؟]\s*$/u.test(input) && !/\bmark\b|चिह्नित/u.test(input))return 'checkNext';
  }
  if(last==='yes' && commands.slice(0,-1).some(action=>action!=='yes'))return 'clarify';
  return last;
}
const actions=new Set(['answer','translate','repeat','status','back','demonstration','checkNext','done','negative','undo','checkUndo','clarify','next','pause']);
export async function requestTurn({audio,text,context,replyLanguage,signal}) {
  const body={replyLanguage,context};
  if(audio){
    if(audio.size>480044)throw new Error('utterance-too-long');
    const bytes=new Uint8Array(await audio.arrayBuffer());
    let raw='';
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    body.audio=btoa(raw);
  }else body.text=text;
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  if(signal?.aborted)cancel();
  signal?.addEventListener('abort',cancel,{once:true});
  const timeout=setTimeout(cancel,35000);
  let result;
  try{
    const r=await fetch('/api/learner/turn',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
    if(!r.ok){
      let code='';try{code=(await r.json()).detail?.code||'';}catch{}
      const error=new Error(code||'coach-service');error.status=r.status;throw error;
    }
    result=await r.json();
  }finally{clearTimeout(timeout);signal?.removeEventListener('abort',cancel);}
  if(!actions.has(result.action)||typeof result.transcript!=='string'||typeof result.reply!=='string')throw new Error('coach-protocol');
  const locale=/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(result.language||'')?result.language:'en';
  return {...result,reply:result.reply.trim().slice(0,1400),transcript:result.transcript.trim().slice(0,800),language:locale};
}
export function cloudAction(action,pending,confirmed=false,authorization){
  const affirmed=confirmed===true && pending===action && (authorization===undefined || authorization==='pending');
  if(action==='done')return affirmed || (confirmed===true && authorization==='direct') ? 'done' : 'checkNext';
  if(action==='undo')return affirmed ? 'undo' : 'checkUndo';
  return action;
}
export function noticeReply(locale,kind){
  return (progressCopy[locale]||progressCopy.en)[kind]||'';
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
  else if(action==='undo')action='checkUndo';
  let reply='';
  switch(action){
    case 'status':reply=statusReply(language,context.confirmed,context.lastPlayed);break;
    case 'translate': reply=caption||p.missing;break;
    case 'explain': action='answer';reply=caption||context.instruction||p.absent;break;
    case 'checkNext':reply=p.check;break;
    case 'checkUndo':reply=p.undoCheck;break;
    case 'negative':case 'pause':reply=p.stay;break;
    case 'clarify':case 'unclear':case 'choice': action='clarify';reply=p.help;break;
  }
  return {action,transcript:text,language,reply};
}
