import {knotPractice, plainWeave, paperDart} from './learner-lesson-text.js';

const source = {
  label: 'NIOS · गृह विज्ञान, पाठ 24 · वस्त्र निर्माण',
  url: 'https://cdn.nios.ac.in/cms/documents/2020/Jul/01/321-H-Lesson-24.pdf'
};
const weaveTitles = {
  en:'Plain weave: your first two rows',hi:'ताना-बाना: पहली दो कतारें',
  bn:'সাধারণ বুনন: প্রথম দুই সারি',ta:'எளிய நெசவு: முதல் இரண்டு வரிசைகள்',
  te:'సాదా నేత: మొదటి రెండు వరుసలు',mr:'साधी वीण: पहिल्या दोन ओळी',
  gu:'સાદું વણાટ: પહેલી બે હરોળ',kn:'ಸರಳ ನೇಯ್ಗೆ: ಮೊದಲ ಎರಡು ಸಾಲುಗಳು',
  ml:'ലളിതമായ നെയ്ത്ത്: ആദ്യ രണ്ടു വരികൾ',pa:'ਸਾਦੀ ਬੁਣਾਈ: ਪਹਿਲੀਆਂ ਦੋ ਕਤਾਰਾਂ',ur:'سادہ بُنائی: پہلی دو قطاریں'
};
const knotTitles = {
  en:'First knot pattern',hi:'पहला अभ्यास पैटर्न',bn:'গিঁটের প্রথম নকশা',ta:'முதல் முடிச்சு வடிவம்',
  te:'మొదటి ముడుల నమూనా',mr:'गाठींची पहिली नक्षी',gu:'ગાંઠની પહેલી ભાત',kn:'ಮೊದಲ ಗಂಟಿನ ಮಾದರಿ',
  ml:'ആദ്യ കെട്ടുകളുടെ മാതൃക',pa:'ਗੰਢਾਂ ਦਾ ਪਹਿਲਾ ਨਮੂਨਾ',ur:'گرہوں کا پہلا نمونہ'
};

const dartTitles = {
  "en": "Fold a paper dart",
  "hi": "कागज़ का जहाज़ बनाएँ",
  "bn": "কাগজের বিমান বানান",
  "ta": "காகித விமானம் மடிப்போம்",
  "te": "కాగితపు విమానం మడవండి",
  "mr": "कागदी विमान बनवा",
  "gu": "કાગળનું વિમાન વાળો",
  "kn": "ಕಾಗದದ ವಿಮಾನ ಮಡಚಿ",
  "ml": "കടലാസ് വിമാനം മടക്കാം",
  "pa": "ਕਾਗਜ਼ ਦਾ ਜਹਾਜ਼ ਬਣਾਓ",
  "ur": "کاغذ کا جہاز بنائیں"
};
const dartDescriptions = {
  "en": "Fold an A4 sheet into a dart. Show the coach your first corner folds for a visual check.",
  "hi": "ए4 कागज़ से जहाज़ बनाएँ। ऊपर के कोने मोड़कर जाँच के लिए साथी को दिखाएँ।",
  "bn": "এ৪ কাগজ দিয়ে বিমান ভাঁজ করুন। প্রথম কোণগুলির ভাঁজ সহায়ককে দেখিয়ে যাচাই করুন।",
  "ta": "ஏ4 தாளை விமானமாக மடியுங்கள். முதல் மூலை மடிப்புகளைச் சரிபார்க்க உதவியாளரிடம் காட்டுங்கள்.",
  "te": "ఏ4 కాగితంతో విమానం మడవండి. మొదటి మూల మడతలు సరిగ్గా ఉన్నాయో సహాయకుడికి చూపించండి.",
  "mr": "ए४ कागदाचे विमान बनवा. पहिल्या कोपऱ्यांच्या घड्या तपासण्यासाठी सोबत्याला दाखवा.",
  "gu": "એ૪ કાગળમાંથી વિમાન વાળો. પહેલા ખૂણાની ગડીઓ તપાસવા સાથીને બતાવો.",
  "kn": "ಎ೪ ಹಾಳೆಯನ್ನು ವಿಮಾನವಾಗಿ ಮಡಚಿ. ಮೊದಲ ಮೂಲೆಯ ಮಡಿಕೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲು ಸಹಾಯಕನಿಗೆ ತೋರಿಸಿ.",
  "ml": "എ4 കടലാസുകൊണ്ട് വിമാനം മടക്കുക. ആദ്യത്തെ മൂലമടക്കുകൾ പരിശോധിക്കാൻ സഹായിയെ കാണിക്കുക.",
  "pa": "ਏ੪ ਕਾਗਜ਼ ਤੋਂ ਜਹਾਜ਼ ਬਣਾਓ। ਪਹਿਲੇ ਕੋਨਿਆਂ ਦੀਆਂ ਤਹਿਆਂ ਦੀ ਜਾਂਚ ਲਈ ਸਾਥੀ ਨੂੰ ਦਿਖਾਓ।",
  "ur": "اے فور کاغذ سے جہاز بنائیں۔ پہلی تہیں جانچنے کے لیے اوپر کے کونے اپنے ساتھی کو دکھائیں۔"
};

