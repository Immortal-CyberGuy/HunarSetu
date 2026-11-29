import copy from './assets/fold-camera.json' with {type:'json'};

export const foldCopy=language=>copy[language]||copy.en;
export const foldLabels=Object.values(copy).map(entry=>entry.check);
