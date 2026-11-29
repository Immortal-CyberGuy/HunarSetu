import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon } from './icon.jsx';
import { MotionConfig } from 'motion/react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './dialog.jsx';
import './studio.css';

const calls = [
  { en: 'Repeat', hi: 'फिर से', meaning: ['“I didn’t catch that.” Replays this instruction.', '“मुझे समझ नहीं आया।” यह निर्देश फिर सुनें।'], icon: 'rotate-ccw' },
  { en: 'Done', hi: 'हो गया', meaning: ['“I’ve finished this step.” Confirms your work and plays the next call.', '“मैंने ये कर लिया।” यह चरण पूरा करके अगला निर्देश सुनें।'], icon: 'check' },
  { en: 'Where was I?', hi: 'मेरी जगह बताओ', meaning: ['“Where did I leave off?” Hear what you confirmed and what you last heard.', '“मैं कहाँ तक पहुँचा था?” अपनी आखिरी पुष्टि और निर्देश सुनें।'], icon: 'map-pin' },
  { en: 'Go back', hi: 'पिछला समूह', meaning: ['“Can you go back one step?” Hear the previous instruction.', 'पिछले समूह का निर्देश सुनें।'], icon: 'skip-back' },
  { en: 'Undo', hi: 'वापस लो', meaning: ['“I said done by mistake.” Reverses your latest confirmation.', 'अपनी सबसे हाल की पुष्टि हटाएँ।'], icon: 'undo-2' },
  { en: 'Show me', hi: 'वीडियो दिखाओ', meaning: ['“Can you show me how to do that?” Plays the teacher’s video when available.', 'इस समूह में शिक्षक का वीडियो हो तो देखें।'], icon: 'eye' },
];

function subscribeLanguage(update) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  return () => observer.disconnect();
}

function CommandReference() {
  const lang = useSyncExternalStore(subscribeLanguage, () => document.documentElement.lang);
  const hindi = lang.startsWith('hi');
  const guideLabels = {en:'Voice tips',hi:'बोलने में मदद',bn:'কী বলবেন',ta:'என்ன கேட்கலாம்',te:'ఏమి అడగాలి',mr:'काय बोलावे',gu:'શું કહેવું',kn:'ಏನು ಕೇಳಬಹುದು',ml:'എന്ത് ചോദിക്കാം',pa:'ਕੀ ਪੁੱਛੀਏ',ur:'کیا پوچھیں'};
  const label = guideLabels[lang] || guideLabels.en;
  const title = label;
  const closeLabel = hindi ? 'आदेश सूची बंद करें' : 'Close command reference';
  const whenOpened = open => {
    if (open) window.dispatchEvent(new Event('talim:command-guide-open'));
  };

  return (
    <MotionConfig reducedMotion="user">
      <Dialog onOpenChange={whenOpened}>
        <DialogTrigger className="studio-guide-trigger" data-command-guide="" aria-label={title} title={title}>
          <Icon name="book-open" size={17} />
          <span>{label}</span>
        </DialogTrigger>
        <DialogContent closeLabel={closeLabel}>
          <div className="studio-guide-intro">
            <Icon name="audio-lines" size={23} />
            <DialogTitle className="studio-guide-title">{title}</DialogTitle>
            <DialogDescription className="studio-guide-description">
              {hindi ? 'निर्देश के बाद अपने शब्दों में पूछें। अंग्रेज़ी और हिन्दी की आवाज़ ऑफ़लाइन चलती है। दूसरी भाषाओं में बोलने के लिए ऑनलाइन आवाज़ चालू करें, या सवाल लिखें।' :
                'Ask in your own words after an instruction. Offline voice supports English and Hindi. For more languages use online voice when available, or type your question.'}
            </DialogDescription>
          </div>
          <dl className="studio-guide-calls">
            {calls.map(({ en, hi, meaning, icon }) => (
              <div className="studio-guide-call" key={en}>
                <dt>
                  <Icon name={icon} size={17} />
                  <span lang={hindi ? 'hi' : 'en'}>{hindi ? hi : en}</span>
                  <small lang={hindi ? 'en' : 'hi'}>{hindi ? en : hi}</small>
                </dt>
                <dd>{meaning[hindi ? 1 : 0]}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </MotionConfig>
  );
}

const host = document.getElementById('command-reference');
if (host) createRoot(host).render(<CommandReference />);
