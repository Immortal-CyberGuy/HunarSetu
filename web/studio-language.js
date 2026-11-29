import {phrases} from './learner-phrases.js';

// The compact picker and the detailed settings card describe the same underlying fields.
const copy = {
  en: ['Automatic', 'Lesson language', 'Write the steps in this language.', 'Use this language for the studio and coach. Automatic follows the language you speak.', 'Choose how the coach replies. Automatic follows your speech.'],
  hi: ['अपने आप', 'पाठ की भाषा', 'पाठ के चरण इस भाषा में लिखे जाएँगे।', 'यह भाषा स्टूडियो और कोच दोनों पर लागू होती है। अपने आप चुनने पर कोच आपकी बोली गई भाषा अपनाता है।', 'कोच के जवाब की भाषा चुनें। अपने आप चुनने पर कोच आपकी बोली गई भाषा अपनाता है।'],
  bn: ['স্বয়ংক্রিয়', 'পাঠের ভাষা', 'পাঠের ধাপগুলি এই ভাষায় লেখা হবে।', 'স্টুডিও ও কোচ এই ভাষা ব্যবহার করবে। স্বয়ংক্রিয় বেছে নিলে কোচ আপনার কথার ভাষা অনুসরণ করবে।', 'কোচের উত্তরের ভাষা বাছুন। স্বয়ংক্রিয় বেছে নিলে কোচ আপনার কথার ভাষা অনুসরণ করবে।'],
  ta: ['தானாக', 'பாட மொழி', 'பாடத்தின் படிகள் இந்த மொழியில் எழுதப்படும்.', 'ஸ்டுடியோவும் பயிற்சியாளரும் இந்த மொழியைப் பயன்படுத்துவர். தானாக என்பதைத் தேர்ந்தெடுத்தால் நீங்கள் பேசும் மொழியில் பதில் வரும்.', 'பயிற்சியாளரின் பதில் மொழியைத் தேர்ந்தெடுக்கவும். தானாக என்பதைத் தேர்ந்தெடுத்தால் நீங்கள் பேசும் மொழியில் பதில் வரும்.'],
  te: ['స్వయంచాలకం', 'పాఠం భాష', 'పాఠంలోని దశలు ఈ భాషలో ఉంటాయి.', 'స్టూడియో, కోచ్ ఈ భాషను ఉపయోగిస్తాయి. స్వయంచాలకం ఎంచుకుంటే మీరు మాట్లాడే భాషలో జవాబు వస్తుంది.', 'కోచ్ జవాబు ఇచ్చే భాషను ఎంచుకోండి. స్వయంచాలకం ఎంచుకుంటే మీరు మాట్లాడే భాషలో జవాబు వస్తుంది.'],
  mr: ['आपोआप', 'धड्याची भाषा', 'धड्यातील टप्पे या भाषेत लिहिले जातील.', 'स्टुडिओ आणि प्रशिक्षक ही भाषा वापरतील. आपोआप निवडल्यास तुम्ही बोलता त्या भाषेत उत्तर मिळेल.', 'प्रशिक्षकाच्या उत्तरांची भाषा निवडा. आपोआप निवडल्यास तुम्ही बोलता त्या भाषेत उत्तर मिळेल.'],
  gu: ['આપમેળે', 'પાઠની ભાષા', 'પાઠનાં પગલાં આ ભાષામાં લખાશે.', 'સ્ટુડિયો અને કોચ આ ભાષાનો ઉપયોગ કરશે. આપમેળે પસંદ કરશો તો તમે જે ભાષામાં બોલશો તે ભાષામાં જવાબ મળશે.', 'કોચના જવાબની ભાષા પસંદ કરો. આપમેળે પસંદ કરશો તો તમે જે ભાષામાં બોલશો તે ભાષામાં જવાબ મળશે.'],
  kn: ['ಸ್ವಯಂಚಾಲಿತ', 'ಪಾಠದ ಭಾಷೆ', 'ಪಾಠದ ಹಂತಗಳನ್ನು ಈ ಭಾಷೆಯಲ್ಲಿ ಬರೆಯಲಾಗುತ್ತದೆ.', 'ಸ್ಟುಡಿಯೊ ಮತ್ತು ತರಬೇತುದಾರ ಈ ಭಾಷೆಯನ್ನು ಬಳಸುತ್ತಾರೆ. ಸ್ವಯಂಚಾಲಿತ ಆಯ್ಕೆ ಮಾಡಿದರೆ ನೀವು ಮಾತನಾಡುವ ಭಾಷೆಯಲ್ಲಿ ಉತ್ತರ ಸಿಗುತ್ತದೆ.', 'ತರಬೇತುದಾರನ ಉತ್ತರದ ಭಾಷೆ ಆರಿಸಿ. ಸ್ವಯಂಚಾಲಿತ ಆಯ್ಕೆ ಮಾಡಿದರೆ ನೀವು ಮಾತನಾಡುವ ಭಾಷೆಯಲ್ಲಿ ಉತ್ತರ ಸಿಗುತ್ತದೆ.'],
  ml: ['സ്വയമേവ', 'പാഠത്തിന്റെ ഭാഷ', 'പാഠത്തിലെ ഘട്ടങ്ങൾ ഈ ഭാഷയിൽ എഴുതും.', 'സ്റ്റുഡിയോയും കോച്ചും ഈ ഭാഷ ഉപയോഗിക്കും. സ്വയമേവ തിരഞ്ഞെടുത്താൽ നിങ്ങൾ സംസാരിക്കുന്ന ഭാഷയിൽ മറുപടി ലഭിക്കും.', 'കോച്ച് മറുപടി പറയേണ്ട ഭാഷ തിരഞ്ഞെടുക്കുക. സ്വയമേവ തിരഞ്ഞെടുത്താൽ നിങ്ങൾ സംസാരിക്കുന്ന ഭാഷയിൽ മറുപടി ലഭിക്കും.'],
  pa: ['ਆਪਣੇ ਆਪ', 'ਪਾਠ ਦੀ ਭਾਸ਼ਾ', 'ਪਾਠ ਦੇ ਕਦਮ ਇਸ ਭਾਸ਼ਾ ਵਿੱਚ ਲਿਖੇ ਜਾਣਗੇ।', 'ਸਟੂਡੀਓ ਤੇ ਕੋਚ ਇਹ ਭਾਸ਼ਾ ਵਰਤਣਗੇ। ਆਪਣੇ ਆਪ ਚੁਣਨ ਨਾਲ ਤੁਹਾਨੂੰ ਤੁਹਾਡੀ ਬੋਲੀ ਭਾਸ਼ਾ ਵਿੱਚ ਜਵਾਬ ਮਿਲੇਗਾ।', 'ਕੋਚ ਦੇ ਜਵਾਬ ਦੀ ਭਾਸ਼ਾ ਚੁਣੋ। ਆਪਣੇ ਆਪ ਚੁਣਨ ਨਾਲ ਤੁਹਾਨੂੰ ਤੁਹਾਡੀ ਬੋਲੀ ਭਾਸ਼ਾ ਵਿੱਚ ਜਵਾਬ ਮਿਲੇਗਾ।'],
  ur: ['خودکار', 'سبق کی زبان', 'سبق کے مراحل اس زبان میں لکھے جائیں گے۔', 'اسٹوڈیو اور کوچ یہ زبان استعمال کریں گے۔ خودکار منتخب کریں تو کوچ آپ کی بولی ہوئی زبان میں جواب دے گا۔', 'کوچ کے جواب کی زبان منتخب کریں۔ خودکار منتخب کریں تو کوچ آپ کی بولی ہوئی زبان میں جواب دے گا۔']
};

