import {initAudio,playTone,setEcho,setReverb,setMaster,setDrumVolume} from "./audio-engine.js";
import {buildKeyboard,playNote} from "./instruments.js";
import {tracks,presets,createPattern,renderSequencer,triggerStep,triggerTrackStep} from "./beat-maker.js";
import {bindEffects} from "./effects.js";
import {StudioRecorder} from "./recorder.js";
import {formatTime} from "./mixer.js";
import {createAfroPopTemplate,createSongTemplate} from "./song-templates.js";

const $=id=>document.getElementById(id);
const rollNotes=["C5","B4","A4","G4","F4","E4","D4","C4"];
const state={melody:Array.from({length:8},()=>Array(16).fill(false)),pattern:createPattern(),mode:"audio",playing:false,step:0,timer:null,projectName:"Untitled session",recordingUrl:null,arrangement:[],mutedTracks:[],songTemplate:null};
const toast=message=>{const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2400)};
async function ensureAudio(){try{const audio=await initAudio();if(audio.state!=="running")await audio.resume();if(audio.state!=="running")throw new Error("Audio is still locked. Tap Enable sound and check your iPhone volume.");refreshEffects();$("audioStatus").textContent="● AUDIO ENGINE READY";$("enableSound").textContent="✓ Sound enabled";return audio}catch(e){$("audioStatus").textContent="● AUDIO LOCKED";toast(e.message);throw e}}
$("enableSound").addEventListener("click",async()=>{try{const audio=await ensureAudio();const osc=audio.createOscillator(),gain=audio.createGain();gain.gain.setValueAtTime(.0001,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.12,audio.currentTime+.025);gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.32);osc.frequency.value=660;osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.34);toast("Sound is enabled. Tap a piano key to test.")}catch(e){toast("Sound could not start. Turn up your iPhone media volume and tap again.")}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){const audio=window.__studioAudioContext;if(audio?.state==="suspended")audio.resume().catch(()=>{})}});
window.addEventListener("pageshow",()=>{const audio=window.__studioAudioContext;if(audio?.state==="suspended")audio.resume().catch(()=>{})});
function openPanel(name){document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active",p.id==="panel-"+name));document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.panel===name));}
document.querySelectorAll("[data-panel]").forEach(b=>b.addEventListener("click",()=>openPanel(b.dataset.panel)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>openPanel(b.dataset.go)));
$("bpm").addEventListener("input",()=>{$("snapshotBpm").textContent=$("bpm").value||100});
function updateBeatCount(){const count=state.pattern.flat().filter(Boolean).length;$("beatCount").textContent=count+" steps active";$("snapshotSteps").textContent=count+" active steps"}
function drawBeat(){renderSequencer($("sequencer"),state.pattern,async(r,c)=>{try{await ensureAudio();triggerTrackStep(tracks[r].kind)}catch(e){toast(e.message)}state.pattern[r][c]=!state.pattern[r][c];drawBeat()});updateBeatCount()}
function loadPreset(name){const p=presets[name];if(!p)return;state.pattern=p.map(row=>row.map(Boolean));drawBeat()}
$("beatStyle").addEventListener("change",e=>{if(e.target.value==="custom"){state.pattern=createPattern();drawBeat()}else loadPreset(e.target.value)});
$("beatPattern").addEventListener("change",()=>{state.pattern=createPattern();drawBeat()});
$("clearBeat").addEventListener("click",()=>{state.pattern=createPattern();$("beatStyle").value="custom";drawBeat()});
const noteHandler=async(n,o,v)=>{await ensureAudio();return playNote(n,o,v)};
buildKeyboard($("keyboard"),$("octave").value,$("instrument").value,noteHandler);
$("octave").addEventListener("change",()=>buildKeyboard($("keyboard"),$("octave").value,$("instrument").value,noteHandler));
$("instrument").addEventListener("change",()=>buildKeyboard($("keyboard"),$("octave").value,$("instrument").value,noteHandler));
const miniNotes=["C","D","E","F","G","A","B"];
miniNotes.forEach(n=>{const b=document.createElement("button");b.textContent=n;b.addEventListener("pointerdown",async()=>{await ensureAudio();playNote(n,4,"piano")});$("miniKeys").append(b)});

// Multitrack arrangement: each bar stores an independent 16-step clip per drum lane.
function loadSongTemplate(style){
 const labels={afropop:"Afro-pop",highlife:"Ghana highlife",reggae:"Reggae",gospel:"Gospel",amapiano:"Amapiano"};
 state.songTemplate=createSongTemplate(style);state.arrangement=[];
 state.pattern=state.songTemplate.drums.slice(0,4).map(row=>row.slice(0,16));
 state.melody=Array.from({length:8},()=>Array(16).fill(false));
 $("bpm").value=state.songTemplate.bpm;$("snapshotBpm").textContent=String(state.songTemplate.bpm);$("beatStyle").value="custom";
 drawBeat();renderArrangement();openPanel("arrangement");
 $("songStep").textContent=labels[style]+" · 4 bars · "+state.songTemplate.bpm+" BPM";
 toast(labels[style]+" arrangement loaded. Press Play to hear it.");
}
function loadAfroPopTemplate(){loadSongTemplate("afropop")}
$("loadAfroPop").addEventListener("click",loadAfroPopTemplate);
$("loadAfroPopArrangement").addEventListener("click",loadAfroPopTemplate);
$("loadHighlifeArrangement").addEventListener("click",()=>loadSongTemplate("highlife"));
$("loadReggaeArrangement").addEventListener("click",()=>loadSongTemplate("reggae"));
$("loadGospelArrangement").addEventListener("click",()=>loadSongTemplate("gospel"));
$("loadAmapianoArrangement").addEventListener("click",()=>loadSongTemplate("amapiano"));

function renderArrangement(){
  const bars=state.arrangement.length;
  $("arrangementLength").textContent=bars+" "+(bars===1?"bar":"bars");
  $("timelineNumbers").innerHTML="";
  for(let b=0;b<Math.max(4,bars);b++){const n=document.createElement("span");n.textContent=String(b+1).padStart(2,"0");$("timelineNumbers").append(n)}
  const root=$("arrangementTracks");root.innerHTML="";
  tracks.forEach((track,r)=>{
    const lane=document.createElement("div");lane.className="timeline-lane";
    const head=document.createElement("div");head.className="timeline-track";
    const name=document.createElement("b");name.textContent=track.name;
    const mute=document.createElement("button");mute.className="mute-btn"+(state.mutedTracks.includes(r)?" muted-on":"");mute.textContent=state.mutedTracks.includes(r)?"MUTED":"M";mute.setAttribute("aria-label","Mute "+track.name);mute.onclick=()=>{state.mutedTracks=state.mutedTracks.includes(r)?state.mutedTracks.filter(x=>x!==r):[...state.mutedTracks,r];renderArrangement()};
    head.append(name,mute);lane.append(head);
    const cells=document.createElement("div");cells.className="timeline-cells";
    for(let b=0;b<Math.max(4,bars);b++){
      const clip=document.createElement("button");const active=!!state.arrangement[b]?.[r]?.some(Boolean);
      clip.className="timeline-clip"+(active?" has-clip":"")+(state.playing&&state.step===b*16?" playhead":"");
      clip.textContent=active?"● CLIP":"＋";clip.title=active?"Remove "+track.name+" clip from bar "+(b+1):"Empty bar";
      clip.disabled=!state.arrangement[b];
      clip.onclick=()=>{if(!state.arrangement[b])return;state.arrangement[b][r]=Array(16).fill(false);renderArrangement()};
      cells.append(clip)
    }
    lane.append(cells);root.append(lane)
  });
}
$("addArrangementBar").addEventListener("click",()=>{state.arrangement.push(state.pattern.map(row=>row.map(Boolean)));renderArrangement();toast("Current beat added as a new arrangement bar.")});
$("clearArrangement").addEventListener("click",()=>{state.arrangement=[];renderArrangement();toast("Arrangement cleared.")});


function renderPianoRoll(){
 const root=$("pianoRoll");root.innerHTML="";
 rollNotes.forEach((note,r)=>{
  const row=document.createElement("div");row.className="roll-row";
  const label=document.createElement("b");label.textContent=note;row.append(label);
  state.melody[r].forEach((on,c)=>{
   const cell=document.createElement("button");cell.className="roll-step"+(on?" on":"")+(c%4===0?" beat-mark":"");cell.setAttribute("aria-label",note+" step "+(c+1));
   cell.onclick=()=>{state.melody[r][c]=!state.melody[r][c];cell.classList.toggle("on",state.melody[r][c]);if(state.melody[r][c]){ensureAudio().then(()=>playNote(note.slice(0,-1),+note.slice(-1),$("rollVoice").value)).catch(e=>toast(e.message))}};
   row.append(cell)
  });root.append(row)
 })
}
function playMelodyStep(step){state.melody.forEach((row,r)=>{if(row[step]){const note=rollNotes[r];playNote(note.slice(0,-1),+note.slice(-1),$("rollVoice").value)}})}
$("clearRoll").addEventListener("click",()=>{state.melody=state.melody.map(row=>row.map(()=>false));renderPianoRoll()});
function exportMidi(){
 const events=[];const ticksPerBeat=480;
 state.melody.forEach((row,r)=>row.forEach((on,step)=>{if(on){const note=rollNotes[r],midi=12*(+note.slice(-1)+1)+["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"].indexOf(note.slice(0,-1));events.push({t:step*120,on:true,n:midi},{t:(step+1)*120,on:false,n:midi})}}));
 events.sort((x,y)=>x.t-y.t||(x.on?1:-1));
 const vlq=n=>{let b=n&127;while((n>>=7))b=(b<<8)|((n&127)|128);const out=[];while(true){out.push(b&255);if(b&128)b>>=8;else break}return out};
 const bytes=[0,0xFF,0x51,3,7,0xA1,0x20];let last=0;
 events.forEach(e=>{bytes.push(...vlq(e.t-last),e.on?0x90:0x80,e.n,e.on?92:0);last=e.t});
 bytes.push(0,0xFF,0x2F,0);
 const data=[0x4D,0x54,0x68,0x64,0,0,0,6,0,0,0,1,1,0xE0,0x4D,0x54,0x72,0x6B,(bytes.length>>>24)&255,(bytes.length>>>16)&255,(bytes.length>>>8)&255,bytes.length&255,...bytes];
 const url=URL.createObjectURL(new Blob([new Uint8Array(data)],{type:"audio/midi"}));const link=document.createElement("a");link.href=url;link.download="recordings-studio-melody.mid";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("MIDI melody exported.")
}
$("exportMidi").addEventListener("click",exportMidi);
function renderTrackLevels(){
 const root=$("trackLevels");root.innerHTML="";
 tracks.forEach(t=>{const row=document.createElement("label");row.className="track-level-row";const name=document.createElement("b");name.textContent=t.name;const range=document.createElement("input");range.type="range";range.min=0;range.max=100;range.value=100;range.addEventListener("input",()=>{setDrumVolume(t.kind,+range.value);value.textContent=range.value+"%"});const value=document.createElement("output");value.textContent="100%";row.append(name,range,value);root.append(row)})
}

function stopPlayback(){state.playing=false;clearInterval(state.timer);state.timer=null;state.step=0;$("playAll").textContent="▶ Play";drawBeat();renderArrangement()}
async function startPlayback(){
 if(state.playing){stopPlayback();return}
 await ensureAudio();state.playing=true;state.step=0;$("playAll").textContent="■ Stop";
 const totalSteps=state.songTemplate?64:(state.arrangement.length?state.arrangement.length*16:16);
 const tick=()=>{
  if(state.songTemplate){
   const s=state.step;
   Object.values(state.songTemplate.parts).forEach(part=>{
    (part[s]||[]).forEach(event=>event.notes.forEach(([note,octave])=>playNote(note,octave,event.voice)));
   });
   tracks.forEach((track,r)=>{if(!state.mutedTracks.includes(r)&&state.songTemplate.drums[r][s])triggerTrackStep(track.kind)});
   $("songStep").textContent="Bar "+(Math.floor(s/16)+1)+" · Step "+(s%16+1);
  }else{
   playMelodyStep(state.step%16);
   if(state.arrangement.length){
    const bar=Math.floor(state.step/16),step=state.step%16;
    tracks.forEach((track,r)=>{if(!state.mutedTracks.includes(r)&&state.arrangement[bar]?.[r]?.[step])triggerTrackStep(track.kind)});
    renderArrangement();
   }else{
    triggerStep(state.pattern,state.step);
    renderSequencer($("sequencer"),state.pattern,async(r,c)=>{
     try{await ensureAudio();triggerTrackStep(tracks[r].kind)}catch(e){toast(e.message)}
     state.pattern[r][c]=!state.pattern[r][c];drawBeat();
    },state.step);
   }
  }
  state.step=(state.step+1)%totalSteps;
 };
 tick();const bpm=Math.max(40,Math.min(240,+$("bpm").value||100));state.timer=setInterval(tick,60000/bpm/4);
}
$("playAll").addEventListener("click",()=>startPlayback().catch(e=>toast(e.message)));
$("stopAll").addEventListener("click",stopPlayback);
const refreshEffects=bindEffects();
let recorderMode="audio",lastRecording=null;
const recorder=new StudioRecorder((seconds,status)=>{$("recordTimer").textContent=formatTime(seconds);$("recordHint").textContent=status==="paused"?"Paused":status==="recording"?"Recording in progress": "Recording finished";$("recordLight").classList.toggle("recording",status==="recording");$("recordPause").textContent=status==="paused"?"▶ Resume":"Ⅱ Pause"},(blob,mode)=>{lastRecording=blob;if(state.recordingUrl)URL.revokeObjectURL(state.recordingUrl);state.recordingUrl=URL.createObjectURL(blob);const url=state.recordingUrl;const ext=blob.type.includes("mp4")?"mp4":"webm";$("recordingResult").innerHTML="";const media=mode==="video"?document.createElement("video"):document.createElement("audio");media.controls=true;media.src=url;if(mode==="video")media.style.maxWidth="100%";const link=document.createElement("a");link.href=url;link.download="recording-"+Date.now()+"."+ext;link.textContent="Download recording";link.className="btn btn-primary";link.style.display="inline-block";link.style.marginTop="12px";$("recordingResult").append(media,document.createElement("br"),link);toast("Recording ready to play or download.")});
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{recorderMode=b.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x===b));$("recordHint").textContent=recorderMode==="video"?"Video recording selected":"Audio recording selected"}));
$("recordStart").addEventListener("click",async()=>{try{await ensureAudio();await recorder.start(recorderMode,$("cameraPreview"));$("recordStart").disabled=true;$("recordPause").disabled=false;$("recordStop").disabled=false}catch(e){toast(e.message)}});
$("recordPause").addEventListener("click",()=>recorder.pause());
$("recordStop").addEventListener("click",()=>{recorder.stop();$("recordStart").disabled=false;$("recordPause").disabled=true;$("recordStop").disabled=true});
const storageKey="recordingsStudioProjectsV1";
function projects(){try{return JSON.parse(localStorage.getItem(storageKey)||"[]")}catch{return[]}}
function saveProject(){const list=projects();const project={id:Date.now(),name:state.projectName,bpm:+$("bpm").value||100,pattern:state.pattern,updated:new Date().toISOString()};list.unshift(project);localStorage.setItem(storageKey,JSON.stringify(list.slice(0,30)));renderProjects();toast("Project saved on this device.")}
function renderProjects(){const el=$("projectList");el.innerHTML="";const list=projects();if(!list.length){el.textContent="No saved projects yet. Save your first session to see it here.";el.className="empty-state";return}el.className="project-list";list.forEach(p=>{const card=document.createElement("div");card.className="project-card";const name=document.createElement("b");name.textContent=p.name;const meta=document.createElement("small");meta.textContent=(p.bpm||100)+" BPM • "+new Date(p.updated).toLocaleString();const load=document.createElement("button");load.className="btn btn-outline";load.textContent="Load";load.onclick=()=>{state.projectName=p.name;$("snapshotName").textContent=p.name;$("bpm").value=p.bpm;$("snapshotBpm").textContent=p.bpm;state.pattern=p.pattern.map(row=>row.map(Boolean));drawBeat();openPanel("studio");toast("Project loaded.")};const remove=document.createElement("button");remove.className="btn btn-outline";remove.textContent="Delete";remove.onclick=()=>{localStorage.setItem(storageKey,JSON.stringify(projects().filter(x=>x.id!==p.id)));renderProjects()};card.append(name,meta,document.createElement("br"),load,remove);el.append(card)})}
$("saveProject").addEventListener("click",saveProject);
$("newProject").addEventListener("click",()=>{const name=prompt("Name your project","My new track");if(name?.trim()){state.projectName=name.trim();$("snapshotName").textContent=state.projectName;state.pattern=createPattern();$("bpm").value=100;$("snapshotBpm").textContent="100";drawBeat();openPanel("studio");toast("New session created.")}});
drawBeat();renderProjects();renderArrangement();renderPianoRoll();renderTrackLevels();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
