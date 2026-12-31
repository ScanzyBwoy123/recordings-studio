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
