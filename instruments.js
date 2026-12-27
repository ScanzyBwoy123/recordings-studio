import {playTone,startEmotionalPianoNote} from "./audio-engine.js";
const notes=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
export function noteFrequency(note,octave){const n=notes.indexOf(note);return 440*Math.pow(2,((octave*12+n)-57)/12)}
export function playNote(note,octave,voice="piano"){
 const f=noteFrequency(note,octave);
 if(voice==="emotional")return startEmotionalPianoNote(f);
 if(voice==="bass")playTone(f/2,{type:"triangle",duration:.65,volume:.3});
 else if(voice==="synth")playTone(f,{type:"sawtooth",duration:.5,volume:.13});
 else if(voice==="electric"){playTone(f,{type:"triangle",duration:.5,volume:.2});playTone(f*2,{type:"sine",duration:.25,volume:.035})}\n else if(voice==="guitar"){playTone(f,{type:"triangle",duration:.85,volume:.22});playTone(f*2.01,{type:"sine",duration:.35,volume:.035})}\n else if(voice==="strings"){playTone(f,{type:"sawtooth",duration:1.1,volume:.075});playTone(f*1.003,{type:"triangle",duration:1.05,volume:.06})}\n else if(voice==="organ"){playTone(f,{type:"sine",duration:.8,volume:.15});playTone(f*2,{type:"sine",duration:.8,volume:.08});playTone(f*3,{type:"sine",duration:.8,volume:.035})}
 else{playTone(f,{type:"triangle",duration:.75,volume:.22});playTone(f*2,{type:"sine",duration:.35,volume:.045})}
}
export function buildKeyboard(container,octave,voice,onNote){
 container.innerHTML="";
 const white=["C","D","E","F","G","A","B"],black=["C#","D#","","F#","G#","A#",""];
 for(let i=0;i<7;i++){
  const w=document.createElement("button");w.className="key";w.textContent=white[i];bind(w,white[i]);container.append(w);
  if(black[i]){const b=document.createElement("button");b.className="key black";b.textContent=black[i];bind(b,black[i]);container.append(b)}
 }
 function bind(el,n){
  let release=null,released=false;
  el.addEventListener("pointerdown",async e=>{
   e.preventDefault();released=false;try{el.setPointerCapture(e.pointerId)}catch{}el.classList.add("pressed");
   try{const stop=await onNote(n,Number(octave),voice);if(typeof stop==="function"){if(released)stop();else release=stop}}
   catch(error){console.error(error)}
  });
  const end=()=>{released=true;el.classList.remove("pressed");if(release){release();release=null}};
  el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);el.addEventListener("lostpointercapture",end);
  el.addEventListener("contextmenu",e=>e.preventDefault());
 }
}
