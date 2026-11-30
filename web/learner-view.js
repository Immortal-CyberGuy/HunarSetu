import {textConsentCopy} from './practice-text-copy.js';
import {icon} from './studio-view.js';
import {importCopy} from './tutorial-import-copy.js';
import {studioHomeCopy} from './studio-home-copy.js';
import {modeCopy} from './studio-mode-copy.js';
import {lessonPath} from './studio-routes.js';
import {learnerLanguages} from './learner-languages.js';
import {languagePicker} from './studio-language.js';
import {phrases} from './learner-phrases.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

const en = {
  replyHeading: "Coach’s reply",
  replyEmpty: "Your coach’s reply will appear here.",
  listenReply: "Listen to reply",
  speechQuota: "The speech service has reached its limit. You can read the reply here and try listening later.",
  allowPlayback: "Tap Listen to reply to allow audio in this browser.",
  expiredReply: "This reply’s audio has expired. Ask the question again to hear a fresh reply.",
  micError:"Allow microphone access and try again. You can also type a question or use the practice buttons.",
  micStalled:"Your microphone opened, but no audio data arrived. Reconnect it and choose Enable microphone, or type your question.",
  serviceError:"Voice recognition is unavailable. Type your question or use the practice buttons.",
  enableMic:"Enable microphone",
  home:'My practice', selected:'Selected lesson', available:'Choose a lesson', startVoice:'Start voice practice', manual:'Use buttons',
  begin:'I’ll read you one step at a time. If you lose your place, ask me where you left off.', step:'Step', steps:'steps',
  selectedLesson:'Selected', choose:'Select', settings:'Language & voice', display:'Interface language', listening:"Listening",
  output:'Audio feedback', prefs:'Playback preferences', ask:'Ask the coach', original:'Original instruction', translated:'Translation', askPlaceholder:'Ask about this step…',
  send:'Ask', translate:'Translate this step', explain:'Explain this step', coachLabel:'Kram Studio', question:'Your question',
  reply:'Coach reply language', cloud:'Multilingual voice with Google Gemini', consent:"Google Gemini processes your speech, reads instructions and speaks replies. Enabling it sends your questions, the current instruction and your practice position to Google. If the step has no written instruction, its recording may also be sent for transcription.",
  cloudOff:"The Google voice service is unavailable. You can read the step, type a request or use the practice buttons.",
  checking:"Checking Google voice…",
  tools:'Practice controls', next:'What can I ask?', example:'“Where was I?”', outro:'Your progress',
  lessonSource:'Lesson source', inProgress:'You last confirmed step', noneYet:'You haven’t marked a step finished.',
  assist:'Let’s work through this together.', note:'Listen to the instruction. When you finish the step, let me know.',
  help:'Practice help', listeningHelp:'Speaking during practice', listeningInfo:"Enable Google voice and allow microphone access. After an instruction, wait for the listening signal and ask in your own words.",
  findPlace:'Finding your place', placeInfo:'Ask “Where did I leave off?” I’ll tell you which step you last marked finished and which one you last heard. Check your work, then replay the step you need.',
  helpLanguage:'Languages and privacy', helpLanguageInfo:"Change the reply language at any step. Google voice uses the internet. Your place is saved in this browser.",
  quick:'Try saying', tryOne:'Could you play that again?', tryTwo:'I’ve finished this step.', tryThree:'Where did I leave off?',
  saved:'Your place is saved in this browser.', feedback:'Your conversation', assistantSettings:'Coach settings',
  voiceConsentNeeded:"Enable Google voice to speak and hear replies, or use text and buttons.",
  preparingVoice:"Preparing speech…",
  retryVoice:"Retry voice",
  missingTranscript:"This step has no written instruction. Enable Google voice to transcribe its recording.",
  narrationError:"I couldn’t read this aloud. Try again or follow the text.",
  closeGuide:"Close voice tips",
  voiceOutput:"Spoken replies",
  textOutput:"Text replies",
  repeat:"Replay this step",
  done:"Finish this step",
  where:"Find my place",
  back:"Previous step",
  undo:"Undo a confirmation"
};
const hi = {
  replyHeading: "कोच का जवाब",
  replyEmpty: "साथी का जवाब यहाँ दिखेगा।",
  listenReply: "जवाब सुनें",
  speechQuota: "आवाज़ सेवा की सीमा पूरी हो गई है। जवाब यहाँ पढ़ें या कुछ देर बाद सुनें।",
  allowPlayback: "इस ब्राउज़र में आवाज़ चलाने के लिए ‘जवाब सुनें’ दबाएँ।",
  expiredReply: "इस जवाब का ऑडियो अब उपलब्ध नहीं है। इसे सुनने के लिए फिर से सवाल पूछें।",
  micError:"माइक इस्तेमाल करने की अनुमति देकर फिर कोशिश करें। आप सवाल लिख सकते हैं या अभ्यास के बटन इस्तेमाल कर सकते हैं।",
  micStalled:"माइक खुला, लेकिन उससे आवाज़ नहीं आई। माइक फिर जोड़कर चालू करें या सवाल लिखें।",
  serviceError:"बोली पहचानने की सेवा अभी उपलब्ध नहीं है। सवाल लिखें या अभ्यास के बटन इस्तेमाल करें।",
  enableMic:"माइक चालू करें",
  home:'मेरा अभ्यास', selected:'चुना हुआ पाठ', available:'पाठ चुनें', startVoice:'आवाज़ से शुरू करें', manual:'बटन से अभ्यास',
  begin:'मैं एक बार में एक निर्देश सुनाऊँगी। जगह भूल जाएँ तो मुझसे पूछें कि आप कहाँ रुके थे।', step:'चरण', steps:'चरण',
  selectedLesson:'चुना हुआ', choose:'चुनें', settings:'भाषा और आवाज़', display:'स्क्रीन की भाषा', listening:"आपकी बात सुन रही हूँ",
  output:'बोले गए जवाब', prefs:'प्लेबैक सेटिंग', ask:'कोच से पूछें', original:'मूल निर्देश', translated:'अनुवाद', askPlaceholder:'इस चरण के बारे में पूछें…',
  send:'पूछें', translate:'इस चरण का अनुवाद', explain:'इस चरण को समझाएँ', coachLabel:'क्रम स्टूडियो', question:'आपका सवाल',
  reply:'साथी के जवाब की भाषा', cloud:'Google Gemini से बहुभाषी आवाज़', consent:"Google Gemini आपकी बात समझता है और निर्देश व जवाब बोलकर सुनाता है। इसे चालू करने पर आपका सवाल, मौजूदा निर्देश और अभ्यास की स्थिति Google को भेजी जाती है। लिखित निर्देश न होने पर उस चरण की रिकॉर्डिंग भी लिखने के लिए भेजी जा सकती है।",
  cloudOff:"Google की आवाज़ सेवा उपलब्ध नहीं है। निर्देश पढ़ें, सवाल लिखें या अभ्यास के बटन इस्तेमाल करें।",
  checking:"Google की आवाज़ सेवा जाँची जा रही है…",
  tools:'अभ्यास के बटन', next:'मैं क्या पूछूँ?', example:'“मैं कहाँ रुका था?”', outro:'आपकी प्रगति',
  lessonSource:'पाठ का स्रोत', inProgress:'आपने आख़िरी बार यह चरण पूरा बताया', noneYet:'आपने अभी कोई चरण पूरा नहीं बताया है।',
  assist:'आइए, साथ मिलकर अभ्यास करें।', note:'निर्देश सुनें। जब यह चरण पूरा हो जाए, तो मुझे बताएँ।',
  help:'अभ्यास में मदद', listeningHelp:'अभ्यास के दौरान बोलना', listeningInfo:"Google की आवाज़ चालू करें और माइक की अनुमति दें। निर्देश के बाद सुनने का संकेत मिलने पर अपने शब्दों में पूछें।",
  findPlace:'अपनी जगह याद करें', placeInfo:'पूछें, “मैं कहाँ तक पहुँचा था?” मैं बताऊँगी कि आपने आख़िरी बार कौन-सा चरण पूरा बताया और कौन-सा सुना। अपना काम जाँचकर ज़रूरी चरण फिर से सुनें।',
  helpLanguage:'भाषाएँ और निजता', helpLanguageInfo:"किसी भी चरण पर जवाब की भाषा बदलें। Google की आवाज़ सेवा के लिए इंटरनेट चाहिए। आपकी जगह इसी ब्राउज़र में सहेजी जाती है।",
  quick:'ऐसे बोलें', tryOne:'मुझे फिर से सुनाओ।', tryTwo:'मैंने यह चरण पूरा कर लिया।', tryThree:'मैं कहाँ तक पहुँचा था?',
  saved:'आपकी जगह इसी ब्राउज़र में सहेजी जाती है।', feedback:'आपकी बातचीत', assistantSettings:'साथी की सेटिंग',
  voiceConsentNeeded:"बोलने और जवाब सुनने के लिए Google की आवाज़ चालू करें। आप लिखकर या बटन से भी अभ्यास कर सकते हैं।",
  preparingVoice:"आवाज़ तैयार हो रही है…",
  retryVoice:"आवाज़ फिर आज़माएँ",
  missingTranscript:"इस चरण का लिखित निर्देश नहीं है। रिकॉर्डिंग को लिखित रूप में पाने के लिए Google की आवाज़ चालू करें।",
  narrationError:"मैं इसे बोलकर नहीं सुना पाई। फिर कोशिश करें या स्क्रीन पर निर्देश पढ़ें।",
  closeGuide:"बोलने में मदद बंद करें",
  voiceOutput:"बोलकर जवाब",
  textOutput:"लिखित जवाब"
};
Object.assign(hi,{resume:'अभ्यास जारी रखें',review:'अभ्यास देखें',repeat:'फिर सुनें',done:'यह चरण पूरा हुआ',back:'पिछला चरण',where:'मेरी जगह',undo:'पुष्टि वापस लें',stop:'विराम',confirmed:'आखिरी पूरा बताया चरण',played:'आखिरी सुना चरण',restart:'नया अभ्यास'});
const copy = {en,hi};
for (const [code,labels] of Object.entries(learnerLanguages)) {
  const examples=phrases[code];
  copy[code]={...en,...labels,tryOne:examples.repeat.split('|')[0],tryTwo:examples.done.split('|')[0],tryThree:examples.status.split('|')[0]};
}
export const learnerText = language => copy[language] || en;
export function languageLabel(code, language) {
  if (!code || code === 'und') return language === 'hi' ? 'मिश्रित भाषा' : 'Mixed language';
  try { return new Intl.DisplayNames([language],{type:'language'}).of(code); }
  catch { return String(code); }
}
export function sourceCredit(source, language) {
  if (!source || !source.label || !source.url) return '';
  let link;
  try { link=new URL(source.url); } catch { return ''; }
  if (link.protocol !== 'https:') return '';
  return '<p class="source-credit">'+escape(learnerText(language).lessonSource)+' · <a target="_blank" rel="noopener noreferrer" href="'+escape(link.href)+'">'+escape(source.label)+'</a></p>';
}
export const lessonHref = id => '#' + lessonPath(id);

