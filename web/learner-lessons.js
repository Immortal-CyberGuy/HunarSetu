import {knotPractice, plainWeave} from './learner-lesson-text.js';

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

export const hindiLesson = {
  id:'hi-plain-weave-v1',title:weaveTitles.hi,language:'hi',
  groups:plainWeave.hi.map((transcript,index)=>({
    transcript,source:'sample',url:'/assets/lessons/hi-plain-weave/'+(index+1)+'.wav'
  }))
};
const guides = new Map([
  ['sample-v1',{titles:knotTitles, captions:knotPractice, paths:{en:'sample',hi:'lessons/hi-knots'},
    description:{en:'Practise six short calls using red, blue and cream yarn.',hi:'लाल, नीले और क्रीम धागे के छह छोटे निर्देशों का अभ्यास करें।'}}],
  [hindiLesson.id,{titles:weaveTitles, captions:plainWeave, paths:{hi:'lessons/hi-plain-weave',en:'lessons/en-plain-weave'},source,
    description:{en:'Make two rows with paper strips and tape. Learn to spot the warp and weft.',hi:'कागज़ की पट्टियों और टेप से दो कतारें बुनें और ताने-बाने को पहचानें।'}}]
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
