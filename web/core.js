const vocabulary = {
  demonstration: ['show me','show the video','show me the video','play the video','video dikhao','वीडियो दिखाओ','मुझे दिखाओ'],
  done: ['done', 'finished', 'complete', 'mark done', 'group done', 'ho gaya', 'ho gya', 'ho gaye', 'kaam ho gaya', 'group ho gaya', 'हो गया', 'हो गयी', 'हो गई', 'ग्रुप हो गया', 'पूरा हो गया', 'डन'],
  repeat: ['repeat', 'repeat please', 'repeat the group', 'repeat group', 'say again', 'play again', 'again', 'phir se', 'fir se', 'phirse', 'fir se bolo', 'phir se bolo', 'ek baar phir', 'ek bar fir', 'repeat karo', 'current group repeat karo', 'फिर से', 'दोहराओ', 'फिर से बोलो', 'एक बार फिर', 'रिपीट', 'रिपीट करो', 'करंट ग्रुप रिपीट करो', 'current group रिपीट करो', 'repeat करो'],
  back: ['back', 'go back', 'previous', 'previous group', 'pichhla group', 'pichla group', 'pichle group', 'पिछला ग्रुप', 'पिछला समूह', 'पीछे जाओ', 'पिछला group', 'गो बैक'],
  status: ['status', 'where was i', 'where am i', 'where was i in the lesson', 'main kahan tha', 'main kaha tha', 'main kahan thi', 'main kahan thii', 'mai kahan tha', 'main kahan hun', 'मैं कहाँ था', 'मैं कहां था', 'मैं कहाँ थी', 'मैं कहां थी', 'मैं कहाँ हूँ', 'मेरी जगह', 'मेरी जगह बताओ', 'स्टेटस'],
  undo: ['undo', 'undo that', 'undo last group', 'take that back', 'take it back', 'undo last', 'undo last confirmation', 'undo karo', 'wapas lo', 'vaapas lo', 'वापस लो', 'अनडू', 'अनडू करो', 'undo करो', 'पिछली पुष्टि हटाओ']
};

