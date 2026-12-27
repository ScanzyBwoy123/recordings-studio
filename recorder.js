import {getRecordingAudioTrack} from "./audio-engine.js";

export class StudioRecorder {
  constructor(onState,onComplete) {
    this.onState=onState;
    this.onComplete=onComplete;
    this.stream=null;
    this.recorder=null;
    this.chunks=[];
    this.timer=null;
    this.seconds=0;
    this.paused=false;
    this.mixContext=null;
  }

  async start(mode,preview) {
    const constraints=mode==="video"
      ? {audio:true,video:{facingMode:"user",width:{ideal:1280},height:{ideal:720}}}
      : {audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}};
    const deviceStream=await navigator.mediaDevices.getUserMedia(constraints);
    const studioTrack=getRecordingAudioTrack();

    // Mix microphone audio and the complete studio output into ONE track.
    // This ensures piano, synth, bass and sequencer drums are all recorded together.
    const AudioCtx=window.AudioContext||window.webkitAudioContext;
    this.mixContext=new AudioCtx();
    const destination=this.mixContext.createMediaStreamDestination();
    const micTracks=deviceStream.getAudioTracks();
    if(micTracks.length) {
      const micSource=this.mixContext.createMediaStreamSource(new MediaStream(micTracks));
      const micGain=this.mixContext.createGain();
      micGain.gain.value=1;
      micSource.connect(micGain);
      micGain.connect(destination);
    }
    if(studioTrack) {
      const studioSource=this.mixContext.createMediaStreamSource(new MediaStream([studioTrack]));
      const studioGain=this.mixContext.createGain();
      studioGain.gain.value=1;
      studioSource.connect(studioGain);
      studioGain.connect(destination);
    }

    const videoTracks=mode==="video"?deviceStream.getVideoTracks():[];
    this.stream=new MediaStream([...videoTracks,...destination.stream.getAudioTracks()]);
    if(mode==="video"&&preview) {
      preview.srcObject=new MediaStream(videoTracks);
      preview.hidden=false;
    }

    const formats=mode==="video"
      ? ["video/webm;codecs=vp9,opus","video/webm"]
      : ["audio/webm;codecs=opus","audio/webm"];
    const mime=formats.find(t=>MediaRecorder.isTypeSupported(t));
    this.chunks=[];
    this.recorder=new MediaRecorder(this.stream,mime?{mimeType:mime}:undefined);
    this.recorder.ondataavailable=e=>{if(e.data.size)this.chunks.push(e.data)};
    this.recorder.onstop=()=>{
      const blob=new Blob(this.chunks,{type:this.recorder.mimeType||"application/octet-stream"});
      this.onComplete(blob,mode);
      deviceStream.getTracks().forEach(t=>t.stop());
      this.stream?.getTracks().forEach(t=>t.stop());
      this.stream=null;
      this.mixContext?.close();
      this.mixContext=null;
      if(preview){preview.srcObject=null;preview.hidden=true}
    };
    this.seconds=0;
    this.paused=false;
    this.recorder.start(250);
    this.timer=setInterval(()=>{
      if(!this.paused){this.seconds++;this.onState(this.seconds,"recording")}
    },1000);
    this.onState(0,"recording");
  }

  pause() {
    if(!this.recorder)return;
    if(this.recorder.state==="recording") {
      this.recorder.pause();this.paused=true;this.onState(this.seconds,"paused");
    } else if(this.recorder.state==="paused") {
      this.recorder.resume();this.paused=false;this.onState(this.seconds,"recording");
    }
  }

  stop() {
    if(this.recorder&&this.recorder.state!=="inactive") {
      clearInterval(this.timer);
      this.recorder.stop();
      this.onState(this.seconds,"finished");
    }
  }
}
