import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon } from './icon.jsx';
import { MotionConfig } from 'motion/react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './dialog.jsx';
import { learnerText } from '../web/learner-view.js';
import { phrases } from '../web/learner-phrases.js';
import './studio.css';
import {installPreviewMotion} from './preview-motion.js';

const calls = [
  { action: 'repeat', example: 'tryOne', icon: 'rotate-ccw' },
  { action: 'done', example: 'tryTwo', icon: 'check' },
  { action: 'where', example: 'tryThree', icon: 'map-pin' },
  { action: 'back', example: 'back', icon: 'skip-back' },
  { action: 'undo', example: 'undo', icon: 'undo-2' },
  { action: 'translate', example: 'translate', icon: 'audio-lines' }
];

function subscribeLanguage(update) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  return () => observer.disconnect();
}

function CommandReference() {
  const lang = useSyncExternalStore(subscribeLanguage, () => document.documentElement.lang);
  const copy = learnerText(lang);
  const examples = phrases[lang] || phrases.en;
  const guideLabels = {en:'Voice tips',hi:'बोलने में मदद',bn:'কী বলবেন',ta:'என்ன கேட்கலாம்',te:'ఏమి అడగాలి',mr:'काय बोलावे',gu:'શું કહેવું',kn:'ಏನು ಕೇಳಬಹುದು',ml:'എന്ത് ചോദിക്കാം',pa:'ਕੀ ਪੁੱਛੀਏ',ur:'کیا پوچھیں'};
  const label = guideLabels[lang] || guideLabels.en;
  const title = label;
  const closeLabel = copy.closeGuide;
  const whenOpened = open => {
    if (open) window.dispatchEvent(new Event('hunarsetu:command-guide-open'));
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
              {copy.listeningInfo}
            </DialogDescription>
          </div>
          <dl className="studio-guide-calls">
            {calls.map(({ action, example, icon }) => (
              <div className="studio-guide-call" key={action}>
                <dt>
                  <Icon name={icon} size={17} />
                  <span>{copy[action]}</span>
                </dt>
                <dd>“{example.startsWith('try') ? copy[example] : examples[example].split('|').at(-1)}”</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </MotionConfig>
  );
}

const host = document.getElementById('command-reference');
if (host) {
  createRoot(host).render(<CommandReference />);
  installPreviewMotion();
}
