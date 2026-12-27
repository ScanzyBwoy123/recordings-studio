let ctx, master, delay, feedback, echoGain, dryGain, convolver, reverbGain, reverbDry, compressor, recordingDestination;
const drumLevels={kick:1,snare:1,hat:1,perc:1};
export function setDrumVolume(kind,value){drumLevels[kind]=Math.max(0,Math.min(1,value/100))}
export async function initAudio(){if(ctx){if(ctx.state==="suspended")await ctx.resume();return ctx}const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error("Web Audio is not supported in this browser.");ctx=new AC({latencyHint:"interactive"});window.__studioAudioContext=ctx;ctx.onstatechange=()=>{if(ctx.state==="running"){const status=document.getElementById("audioStatus");if(status)status.textContent="● AUDIO ENGINE READY"}};master=ctx.createGain();master.gain.value=.8;compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-16;compressor.knee.value=20;compressor.ratio.value=3;compressor.attack.value=.004;compressor.release.value=.22;delay=ctx.createDelay(2);delay.delayTime.value=.32;feedback=ctx.createGain();feedback.gain.value=.35;echoGain=ctx.createGain();echoGain.gain.value=0;dryGain=ctx.createGain();dryGain.gain.value=1;convolver=ctx.createConvolver();convolver.buffer=makeImpulse(ctx,1.8,2.4);reverbGain=ctx.createGain();reverbGain.gain.value=0;reverbDry=ctx.createGain();reverbDry.gain.value=1;const input=ctx.createGain();input.connect(dryGain);input.connect(delay);delay.connect(echoGain);echoGain.connect(compressor);delay.connect(feedback);feedback.connect(delay);dryGain.connect(reverbDry);dryGain.connect(convolver);convolver.connect(reverbGain);reverbDry.connect(compressor);reverbGain.connect(compressor);compressor.connect(master);master.connect(ctx.destination);recordingDestination=ctx.createMediaStreamDestination();master.connect(recordingDestination);window.__studioInput=input;if(ctx.state==="suspended")await ctx.resume();return ctx}
function makeImpulse(c,duration,decay){const len=c.sampleRate*duration,b=c.createBuffer(2,len,c.sampleRate);for(let ch=0;ch<2;ch++){const a=b.getChannelData(ch);for(let i=0;i<len;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/len,decay)}return b}
export function getContext(){return ctx}
export function getInput(){return window.__studioInput}
export function getRecordingAudioTrack(){return recordingDestination?.stream.getAudioTracks()[0]||null}
export function setMaster(v){if(master)master.gain.setTargetAtTime(v/100,ctx.currentTime,.02)}
export function setEcho(on,time,fb,mix){if(!ctx)return;delay.delayTime.setTargetAtTime(time/1000,ctx.currentTime,.02);feedback.gain.setTargetAtTime(Math.min(.88,fb/100),ctx.currentTime,.02);echoGain.gain.setTargetAtTime(on?mix/100:0,ctx.currentTime,.02)}
export function setReverb(on,size,mix){if(!ctx)return;reverbGain.gain.setTargetAtTime(on?mix/100:0,ctx.currentTime,.02);reverbDry.gain.setTargetAtTime(1,ctx.currentTime,.02);if(on&&convolver.buffer.duration!==size/30)convolver.buffer=makeImpulse(ctx,.6+size/35,2.2)}
export function playTone(freq,{type="sine",duration=.45,volume=.18,detune=0}={}){if(!ctx)return;const now=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,now);osc.detune.value=detune;gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(Math.max(.001,volume),now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(gain);gain.connect(window.__studioInput);osc.start(now);osc.stop(now+duration+.04)}
export function playDrum(kind){if(!ctx)return;const now=ctx.currentTime,level=drumLevels[kind]??1;const osc=ctx.createOscillator(),gain=ctx.createGain();if(kind==="kick"){osc.type="sine";osc.frequency.setValueAtTime(145,now);osc.frequency.exponentialRampToValueAtTime(42,now+.16);gain.gain.setValueAtTime(.9*level,now);gain.gain.exponentialRampToValueAtTime(.001,now+.22);osc.connect(gain);gain.connect(window.__studioInput);osc.start();osc.stop(now+.23)}else{const buffer=ctx.createBuffer(1,ctx.sampleRate*.16,ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;const src=ctx.createBufferSource();src.buffer=buffer;const filter=ctx.createBiquadFilter();filter.type=kind==="hat"?"highpass":"bandpass";filter.frequency.value=kind==="hat"?7500:kind==="snare"?1800:900;gain.gain.setValueAtTime((kind==="hat"?.22:.45)*level,now);gain.gain.exponentialRampToValueAtTime(.001,now+(kind==="hat"?.045:.13));src.connect(filter);filter.connect(gain);gain.connect(window.__studioInput);src.start(now);src.stop(now+.17)}}

export function startEmotionalPianoNote(freq){
  if(!ctx)return ()=>{};
  const now=ctx.currentTime, voices=[];
  const partials=[{ratio:1,level:.22,type:"triangle"},{ratio:2,level:.075,type:"sine"},{ratio:3,level:.025,type:"sine"}];
  for(const part of partials){
    const osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
    osc.type=part.type;osc.frequency.setValueAtTime(freq*part.ratio,now);
    filter.type="lowpass";filter.frequency.value=part.ratio===1?5200:3600;
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(part.level,now+.045);
    gain.gain.setTargetAtTime(part.level*.62,now+.12,.75);
    osc.connect(filter);filter.connect(gain);gain.connect(window.__studioInput);
    osc.start(now);voices.push({osc,gain});
  }
  let released=false;
  return ()=>{
    if(released)return;released=true;
    const t=ctx.currentTime;
    voices.forEach(({osc,gain})=>{
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(.0001,t,.48);
      osc.stop(t+2.2);
    });
  };
}
