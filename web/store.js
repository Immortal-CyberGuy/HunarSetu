import {newAttempt, uniqueId, validateAttempt} from './core.js';
import {validateVideoClip} from './transfer.js';

export class ConflictError extends Error {
  constructor(message = 'Practice changed in another tab. Reload the saved place before trying again.') {
    super(message);
    this.name = 'ConflictError';
  }
}

import {activeAttemptKey, lessonContext, writtenRevision, workspaceAPI} from './workspace-data.js';

const INCLUDED = 'sample-revision';
const LATEST = 'current-revision';

const PREFS = 'preferences';
const DB_NAME = 'talim-saathi-device';
const TABLE = 'records';

function validLesson(lesson) {
  if (!lesson || typeof lesson.id !== 'string' || !lesson.id || typeof lesson.title !== 'string' || !lesson.title.trim()
      || !Array.isArray(lesson.groups) || !lesson.groups.length || lesson.groups.length > 100) throw new Error('Invalid lesson revision.');
  for (const group of lesson.groups) {
    if (group?.source === 'tutorial' && lesson.tutorial && typeof group.transcript === 'string'
        && group.transcript.trim() && group.sourceEvidence && typeof group.sourceEvidence.text === 'string'
        && ['narration','shown','caption'].includes(group.sourceEvidence.kind)) continue;
    if (!group || !((typeof group.url === 'string' && group.url.trim()) || (group.blob instanceof Blob && group.blob.size > 0))) {
      throw new Error('Each group needs a playable sample or a nonempty teacher recording.');
    }
    if (group.video != null) validateVideoClip(group.video);
  }
  return lesson;
}

function assertCurrent(actual, expected) {
  if ((actual?.id ?? null) !== (expected?.id ?? null) || (actual?.version ?? null) !== (expected?.version ?? null)) {
    throw new ConflictError();
  }
}
function revisionKey(id) { return 'revision/' + id; }

function makeAPI(run, close) {
  async function revision(tx, id) {
    const stored = await tx.get(revisionKey(id));
    if (!stored) throw new Error('The saved lesson revision is unavailable. Restore the sample and start a new attempt.');
    return validLesson(stored);
  }
  async function current(tx) { return revision(tx, await tx.get(LATEST)); }
  async function storedAttempt(tx,key) {
    const attempt = await tx.get(key ?? await activeAttemptKey(tx));
    return attempt ? validateAttempt(attempt) : null;
  }
  let lastLoadedKey=null, lastEditorKey=null;
  const workspace = workspaceAPI(run,current,validLesson);
  function changesSelection(method) {
    return async (...args) => {
      const result=await method(...args);
      lastLoadedKey=null;
      lastEditorKey=null;
      return result;
    };
  }
  return {
    close,
    ...workspace,
    selectLearnerBook: changesSelection(workspace.selectLearnerBook),
    openTutorialLesson: changesSelection(workspace.openTutorialLesson),
    selectWorkspace: changesSelection(workspace.selectWorkspace),
    addLearner: changesSelection(workspace.addLearner),
    forkLesson: changesSelection(workspace.forkLesson),
    importAsNew: changesSelection(workspace.importAsNew),
    openShared: changesSelection(workspace.openShared),
    load: bookId => run('readonly', async tx => {
      const context=await lessonContext(tx,bookId);
      if(!bookId)lastLoadedKey=context.key;
      const attempt=await storedAttempt(tx,context.key);
      const lesson=await revision(tx,attempt?.revisionId||context.revisionId);
      if (attempt && attempt.total !== lesson.groups.length) throw new Error('Lesson and saved attempt group counts differ.');
      return {bookId:context.id,lesson,attempt,settings:(await tx.get(PREFS)) ?? {}};
    }),
    recoverDamagedAttempt: () => run('readwrite',async tx => {
      const key=await activeAttemptKey(tx), damaged=await tx.get(key);
      if (!damaged) throw new Error('There is no damaged practice attempt to recover.');
      let broken=false;
      try {
        validateAttempt(damaged);
        const pinned=await revision(tx,damaged.revisionId);
        broken=pinned.groups.length!==damaged.total;
      } catch { broken=true; }
      if (!broken) throw new Error('The current attempt is readable. It has been preserved.');
      let lesson;
      try {lesson=await current(tx);}
      catch {
        lesson=await revision(tx,await tx.get(INCLUDED));
        await writtenRevision(tx,lesson);
      }
      // Preserve the original record and all teaching audio for possible future recovery.
      await tx.put('damaged-attempt/'+uniqueId(),damaged);
      const attempt=newAttempt(lesson.id,lesson.groups.length);
      await tx.put(key,attempt);
      return {lesson,attempt};
    }),
    currentLesson: () => run('readonly',async tx => {
      lastEditorKey=await activeAttemptKey(tx);
      return current(tx);
    }),
    createAttempt: expected => run('readwrite', async tx => {
      const key=await activeAttemptKey(tx);
      if (lastLoadedKey && key!==lastLoadedKey) throw new ConflictError('The selected learner or motif changed in another tab.');
      assertCurrent(await tx.get(key),expected);
      const lesson = await current(tx);
      const attempt = newAttempt(lesson.id, lesson.groups.length);
      await tx.put(await activeAttemptKey(tx), attempt);
      return {lesson,attempt};
    }),
    saveAttempt: (previous, next) => run('readwrite', async tx => {
      if (!previous || !next || next.id !== previous.id || next.revisionId !== previous.revisionId || next.total !== previous.total || next.version !== previous.version) {
        throw new Error('Invalid practice transition.');
      }
      assertCurrent(await tx.get(await activeAttemptKey(tx)), previous);
      const updated = validateAttempt({...next, version:previous.version + 1});
      await tx.put(await activeAttemptKey(tx), updated);
      return updated;
    }),
    publishLesson: (baseRevisionId, title, groups) => run('readwrite', async tx => {
      if (lastEditorKey && lastEditorKey!==await activeAttemptKey(tx)) throw new ConflictError('The selected learner or motif changed while editing.');
      if (await tx.get(LATEST) !== baseRevisionId) throw new ConflictError('The lesson was edited in another tab. Reopen the editor.');
      const old = await revision(tx, baseRevisionId);
      if (old.groups.length !== groups.length) throw new Error('The lesson needs one recording for each group.');
      const lesson = validLesson({...old, id:uniqueId(), title:String(title || '').trim(), groups, parentRevisionId:baseRevisionId, recordedAt:new Date().toISOString()});
      await tx.put(revisionKey(lesson.id),lesson);
      await writtenRevision(tx,lesson);
      return lesson;
    }),
    restoreSample: baseRevisionId => run('readwrite', async tx => {
      if (lastEditorKey && lastEditorKey!==await activeAttemptKey(tx)) throw new ConflictError('The selected learner or motif changed while editing.');
      if (await tx.get(LATEST) !== baseRevisionId) throw new ConflictError('The current lesson changed in another tab.');
      const lesson = await revision(tx,await tx.get(INCLUDED));
      await writtenRevision(tx,lesson);
      return lesson;
    }),
    setSettings: patch => run('readwrite', async tx => {
      const settings = {...(await tx.get(PREFS)), ...patch};
      await tx.put(PREFS,settings);
      return settings;
    })
  };
}

