import {initAudio,playTone,setEcho,setReverb,setMaster} from "./audio-engine.js";
import {buildKeyboard,playNote} from "./instruments.js";
import {tracks,presets,createPattern,renderSequencer,triggerStep,triggerTrackStep} from "./beat-maker.js";
import {bindEffects} from "./effects.js";
import {StudioRecorder} from "./recorder.js";
import {formatTime} from "./mixer.js";

const $=id=>document.getElementById(id);
const state={pattern:createPattern(),mode:"audio",playing:false,step:0,timer:null,projectName:"Untitled session",recordingUrl:null,arrangement:[],mutedTracks:[]};
const toast=message=>{const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2400)};
async function ensureAudio(){try{await initAudio();refreshEffects();$("audioStatus").textContent="● AUDIO ENGINE READY"}catch(e){toast(e.message);throw e}}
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

function stopPlayback(){state.playing=false;clearInterval(state.timer);state.timer=null;state.step=0;$("playAll").textContent="▶ Play";drawBeat();renderArrangement()}
async function startPlayback(){if(state.playing){stopPlayback();return}await ensureAudio();state.playing=true;state.step=0;$("playAll").textContent="■ Stop";const totalSteps=state.arrangement.length?state.arrangement.length*16:16;const tick=()=>{if(state.arrangement.length){const bar=Math.floor(state.step/16),step=state.step%16;tracks.forEach((track,r)=>{if(!state.mutedTracks.includes(r)&&state.arrangement[bar]?.[r]?.[step])triggerTrackStep(track.kind)});renderArrangement()}else{triggerStep(state.pattern,state.step);renderSequencer($("sequencer"),state.pattern,async(r,c)=>{try{await ensureAudio();triggerTrackStep(tracks[r].kind)}catch(e){toast(e.message)}state.pattern[r][c]=!state.pattern[r][c];drawBeat()},state.step)}state.step=(state.step+1)%totalSteps};tick();const bpm=Math.max(40,Math.min(240,+$("bpm").value||100));state.timer=setInterval(tick,60000/bpm/4)}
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
drawBeat();renderProjects();renderArrangement();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
