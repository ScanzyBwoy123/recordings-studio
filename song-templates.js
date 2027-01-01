// Original Afro-pop starter: Bm - G - D - A, arranged as a 4-bar loop.
const chords=[[["B",3],["D",4],["F#",4]],[["G",3],["B",3],["D",4]],[["D",3],["F#",3],["A",3]],[["A",3],["C#",4],["E",4]]];
const bassRoots=[["B",2],["G",2],["D",2],["A",2]];
const melody=[[["F#",5],["E",5],["D",5],["B",4]],[["D",5],["B",4],["A",4],["G",4]],[["A",4],["D",5],["F#",5],["E",5]],[["C#",5],["B",4],["A",4],["F#",4]]];
export function createAfroPopTemplate(){
 const parts={chords:[],pluck:[],bass:[],lead:[],melody:[]};
 Object.keys(parts).forEach(k=>{parts[k]=Array.from({length:64},()=>[])});
 const drums=Array.from({length:4},()=>Array(64).fill(false));
 const groove=[[1,0,0,0,1,0,0,1,0,0,1,0,1,0,0,0],[0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0],[1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],[0,0,0,1,0,0,0,0,0,1,0,0,0,0,1,0]];
 for(let bar=0;bar<4;bar++){
  const base=bar*16;
  groove.forEach((row,r)=>row.forEach((on,s)=>{drums[r][base+s]=!!on}));
  [0,4,8,12].forEach(s=>parts.chords[base+s].push({voice:"electric",notes:chords[bar]}));
  [2,6,10,14].forEach(s=>parts.pluck[base+s].push({voice:"guitar",notes:[chords[bar][0],chords[bar][2]]}));
  [0,8,12].forEach(s=>parts.bass[base+s].push({voice:"bass",notes:[bassRoots[bar]]}));
  [0,4,8,12].forEach((s,i)=>parts.melody[base+s].push({voice:"piano",notes:[melody[bar][i]]}));
  [3,7,11,15].forEach((s,i)=>parts.lead[base+s].push({voice:"synth",notes:[melody[bar][(i+1)%4]]}));
 }
 return {bpm:99,key:"B minor",bars:4,parts,drums};
}


// Additional original genre arrangements. Each is a four-bar, 16-step-per-bar song.
export function createSongTemplate(style){
 if(style==="afropop") return createAfroPopTemplate();
 const base=createAfroPopTemplate();
 const settings={
  highlife:{bpm:112,key:"B minor",voice:"guitar",chords:"electric",kick:[0,6,8,14],snare:[4,12],hat:[0,2,4,6,8,10,12,14],bass:[0,5,8,11,14]},
  reggae:{bpm:82,key:"B minor",voice:"organ",chords:"organ",kick:[0,8],snare:[4,12],hat:[2,6,10,14],bass:[0,3,7,8,11,15]},
  gospel:{bpm:108,key:"B minor",voice:"strings",chords:"piano",kick:[0,8],snare:[4,12],hat:[0,4,8,12],bass:[0,8]},
  amapiano:{bpm:112,key:"B minor",voice:"synth",chords:"electric",kick:[0,7,10],snare:[4,12],hat:[0,2,4,6,8,10,12,14],bass:[0,3,7,10,14]}
 }[style];
 if(!settings) return base;
 const parts={chords:Array.from({length:64},()=>[]),pluck:Array.from({length:64},()=>[]),bass:Array.from({length:64},()=>[]),lead:Array.from({length:64},()=>[]),melody:Array.from({length:64},()=>[])};
 const drums=Array.from({length:4},()=>Array(64).fill(false));
 const melodyNotes=base.parts.melody.filter((_,i)=>i%16===0).map(x=>x[0].notes[0]);
 const chordNotes=base.parts.chords.filter((_,i)=>i%16===0).map(x=>x[0].notes);
 const bassNotes=base.parts.bass.filter((_,i)=>i%16===0).map(x=>x[0].notes[0]);
 for(let bar=0;bar<4;bar++){
  const offset=bar*16;
  settings.kick.forEach(s=>drums[0][offset+s]=true);
  settings.snare.forEach(s=>drums[1][offset+s]=true);
  settings.hat.forEach(s=>drums[2][offset+s]=true);
  if(style==="amapiano") [3,11].forEach(s=>drums[3][offset+s]=true);
  else if(style==="highlife") [3,7,11,15].forEach(s=>drums[3][offset+s]=true);
  else if(style==="reggae") [6,14].forEach(s=>drums[3][offset+s]=true);
  else [2,6,10,14].forEach(s=>drums[3][offset+s]=true);
  const chordSteps=style==="reggae"?[2,6,10,14]:[0,4,8,12];
  chordSteps.forEach(s=>parts.chords[offset+s].push({voice:settings.chords,notes:chordNotes[bar]}));
  settings.bass.forEach(s=>parts.bass[offset+s].push({voice:"bass",notes:bassNotes[bar]}));
  if(style==="highlife") [2,6,10,14].forEach((s,i)=>parts.pluck[offset+s].push({voice:"guitar",notes:[chordNotes[bar][0],chordNotes[bar][2]]}));
  if(style==="gospel") [0,8].forEach(s=>parts.pluck[offset+s].push({voice:"strings",notes:chordNotes[bar]}));
  if(style==="amapiano") [3,7,11,15].forEach((s,i)=>parts.lead[offset+s].push({voice:"synth",notes:[base.parts.melody[offset+(i%4)*4][0].notes[0]]}));
  [0,4,8,12].forEach((s,i)=>parts.melody[offset+s].push({voice:style==="reggae"?"organ":"piano",notes:[melodyNotes[bar][i%4]]}));
 }
 return {bpm:settings.bpm,key:settings.key,bars:4,parts,drums,style};
}
