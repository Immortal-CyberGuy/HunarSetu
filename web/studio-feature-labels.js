const labels = {
  en: ['Start live coaching','Source for this step'],
  hi: ['लाइव कोचिंग शुरू करें','इस चरण का स्रोत'],
  bn: ['লাইভ কোচিং শুরু করুন','এই ধাপের উৎস'],
  ta: ['நேரடி வழிகாட்டலைத் தொடங்கு','இந்தப் படியின் மூலம்'],
  te: ['లైవ్ కోచింగ్ ప్రారంభించండి','ఈ దశకు మూలం'],
  mr: ['लाइव्ह मार्गदर्शन सुरू करा','या टप्प्याचा स्रोत'],
  gu: ['લાઇવ માર્ગદર્શન શરૂ કરો','આ પગલાનો સ્રોત'],
  kn: ['ನೇರ ಮಾರ್ಗದರ್ಶನ ಪ್ರಾರಂಭಿಸಿ','ಈ ಹಂತದ ಮೂಲ'],
  ml: ['തത്സമയ പരിശീലനം തുടങ്ങുക','ഈ ഘട്ടത്തിന്റെ ഉറവിടം'],
  pa: ['ਲਾਈਵ ਸਿਖਲਾਈ ਸ਼ੁਰੂ ਕਰੋ','ਇਸ ਕਦਮ ਦਾ ਸਰੋਤ'],
  ur: ['لائیو رہنمائی شروع کریں','اس مرحلے کا ماخذ']
};

export const liveButtonLabel = language => (labels[language] || labels.en)[0];
export const sourceButtonLabel = language => (labels[language] || labels.en)[1];

const dismiss = {en:'Close', hi:'बंद करें', bn:'বন্ধ করুন', ta:'மூடு', te:'మూసివేయి', mr:'बंद करा', gu:'બંધ કરો', kn:'ಮುಚ್ಚಿ', ml:'അടയ്ക്കുക', pa:'ਬੰਦ ਕਰੋ', ur:'بند کریں'};
export const closeSourceLabel = language => dismiss[language] || dismiss.en;