export const paperDartLesson = {
  id:'paper-dart-v1', title:dartTitles.en, language:'en',
  groups:paperDart.en.map((transcript,index)=>({
    transcript,source:'sample',url:'/assets/lessons/en-paper-dart/'+(index+1)+'.wav'
  }))
};
export const hindiLesson = {
  id:'hi-plain-weave-v1',title:weaveTitles.hi,language:'hi',
  groups:plainWeave.hi.map((transcript,index)=>({
    transcript,source:'sample',url:'/assets/lessons/hi-plain-weave/'+(index+1)+'.wav'
  }))
};
const guides = new Map([
  [paperDartLesson.id,{titles:dartTitles,captions:paperDart,paths:{en:'lessons/en-paper-dart'},description:dartDescriptions}],
  ['sample-v1',{titles:knotTitles, captions:knotPractice, paths:{en:'sample',hi:'lessons/hi-knots'},
    description:{
      en:'Practise six short calls using red, blue and cream yarn.',hi:'लाल, नीले और क्रीम धागे के छह छोटे निर्देशों का अभ्यास करें।',
      bn:'লাল, নীল ও ক্রিম রঙের সুতো দিয়ে ছয়টি ছোট নির্দেশ অনুসরণ করুন।',ta:'சிவப்பு, நீலம், கிரீம் நிற நூல்களில் ஆறு குறுகிய வழிமுறைகளைப் பயிற்சி செய்யுங்கள்.',
      te:'ఎరుపు, నీలం, క్రీమ్ రంగు నూలుతో ఆరు చిన్న సూచనలను సాధన చేయండి.',mr:'लाल, निळ्या आणि क्रीम रंगाच्या धाग्याने सहा छोट्या सूचनांचा सराव करा.',
      gu:'લાલ, વાદળી અને ક્રીમ રંગના દોરાથી છ ટૂંકી સૂચનાઓનો અભ્યાસ કરો.',kn:'ಕೆಂಪು, ನೀಲಿ ಮತ್ತು ಕೆನೆ ಬಣ್ಣದ ನೂಲಿನಿಂದ ಆರು ಚಿಕ್ಕ ಸೂಚನೆಗಳನ್ನು ಅಭ್ಯಾಸ ಮಾಡಿ.',
      ml:'ചുവപ്പ്, നീല, ക്രീം നിറങ്ങളിലുള്ള നൂൽ ഉപയോഗിച്ച് ആറ് ചെറിയ നിർദേശങ്ങൾ പരിശീലിക്കുക.',pa:'ਲਾਲ, ਨੀਲੇ ਅਤੇ ਕਰੀਮ ਰੰਗ ਦੇ ਧਾਗੇ ਨਾਲ ਛੇ ਛੋਟੀਆਂ ਹਦਾਇਤਾਂ ਦਾ ਅਭਿਆਸ ਕਰੋ।',
      ur:'سرخ، نیلے اور کریم رنگ کے دھاگے سے چھ مختصر ہدایات پر مشق کریں۔'
    }}],
  [hindiLesson.id,{titles:weaveTitles, captions:plainWeave, paths:{hi:'lessons/hi-plain-weave',en:'lessons/en-plain-weave'},source,
    description:{
      en:'Make two rows with paper strips and tape. Learn to spot the warp and weft.',hi:'कागज़ की पट्टियों और टेप से दो कतारें बुनें और ताने-बाने को पहचानें।',
      bn:'কাগজের ফালি ও টেপ দিয়ে দুই সারি বুনুন। টানা ও পোড়েন চিনতে শিখুন।',ta:'காகிதப் பட்டைகளையும் ஒட்டுநாடாவையும் கொண்டு இரண்டு வரிசைகள் நெய்யுங்கள். நெடுக்கிலும் குறுக்கிலும் செல்லும் பட்டைகளை அறியுங்கள்.',
      te:'కాగితపు పట్టీలు, టేపుతో రెండు వరుసలు నేయండి. నిలువు, అడ్డ పట్టీలను గుర్తించండి.',mr:'कागदी पट्ट्या आणि टेप वापरून दोन ओळी विणा. उभ्या व आडव्या पट्ट्या ओळखा.',
      gu:'કાગળની પટ્ટીઓ અને ટેપથી બે હરોળ વણો. ઊભી અને આડી પટ્ટીઓ ઓળખો.',kn:'ಕಾಗದದ ಪಟ್ಟಿಗಳು ಮತ್ತು ಟೇಪಿನಿಂದ ಎರಡು ಸಾಲು ನೇಯಿರಿ. ಉದ್ದ ಮತ್ತು ಅಡ್ಡ ಪಟ್ಟಿಗಳನ್ನು ಗುರುತಿಸಿ.',
      ml:'കടലാസ് പട്ടികളും ടേപ്പും ഉപയോഗിച്ച് രണ്ട് വരി നെയ്യുക. നീളത്തിലും കുറുകെയുമുള്ള പട്ടികൾ തിരിച്ചറിയുക.',pa:'ਕਾਗਜ਼ ਦੀਆਂ ਪੱਟੀਆਂ ਅਤੇ ਟੇਪ ਨਾਲ ਦੋ ਕਤਾਰਾਂ ਬੁਣੋ। ਤਾਣੇ ਅਤੇ ਪੇਟੇ ਦੀ ਪਛਾਣ ਕਰੋ।',
      ur:'کاغذ کی پٹیوں اور ٹیپ سے دو قطاریں بُنیں۔ تانے اور بانے کو پہچانیں۔'
    }}]
]);

const baseLanguage = locale => String(locale || '').toLowerCase().split('-')[0];
export function lessonCaption(lesson,index,locale) {
  const language=baseLanguage(locale);
  const guide=guides.get(lesson?.id);
  if(guide) return guide.captions[language]?.[index] || '';
  return language===baseLanguage(lesson?.language) ? lesson?.groups?.[index]?.transcript || '' : '';
}
export function lessonAudio(lesson,index,locale) {
  if(!Number.isInteger(index) || index<0 || index>=(lesson?.groups?.length || 0))return null;
  const folder=guides.get(lesson.id)?.paths[baseLanguage(locale)];
  return folder?'/assets/'+folder+'/'+(index+1)+'.wav':null;
}
export function lessonAttribution(lesson) {
  return guides.get(lesson?.id)?.source || null;
}
export function describeLesson(book,locale) {
  const guide=guides.get(book.revisionId);
  const language=baseLanguage(locale);
  return {...book,title:guide?.titles[language] || book.title,titles:guide?.titles,
    titleHi:guide?.titles.hi, titleEn:guide?.titles.en,
    description:guide?.description[language] || guide?.description.en || '',
    sourceLabel:guide?.source?.label, sourceUrl:guide?.source?.url};
}
