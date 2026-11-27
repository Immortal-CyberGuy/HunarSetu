"""Exercise the public app with synthesized microphone PCM. No transcripts are injected."""
import argparse
import asyncio
import base64
import json
import os
import shutil
import subprocess
import tempfile
import time
import wave
from array import array
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
INIT = """
(() => {
  const NativeAudio = window.Audio;
  window.micTrace={max:0, packets:0, events:[], spoken:[]};
  const original=WebSocket.prototype.send;
  WebSocket.prototype.send=function(data){
    if(typeof data==='string'){
      if(!this.__traced){ this.__traced=true; this.addEventListener('message',e=>{ try {window.micTrace.events.push(JSON.parse(e.data))} catch {} }); }
    } else if(data instanceof ArrayBuffer){
       window.micTrace.packets++; const pcm=new Int16Array(data);
       for(let i=0;i<pcm.length;i+=4)window.micTrace.max=Math.max(window.micTrace.max,Math.abs(pcm[i]));
    }
    return original.call(this,data);
  };
  window.Audio = function(...args) {
    const audio = new NativeAudio(...args);
    audio.addEventListener('playing', () => {
      const path = new URL(audio.currentSrc || audio.src, location.href).pathname;
      if(path.startsWith('/assets/')) window.talimRecordEvent(path);
    });
    return audio;
  };
  window.Audio.prototype = NativeAudio.prototype;
  let mic = null;
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {value: async () => {
    if(!mic || mic.dst.stream.getAudioTracks()[0].readyState !== 'live'){
      const ac = new AudioContext();
      const dst = ac.createMediaStreamDestination();
      const zero = ac.createGain(); zero.gain.value = 0;
      const oscillator = ac.createOscillator();
      oscillator.connect(zero).connect(dst); oscillator.start(); await ac.resume();
      mic = {ac,dst};
    }
    return mic.dst.stream;
  }});
  window.talimSay = async (b64) => {
    const bytes=Uint8Array.from(atob(b64), c=>c.charCodeAt(0));
    const buffer=await mic.ac.decodeAudioData(bytes.buffer);
    await mic.ac.resume();
    const src=mic.ac.createBufferSource(); src.buffer=buffer;
    src.connect(mic.dst); src.start(); window.micTrace.spoken.push([mic.ac.state,buffer.duration]);
  };
})();
"""
def measured_mix(events, duration, output):
    rate=16000
    samples=array('i',[0])*int((duration+.2)*rate)
    for at,path in events:
        with wave.open(str(path),'rb') as src:
            assert src.getnchannels()==1 and src.getsampwidth()==2, path
            old=src.getframerate()
            data=array('h'); data.frombytes(src.readframes(src.getnframes()))
        start=max(0, round(at*rate)); count=min(round(len(data)*rate/old),len(samples)-start)
        for i in range(max(0,count)):
            samples[start+i]+=data[min(len(data)-1,i*old//rate)]
    out=array('h',(min(32767,max(-32768,v)) for v in samples))
    with wave.open(str(output),'wb') as f:
        f.setparams((1,2,rate,0,'NONE','not compressed'));f.writeframes(out.tobytes())

async def run(args):
    assets=args.fixtures
    ROOT.joinpath('evidence').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='talim-demo-') as temp:
        scratch=Path(temp)
        async with async_playwright() as pw:
            opt={'headless':True,'args':['--autoplay-policy=no-user-gesture-required']}
            if args.browser: opt['executable_path']=args.browser
            browser=await pw.chromium.launch(**opt)
            ctx=await browser.new_context(viewport={'width':1280,'height':800},device_scale_factor=1)
            since=time.monotonic(); sounds=[]; frames=[]; steps=[]; errors=[]
            active=None; stopping=False
            def event(path):
                sounds.append((time.monotonic()-since,ROOT/'web'/path.lstrip('/')))
            await ctx.expose_function('talimRecordEvent',event)
            await ctx.add_init_script(INIT)
            async def open_page():
                nonlocal active
                pg=await ctx.new_page()
                pg.on('pageerror',lambda exc:errors.append(str(exc)))
                await pg.goto(args.url,wait_until='networkidle')
                await pg.locator('[data-action=start]').wait_for()
                print('Page loaded',pg.url,flush=True); active=pg
                return pg
            async def title(pg, text):
                await pg.evaluate("""text => {
                    let el=document.getElementById('demo-caption');
                    if(!el){el=document.createElement('div');el.id='demo-caption';
                    el.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:1000;background:#182d25;color:white;padding:10px 18px;font:15px system-ui;pointer-events:none';document.body.append(el)}
                    el.textContent=text;
                }""",text)
            async def capture():
                while not stopping:
                    pg=active
                    if pg and not pg.is_closed():
                        try:
                            ts=time.monotonic()-since
                            file=scratch/('f%04d.png'%len(frames))
                            await pg.screenshot(path=str(file),timeout=2500)
                            frames.append((ts,file))
                        except Exception:
                            pass
                    await asyncio.sleep(.32)
            async def listening(pg):
                try:
                    await pg.wait_for_function("""()=>document.querySelector('#mode')?.textContent==='Listening for your command'""",polling=100,timeout=320000)
                except Exception:
                    print("LISTEN FAIL",await pg.locator('main').inner_text(),await pg.evaluate('window.micTrace'),flush=True)
                    raise
                await asyncio.sleep(.3)
            async def say(pg,file,command,condition):
                path=assets/(file+'.wav')
                audio=base64.b64encode(path.read_bytes()).decode()
                snapshot="() => [document.querySelector('#confirmed').textContent, document.querySelector('#last-played').textContent]"
                finals="() => window.micTrace.events.filter(event => event.type === 'final').length"
                attempts=[]
                for number in range(1,4):
                    await listening(pg)
                    before=await pg.evaluate(snapshot)
                    count=await pg.evaluate(finals)
                    sounds.append((time.monotonic()-since,path))
                    await pg.evaluate('b64 => window.talimSay(b64)',audio)
                    # Repeat only when the app explicitly rejected an utterance and kept both checkpoints.
                    observed=f"""(count) => {{
                        const finals=window.micTrace.events.filter(event => event.type === 'final');
                        if (finals.length <= count) return false;
                        if (({condition})()) return 'accepted';
                        const response=document.querySelector('#response')?.textContent || '';
                        if (/clear command|Which one/i.test(response) &&
                            document.querySelector('#mode')?.textContent==='Listening for your command') return 'retry';
                        return false;
                    }}"""
                    try:
                        result=await pg.wait_for_function(observed,arg=count,polling=100,timeout=30000)
                        outcome=await result.json_value()
                    except Exception:
                        print("FAIL",command,await pg.locator('main').inner_text(),await pg.evaluate('window.micTrace'),flush=True)
                        raise
                    heard=await pg.locator('#heard').inner_text()
                    attempts.append({'result':outcome,'heard':heard})
                    if outcome=='accepted':
                        break
                    assert await pg.evaluate(snapshot)==before, 'Rejected audio changed a checkpoint'
                    print("RETRY",command,number,heard,"checkpoint",before,flush=True)
                else:
                    raise AssertionError(f"No accepted utterance for {command}: {attempts}")
                print("PASS",command,await pg.locator('#confirmed').inner_text(),flush=True)
                steps.append({'spoken':command,'confirmed':await pg.locator('#confirmed').inner_text(),
                              'lastPlayed':await pg.locator('#last-played').inner_text(),
                              'heard':heard,'utterances':attempts})
            pg=await open_page()
            since=time.monotonic()
            recorder=asyncio.create_task(capture()) if args.video else None
            try:
                await title(pg,'Talim Saathi  |  Illustrative lesson • synthesized microphone commands • live local speech recognition')
                await asyncio.sleep(2)
                await pg.locator('[data-action=start]').click(); print('Started practice',flush=True)
                for n in range(1,5):
                    await title(pg,f'Voice practice  |  Confirm group {n}; the teacher’s next call is played.')
                    await say(pg,'done','done',f"()=>document.querySelector('#confirmed')?.textContent.trim()==='{n}'")
                await pg.wait_for_function("()=>document.querySelector('#last-played')?.textContent.trim()==='5'")
                await listening(pg)
                await title(pg,'Interruption  |  Group five was heard. Only four was marked complete. Close the tab.')
                await asyncio.sleep(2)
                await pg.close()
                pg=await open_page()
                await title(pg,'Resume  |  The same browser reopens the saved attempt.')
                await asyncio.sleep(1.4)
                await pg.locator('[data-action=start]').click(); print('Started practice',flush=True)
                await say(pg,'where-was-I','where was I',"""()=>/four|4/i.test(document.querySelector('#response')?.textContent) && /five|5/i.test(document.querySelector('#response')?.textContent)""")
                assert (await pg.locator('#confirmed').inner_text()).strip()=='4'
                await title(pg,'Review  |  “Say again” replays group five. Four remains the last confirmed group.')
                await say(pg,'say-again','say again',"""()=>/say again/i.test(document.querySelector('#heard')?.textContent)""")
                await listening(pg)
                assert (await pg.locator('#last-played').inner_text()).strip()=='5'
                assert (await pg.locator('#confirmed').inner_text()).strip()=='4'
                await title(pg,'The phone remembers the learner’s confirmation. The learner checks the actual knots.')
                await asyncio.sleep(2.2)
                assert not errors, errors
            finally:
                stopping=True
                if recorder: await recorder
                await browser.close()
        result={'method':'Synthesized WAV enters browser MediaStream, AudioWorklet and production WebSocket/Vosk decoder. No physical microphone, artisan or loom was tested.',
                'steps':steps,'browserErrors':errors,'passed':True}
        (ROOT/'evidence/voice-recovery.json').write_text(json.dumps(result,indent=2,ensure_ascii=False),encoding='utf-8')
        if args.video:
            start=frames[0][0]; last=frames[-1][0]; durations=[]
            for i,(stamp,frame) in enumerate(frames):
                durations+=["file '"+frame.name+"'", 'duration %.4f'%((frames[i+1][0]-stamp) if i+1<len(frames) else .5)]
            durations+=["file '"+frames[-1][1].name+"'"]
            (scratch/'frames.ffconcat').write_text('\n'.join(durations),encoding='utf-8')
            measured_mix([(t-start,p) for t,p in sounds],last-start+.5,scratch/'audio.wav')
            args.video.parent.mkdir(parents=True,exist_ok=True)
            subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i','frames.ffconcat','-i','audio.wav','-vf','fps=12','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','-shortest',str(args.video.resolve())],cwd=scratch,check=True)
        print(json.dumps(result,ensure_ascii=True))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url',default='http://127.0.0.1:3000')
    parser.add_argument('--browser',default=os.environ.get('BROWSER_EXE'))
    parser.add_argument('--fixtures',required=True,type=Path)
    parser.add_argument('--video',type=Path)
    asyncio.run(run(parser.parse_args()))
