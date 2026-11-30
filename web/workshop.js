import {navigation} from './studio-view.js';
import {openStore} from './store.js';
import {validateAlias,parseCommand} from './core.js';
import {packLesson,unpackLesson} from './transfer.js';
import {sampleLesson} from './copy.js';
import {showSharedLesson, wirePublishing, updateShareSelection} from './lesson-links.js';

const $ = id => document.getElementById(id);
const sharedId=new URLSearchParams(location.search).get('lesson');
document.getElementById('workshop-shortcuts').hidden=sharedId!==null;
document.querySelector('#nav').innerHTML=navigation('en',sharedId!==null?'shared':'workshop',true);
const msg = text => { $('feedback').textContent = text; };
let database, workspace, settings, verifiedPhrase = '';
const formatName = (item,items) => items.filter(other=>other.title===item.title).length>1 ? item.title+' · '+item.id.slice(0,6) : item.title;

function options(select,items,selected,label) {
  select.replaceChildren(...items.map(item=>new Option(label(item),item.id,false,item.id===selected)));
}
function addLine(list,text) {
  const element=document.createElement('li');
  element.textContent=text;
  list.append(element);
  return element;
}
function displayAliases() {
  const list=$('aliases');
  list.replaceChildren();
  for(const [lang,phrases] of Object.entries(settings.commandAliases ?? {})) {
    for(const [phrase,intent] of Object.entries(phrases)) {
      const li=addLine(list,lang+' · “'+phrase+'” → '+intent+' ');
      const button=document.createElement('button');
      button.type='button'; button.textContent='Remove';
      button.setAttribute('aria-label','Remove '+phrase);
      button.addEventListener('click',()=>perform(async()=>{
        settings=(await database.load()).settings;
        const aliases=structuredClone(settings.commandAliases ?? {});
        delete aliases[lang][phrase];
        await database.setSettings({commandAliases:aliases});
        msg('Phrase removed.');
      }));
      li.append(button);
    }
  }
}

function filterBooks() {
  if (!workspace) return;
  const query=$('filterBooks').value.trim().toLocaleLowerCase();
  const matching=workspace.books.filter(book=>book.title.toLocaleLowerCase().includes(query));
  options($('books'),matching,workspace.activeBook,x=>formatName(x,workspace.books));
  $('context').querySelector('button').disabled=!matching.length;
}
$('filterBooks').addEventListener('input',filterBooks);

async function refresh() {
  workspace=await database.workspace();
  settings=(await database.load()).settings;
  options($('learners'),workspace.learners,workspace.activeLearner,x=>x.name);
  options($('books'),workspace.books,workspace.activeBook,x=>formatName(x,workspace.books));
  const a=workspace.attempt;
  $('progress').textContent=a ? 'Learner marked complete: '+a.confirmed+' of '+a.total+'. Last call played: '+(a.lastPlayed ?? 'none')+'.' : 'This learner has not started this lesson.';
  $('inspection').querySelector('button').disabled=!a;
  $('includeProgress').disabled=!a;
  if(!a) $('includeProgress').checked=false;
  $('notes').replaceChildren();
  for(const item of workspace.observations.slice().reverse()) {
    addLine($('notes'),new Date(item.at).toLocaleString()+' · '+item.result+' · '+item.confirmed+' confirmed at inspection'+(item.note?' · '+item.note:''));
  }
  const activeBook=workspace.books.find(book=>book.id===workspace.activeBook);
  const selectedLink=$('open-workshop-lesson');
  selectedLink.href=activeBook?'/#lesson/'+encodeURIComponent(activeBook.id):'/#lessons';
  updateShareSelection(activeBook);
  $('revisions').replaceChildren();
  for (const revision of await database.revisionHistory(workspace.activeBook)) {
    addLine($('revisions'),revision.title+' · '+revision.groups+' groups · '+revision.teacherCalls+' teacher calls'+
      (revision.recordedAt?' · '+new Date(revision.recordedAt).toLocaleString():''));
  }
  displayAliases();
}
let busy=false;
async function perform(work) {
  if(busy || !database) return;
  busy=true;
  $('workspace').inert=true;
  try {await work();await refresh();}
  catch(error){msg(error.message || 'Device operation failed.');}
  finally{$('workspace').inert=false;busy=false;}
}
function form(id,work) {
  $(id).addEventListener('submit',event=>{
    event.preventDefault();const fields=new FormData(event.target);
    perform(()=>work(fields,event.target));
  });
}
form('context',async()=>{
  await database.selectWorkspace($('learners').value,$('books').value);
  msg('Selection saved. View the lesson to choose a practice mode.');
});
form('profile',async(f,formEl)=>{await database.addLearner(f.get('name'));formEl.reset();msg('Learner added and selected.');});
form('motif',async(f,formEl)=>{await database.forkLesson(f.get('name'),Number(f.get('count')),f.get('language'));formEl.reset();msg('New motif selected. Its teacher can now replace the copied calls.');});
form('inspection',async(f,formEl)=>{
  const a=workspace.attempt;
  if(!a) throw new Error('Start an attempt before adding an inspection.');
  await database.addObservation(a.id,a.version,f.get('result'),String(f.get('note') || ''));
  formEl.reset();msg('Inspection recorded. Learner confirmations are unchanged.');
});