function normalise(text) {
  return text.normalize('NFC').toLowerCase().replace(/[’']/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').trim().replace(/\s+/g, ' ');
}

const commands = new Map(Object.entries(vocabulary)
  .flatMap(([intent, words]) => words.map(word => [normalise(word), intent])));
const negativeWords = new Set([
  'no','not','never','dont','isnt','havent','hasnt','hadnt','didnt','cant','cannot','wasnt','wont',
  'nah','nahi','nahin','nai','nhi','mat','मत','नहीं','नही','नहिं','न',
]);

// Canonicalize common Hindi teaching words so Hindi, Roman Hindi and mixed-script
// transcripts can share sentence constructions. Unrelated words remain untouched.
const hindiWords = {
  'मैं':'main','मैंने':'maine','मुझे':'mujhe','मेरा':'mera','मेरी':'meri','मेरे':'mere','हम':'hum',
  'ये':'ye','यह':'ye','येह':'ye','को':'ko','यहाँ':'yahan','यहां':'yahan','इस':'is','इसे':'ise','इसको':'isko',
  'वो':'wo','वह':'wo','उस':'us','उसे':'use','है':'hai','हैं':'hain','था':'tha','थी':'thi','हूँ':'hun','हूं':'hun',
  'हो':'ho','गया':'gaya','गयी':'gayi','गई':'gayi','गए':'gaye','पूरा':'pura','पूरी':'puri','कर':'kar',
  'लिया':'liya','ली':'li','दिया':'diya','दी':'di','होने':'hone','गाँठें':'ganthe','गांठें':'ganthe',
  'बाँध':'baandh','बांध':'baandh','बांधी':'baandhi','बांधना':'baandhna',
  'फिर':'phir','दोबारा':'dobara','दुबारा':'dobara','दोहराओ':'dohrao','दोहराएँ':'dohraye','दोहराइए':'dohraye',
  'एक':'ek','बार':'baar','से':'se','बोलो':'bolo','बोलिए':'boliye','बोलिये':'boliye','बताओ':'batao',
  'बताइए':'bataiye','सुनाओ':'sunao','सुनाइए':'sunaiye','सुन':'sun','सुना':'suna','सुनना':'sunna',
  'चाहता':'chahta','चाहती':'chahti','नहीं':'nahi','नही':'nahi','न':'na','दो':'do','दीजिए':'dijiye',
  'समझ':'samajh','आया':'aaya','आई':'aayi','सुनाई':'sunai','बता':'bata','इसके':'iske','इसका':'iska','बोल':'bol','बताना':'batana','चलाओ':'chalao','चला':'chala','दिखा':'dikha','जगह':'jagah','में':'mein','रह':'rah','कैसे':'kaise','दिखाओ':'dikhao','दिखाइए':'dikhaiye',
  'वीडियो':'video','डेमो':'demo','पिछला':'pichla','पिछली':'pichli','पिछले':'pichle','वाला':'wala','वाली':'wali',
  'पहले':'pehle','अगला':'agla','अगली':'agli','अगले':'agle','आगे':'aage','बढ़ो':'badho','चलो':'chalo',
  'स्टेप':'step','चरण':'charan','कदम':'kadam','समूह':'group','ग्रुप':'group','हिस्सा':'hissa','निर्देश':'nirdesh',
  'कहाँ':'kahan','कहां':'kahan','पर':'par','तक':'tak','किस':'kis','कौन':'kaun','कौनसा':'kaunsa','सा':'sa',
  'क्या':'kya','करना':'karna','अब':'ab','अभी':'abhi','रुका':'ruka','रुकी':'ruki','पहुँचा':'pahuncha','पहुँची':'pahunchi','पहुंचा':'pahuncha','पहुंची':'pahunchi',
  'वापस':'wapas','लो':'lo','पुष्टि':'pushti','हटाओ':'hatao','मेहरबानी':'meherbani','ज़रा':'zara','जरा':'zara',
  'प्लीज':'please','प्लीज़':'please','कृपया':'kripya','हाँ':'haan','हां':'haan','ठीक':'theek','बिल्कुल':'bilkul',
  'रिपीट':'repeat','कम्प्लीट':'complete','कंप्लीट':'complete','फिनिश':'finish','डन':'done','नेक्स्ट':'next','करो':'karo',
  'वालीं':'wali','फिरसे':'phirse','फेर':'phir',
  'fir':'phir','firr':'phir','firsey':'phirse','firse':'phirse','bar':'baar','dubara':'dobara','dubaara':'dobara','dobaara':'dobara',
  'pichhla':'pichla','pichhle':'pichle','pichhli':'pichli','pura':'pura','poora':'pura','poori':'puri','gya':'gaya','gyi':'gayi',
  'kaha':'kahan','kahaan':'kahan','mai':'main','mene':'maine','nahin':'nahi','nhi':'nahi','vaapas':'wapas','toh':'to',
};
const prefix = /^(?:(?:hey|okay|ok|alright|um|uh|please|kindly|just|actually|zara|kripya|bhai|acha|achha|accha|hunarsetu|hunar setu|हुनरसेतु|हुनर सेतु|hey kram|kram studio|क्रम स्टूडियो|hey talim|talim saathi|तालीम साथी|could you|can you|would you|will you|can u|could u) )+/;
const suffix = /(?: (?:please|thanks|thank you|for me|zara))*$/;
function spokenPhrase(text) {
  const canonical = text.split(' ').map(word => hindiWords[word] ?? word).join(' ');
  return canonical.replace(prefix,'').replace(suffix,'');
}

const target = '(?:it|them|that|this|those|(?:this|that|the|my|these|those|current|last)(?: (?:last|current))? (?:one|step|part|group|instruction|call|bit|knots|row))';
const part = '(?:(?:ye|is|yeh|wo|pichle|pichli|pichla) )?(?:wala |wali )?(?:step|charan|group|kadam|hissa|nirdesh|ganthe)';
function sentence(pattern) { return new RegExp('^(?:'+pattern+')$','u'); }
const conversational = {
  repeat: [
    sentence('(?:repeat|replay|say|play|read|tell me|let me hear)(?: '+target+')?(?: (?:again|once more|one more time|another time))'),
    sentence('(?:repeat|replay) '+target+'|(?:go over|go through|take me through|run me through) '+target+' (?:again|once more)'),
    sentence('(?:wait )?what did you (?:just )?say|(?:can i (?:hear|listen to)|run) '+target+' (?:by me )?again'),
    sentence('(?:how many knots (?:was that|did you say|do i (?:tie|need))|(?:which|what) colou?r (?:was that|did you say|do i use))'),
    sentence('(?:कितनी|kitni) (?:गाँठ|गांठ|ganthe|ganth|gaanth)(?: (?:लगानी|बाँधनी|बांधनी|lagani|baandhni|है|hai|hain))*|(?:kaun sa|kaunsa) (?:रंग|rang)(?: (?:था|tha|hai))?'),
    sentence('(?:i (?:didnt|did not|couldnt|could not|cant|cannot) (?:hear|catch|follow|understand)(?: '+target+')?|i (?:missed|didnt hear) '+target+')'),
    sentence('(?:read|play|say) '+target+' (?:back|one more time)|tell me '+target+' again'),
    sentence('did you (?:play|say|read|repeat) '+target+' (?:again|once more|one more time)'),
    sentence('(?:i need to hear|can i hear|i want to hear) '+target+' (?:again|once more|one more time)'),
    sentence('(?:(?:mujhe|ise|isko|use|ye|wo|'+part+'(?: ko)?) )*(?:ek baar |ek aur baar )?(?:phir se|phirse|phir|dobara|repeat)(?: (?:se |ek baar )?(?:bolo|boliye|batao|bataiye|sunao|sunaiye|suna do|bol do|bata do|batana|karo|kar do|kar dijiye))?'),
    sentence('(?:(?:mujhe|ye|wo|ise|isko) )*(?:sunai nahi (?:diya|di)|samajh (?:mein |me )?nahi (?:aaya|aayi)|nahi (?:suna|samajh aaya))'),
  ],
  status: [
    sentence('(?:(?:tell me|remind me)(?: of)? )?(?:where (?:was i|am i|did i (?:leave off|stop|get to|finish)|i (?:am|was|stopped|left off))|what (?:is|was) my (?:place|progress)|how far (?:did i get|have i (?:got|gotten)))'+'(?: (?:in (?:this|the) lesson|last time|again))?'),
    sentence('(?:remind me|tell me) why i left off'), // Narrow where/why substitution on a read-only request.
    sentence('(?:which|what) (?:step|group|part|instruction|call) (?:am i on|was i on|did i (?:last |just )?(?:finish|complete)|did i hear last)'),
    sentence('(?:batao |bataiye )?(?:(?:main|hum|ab|abhi|pichli baar) )*(?:kahan(?: (?:par|tak))? (?:tha|thi|hun|ruka tha|ruki thi|pahuncha tha|pahunchi thi)|kis (?:step|group|charan|kadam) (?:par|pe) (?:tha|thi|hun))(?: (?:batao|bataiye))?'),
    sentence('(?:meri (?:jagah|progress)|mera (?:step|group|progress|status)) (?:batao|bataiye)'),
  ],
  demonstration: [
    sentence('(?:show (?:me|us) (?:how(?: (?:to do|to tie|you do|you tie|to make))?(?: '+target+')?|'+target+' (?:on|in) (?:the )?video)|(?:play|show|open|watch|let me watch)(?: me)? (?:the |that |this )?(?:demo|demonstration|video)(?: (?:for '+target+'|again))?)'),
    sentence('(?:(?:mujhe|iska|ye|wo|is step ka) )*(?:video|demo)(?: (?:dikhao|dikhaiye|dikha do|chalao|chala do|chala dijiye|play karo))'),
  ],
  back: [
    sentence('(?:go|take me|bring me|jump) back(?: (?:one (?:step|group)|to (?:the )?(?:previous|last) (?:step|group|instruction)))?'),
    sentence('(?:play|repeat|read|go to) (?:the )?(?:previous|preceding) (?:one|step|group|call|instruction)'),
    sentence('(?:pichla|pichli|pichle|pehle) (?:wala |wali )?(?:(?:step|group|charan|kadam|nirdesh) )?(?:suna do|sunao|batao|bolo|par jao|pe jao|dikhao)'),
  ],
  undo: [
    sentence('(?:undo|take back|cancel|remove|reverse) (?:my |the |that )?(?:last |latest |previous )?(?:confirmation|check mark|mark)'),
    sentence('i (?:said done|marked (?:it|that|this) (?:done|complete)) (?:by mistake|accidentally|too soon)'),
    sentence('(?:pichli|aakhri|last) (?:pushti|confirmation) (?:wapas lo|hatao|hata do|undo karo)'),
  ],
  // Advance only on a first-person completion or a direct completion command.
  // Hearing “next” alone asks a follow-up and never certifies physical work.
  done: [
    sentence('(?:i (?:am|m)|im) (?:all )?(?:done|finished|through)(?: with '+target+')?'),
    sentence('(?:i(?: have|ve)?|ive) (?:just |already )?(?:finished|completed|tied|done)(?: '+target+')?'),
    sentence('i have finish '+target), // Narrow inflection observed in actual Vosk output.
    sentence('(?:i(?: have|ve)?|ive) (?:just )?finished (?:tying|doing|weaving) '+target),
    sentence('(?:this|that|the current) (?:step|group|part|one) (?:is|s) (?:done|finished|complete)'),
    sentence('(?:mark|count) '+target+' (?:as )?(?:done|complete|finished)|all done'),
    sentence('(?:(?:maine|main|mera|meri|ye|yeh|ab|abhi|to|ye wala|ye wali|'+part+') )*(?:(?:pura |puri |complete |finish )?ho (?:gaya|gayi|gaye)|(?:pura |puri |complete |finish )?kar (?:liya|li|diya|di)|(?:ganthe )?baandh (?:li|di))(?: (?:hai|hain))?'),
  ],
  checkNext: [
    sentence('i (?:have )?finish(?:ed)? this (?:tap|tape)'), // Uncertain acoustic match only asks; it never confirms.
  ],
  next: [
    sentence('(?:next|next (?:one|step|group|instruction)|(?:whats|what is|what comes) next|what (?:should|do) i do next)'),
    sentence('(?:go|move|take me|lets (?:move|go)|let us (?:move|go)) (?:on|ahead|to (?:the )?next (?:one|step|group))(?: to (?:the )?next (?:step|group))?'),
    sentence('(?:im|i am) ready (?:for the next (?:one|step|group)|to (?:move on|continue|go on))'),
    sentence('(?:play|tell me|give me|show me|can i hear) (?:the )?next (?:one|step|group|instruction|call)'),
    sentence('(?:(?:ab|abhi|mujhe) )*(?:agla|agli|agle|next)(?: (?:wala|wali))?(?: (?:step|group|charan|kadam|nirdesh))?(?: (?:batao|bataiye|bolo|sunao|suna do|bata do|par chalo|kya hai))?|(?:ab )?(?:aage (?:kya|badho|chalo)|kya karna hai)'),
  ],
};

function resolveIntent(phrase) {
  const simplified = spokenPhrase(phrase);
  // These negated hearing requests are safe to replay; negated completion always wins.
  if (conversational.repeat.some(pattern => pattern.test(simplified))) return 'repeat';
  if (phrase.split(' ').some(word => negativeWords.has(word)) || /(?:^| )na(?: |$)/.test(simplified)) return 'negative';
  const builtin = commands.get(phrase) || commands.get(simplified);
  if (builtin) return builtin;
  for (const [intent,patterns] of Object.entries(conversational)) {
    if (intent !== 'repeat' && patterns.some(pattern => pattern.test(simplified))) return intent;
  }
  return null;
}

export function validateAlias(input, intent) {
  if (!Object.hasOwn(vocabulary,intent)) throw new Error('Choose a supported command.');
  const phrase = normalise(String(input ?? ''));
  if (phrase.length < 3 || phrase.length > 80 || phrase.split(' ').length > 8) throw new Error('Choose a short phrase, 3–80 characters long.');
  const builtIn = resolveIntent(phrase);
  if (builtIn === 'negative') throw new Error('A negative phrase must never become a practice command.');
  if (builtIn && builtIn !== intent) throw new Error('This phrase already has another built-in meaning.');
  if (['done','undo'].includes(intent) && !builtIn && phrase.split(' ').length < 2) throw new Error('Use at least two words for a custom progress-changing phrase.');
  if (affirmations.has(spokenPhrase(phrase))) throw new Error('This answer is reserved for a follow-up question.');
  return phrase;
}

const affirmations = new Set(['yes','yes i have','yes i did','yes please','yes it is','yes its done','yes im done','yes i finished this step','yep','yeah','haan','haan ho gaya','haan pura ho gaya','haan maine ye pura kar liya hai','जी haan maine ye pura kar liya hai','ji haan','जी haan','bilkul']);
function validScore(value) { return Number.isFinite(value) && value >= 0 && value <= 1; }

export function parseCommand(text, confidence, aliases, {meanConfidence, awaitingAnswer=false, separateNavigation=false}={}) {
  if (typeof text !== 'string') return 'unclear';
  const phrase = normalise(text);
  if (!phrase || phrase.length > 220) return 'unclear';
  let intent = resolveIntent(phrase);
  if (intent === 'negative') return intent;
  if (confidence != null && !validScore(confidence)) return 'unclear';
  if (affirmations.has(spokenPhrase(phrase))) {
    if (!awaitingAnswer) return 'unclear';
    if (confidence == null || confidence >= 0.72) return 'done';
    return confidence >= 0.45 ? 'checkNext' : 'unclear';
  }
  if (!intent && aliases && Object.hasOwn(aliases,phrase) && Object.hasOwn(vocabulary,aliases[phrase])) intent=aliases[phrase];
  if (!intent) return 'unclear';
  if (intent === 'next' && !separateNavigation) intent = 'checkNext';
  if (confidence == null || confidence >= 0.72) return intent;
  // One weak syllable in an otherwise strong sentence need not suppress a request
  // to hear something. We require explicit confirmation before changing progress.
  if (phrase.includes(' ') && validScore(meanConfidence) && meanConfidence >= 0.72 && confidence >= 0.35) {
    if (intent === 'done') return 'checkNext';
    if (intent !== 'undo') return intent;
  }
  return 'unclear';
}

export function uniqueId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
}

