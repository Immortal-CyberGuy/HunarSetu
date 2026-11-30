const english = {
  reviewNow:'Review steps now', pendingWords:'You can review and publish now. Suggested wording is still being prepared.', readyWords:'Suggested wording is ready',
  useWords:'Use suggested steps and wording', copyWords:'Your own edits are kept. You can copy any of these suggested words into a step.',
  waitingWords:'Finding wording in your recording…', noWords:'Suggested wording is unavailable. You can type the instructions or publish with your audio.',
  sample:'Try an English sample recording', sampleTitle:'Border practice', sampleError:'The sample recording could not load. Try again or upload your own audio.', steps:'steps',
  recordTitle:'Your recording', lead:'Speak as you demonstrate, or upload an audio file. You can review and edit the steps before sharing.',
  limit:'Up to 3 minutes per lesson. The learner hears your own voice.', record:'Record a lesson', upload:'Upload audio', audioLanguage:'Language in the recording',
  auto:'Auto · English or Hindi', en:'English', hi:'Hindi', other:'Another language · use pauses', langHint:'Auto detects the main spoken language for English or Hindi transcripts. For other languages, choose pauses and keep your original voice.',
  permission:'Waiting for microphone access…', recording:'Recording your lesson', stop:'Finish recording', cancel:'Cancel', decode:'Opening your audio…',
  analyse:'Finding practice steps…', wait:'Longer lessons can take a few minutes. Keep this page open.',
  review:'Review practice steps', howReview:'Listen to each step, correct the wording, or move its endpoint. Learners will hear this recording.',
  pauses:'These cuts use pauses. You can add instruction text in any language.', draft:'The instruction text is a draft. Check colours and counts against the recording.',
  title:'Lesson title', placeholder:'e.g. Blue border motif', full:'Full recording', split:'Split at playhead', splitTip:'Move the recording’s playhead to a new boundary, then choose Split at playhead.',
  step:'Step', words:'Instruction text', end:'Ends at (seconds)', listen:'Play step', merge:'Join with next', save:'Publish lesson', saving:'Saving lesson…',
  share:'Share with learners', practice:'Open practice studio', saved:'Lesson published', another:'Record another lesson', editSaved:'You can add a demonstration or replace individual steps in the editor below.',
  retry:'Try analysis again', change:'Choose another recording', confirmDiscard:'Discard this unsaved recording and its edits?',
  noTitle:'Enter a lesson title before publishing.', minCut:'Choose a point at least a quarter of a second from the nearest boundary.',
  six:'A lesson can have up to six practice steps. Join two steps to make room.', invalidEnd:'The endpoint must leave at least a quarter of a second on each side.',
  blank:'This recording contains too little audible speech. Check the microphone or choose another file.',
  busy:'The speech service is busy. Your recording is here so you can retry.', size:'Choose a nonempty audio file under 24 MiB.',
  duration:'Choose a recording between 0.3 seconds and 3 minutes.', decodeErr:'This browser could not read that recording. Try a WAV, MP3, M4A or WebM audio file.',
  permissionErr:'Microphone recording could not start. Allow microphone access in your browser or upload an audio file.',
  unsupported:'This browser cannot process audio. Try an up-to-date version of Chrome, Edge, Firefox or Safari.',
  service:'Could not reach the lesson processor. Your recording is ready to retry.', response:'The lesson processor returned unreadable steps. Please retry.',
  saveErr:'The lesson could not be saved on this device. Your edits are still here. Check browser storage and try again.',
  playErr:'Playback could not start. Try the recording’s play button.', legacy:'Finish or discard the current step edit before recording a new lesson.',
  temporary:'Open the app with browser storage enabled to publish a lesson.', newTitle:'Recorded lesson', captureErr:'Recording stopped before audio was saved. Try again or upload a file.',
  capturePrivacy:'Audio is processed by this app’s server when you finish recording or upload a file.',
};
const hindi = {
  reviewNow:'अभी चरण जाँचें', pendingWords:'अभी चरण जाँच या प्रकाशित कर सकते हैं। लिखित सुझाव बन रहे हैं।', readyWords:'लिखित सुझाव तैयार हैं',
  useWords:'सुझाए चरण और शब्द उपयोग करें', copyWords:'आपके बदलाव सुरक्षित हैं। किसी चरण के लिए सुझाए शब्द कॉपी कर सकते हैं।',
  waitingWords:'रिकॉर्डिंग के शब्द पहचाने जा रहे हैं…', noWords:'लिखित सुझाव उपलब्ध नहीं हैं। निर्देश लिखें या अपनी आवाज़ के साथ पाठ प्रकाशित करें।',
  sample:'अंग्रेज़ी की नमूना रिकॉर्डिंग आज़माएँ', sampleTitle:'किनारे का अभ्यास', sampleError:'नमूना रिकॉर्डिंग नहीं खुली। फिर कोशिश करें या अपना ऑडियो चुनें।', steps:'चरण',
  recordTitle:'आपकी रिकॉर्डिंग', lead:'काम दिखाते समय समझाएँ या अपनी ऑडियो फ़ाइल चुनें। साझा करने से पहले आप चरणों को जाँच और बदल सकते हैं।',
  limit:'एक पाठ 3 मिनट तक। विद्यार्थी आपकी आवाज़ सुनेंगे।',record:'पाठ रिकॉर्ड करें',upload:'ऑडियो चुनें',audioLanguage:'रिकॉर्डिंग की भाषा',
  auto:'स्वतः · अंग्रेज़ी या हिन्दी',en:'अंग्रेज़ी',hi:'हिन्दी',other:'दूसरी भाषा · विराम का उपयोग करें',langHint:'स्वतः विकल्प मुख्य भाषा पहचानकर अंग्रेज़ी या हिन्दी का मसौदा बनाता है। दूसरी भाषाओं में विराम चुनें। विद्यार्थी मूल आवाज़ सुनेंगे।',
  permission:'माइक्रोफ़ोन की अनुमति की प्रतीक्षा…',recording:'पाठ रिकॉर्ड हो रहा है',stop:'रिकॉर्डिंग पूरी करें',cancel:'रद्द करें',decode:'ऑडियो खुल रहा है…',
  analyse:'अभ्यास के चरण बन रहे हैं…',wait:'लंबे पाठ में कुछ मिनट लग सकते हैं। यह पेज खुला रखें।',
  review:'अभ्यास के चरण जाँचें',howReview:'हर चरण सुनें, शब्द ठीक करें या उसके समाप्त होने का समय बदलें। विद्यार्थी आपकी रिकॉर्डिंग सुनेंगे।',
  pauses:'विराम से चरण बनाए गए हैं। किसी भी भाषा में निर्देश लिख सकते हैं।',draft:'लिखित निर्देश मसौदा हैं। रंग और गाँठों की संख्या रिकॉर्डिंग से मिलाएँ।',
  title:'पाठ का नाम',placeholder:'जैसे नीले किनारे का डिज़ाइन',full:'पूरी रिकॉर्डिंग',split:'यहाँ चरण बाँटें',splitTip:'नई सीमा पर रिकॉर्डिंग ले जाएँ और यहाँ चरण बाँटें चुनें।',
  step:'चरण',words:'लिखित निर्देश',end:'समाप्ति (सेकंड)',listen:'चरण सुनें',merge:'अगले से जोड़ें',save:'पाठ प्रकाशित करें',saving:'पाठ सहेजा जा रहा है…',
  share:'विद्यार्थियों से साझा करें',practice:'अभ्यास स्टूडियो खोलें',saved:'पाठ प्रकाशित हो गया',another:'दूसरा पाठ रिकॉर्ड करें',editSaved:'नीचे संपादक में वीडियो जोड़ें या किसी चरण की रिकॉर्डिंग बदलें।',
  retry:'चरण फिर बनाएँ',change:'दूसरी रिकॉर्डिंग चुनें',confirmDiscard:'बिना सहेजी रिकॉर्डिंग और बदलाव हटा दें?',
  noTitle:'प्रकाशित करने से पहले पाठ का नाम लिखें।',minCut:'निकटतम सीमा से कम से कम चौथाई सेकंड दूर का समय चुनें।',
  six:'एक पाठ में छह चरण तक हो सकते हैं। नया चरण बनाने के लिए दो चरण जोड़ें।',invalidEnd:'दोनों ओर कम से कम चौथाई सेकंड रखें।',
  blank:'रिकॉर्डिंग में आवाज़ पर्याप्त नहीं है। माइक्रोफ़ोन जाँचें या दूसरी फ़ाइल चुनें।',busy:'सेवा व्यस्त है। आपकी रिकॉर्डिंग यहाँ है, फिर कोशिश करें।',
  size:'24 MiB से छोटी, खाली न हो ऐसी ऑडियो फ़ाइल चुनें।',duration:'0.3 सेकंड से 3 मिनट तक की रिकॉर्डिंग चुनें।',decodeErr:'यह ऑडियो नहीं खुल पाया। WAV, MP3, M4A या WebM आज़माएँ।',
  permissionErr:'माइक्रोफ़ोन शुरू नहीं हुआ। अनुमति दें या ऑडियो फ़ाइल चुनें।',unsupported:'इस ब्राउज़र में ऑडियो संसाधित नहीं हो सकता। नया ब्राउज़र आज़माएँ।',
  service:'पाठ सेवा से संपर्क नहीं हुआ। रिकॉर्डिंग रखी है, फिर कोशिश करें।',response:'चरण पढ़े नहीं जा सके। फिर कोशिश करें।',
  saveErr:'इस डिवाइस पर पाठ नहीं सहेजा जा सका। बदलाव यहाँ हैं। जगह जाँचें और फिर कोशिश करें।',playErr:'ऑडियो शुरू नहीं हुआ। प्ले बटन आज़माएँ।',
  legacy:'नया पाठ शुरू करने से पहले मौजूदा चरण का बदलाव सहेजें या हटाएँ।',temporary:'पाठ प्रकाशित करने के लिए ब्राउज़र संग्रहण चालू करें।',newTitle:'रिकॉर्ड किया पाठ',
  captureErr:'ऑडियो सहेजने से पहले रिकॉर्डिंग रुक गई। फिर कोशिश करें या फ़ाइल चुनें।',capturePrivacy:'रिकॉर्डिंग पूरी करने या फ़ाइल चुनने पर इस ऐप का सर्वर ऑडियो संसाधित करेगा।',
};
export function takeText(language, maxSeconds = 180) {
  const copy = language === 'hi' ? hindi : english;
  if (maxSeconds !== 120) return copy;
  return {...copy, limit:language === 'hi'
    ? 'इस डेमो में हर रिकॉर्डिंग 2 मिनट तक हो सकती है। आपकी टीम आपकी अपनी आवाज़ सुनेगी।'
    : 'Record up to 2 minutes per lesson on this public demo. Your teammate hears your own voice.',
    langHint:language === 'hi'
      ? 'यह डेमो आपकी आवाज़ में ठहराव से चरण बनाता है। समीक्षा के दौरान आप किसी भी भाषा में निर्देश लिख सकते हैं।'
      : 'This demo uses pauses in your recording to suggest steps. Add wording in any language during review.',
    duration:language === 'hi' ? '0.3 सेकंड से 2 मिनट तक की रिकॉर्डिंग चुनें।'
      : 'Choose a recording between 0.3 seconds and 2 minutes for this public demo.'};
}
