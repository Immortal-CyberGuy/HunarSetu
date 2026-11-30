import {newAttempt, uniqueId, validateAttempt} from './core.js';

const defaultLearner = {id:'first-learner', name:'First learner'};
const metaKey = 'workshop-settings';
const builtInLesson = 'built-in-lesson';

async function read(tx) {
  const existing = await tx.get(metaKey);
  if (existing) return existing;
  const latestId = await tx.get('current-revision');
  const lesson = await tx.get('revision/' + latestId);
  if (!lesson) throw new Error('Current lesson is unavailable.');
  return {
    activeLearner:defaultLearner.id, activeBook:builtInLesson, learners:[{...defaultLearner}],
    books:[{id:builtInLesson,title:lesson.title,revisionId:lesson.id}]
  };
}

function bookAttemptKey(learnerId, bookId) {
  if (learnerId === defaultLearner.id && bookId === builtInLesson) return 'active-attempt';
  return 'attempt/' + learnerId + '/' + bookId;
}

export async function lessonContext(tx, requested) {
  const state=await read(tx);
  const book=state.books.find(item=>item.id===(requested||state.activeBook));
  if(!book)throw new Error('This lesson is no longer available.');
  return {id:book.id,revisionId:book.revisionId,key:bookAttemptKey(state.activeLearner,book.id)};
}

export async function activeAttemptKey(tx) {
  const state = await read(tx);
  return bookAttemptKey(state.activeLearner,state.activeBook);
}

function tutorialInfo(revision) {
  if(!revision.tutorial)return null;
  const {videoId,kind}=revision.tutorial;
  return {videoId:typeof videoId==='string' && /^[a-zA-Z0-9_-]{11}$/.test(videoId)?videoId:null,kind:kind==='captions'?'captions':'youtube'};
}

function shelfMetadata(revision) {
  const firstStep = revision.groups[0]?.transcript?.trim() || '';
  return {language:revision.language || 'und', groups:revision.groups.length, tutorial:tutorialInfo(revision),
    firstStep:firstStep.length > 140 ? firstStep.slice(0,137).trimEnd()+'…' : firstStep, infoRevision:revision.id};
}

export async function writtenRevision(tx, lesson) {
  const state = await read(tx);
  state.books = state.books.map(book => book.id === state.activeBook ? {...book,title:lesson.title,revisionId:lesson.id} : book);
  await tx.put(metaKey,state);
  await tx.put('current-revision',lesson.id);
}

async function selectBook(tx, state, book) {
  state.activeBook = book.id;
  await tx.put(metaKey,state);
  await tx.put('current-revision',book.revisionId);
}

function checkShareId(shareId) {
  if (typeof shareId !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(shareId)) {
    throw new Error('Invalid shared lesson link.');
  }
}

function cleanName(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 80) throw new Error('Use a name between 1 and 80 characters.');
  return value.trim();
}