export function hasPracticeProgress(progress) {
  return Boolean(progress && (progress.complete || progress.confirmed > 0 || progress.selected > 1 || progress.lastPlayed > 0 || progress.lastPresented > 0));
}

function catalogMaterial(item) {
  const revision = item.revisionId || item.id;
  return ({'paper-dart-v1':'paper-dart', 'sample-v1':'knots', 'hi-plain-weave-v1':'plain-weave'})[revision] || 'instrument';
}

export function lessonArtwork(item, eager = false) {
  const material = catalogMaterial(item);
  const poster = material === 'instrument' ? 'kram-instrument' : 'atelier-' + material;
  const id = item.tutorial?.videoId;
  const cover = typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id)
    ? '<span class="library-video-cover" style="background-image:url(https://i.ytimg.com/vi/'+id+'/mqdefault.jpg)"></span>' : '';
  return '<span class="library-art" aria-hidden="true"><img loading="'+(eager?'eager':'lazy')+'" decoding="async" width="480" height="320" src="/assets/studio/'+poster+'.webp" alt="">'+cover+'</span>';
}

export function libraryCards(items, selectedId, language, options = {}) {
  const c = learnerText(language), m = modeCopy(language);
  const importer = importCopy[language] || importCopy.en;
  const tag = options.subheadings ? 'h3' : 'h2';
  const number = value => new Intl.NumberFormat(language).format(value);
  const recent = items.filter(item => item.tutorial).reverse();
  const ordered = [...recent, ...items.filter(item => !item.tutorial)];
  return ordered.map((item,index) => {
    const progress = item.progress;
    const status = hasPracticeProgress(progress)
      ? '<span class="library-progress">'+icon('circle-check')+escape(c.outro)+' · '+number(progress.confirmed)+' / '+number(progress.total)+'</span>' : '';
    const label = item.tutorial && (item.tutorial.videoId ? 'YouTube' : importer.captions);
    const meta = '<span class="library-language"><span class="catalog-sr">'+escape(m.sourceLanguage)+' · </span>'+escape(languageLabel(item.language,language))+' · '+number(item.groups)+' '+escape(c.steps)+(label?' · <span class="library-origin">'+escape(label)+'</span>':'')+'</span>';
    const excerpt = item.description || (item.firstStep ? c.step+' 1 · '+item.firstStep : '');
    return '<li><article class="library-lesson" data-book-id="'+escape(item.id)+'"'+(item.tutorial?' data-open-tutorial="true"':'')+'>'+
      lessonArtwork(item,index<3)+'<div class="library-info"><'+tag+' class="library-title"><a class="library-link" data-action="choose-lesson" data-book-id="'+escape(item.id)+'" href="'+escape(lessonHref(item.id))+'" dir="auto">'+escape(item.title)+'</a></'+tag+'>'+
      meta+(excerpt?'<p class="library-description" dir="auto">'+escape(excerpt)+'</p>':'')+status+'</div></article></li>';
  }).join('');
}
export function libraryView(items, selectedId, language, featured='') {
  return '<section class="learner-library" aria-labelledby="library-heading"><h2 id="library-heading">'+escape(studioHomeCopy(language).library)+'</h2>'+
    featured+'<ul class="library-grid" role="list">'+libraryCards(items,selectedId,language,{subheadings:true})+'</ul></section>';
}
export function coachPreferences(view, language, preview = '', feedback = '', textOnly = false) {
  const c=learnerText(language), written=textConsentCopy(language);
  const label=textOnly?written.label:c.cloud;
  const details=view.available?(textOnly?written.description:c.consent):(textOnly?written.unavailable:c.cloudOff);
  const picker=languagePicker({id:'coach-language',purpose:'coach',locale:language,value:view.replyLanguage,label:c.reply,choices:view.languages.map(({code})=>code)});
  return '<div class="coach-settings">'+picker+preview+
    '<div class="coach-opt-in"><label for="coach-enabled"><input type="checkbox" id="coach-enabled" '+(view.enabled?'checked ':'')+(view.available?'':'disabled ')+'aria-describedby="coach-privacy"><span>'+label+'</span></label><p id="coach-privacy">'+
    (view.loading&&!textOnly?c.checking:details)+'</p></div>'+feedback+'</div>';
}
// Suggest a question only when the current instruction contains the relevant detail.
const questions={
  en:['How many knots in this step?','Which strip goes under first?'],
  hi:['इस चरण में कितनी गाँठें हैं?','कौन सी पट्टी पहले नीचे जाती है?'],
  bn:['এই ধাপে কয়টি গিঁট?','কোন ফিতাটি প্রথমে নিচে যায়?'],
  ta:['இந்தப் படியில் எத்தனை முடிச்சுகள்?','எந்தப் பட்டை முதலில் கீழே செல்கிறது?'],
  te:['ఈ దశలో ఎన్ని ముడులు?','ఏ పట్టీ మొదట కిందకు వెళ్తుంది?'],
  mr:['या पायरीत किती गाठी आहेत?','कोणती पट्टी आधी खाली जाते?'],
  gu:['આ પગલામાં કેટલી ગાંઠો છે?','કઈ પટ્ટી પહેલા નીચેથી જાય છે?'],
  kn:['ಈ ಹಂತದಲ್ಲಿ ಎಷ್ಟು ಗಂಟುಗಳು?','ಯಾವ ಪಟ್ಟಿ ಮೊದಲು ಕೆಳಗೆ ಹೋಗುತ್ತದೆ?'],
  ml:['ഈ ഘട്ടത്തിൽ എത്ര കെട്ടുകൾ ഉണ്ട്?','ഏത് നാടയാണ് ആദ്യം അടിയിലൂടെ പോകുന്നത്?'],
  pa:['ਇਸ ਪੜਾਅ ਵਿੱਚ ਕਿੰਨੀਆਂ ਗੰਢਾਂ ਹਨ?','ਕਿਹੜੀ ਪੱਟੀ ਪਹਿਲਾਂ ਹੇਠਾਂ ਜਾਂਦੀ ਹੈ?'],
  ur:['اس مرحلے میں کتنی گرہیں ہیں؟','کون سی پٹی پہلے نیچے جاتی ہے؟']
};
const normalizeExample = value => String(value||'').normalize('NFC').trim().toLocaleLowerCase().replace(/[?.!।؟？]+$/u,'').trim();
const exampleTexts = new Set(Object.values(questions).flat().map(normalizeExample));
export const isLearnerExample = value => exampleTexts.has(normalizeExample(value));
export function suggestedQuestion(transcript, language) {
  const options=questions[language]||questions.en;
  if(/\bknots?\b|गाँठ|गांठ/iu.test(transcript))return options[0];
  if(/नीचे|\bunder\b/iu.test(transcript))return options[1];
  return '';
}
export function coachConversation(view, language, turn, disabled, heard, reply, writtenCaption, translationLanguage, suggested, repeatOfStep=false) {
  const c=learnerText(language), blocked=disabled?' disabled':'';
  const translation=view.translation || writtenCaption;
  const example=suggested || c.tryThree;
  return '<section class="learner-coach" aria-labelledby="coach-heading"><div class="coach-heading"><span class="coach-glyph" aria-hidden="true">'+icon('audio-lines')+'</span><h2 id="coach-heading">'+c.ask+'</h2></div>'+
    '<span id="heard" class="coach-heard" dir="auto">'+(heard?escape(c.question+' · '+heard):'')+'</span>'+
    (repeatOfStep?'<details class="practice-step-echo" data-keep-open="echo-'+escape(turn)+'"><summary>'+escape(c.replyHeading)+'</summary>':'')+
    '<div class="coach-messages" role="region" aria-labelledby="coach-reply-heading"'+(reply||view.canListenReply?'':' hidden')+'><div class="coach-reply-head"><h3 id="coach-reply-heading" tabindex="-1">'+c.replyHeading+'</h3>'+
    (view.canListenReply?'<button type="button" class="coach-listen-reply" data-action="listen-reply"'+(view.replyBusy?' disabled':'')+'>'+icon('headphones')+escape(c.listenReply)+'</button>':'')+'</div>'+
    '<p class="statusline" id="response" dir="auto" lang="'+escape(view.responseLanguage||language)+'">'+escape(reply)+'</p></div>'+(repeatOfStep?'</details>':'')+
    '<div class="coach-translation-wrap"'+(translation?'':' hidden')+'><h3>'+c.translated+(translationLanguage?' · '+escape(languageLabel(translationLanguage,language)):'')+'</h3>'+
    '<p id="coach-translation" dir="auto" '+(translationLanguage&&translationLanguage!=='auto'?'lang="'+escape(translationLanguage)+'"':'')+'>'+escape(translation)+'</p></div>'+
    '<form class="coach-form" id="coach-form" data-turn="'+escape(turn)+'"><label for="coach-question">'+c.question+'</label>'+
    '<div class="coach-input"><input type="text" id="coach-question" name="question" maxlength="500" autocomplete="off" dir="auto" placeholder="'+c.askPlaceholder+'"'+blocked+'><button type="submit"'+blocked+'>'+c.send+'</button></div></form>'+
    '<div class="coach-prompts">'+'<button type="button" data-coach-example="'+escape(example)+'"'+blocked+'>'+escape(example)+'</button>'+'<button type="button" data-coach-translate'+blocked+'>'+c.translate+'</button><button type="button" data-coach-explain'+blocked+'>'+c.explain+'</button></div></section>';
}
export function learnerHelp(language) {
  const c=learnerText(language), modes=modeCopy(language);
  const choices=[[modes.text,modes.textHelp],[modes.voice,modes.voiceHelp],[modes.live,modes.liveHelp]];
  return '<div class="help-grid learner-help" lang="'+escape(language)+'" dir="auto"><section class="help-reading"><h2>'+escape(modes.chooseMode)+'</h2>'+
    '<dl class="help-modes">'+choices.map(([name,detail])=>'<div><dt>'+escape(name)+'</dt><dd>'+escape(detail)+'</dd></div>').join('')+'</dl></section>'+
    '<details data-keep-open="help-speech"><summary>'+c.listeningHelp+'</summary><p>'+c.listeningInfo+'</p><ul class="phrase-list"><li>“'+c.tryOne+'”</li><li>“'+c.tryTwo+'”</li><li>“'+c.tryThree+'”</li></ul></details>'+
    '<details data-keep-open="help-place"><summary>'+c.findPlace+'</summary><p>'+c.placeInfo+'</p></details>'+
    '<details data-keep-open="help-language"><summary>'+c.helpLanguage+'</summary><p>'+c.helpLanguageInfo+'</p></details></div>';
}
