import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon } from './icon.jsx';
import { MotionConfig } from 'motion/react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './dialog.jsx';
import './studio.css';

const calls = [
  { en: 'Repeat', hi: 'फिर से', meaning: ['Hear the current call again.', 'मौजूदा निर्देश को फिर सुनें।'], icon: 'rotate-ccw' },
  { en: 'Done', hi: 'हो गया', meaning: ['Confirm this group and hear the next call.', 'इस समूह की पुष्टि करें और अगला निर्देश सुनें।'], icon: 'check' },
  { en: 'Where was I?', hi: 'मेरी जगह बताओ', meaning: ['Hear the last group confirmed and the last call played.', 'आखिरी पुष्टि और आखिरी बजे निर्देश को सुनें।'], icon: 'map-pin' },
  { en: 'Go back', hi: 'पिछला समूह', meaning: ['Review the preceding group.', 'पिछले समूह का निर्देश सुनें।'], icon: 'skip-back' },
  { en: 'Undo', hi: 'वापस लो', meaning: ['Reverse your most recent confirmation.', 'अपनी सबसे हाल की पुष्टि हटाएँ।'], icon: 'undo-2' },
  { en: 'Show me', hi: 'वीडियो दिखाओ', meaning: ['Watch the demonstration if your teacher added one.', 'इस समूह में शिक्षक का वीडियो हो तो देखें।'], icon: 'eye' },
];

function subscribeLanguage(update) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  return () => observer.disconnect();
}

function CommandReference() {
  const lang = useSyncExternalStore(subscribeLanguage, () => document.documentElement.lang);
  const hindi = lang.startsWith('hi');
  const label = hindi ? 'आदेश' : 'Commands';
  const title = hindi ? 'आवाज़ के आदेश' : 'Voice commands';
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
              {hindi ? 'अभ्यास में निर्देश खत्म होने पर अपनी चुनी हुई भाषा में कोई आदेश बोलें।' :
                'During practice, wait for the call to finish, then speak in your selected command language.'}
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