export function workspaceAPI(run, current, validLesson) {
  return {
    // Install missing catalog entries in place, preserving the learner's active book and its pinned attempt.
    learnerShelf: bundled => run('readwrite',async tx => {
      const state=await read(tx);
      let changed=false;
      for(const lesson of bundled){
        if(state.books.some(book=>book.revisionId===lesson.id))continue;
        const book={id:uniqueId(),title:lesson.title,revisionId:lesson.id,language:lesson.language,groups:lesson.groups.length};
        state.books.push(book);
        if(!await tx.get('revision/'+lesson.id))await tx.put('revision/'+lesson.id,validLesson(lesson));
        changed=true;
      }
      for(const book of state.books){
        if(book.infoRevision===book.revisionId && Object.hasOwn(book,'firstStep') && Object.hasOwn(book,'tutorial'))continue;
        const rev=await tx.get('revision/'+book.revisionId);
        if(!rev)continue;
        Object.assign(book,shelfMetadata(rev));
        changed=true;
      }
      if(changed)await tx.put(metaKey,state);
      const books=await Promise.all(state.books.map(async book=>{
        const attempt=await tx.get(bookAttemptKey(state.activeLearner,book.id));
        const progress=attempt?{selected:attempt.selected,confirmed:attempt.confirmed,total:attempt.total,complete:attempt.complete,
          lastPlayed:attempt.lastPlayed ?? null,lastPresented:attempt.lastPresented ?? null}:null;
        return {...book,progress};
      }));
      return {activeBook:state.activeBook,books};
    }),
    // A cache hit selects the same book and its existing attempt, including when two tabs save at once.
    openTutorialLesson: (revisionId,incoming=null) => run('readwrite',async tx=>{
      const state=await read(tx);
      let book=state.books.find(item=>item.revisionId===revisionId);
      let lesson=await tx.get('revision/'+revisionId);
      if(!book){
        if(!incoming)return null;
        if(incoming.id!==revisionId || !incoming.tutorial)throw new Error('Invalid tutorial revision.');
        lesson=validLesson(incoming);
        book={id:uniqueId(),title:lesson.title,revisionId,...shelfMetadata(lesson)};
        state.books.push(book);
        await tx.put('revision/'+revisionId,lesson);
      }
      if(!lesson?.tutorial)throw new Error('This tutorial is unavailable.');
      await selectBook(tx,state,book);
      const attempt=await tx.get(bookAttemptKey(state.activeLearner,book.id));
      return {bookId:book.id,lesson,attempt:attempt?validateAttempt(attempt):null};
    }),
    selectLearnerBook: bookId => run('readwrite',async tx => {
      const state=await read(tx),book=state.books.find(item=>item.id===bookId);
      if(!book)throw new Error('This lesson is no longer available.');
      await selectBook(tx,state,book);
    }),
    workspace: () => run('readonly',async tx => {
      const state = await read(tx);
      const key = await activeAttemptKey(tx);
      const attempt = (await tx.get(key)) ?? null;
      const observations = (await tx.get('observations/' + key)) ?? [];
      return {...state,attempt,observations};
    }),
    revisionHistory: bookId => run('readonly',async tx => {
      const state = await read(tx), book = state.books.find(item=>item.id===bookId);
      if (!book) throw new Error('This motif is no longer on the device.');
      const revisions=[],visited=new Set();
      let key=book.revisionId;
      while (key && !visited.has(key)) {
        visited.add(key);
        const rev=await tx.get('revision/'+key);
        if (!rev) break;
        revisions.push({id:rev.id,title:rev.title,language:rev.language || 'und',groups:rev.groups.length,
          recordedAt:rev.recordedAt || null,teacherCalls:rev.groups.filter(g=>g.source==='teacher').length});
        key=rev.parentRevisionId;
      }
      return revisions;
    }),
    selectWorkspace: (learnerId,bookId) => run('readwrite',async tx => {
      const state = await read(tx);
      const book = state.books.find(item => item.id === bookId);
      if (!book || !state.learners.some(item => item.id === learnerId)) throw new Error('That learner or motif is no longer available.');
      await selectBook(tx,{...state,activeLearner:learnerId},book);
    }),
    addLearner: name => run('readwrite',async tx => {
      const state = await read(tx);
      const learner = {id:uniqueId(),name:cleanName(name)};
      if (state.learners.some(item => item.name.toLocaleLowerCase() === learner.name.toLocaleLowerCase())) throw new Error('That learner name already exists on this device.');
      state.learners.push(learner);
      state.activeLearner = learner.id;
      await tx.put(metaKey,state);
      return learner;
    }),
    forkLesson: (name,count,language) => run('readwrite',async tx => {
      const state = await read(tx);
      const old = await current(tx);
      if (!Number.isInteger(count) || count < 1 || count > 6) throw new Error('Choose 1–6 groups.');
      const lesson = validLesson({
        id:uniqueId(),title:cleanName(name),language:language || old.language || 'und',
        groups:Array.from({length:count},(_,index)=>old.groups[index % old.groups.length]),
        parentRevisionId:old.id,recordedAt:new Date().toISOString()
      });
      const book = {id:uniqueId(),title:lesson.title,revisionId:lesson.id};
      state.books.push(book);
      state.activeBook = book.id;
      await tx.put('revision/' + lesson.id,lesson);
      await tx.put('current-revision',lesson.id);
      await tx.put(metaKey,state);
      return lesson;
    }),
    addObservation: (attemptId, version, result, note) => run('readwrite',async tx => {
      const state = await read(tx);
      const key = await activeAttemptKey(tx);
      const attempt = await tx.get(key);
      if (!attempt || attempt.id !== attemptId || attempt.version !== version) throw new Error('Practice has changed. Reload before adding an observation.');
      if (!['Matches motif','Needs another look'].includes(result)) throw new Error('Choose a physical inspection result.');
      if (typeof note !== 'string' || note.length > 500) throw new Error('Keep the observation under 501 characters.');
      const obsKey = 'observations/' + key;
      const observations = (await tx.get(obsKey)) ?? [];
      observations.push({
        id:uniqueId(), at:new Date().toISOString(), learnerId:state.activeLearner,bookId:state.activeBook,
        attemptId:attempt.id,revisionId:attempt.revisionId,confirmed:attempt.confirmed,result,note:note.trim()
      });
      await tx.put(obsKey,observations);
    }),
    // Export the revision actually used for the shared attempt. Later teacher edits stay independent.
    transferSource: includeAttempt => run('readonly',async tx => {
      const attempt = includeAttempt ? await tx.get(await activeAttemptKey(tx)) : null;
      const lesson = attempt ? await tx.get('revision/' + attempt.revisionId) : await current(tx);
      return {lesson:validLesson(lesson),attempt:attempt ? validateAttempt(attempt) : null};
    }),
    openShared: shareId => run('readwrite',async tx => {
      checkShareId(shareId);
      const state = await read(tx);
      const book = state.books.find(item => item.sharedId === shareId);
      if (!book) return false;
      await selectBook(tx,state,book);
      return true;
    }),
    // File imports always get their own book. Link imports reuse the local copy across learners.
    importAsNew: (incoming, saved, shareId = null) => run('readwrite',async tx => {
      const state = await read(tx);
      if (shareId !== null) {
        checkShareId(shareId);
        if (saved != null) throw new Error('A shared lesson cannot include learner progress.');
        const existing = state.books.find(item => item.sharedId === shareId);
        if (existing) {
          await selectBook(tx,state,existing);
          const attempt = (await tx.get(await activeAttemptKey(tx))) ?? null;
          const lesson = await tx.get('revision/' + (attempt?.revisionId ?? existing.revisionId));
          return {lesson:validLesson(lesson), attempt:attempt ? validateAttempt(attempt) : null};
        }
      }
      const lesson = validLesson({id:uniqueId(),title:cleanName(incoming.title),language:incoming.language || 'und',groups:incoming.groups,recordedAt:new Date().toISOString()});
      const book = {id:uniqueId(),title:lesson.title,revisionId:lesson.id};
      if (shareId !== null) book.sharedId = shareId;
      state.books.push(book);
      let attempt = null;
      if (saved) {
        if (saved.total !== lesson.groups.length) throw new Error('Attempt and motif have different sizes.');
        const base = newAttempt(lesson.id,lesson.groups.length);
        attempt = validateAttempt({...base,confirmed:saved.confirmed,completionOrder:saved.completionOrder,selected:saved.selected,lastPlayed:saved.lastPlayed,
          lastPresented:saved.lastPresented ?? null, pending:saved.pending,complete:saved.complete});
      }
      await tx.put('revision/' + lesson.id,lesson);
      await selectBook(tx,state,book);
      if (attempt) await tx.put(await activeAttemptKey(tx),attempt);
      return {lesson,attempt};
    })
  };
}