export function newAttempt(revisionId, total = 6) {
  if (typeof revisionId !== 'string' || !revisionId || !Number.isInteger(total) || total < 1 || total > 100) throw new Error('Invalid lesson revision or group count.');
  return {id: uniqueId(), revisionId, total, confirmed: 0, selected: 1, lastPlayed: null, lastPresented: null,
    pending: 1, complete: false, version: 0, recentEvents: []};
}

// Older saved attempts only stored a count because every step was completed in order.
export function completedSteps(attempt) {
  return attempt.completionOrder ?? Array.from({length:attempt.confirmed}, (_, index) => index + 1);
}

export function lastMarkedStep(attempt) {
  return attempt.completionOrder?.at(-1) ?? attempt.confirmed;
}

export function validateAttempt(a) {
  const index = n => Number.isInteger(n) && n >= 1 && n <= a.total;
  if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !a.id
      || typeof a.revisionId !== 'string' || !a.revisionId
      || !Number.isInteger(a.total) || a.total < 1 || a.total > 100
      || !Number.isInteger(a.confirmed) || a.confirmed < 0 || a.confirmed > a.total
      || !index(a.selected)
      || (a.completionOrder === undefined ? a.selected > a.confirmed + 1 :
        !Array.isArray(a.completionOrder) || a.completionOrder.length !== a.confirmed ||
        new Set(a.completionOrder).size !== a.confirmed || !a.completionOrder.every(index))
      || (a.lastPlayed !== null && !index(a.lastPlayed))
      || (a.lastPresented != null && !index(a.lastPresented))
      || (a.pending !== null && a.pending !== a.selected)
      || a.complete !== (a.confirmed === a.total)
      || !Number.isSafeInteger(a.version) || a.version < 0
      || !Array.isArray(a.recentEvents) || a.recentEvents.some(e => typeof e !== 'string')) {
    throw new Error('The saved practice record is unreadable. Start a fresh attempt to recover.');
  }
  return a;
}

