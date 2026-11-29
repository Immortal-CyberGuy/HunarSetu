import {validateVideoClip} from './transfer.js';

let closePlayer = null;

export function dismissVideo() {
  closePlayer?.();
}

export function checkUploadedVideo(file) {
  validateVideoClip(file);
  return new Promise((resolve,reject)=>{
    const media=document.createElement('video');
    const url=URL.createObjectURL(file);
    const finish=valid=>{
      clearTimeout(timeout);
      media.onloadedmetadata=media.onerror=null;
      media.removeAttribute('src');media.load();URL.revokeObjectURL(url);
      if(valid)resolve();else reject(new Error('unplayable'));
    };
    const timeout=setTimeout(()=>finish(false),10000);
    media.preload='metadata';
    media.onerror=()=>finish(false);
    media.onloadedmetadata=()=>finish(media.videoWidth>0 && media.videoHeight>0);
    media.src=url;
  });
}

export function showVideo(clip,labels,group,closeAtEnd=false,muted=false) {
  dismissVideo();
  const dialog=document.createElement('dialog');
  dialog.id='lesson-video-dialog';
  dialog.className='lesson-video-dialog';
  dialog.setAttribute('aria-labelledby','lesson-video-title');
  const heading=document.createElement('h2');
  heading.id='lesson-video-title';
  heading.textContent=labels.watchVideo+' · '+labels.group+' '+group;
  const video=document.createElement('video');
  video.controls=true;video.playsInline=true;video.muted=muted;
  video.setAttribute('aria-label',heading.textContent);
  const message=document.createElement('p');
  message.setAttribute('role','status');
  const close=document.createElement('button');
  close.type='button';close.dataset.closeVideo='';close.textContent=labels.close;
  dialog.append(heading,video,message,close);
  document.body.append(dialog);
  const url=URL.createObjectURL(clip);
  return new Promise(resolve=>{
    let finished=false;
    const release=()=>{
      if(finished)return;
      finished=true;
      if(closePlayer===release)closePlayer=null;
      video.onerror=video.onended=null;
      video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);
      if(dialog.open)dialog.close();
      dialog.remove();resolve();
    };
    closePlayer=release;
    close.addEventListener('click',release);
    dialog.addEventListener('close',release,{once:true});
    video.onerror=()=>{message.textContent=labels.videoPlaybackError;};
    if(closeAtEnd)video.onended=release;
    try {
      dialog.showModal();video.src=url;
      video.play().catch(error=>{if(!finished && error.name!=='NotAllowedError')message.textContent=labels.videoPlaybackError;});
    }catch{release();}
  });
}
