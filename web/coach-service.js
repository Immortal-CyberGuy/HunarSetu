const messages = {
  en: ['The coach is busy. Please try again shortly.', 'Google’s service limit was reached. Try again in {time}.'],
  hi: ['साथी अभी व्यस्त है। थोड़ी देर बाद फिर कोशिश करें।', 'Google सेवा की सीमा पूरी हो गई है। {time} बाद फिर कोशिश करें।'],
  bn: ['সাথী এখন ব্যস্ত। একটু পরে আবার চেষ্টা করুন।', 'Google পরিষেবার সীমা পূর্ণ হয়েছে। {time} পরে আবার চেষ্টা করুন।'],
  mr: ['साथी सध्या व्यस्त आहे. थोड्या वेळाने पुन्हा प्रयत्न करा.', 'Google सेवेची मर्यादा गाठली आहे. {time} नंतर पुन्हा प्रयत्न करा.'],
  ta: ['சாத்தி இப்போது வேலையில் உள்ளது. சிறிது நேரம் கழித்து மீண்டும் முயலுங்கள்.', 'Google சேவையின் வரம்பை அடைந்துவிட்டோம். {time} கழித்து மீண்டும் முயலுங்கள்.'],
  te: ['సాథీ ప్రస్తుతం బిజీగా ఉంది. కాసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.', 'Google సేవ పరిమితి చేరుకుంది. {time} తర్వాత మళ్లీ ప్రయత్నించండి.'],
  gu: ['સાથી અત્યારે વ્યસ્ત છે. થોડી વાર પછી ફરી પ્રયાસ કરો.', 'Google સેવાની મર્યાદા પૂરી થઈ છે. {time} પછી ફરી પ્રયાસ કરો.'],
  kn: ['ಸಾಥಿ ಈಗ ಕಾರ್ಯನಿರತವಾಗಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', 'Google ಸೇವೆಯ ಮಿತಿ ತಲುಪಿದೆ. {time} ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'],
  ml: ['സാഥി ഇപ്പോൾ തിരക്കിലാണ്. അല്പം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.', 'Google സേവനത്തിന്റെ പരിധി എത്തിയിരിക്കുന്നു. {time} കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.'],
  pa: ['ਸਾਥੀ ਇਸ ਵੇਲੇ ਰੁੱਝਿਆ ਹੋਇਆ ਹੈ। ਥੋੜ੍ਹੀ ਦੇਰ ਬਾਅਦ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।', 'Google ਸੇਵਾ ਦੀ ਹੱਦ ਪੂਰੀ ਹੋ ਗਈ ਹੈ। {time} ਬਾਅਦ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।'],
  ur: ['ساتھی اس وقت مصروف ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔', 'Google سروس کی حد پوری ہو گئی ہے۔ {time} بعد دوبارہ کوشش کریں۔']
};

export async function serviceError(response, fallback) {
  let detail;
  try { detail = (await response.json()).detail; } catch {}
  const error = new Error(typeof detail?.code === 'string' ? detail.code : fallback);
  error.status = response.status;
  const seconds = Number(response.headers?.get?.('Retry-After') || detail?.retryAfterSeconds);
  if (Number.isFinite(seconds) && seconds > 0) error.retrySeconds = Math.ceil(seconds);
  return error;
}

export function quotaMessage(error, language, quotaFallback) {
  const [busy, quota] = messages[language] || messages.en;
  if (error?.message !== 'provider_busy') return error?.status === 429 ? busy : '';
  if (!error.retrySeconds) return quotaFallback;
  const seconds = error.retrySeconds;
  const divisor = seconds >= 3600 ? 3600 : seconds >= 60 ? 60 : 1;
  const unit = divisor === 3600 ? 'hour' : divisor === 60 ? 'minute' : 'second';
  const duration = new Intl.NumberFormat(language, {style:'unit', unit, unitDisplay:'long'}).format(Math.ceil(seconds / divisor));
  return quota.replace('{time}', duration);
}
