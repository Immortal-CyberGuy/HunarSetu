import { springValue } from 'motion';

// Only the still illustration responds to hover. Dragging the live model uses its own camera.
export function installPreviewMotion() {
  const preference = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const spring = {stiffness:190, damping:26, mass:.55};
  const pitch = springValue(0, spring), yaw = springValue(0, spring);
  let current = null;
  pitch.on('change', value => current?.style.setProperty('--preview-pitch', value.toFixed(2)+'deg'));
  yaw.on('change', value => current?.style.setProperty('--preview-yaw', value.toFixed(2)+'deg'));

  function clear() {
    if (!current) return;
    const previous=current; current=null;
    pitch.jump(0); yaw.jump(0);
    previous.style.removeProperty('--preview-pitch');
    previous.style.removeProperty('--preview-yaw');
  }
  function settle() { pitch.set(0); yaw.set(0); }
  function move(event) {
    if (!preference.matches || event.pointerType!=='mouse') return;
    const stage=event.target.closest?.('[data-loom-stage]');
    if (!stage) return;
    if (stage.querySelector('canvas')) { clear(); return; }
    if (current!==stage) { clear(); current=stage; }
    const bounds=stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x=(event.clientX-bounds.left)/bounds.width-.5;
    const y=(event.clientY-bounds.top)/bounds.height-.5;
    pitch.set(-y*6); yaw.set(x*9);
  }
  const listeners=new AbortController();
  const options={passive:true,signal:listeners.signal};
  document.addEventListener('pointermove',move,options);
  document.addEventListener('pointerout',event=>{
    if(current && current.contains(event.target) && (!(event.relatedTarget instanceof Node) || !current.contains(event.relatedTarget))) settle();
  },options);
  window.addEventListener('blur',clear,options);
  preference.addEventListener('change',clear,options);
  window.addEventListener('pagehide', event => {
    clear();
    if (event.persisted) return;
    listeners.abort();
    pitch.destroy();
    yaw.destroy();
  }, {signal:listeners.signal});
}
