import {icon} from './studio-view.js';
import {learnerLanguages} from './learner-languages.js';
import {phrases} from './learner-phrases.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

const en = {
  micError:"Allow microphone access and try again. You can also type a question or use the practice buttons.",
  micStalled:"Your microphone opened, but no audio data arrived. Reconnect it and choose Enable microphone, or type your question.",
  serviceError:"Voice recognition is unavailable. Type your question or use the practice buttons.",
  enableMic:"Enable microphone",
  originalNow:'Play original audio now',home:'My practice', selected:'At your loom', available:'Choose a lesson', startVoice:'Start voice practice', manual:'Use buttons',
  begin:'I’ll read you one step at a time. If you lose your place, ask me where you left off.', step:'Step', steps:'steps',
  selectedLesson:'Selected', choose:'Select', settings:'Language & voice', display:'Interface language', listening:'Offline listening language',
  output:'Audio feedback', prefs:'Playback preferences', ask:'Ask Talim', original:'Original instruction', translated:'Translation', askPlaceholder:'Ask about this step…',
  send:'Ask', translate:'Translate this step', explain:'Explain this step', coachLabel:'Talim Saathi', question:'Your question',
  reply:'Coach reply language', cloud:'Multilingual voice with Google Gemini', consent:'When enabled, your spoken or typed question, current instruction, and practice position are sent to Google. Google may also voice the reply.',
  cloudOff:'Online voice is unavailable on this server. English and Hindi voice practice and typed practice requests are available.',
  checking:'Checking online voice availability…', localSpeech:'Offline voice understands English and Hindi. Change the reply language below for typed requests.',
  tools:'Practice controls', next:'What can I ask?', example:'“Where was I?”', outro:'Your progress',
  lessonSource:'Lesson source', inProgress:'You last confirmed step', noneYet:'You haven’t marked a step finished.',
  assist:'Let’s work through this together.', note:'Listen to the instruction. When you finish the step, let me know.',
  help:'Practice help', listeningHelp:'Speaking during practice', listeningInfo:'Choose Start voice practice and allow microphone access. Wait until the coach is listening, then speak. You can replay the instruction as often as you like.',
  findPlace:'Finding your place', placeInfo:'Ask “Where did I leave off?” I’ll tell you which step you last marked finished and which one you last heard. Check the yarn, then replay the step you need.',
  helpLanguage:'Languages and privacy', helpLanguageInfo:'You can listen to the original lesson, choose a reply language, or type a question. Offline voice supports English and Hindi. Turn on online voice to speak another language. Your place is saved in this browser.',
  quick:'Try saying', tryOne:'Could you play that again?', tryTwo:'I’ve finished this step.', tryThree:'Where did I leave off?',
  saved:'Your place is saved in this browser.', feedback:'Your conversation', originalAudio:'Original audio', local:'Studio voice', assistantSettings:'Coach settings'
};
const hi = {
  micError:"माइक इस्तेमाल करने की अनुमति देकर फिर कोशिश करें। आप सवाल लिख सकते हैं या अभ्यास के बटन इस्तेमाल कर सकते हैं।",
  micStalled:"माइक खुला, लेकिन उससे आवाज़ नहीं आई। माइक फिर जोड़कर चालू करें या सवाल लिखें।",
  serviceError:"बोली पहचानने की सेवा अभी उपलब्ध नहीं है। सवाल लिखें या अभ्यास के बटन इस्तेमाल करें।",
  enableMic:"माइक चालू करें",
  originalNow:'अभी मूल आवाज़ सुनें',home:'मेरा अभ्यास', selected:'आपके करघे पर', available:'पाठ चुनें', startVoice:'आवाज़ से शुरू करें', manual:'बटन से अभ्यास',
  begin:'मैं एक बार में एक निर्देश सुनाऊँगी। जगह भूल जाएँ तो मुझसे पूछें कि आप कहाँ रुके थे।', step:'चरण', steps:'चरण',
  selectedLesson:'चुना हुआ', choose:'चुनें', settings:'भाषा और आवाज़', display:'स्क्रीन की भाषा', listening:'ऑफ़लाइन सुनने की भाषा',
  output:'बोले गए जवाब', prefs:'प्लेबैक सेटिंग', ask:'तालीम से पूछें', original:'मूल निर्देश', translated:'अनुवाद', askPlaceholder:'इस चरण के बारे में पूछें…',
  send:'पूछें', translate:'इस चरण का अनुवाद', explain:'इस चरण को समझाएँ', coachLabel:'तालीम साथी', question:'आपका सवाल',
  reply:'साथी के जवाब की भाषा', cloud:'Google Gemini से बहुभाषी आवाज़', consent:'इसे चालू करने पर आपका बोला या लिखा सवाल, मौजूदा निर्देश और अभ्यास की स्थिति Google को भेजे जाते हैं। Google जवाब भी बोल सकता है।',
  cloudOff:'इस सर्वर पर ऑनलाइन आवाज़ उपलब्ध नहीं है। हिन्दी और अंग्रेज़ी में बोलकर अभ्यास कर सकते हैं या अपना सवाल लिख सकते हैं।',
  checking:'ऑनलाइन आवाज़ की उपलब्धता जाँची जा रही है…', localSpeech:'ऑफ़लाइन आवाज़ हिन्दी और अंग्रेज़ी समझती है। लिखे सवालों के लिए जवाब की भाषा नीचे चुनें।',
  tools:'अभ्यास के बटन', next:'मैं क्या पूछूँ?', example:'“मैं कहाँ रुका था?”', outro:'आपकी प्रगति',
  lessonSource:'पाठ का स्रोत', inProgress:'आपने आख़िरी बार यह चरण पूरा बताया', noneYet:'आपने अभी कोई चरण पूरा नहीं बताया है।',
  assist:'आइए, साथ मिलकर अभ्यास करें।', note:'निर्देश सुनें। जब यह चरण पूरा हो जाए, तो मुझे बताएँ।',
  help:'अभ्यास में मदद', listeningHelp:'अभ्यास के दौरान बोलना', listeningInfo:'आवाज़ से अभ्यास शुरू करें और माइक्रोफ़ोन की अनुमति दें। साथी के सुनने पर बोलें। आप जितनी बार चाहें, निर्देश फिर सुन सकते हैं।',
  findPlace:'अपनी जगह याद करें', placeInfo:'पूछें, “मैं कहाँ तक पहुँचा था?” मैं बताऊँगी कि आपने आख़िरी बार कौन-सा चरण पूरा बताया और कौन-सा सुना। धागा देखकर ज़रूरी चरण फिर से सुनें।',
  helpLanguage:'भाषाएँ और निजता', helpLanguageInfo:'मूल रिकॉर्डिंग सुनें, जवाब की भाषा चुनें या सवाल लिखें। ऑफ़लाइन हिन्दी और अंग्रेज़ी में बोल सकते हैं। दूसरी भाषाओं में बोलने के लिए ऑनलाइन आवाज़ चालू करें। आपकी जगह इसी ब्राउज़र में सहेजी जाती है।',
  quick:'ऐसे बोलें', tryOne:'मुझे फिर से सुनाओ।', tryTwo:'मैंने यह चरण पूरा कर लिया।', tryThree:'मैं कहाँ तक पहुँचा था?',
  saved:'आपकी जगह इसी ब्राउज़र में सहेजी जाती है।', feedback:'आपकी बातचीत', originalAudio:'मूल आवाज़', local:'स्टूडियो की आवाज़', assistantSettings:'साथी की सेटिंग'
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
export function libraryView(items, selectedId, language) {
  const c=learnerText(language);
  return '<section class="learner-library" aria-labelledby="library-heading"><h2 id="library-heading">'+c.available+'</h2><div class="library-grid">'+items.map(item=>{
    const active=selectedId===item.id;
    const swatch=item.language==='hi'?'saffron':item.language==='en'?'indigo':'sage';
    return '<button type="button" class="library-lesson" aria-pressed="'+active+'" data-action="choose-lesson" data-book-id="'+escape(item.id)+'">'+
      '<img loading="lazy" decoding="async" width="96" height="112" src="/assets/studio/swatch-'+swatch+'.webp" alt=""><span class="library-info"><strong>'+escape(item.title)+'</strong>'+
      '<span class="library-language">'+escape(languageLabel(item.language,language))+' · '+escape(item.groups)+' '+c.steps+'</span>'+
      (item.description?'<span class="library-description" lang="'+escape(language)+'" dir="auto">'+escape(item.description)+'</span>':'')+'</span>'+
      '<span class="library-check" aria-hidden="true">'+(active?icon('circle-check'):'')+'</span></button>';
  }).join('')+'</div></section>';
}
export function coachPreferences(view, language) {
  const c=learnerText(language);
  const choices=view.languages.map(({code,label})=>'<option value="'+escape(code)+'" '+(view.replyLanguage===code?'selected':'')+'>'+escape(label)+'</option>').join('');
  return '<div class="coach-settings"><label for="coach-language">'+c.reply+'<select id="coach-language">'+choices+'</select></label>'+
    '<div class="coach-opt-in"><label for="coach-enabled"><input type="checkbox" id="coach-enabled" '+(view.enabled?'checked ':'')+(view.available?'':'disabled ')+'aria-describedby="coach-privacy"><span>'+c.cloud+'</span></label><p id="coach-privacy">'+
    (view.loading?c.checking:view.available?c.consent:c.cloudOff)+'</p></div></div>';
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
export function coachConversation(view, language, turn, disabled, heard, reply, offlineCaption, translationLanguage, suggested) {
  const c=learnerText(language), blocked=disabled?' disabled':'';
  const translation=view.translation || offlineCaption;
  return '<section class="learner-coach" aria-labelledby="coach-heading"><div class="coach-heading"><span class="coach-glyph" aria-hidden="true">'+icon('audio-lines')+'</span><h2 id="coach-heading">'+c.ask+'</h2></div>'+
    '<div class="coach-translation-wrap"><h3>'+c.translated+(translationLanguage?' · '+escape(languageLabel(translationLanguage,language)):'')+'</h3>'+
    '<p id="coach-translation" dir="auto" '+(translationLanguage&&translationLanguage!=='auto'?'lang="'+escape(translationLanguage)+'"':'')+'>'+escape(translation)+'</p></div>'+
    '<div class="coach-messages"><span id="heard" dir="auto">'+(heard?escape(c.question+' · '+heard):'')+'</span><p class="statusline" id="response" dir="auto">'+escape(reply)+'</p></div>'+
    '<form class="coach-form" id="coach-form" data-turn="'+escape(turn)+'"><label for="coach-question">'+c.question+'</label>'+
    '<div class="coach-input"><input type="text" id="coach-question" name="question" maxlength="500" autocomplete="off" dir="auto" placeholder="'+c.askPlaceholder+'"'+blocked+'><button type="submit"'+blocked+'>'+c.send+'</button></div></form>'+
    '<div class="coach-prompts">'+(suggested?'<button type="button" data-coach-example="'+escape(suggested)+'"'+blocked+'>'+escape(suggested)+'</button>':'')+'<button type="button" data-coach-translate'+blocked+'>'+c.translate+'</button><button type="button" data-coach-explain'+blocked+'>'+c.explain+'</button></div></section>';
}
export function learnerHelp(language) {
  const c=learnerText(language);
  return '<div class="help-grid learner-help" lang="'+escape(language)+'" dir="auto"><section class="sheet"><div class="panel-heading">'+icon('mic')+'<h2>'+c.listeningHelp+'</h2></div><p>'+c.listeningInfo+'</p><ul class="phrase-list"><li>“'+c.tryOne+'”</li><li>“'+c.tryTwo+'”</li><li>“'+c.tryThree+'”</li></ul></section>'+
    '<section class="sheet"><div class="panel-heading">'+icon('headphones')+'<h2>'+c.findPlace+'</h2></div><p>'+c.placeInfo+'</p></section>'+
    '<section class="sheet"><div class="panel-heading">'+icon('settings-2')+'<h2>'+c.helpLanguage+'</h2></div><p>'+c.helpLanguageInfo+'</p></section></div>';
}