function request(req) {
  return new Promise((resolve,reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Browser storage is unavailable.'));
  });
}

export async function openStore(sampleLesson, initialLesson = sampleLesson) {
  validLesson(sampleLesson);
  validLesson(initialLesson);
  if (!globalThis.indexedDB) throw new Error('Browser storage is unavailable.');
  const req = indexedDB.open(DB_NAME,1);
  req.onupgradeneeded = () => {
    if (!req.result.objectStoreNames.contains(TABLE)) req.result.createObjectStore(TABLE);
  };
  const db = await new Promise((resolve,reject) => {
    let blocked = false;
    req.onsuccess = () => {
      if (blocked) req.result.close();
      else resolve(req.result);
    };
    req.onerror = () => reject(req.error ?? new Error('Cannot open browser storage.'));
    req.onblocked = () => {
      blocked = true;
      reject(new Error('Close older Kram Studio tabs and retry to update device storage.'));
    };
  });
  db.onversionchange = () => db.close();
  const run = async (mode, operation) => {
    const tx = db.transaction(TABLE,mode);
    const table = tx.objectStore(TABLE);
    const completion = new Promise((resolve,reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error ?? new Error('Could not write browser storage.'));
      tx.onabort = () => reject(tx.error ?? new Error('Saving was interrupted.'));
    });
    // Observe failure immediately, including failures before the final request resolves.
    completion.catch(() => {});
    try {
      const result = await operation({
        count:() => request(table.count()),
        get:key => request(table.get(key)),
        put:(key,value) => request(table.put(value,key))
      });
      await completion;
      return result;
    } catch (error) {
      try { tx.abort(); } catch { /* transaction already completed or rolled back */ }
      await completion.catch(() => {});
      throw error;
    }
  };
  try {
    await run('readwrite',async tx => {
      if (!(await tx.get(LATEST))) {
        // Only a completely empty device gets the new learner default.
        const first = (await tx.count()) === 0 ? initialLesson : sampleLesson;
        if (first.id !== sampleLesson.id) await tx.put(revisionKey(first.id),first);
        await tx.put(LATEST,first.id);
      }
      const existing = await tx.get(revisionKey(sampleLesson.id));
      if (!existing) await tx.put(revisionKey(sampleLesson.id),sampleLesson);
      if (await tx.get(INCLUDED) !== sampleLesson.id) await tx.put(INCLUDED,sampleLesson.id);
    });
  } catch (error) {
    db.close();
    throw error;
  }
  return makeAPI(run,() => db.close());
}

// Explicitly chosen non-durable practice mode uses the same serialized transaction contract.
export function makeMemoryStore(sampleLesson, saved = null, initialLesson = sampleLesson) {
  validLesson(sampleLesson);
  validLesson(initialLesson);
  let records = new Map([[revisionKey(sampleLesson.id),structuredClone(sampleLesson)],[INCLUDED,sampleLesson.id],[LATEST,initialLesson.id]]);
  if (initialLesson.id !== sampleLesson.id) records.set(revisionKey(initialLesson.id),structuredClone(initialLesson));
  if (saved) {
    const lesson = validLesson(saved.lesson);
    const attempt = validateAttempt(saved.attempt);
    if (attempt.revisionId !== lesson.id || attempt.total !== lesson.groups.length) throw new Error('Attempt does not match this lesson.');
    records.set(revisionKey(lesson.id), structuredClone(lesson));
    records.set(LATEST, lesson.id);
    records.set('active-attempt', structuredClone(attempt));
    records.set(PREFS, structuredClone(saved.settings));
  }
  let queue = Promise.resolve();
  function run(mode,operation) {
    const job = queue.then(async () => {
      const working = mode === 'readwrite' ? new Map(records) : records;
      const result = await operation({
        get:async key => structuredClone(working.get(key)),
        put:async (key,value) => working.set(key,structuredClone(value))
      });
      if (mode === 'readwrite') records = working;
      return result;
    });
    queue = job.catch(() => {});
    return job;
  }
  return makeAPI(run,() => {});
}
