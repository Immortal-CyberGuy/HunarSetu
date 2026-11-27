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
const negativeWords = new Set(['no', 'not', 'never', 'dont', 'isnt', 'havent', 'nah', 'nahi', 'nahin', 'nhi', 'mat', 'मत', 'नहीं', 'नही', 'नहिं', 'न']);

export function validateAlias(input, intent) {
  if (!Object.hasOwn(vocabulary,intent)) throw new Error('Choose a supported command.');
  const phrase = normalise(String(input ?? ''));
  if (phrase.length < 3 || phrase.length > 80 || phrase.split(' ').length > 8) throw new Error('Choose a short phrase, 3–80 characters long.');
  if (phrase.split(' ').some(word => negativeWords.has(word))) throw new Error('A negative phrase must never become a practice command.');
  const builtIn=commands.get(phrase);
  if (builtIn && builtIn !== intent) throw new Error('This phrase already has another built-in meaning.');
  if (['done','undo'].includes(intent) && !builtIn && phrase.split(' ').length < 2) throw new Error('Use at least two words for a custom progress-changing phrase.');
  return phrase;
}

export function parseCommand(text, confidence, aliases) {
  if (typeof text !== 'string') return 'unclear';
  const phrase = normalise(text);
  if (!phrase) return 'unclear';
  if (phrase.split(' ').some(word => negativeWords.has(word))) return 'negative';
  if (confidence !== undefined && confidence !== null
      && (!Number.isFinite(confidence) || confidence < 0.72 || confidence > 1)) return 'unclear';
  const builtin = commands.get(phrase);
  if (builtin) return builtin;
  const custom = aliases && Object.hasOwn(aliases,phrase) ? aliases[phrase] : null;
  return custom && Object.hasOwn(vocabulary,custom) ? custom : 'unclear';
}

export function uniqueId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
}

export function newAttempt(revisionId, total = 6) {
  if (typeof revisionId !== 'string' || !revisionId || !Number.isInteger(total) || total < 1 || total > 100) throw new Error('Invalid lesson revision or group count.');
  return {id: uniqueId(), revisionId, total, confirmed: 0, selected: 1, lastPlayed: null,
    pending: 1, complete: false, version: 0, recentEvents: []};
}

export function validateAttempt(a) {
  const index = n => Number.isInteger(n) && n >= 1 && n <= a.total;
  if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !a.id
      || typeof a.revisionId !== 'string' || !a.revisionId
      || !Number.isInteger(a.total) || a.total < 1 || a.total > 100
      || !Number.isInteger(a.confirmed) || a.confirmed < 0 || a.confirmed > a.total
      || !index(a.selected) || a.selected > a.confirmed + 1
      || (a.lastPlayed !== null && !index(a.lastPlayed))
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
    case 'played':
      if (!Number.isInteger(value) || value !== current.selected || value !== current.pending) return result('duplicate');
      return result('played', null, {lastPlayed:value, pending:null});
    case 'back':
      if (current.selected === 1) return result('first');
      return requestPlayback('back', current.selected - 1);
    case 'undo':
      if (current.confirmed === 0) return result('nothing-to-undo');
      return requestPlayback('undone', current.confirmed, {confirmed:current.confirmed - 1, complete:false});
    case 'done': {
      if (current.complete) return result('already-finished');
      const next = current.confirmed + 1;
      if (current.selected !== next) return requestPlayback('review-return', next);
      if (current.pending !== null || current.lastPlayed !== next) return requestPlayback('play-first', next);
      if (next === current.total) return result('finished', null, {confirmed:next, complete:true, pending:null});
      return requestPlayback('confirmed', next + 1, {confirmed:next});
    }
    default: return result('unclear');
  }
}