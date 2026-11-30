import {MAX_BUNDLE,packLesson,unpackLesson} from './transfer.js';

const element = id => document.getElementById(id);
let shownRevision = null;

export function updateShareSelection(book) {
  element('shareTitle').textContent = book ? 'Selected lesson: '+book.title : '';
  element('publishLink').disabled = !book;
  if (book?.revisionId !== shownRevision) {
    element('linkResult').hidden = true;
    element('lessonLink').value = '';
  }
}

function publicationError(status) {
  if (status===413) return 'This lesson is too large to share. Try a shorter recording.';
  if (status===429 || status===503 || status===507) return 'Lesson sharing is temporarily full or busy. Retry or download the lesson package below.';
  return 'The server could not publish this lesson. You can retry or download a lesson package below.';
}

export function wirePublishing(database,perform,announce) {
  element('publishLink').addEventListener('click',()=>perform(async()=>{
    announce('Preparing the saved lesson…');
    const {lesson} = await database.transferSource(false);
    const body = await packLesson(lesson,null);
    let response;
    try {response = await fetch('/api/lessons',{method:'POST',body,headers:{'Content-Type':'application/json'}});}
    catch {throw new Error('Could not reach the server. Retry or use the lesson package below.');}
    if (!response.ok) throw new Error(publicationError(response.status));
    const {id}=await response.json();
    if (!/^[A-Za-z0-9_-]{32}$/.test(id)) throw new Error('The server returned an invalid lesson link.');
    const url = new URL('/workshop.html',location.origin);
    url.searchParams.set('lesson',id);
    shownRevision=lesson.id;
    element('lessonLink').value=url.href;
    element('linkResult').hidden=false;
    const loopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.hostname.endsWith('.localhost');
    element('hostHint').textContent=loopback
      ? 'This address opens on this computer. For other devices, use this server’s shared HTTPS address or send the downloaded lesson package.'
      : 'Send this link to your learners. They need access to this server to open it for the first time.';
    announce('Learner link ready for '+lesson.title+'.');
  }));
  element('copyLink').addEventListener('click',async()=>{
    const field=element('lessonLink');
    try {await navigator.clipboard.writeText(field.value);announce('Learner link copied.');}
    catch {field.focus();field.select();announce('The link is selected. Use your device’s Copy action.');}
  });
}

export async function showSharedLesson(id,openDatabase,announce) {
  document.title='Shared lesson · Kram Studio';
  element('pageTitle').textContent='Shared lesson';
  element('intro').hidden=true;
  element('receivedLesson').hidden=false;
  const button=element('openShared');
  if (!/^[A-Za-z0-9_-]{32}$/.test(id)) {
    announce('This link is incomplete. Ask your master for the full learner link.');
    return;
  }
  let database;
  try {database=await openDatabase();}
  catch {announce('This browser could not open its lesson storage. Allow site storage and reload this page.');return;}
  button.disabled=false;
  button.addEventListener('click',async()=>{
    if (button.disabled) return;
    button.disabled=true;
    try {
      if (!await database.openShared(id)) {
        announce('Downloading the master’s recordings…');
        const response=await fetch('/api/lessons/'+encodeURIComponent(id));
        if (response.status===404) throw new Error('This lesson is unavailable on this server. Ask your master for a current link.');
        if (!response.ok) throw new Error('Could not download the lesson. Check your connection and try again.');
        if (Number(response.headers.get('Content-Length'))>MAX_BUNDLE) throw new Error('This lesson exceeds the download limit.');
        const {lesson}=await unpackLesson(await response.blob());
        await database.importAsNew(lesson,null,id);
      }
      const {books}=await database.workspace();
      const saved=books.find(book=>book.sharedId===id);
      if(!saved)throw new Error('This lesson is no longer on this device. Open the shared link again.');
      location.assign('/#lesson/'+encodeURIComponent(saved.id));
    } catch (error) {
      announce(error instanceof TypeError?'Could not reach the lesson server. Check your connection and try again.':error.message || 'Could not save the lesson on this device.');
      button.disabled=false;
    }
  });
}