const scripts = {auto:'Aa', en:'Aa', hi:'अ', bn:'অ', ta:'அ', te:'అ', mr:'म', gu:'અ', kn:'ಅ', ml:'അ', pa:'ਅ', ur:'ا'};
const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));

// Show the name the speaker recognizes beside the name used in the current interface.
export function languagePicker({id, name, purpose, locale = 'en', value, label, compact = false, choices}) {
  const lang = Object.hasOwn(copy, locale) ? locale : 'en';
  const [automatic, lessonTitle, lessonHelp, studioHelp, liveHelp] = copy[lang];
  const lesson = purpose === 'lesson';
  const codes = choices || Object.keys(phrases);
  const options = lesson ? codes.filter(code => code !== 'auto') : ['auto', ...codes.filter(code => code !== 'auto')];
  const selected = options.includes(value) ? value : (lesson ? options[0] : 'auto');
  const names = new Intl.DisplayNames([lang], {type:'language'});
  const heading = label || lessonTitle;
  const hint = lesson ? lessonHelp : purpose === 'live' ? liveHelp : studioHelp;
  const field = escape(id);
  const optionMarkup = options.map(code => {
    const native = code === 'auto' ? automatic : phrases[code].label;
    const translated = code === 'auto' ? native : names.of(code);
    const text = native.normalize() === translated.normalize() || code === lang ? native : native + ' · ' + translated;
    return '<option value="' + escape(code) + '"' + (code === selected ? ' selected' : '') + ' dir="auto">' + escape(text) + '</option>';
  }).join('');
  const marks = options.map(code => '<span data-script="' + escape(code) + '">' + scripts[code] + '</span>').join('');
  return '<div class="studio-language' + (compact ? ' studio-language-compact' : '') + '">' +
    '<label class="studio-language-title" for="' + field + '">' + escape(heading) + '</label>' +
    '<div class="studio-language-field"><span class="studio-language-mark" aria-hidden="true">' + marks + '</span>' +
    '<select id="' + field + '"' + (name ? ' name="' + escape(name) + '"' : '') + (purpose === 'live' ? ' data-live="language"' : '') +
    ' aria-describedby="' + field + '-hint">' + optionMarkup + '</select><span class="studio-language-chevron" aria-hidden="true"></span></div>' +
    '<p class="studio-language-hint" id="' + field + '-hint">' + escape(hint) + '</p></div>';
}
