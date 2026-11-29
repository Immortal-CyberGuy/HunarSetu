import {icon} from './studio-view.js';
import {learnerText,languageLabel} from './learner-view.js';
import {exhibitText} from './exhibit-view.js';

const labels={
  en:['Your practice studio','Talk through a hands-on task with a live coach, or turn a YouTube tutorial into a lesson.','Start live coaching','Import a tutorial','Selected lesson'],
  hi:['आपका अभ्यास स्टूडियो','लाइव कोच के साथ काम करते हुए सवाल पूछें या YouTube ट्यूटोरियल से अपना पाठ बनाएँ।','लाइव कोच शुरू करें','ट्यूटोरियल जोड़ें','चुना हुआ पाठ'],
  bn:['আপনার অনুশীলন স্টুডিও','কাজ করার সময় লাইভ কোচকে প্রশ্ন করুন অথবা YouTube টিউটোরিয়াল থেকে পাঠ তৈরি করুন।','লাইভ কোচ শুরু করুন','টিউটোরিয়াল যোগ করুন','নির্বাচিত পাঠ'],
  ta:['உங்கள் பயிற்சிக் கூடம்','செய்முறைப் பயிற்சியில் நேரடி உதவி பெறுங்கள் அல்லது YouTube காணொளியிலிருந்து பாடம் உருவாக்குங்கள்.','நேரடி பயிற்சியைத் தொடங்கு','காணொளியைச் சேர்','தேர்ந்தெடுத்த பாடம்'],
  te:['మీ అభ్యాస స్టూడియో','పని చేస్తూనే లైవ్ కోచ్‌ను అడగండి లేదా YouTube ట్యుటోరియల్‌ను పాఠంగా మార్చండి.','లైవ్ కోచ్‌ను ప్రారంభించండి','ట్యుటోరియల్ జోడించండి','ఎంచుకున్న పాఠం'],
  mr:['तुमचा सराव स्टुडिओ','काम करताना थेट प्रशिक्षकाला प्रश्न विचारा किंवा YouTube व्हिडिओचा धडा तयार करा.','थेट प्रशिक्षण सुरू करा','ट्युटोरियल जोडा','निवडलेला धडा'],
  gu:['તમારો પ્રેક્ટિસ સ્ટુડિયો','કામ કરતાં લાઇવ કોચને પૂછો અથવા YouTube ટ્યુટોરિયલમાંથી પાઠ બનાવો.','લાઇવ કોચ શરૂ કરો','ટ્યુટોરિયલ ઉમેરો','પસંદ કરેલો પાઠ'],
  kn:['ನಿಮ್ಮ ಅಭ್ಯಾಸ ಸ್ಟುಡಿಯೊ','ಕೆಲಸ ಮಾಡುವಾಗ ಲೈವ್ ಕೋಚ್‌ಗೆ ಕೇಳಿ ಅಥವಾ YouTube ಟ್ಯುಟೋರಿಯಲ್‌ನಿಂದ ಪಾಠ ರಚಿಸಿ.','ಲೈವ್ ತರಬೇತಿ ಆರಂಭಿಸಿ','ಟ್ಯುಟೋರಿಯಲ್ ಸೇರಿಸಿ','ಆಯ್ದ ಪಾಠ'],
  ml:['നിങ്ങളുടെ പരിശീലന സ്റ്റുഡിയോ','ജോലി ചെയ്യുമ്പോൾ തത്സമയം കോച്ചിനോട് ചോദിക്കൂ, അല്ലെങ്കിൽ YouTube ട്യൂട്ടോറിയലിൽ നിന്ന് ഒരു പാഠം സൃഷ്ടിക്കൂ.','ലൈവ് കോച്ചിങ് തുടങ്ങുക','ട്യൂട്ടോറിയൽ ചേർക്കുക','തിരഞ്ഞെടുത്ത പാഠം'],
  pa:['ਤੁਹਾਡਾ ਅਭਿਆਸ ਸਟੂਡੀਓ','ਕੰਮ ਕਰਦਿਆਂ ਲਾਈਵ ਕੋਚ ਨੂੰ ਸਵਾਲ ਪੁੱਛੋ ਜਾਂ YouTube ਟਿਊਟੋਰੀਅਲ ਤੋਂ ਪਾਠ ਬਣਾਓ।','ਲਾਈਵ ਕੋਚਿੰਗ ਸ਼ੁਰੂ ਕਰੋ','ਟਿਊਟੋਰੀਅਲ ਜੋੜੋ','ਚੁਣਿਆ ਪਾਠ'],
  ur:['آپ کا پریکٹس اسٹوڈیو','کام کرتے ہوئے لائیو کوچ سے سوال کریں یا YouTube ویڈیو سے سبق بنائیں۔','لائیو کوچنگ شروع کریں','ٹیوٹوریل شامل کریں','منتخب سبق']
};
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function studioInstrument(language='en',key='studio-instrument'){
  return '<div class="hero-art practice-exhibit kram-instrument"><div data-loom-stage data-scene="instrument" data-exhibit-key="'+escape(key)+'" data-step="1">'+
    '<img src="/assets/studio/kram-instrument.webp" width="720" height="480" alt="'+escape(exhibitText(language).instrument)+'"></div></div>';
}

export function studioDashboard({language='en',lesson,attempt,name,primary='',library='',exhibit='',credit=''}){
  const [title,intro,live,importLabel,selected]=labels[language]||labels.en;
  const copy=learnerText(language);
  const count=lesson.groups.length;
  const done=attempt?'<span>'+icon('circle-check')+escape(attempt.confirmed)+' / '+escape(attempt.total)+'</span>':'';
  return '<section class="kram-hero" aria-labelledby="kram-studio-title"><div class="kram-hero-copy">'+
    '<h1 id="kram-studio-title">'+escape(title)+'</h1><p>'+escape(intro)+'</p>'+
    '<div class="kram-main-actions"><button type="button" class="kram-live-action" data-action="open-live">'+icon('audio-lines')+escape(live)+'</button>'+
    '<button type="button" class="kram-import-action" data-action="open-import">'+icon('video')+escape(importLabel)+'</button></div></div>'+
    '<div class="kram-hero-photo" aria-hidden="true"><img src="/assets/studio/kram-studio-hero.webp" width="1200" height="800" fetchpriority="high" alt=""></div></section>'+
    '<section class="kram-current" aria-labelledby="lesson-name"><div class="kram-current-copy"><div class="kram-section-label">'+icon('book-open')+escape(selected)+'</div>'+
    '<h2 id="lesson-name" dir="auto">'+escape(name||lesson.title)+'</h2><div class="lesson-meta"><span>'+icon('layers')+count+' '+escape(copy.steps)+'</span>'+
    '<span>'+icon('headphones')+escape(languageLabel(lesson.language,language))+'</span>'+done+'</div>'+
    '<div class="actions hero-actions">'+primary+'</div>'+credit+'</div>'+
    '<div class="kram-current-exhibit">'+(exhibit||studioInstrument(language,'home-instrument'))+'</div></section>'+library;
}