// Playback instructions are effects: only the subsequent "played" event records audible progress.
export function transition(current, action, value) {
  validateAttempt(current);
  const eventId = typeof value === 'object' && typeof value?.eventId === 'string' ? value.eventId : null;
  const result = (notice, play = null, change = null) => {
    let attempt = change ? {...current, ...change} : current;
    if (eventId && !['negative', 'unclear'].includes(action)) {
      attempt = {...attempt, recentEvents: [...current.recentEvents.slice(-31), eventId]};
    }
    return {attempt, play, notice};
  };
  if (eventId && current.recentEvents.includes(eventId)) return {attempt:current, play:null, notice:'duplicate'};
  function requestPlayback(notice, group, change = {}) {
    return result(notice, group, {...change, selected:group, pending:group});
  }
  switch (action) {
    case 'start': return requestPlayback('start', current.selected);
    case 'resume': return result('resume');
    case 'repeat': return requestPlayback('repeat', current.selected);
    case 'status': return result('status');
    case 'presented':
    case 'played': {
      if (!Number.isInteger(value) || value !== current.selected || value !== current.pending) return result('duplicate');
      const delivery = action === 'played' ? {lastPlayed:value} : {lastPresented:value};
      return result(action, null, {...delivery, pending:null});
    }
    case 'back':
      if (current.selected === 1) return result('first');
      return requestPlayback('back', current.selected - 1);
    case 'next': {
      if (current.selected === current.total) return result('last');
      return requestPlayback('next', current.selected + 1, {completionOrder:completedSteps(current)});
    }
    case 'undo': {
      const order = completedSteps(current);
      if (!order.length) return result('nothing-to-undo');
      const remaining = order.slice(0, -1);
      return requestPlayback('undone', order.at(-1), {completionOrder:remaining, confirmed:remaining.length, complete:false});
    }
    case 'done': {
      if (current.complete) return result('already-finished');
      const step = current.selected;
      const order = completedSteps(current);
      const reviewing = order.includes(step);
      if (!reviewing && (current.pending !== null || (current.lastPlayed !== step && current.lastPresented !== step))) {
        return requestPlayback('play-first', step);
      }
      const marked = reviewing ? order : [...order, step];
      const change = {completionOrder:marked, confirmed:marked.length};
      if (marked.length === current.total) return result('finished', null, {...change, complete:true, pending:null});
      // Resume the next unfinished group. Wrap at the end to revisit any skipped work.
      for (let offset = 1; offset <= current.total; offset++) {
        const candidate = ((step - 1 + offset) % current.total) + 1;
        if (!marked.includes(candidate)) return requestPlayback(reviewing ? 'review-return' : 'confirmed', candidate, change);
      }
      throw new Error('No unfinished step in an incomplete attempt.');
    }
    default: return result('unclear');
  }
}