function resolvePhrase(formData) {
  const lang=formData.get('lang'), intent=formData.get('intent'), phrase=validateAlias(formData.get('phrase'),intent);
  if (!['en','hi'].includes(lang)) throw new Error('Select a supported recognizer.');
  const aliases=settings.commandAliases?.[lang] ?? {};
  if (Object.hasOwn(aliases,phrase) && aliases[phrase]!==intent) throw new Error('This phrase already has another meaning.');
  const known=parseCommand(phrase,1,{...aliases,[phrase]:intent});
  if (known!==intent) throw new Error('Phrase failed the check.');
  return {lang,intent,phrase,signature:JSON.stringify([lang,intent,phrase])};
}
$('checkPhrase').addEventListener('click',()=>perform(async()=>{
  const row=resolvePhrase(new FormData($('phrase')));
  verifiedPhrase=row.signature;msg('Typed phrase matches '+row.intent+'. Save it, then test actual speech in Practice.');
}));
form('phrase',async(f,formEl)=>{
  settings=(await database.load()).settings;
  const {lang,intent,phrase,signature}=resolvePhrase(f);
  if (signature!==verifiedPhrase) throw new Error('Check the exact phrase and language before saving.');
  const aliases=structuredClone(settings.commandAliases ?? {});
  aliases[lang]={...aliases[lang],[phrase]:intent};
  await database.setSettings({commandAliases:aliases});
  verifiedPhrase='';formEl.reset();msg('Local phrase saved.');
});
$('export').addEventListener('click',()=>perform(async()=>{
  const {lesson,attempt}=await database.transferSource($('includeProgress').checked);
  const blob=await packLesson(lesson,attempt);
  const url=URL.createObjectURL(blob), link=document.createElement('a');
  link.href=url;link.download='hunarsetu-lesson.json';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
  msg('Lesson package prepared for download.');
}));
form('import',async(f,formEl)=>{
  const {lesson,attempt}=await unpackLesson(f.get('file'));
  await database.importAsNew(lesson,attempt);
  formEl.reset();msg('Imported as a separate motif for the selected learner.');
});
if (sharedId !== null) {
  await showSharedLesson(sharedId,()=>openStore(sampleLesson),msg);
} else {
  try {
    database=await openStore(sampleLesson);
    wirePublishing(database,perform,msg);
    await refresh();
    $('workspace').hidden=false;
    if (location.hash==='#share') $('share').scrollIntoView();
  } catch(error) {
    $('recovery').hidden=!database;
    msg('Workshop tools need readable device storage. '+error.message+' Return to Home for session-only practice.');
  }
}

$('recover').addEventListener('click',async()=>{
  if (!database || !confirm('Archive an unreadable attempt and start a new one? This preserves saved lessons and recordings.')) return;
  try {
    await database.recoverDamagedAttempt();
    await refresh();
    $('recovery').hidden=true;$('workspace').hidden=false;
    msg('Fresh attempt ready. Existing teaching audio and the previous damaged record were preserved.');
  } catch(error) {msg(error.message);}
});
