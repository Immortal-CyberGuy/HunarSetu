// Compact labels for the language preview and the tutorial's three working stages.
const copy={
  en:['Reply preview','Source','Review','Saved'],
  hi:['उत्तर की झलक','स्रोत','समीक्षा','सहेजा गया'],
  bn:['উত্তরের নমুনা','উৎস','পর্যালোচনা','সংরক্ষিত'],
  ta:['பதிலின் முன்னோட்டம்','மூலம்','மதிப்பாய்வு','சேமிக்கப்பட்டது'],
  te:['సమాధానం నమూనా','మూలం','సమీక్ష','సేవ్ అయింది'],
  mr:['उत्तराची झलक','स्रोत','आढावा','जतन केले'],
  gu:['જવાબનું ઉદાહરણ','સ્રોત','સમીક્ષા','સાચવેલ'],
  kn:['ಉತ್ತರದ ಮುನ್ನೋಟ','ಮೂಲ','ಪರಿಶೀಲಿಸಿ','ಉಳಿಸಲಾಗಿದೆ'],
  ml:['മറുപടിയുടെ മാതൃക','ഉറവിടം','പരിശോധന','സംരക്ഷിച്ചു'],
  pa:['ਜਵਾਬ ਦੀ ਝਲਕ','ਸਰੋਤ','ਸਮੀਖਿਆ','ਸੰਭਾਲਿਆ'],
  ur:['جواب کی جھلک','ماخذ','جائزہ','محفوظ']
};
export const replyPreviewLabel=language=>(copy[language]||copy.en)[0];
export const importStageLabels=language=>(copy[language]||copy.en).slice(1);
