import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCommand,validateAlias} from '../web/core.js';

test('whole conversational sentences support teaching requests in English, Hindi and mixed transcripts', () => {
  const cases = {
    repeat:['Hey HunarSetu, can you repeat this step?','हुनर सेतु, फिर से बोलो','Hey, could you please play that again for me?','I didn’t catch that.','I could not hear the last part','Can you repeat this step please?','मुझे यह फिर से सुनाओ','मुझे समझ नहीं आया','इस step को फिर से सुनाओ','Ek baar dobara boliye','Please repeat karo','How many knots did you say?','कितनी गाँठें लगानी हैं?','Wait, what did you say?','Can you run that by me again?','did you play that part again for me please'],
    status:['Where did I leave off?','Remind me where I stopped last time','Which step am I on?','मैं कहाँ तक पहुँचा था','abhi main kis step pe tha','can you remind me why i left off'],
    done:['I’ve finished this step','I am done with this one','I finished tying the knots','I tied these knots','mark this step as done','मैंने ये कर लिया','मेरा step पूरा हो गया है','Maine ye kar liya'],
    back:['Can you go back one step?','Play the previous instruction','पिछला स्टेप सुनाओ'],
    undo:['I said done by mistake','Cancel my last confirmation','पिछली पुष्टि हटाओ'],
    demonstration:['Can you show me how to do that?','Play the demonstration for this step','मुझे वीडियो दिखाओ'],
    checkNext:['I am ready to move on','What should I do next?','What’s next?','Next','अगला बताओ','अब आगे क्या','next step bata do','i finish this tap'],
  };
  for (const [intent,phrases] of Object.entries(cases)) for(const phrase of phrases)
    assert.equal(parseCommand(phrase,0.92),intent,phrase);
});

test('negative, uncertain and unrelated statements never certify the current step', () => {
  for (const words of ['I have not finished this step','मैंने ये नहीं किया','अभी पूरा नहीं हुआ','do not go to the next step','no','he is done with this step','if I say done','did I finish this step','I think I might be done','I am almost done','I will finish this step','I have done the shopping','yes']) {
    assert.ok(['negative','unclear'].includes(parseCommand(words,.96)),words);
  }
  assert.equal(parseCommand('yes',.98,{}, {awaitingAnswer:true}),'done');
  assert.equal(parseCommand('हाँ',.91,{}, {awaitingAnswer:true}),'done');
  assert.equal(parseCommand('हाँ',.48,{}, {awaitingAnswer:true}),'checkNext');
  assert.equal(parseCommand('हाँ पूरा हो गया',.90,{}, {awaitingAnswer:true}),'done');
  assert.equal(parseCommand('yes',.42,{}, {awaitingAnswer:true}),'unclear');
  assert.equal(parseCommand('yes not yet',.95,{}, {awaitingAnswer:true}),'negative');
  assert.throws(()=>validateAlias('yes please','done'));
  assert.throws(()=>validateAlias('where did I leave off','done'));
});

test('a weak word can trigger a safe follow-up while keeping read-only requests usable', () => {
  const input={meanConfidence:.85};
  assert.equal(parseCommand('where did i leave off',.53,{},input),'status');
  assert.equal(parseCommand('i have finish this step',.57,{},input),'checkNext');
  assert.equal(parseCommand('i have not finished this step',.44,{},input),'negative');
  assert.equal(parseCommand('undo my last confirmation',.5,{},input),'unclear');
  assert.equal(parseCommand('where did i leave off',.05,{},input),'unclear');
  assert.equal(parseCommand('where did i leave off',.53,{}, {meanConfidence:.39}),'unclear');
});
