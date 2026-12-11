const keyFor=id=>id==='maya'?'maya.pilot.v1':'maya.pilot.v1.'+id;
export function initial(id='maya'){
  const key=keyFor(id);
  try{
    const v=JSON.parse(localStorage.getItem(key));
    if(v?.persist && Array.isArray(v.history) && typeof v.memory==='string')return {...v,history:v.history.filter(m=>m && ['assistant','user'].includes(m.role) && typeof m.text==='string').slice(-120)};
  }catch{}
  return {history:[],memory:'',persist:false,provider:'live'};
}
export function persist(state,id='maya'){
  const key=keyFor(id);
  try{if(state.persist)localStorage.setItem(key,JSON.stringify(state));else localStorage.removeItem(key);}catch{}
}
export function updateDiary(memory,text){
  const days=/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/ig;
  const day=[...text.matchAll(days)].at(-1)?.[1];
  const previous=/^(?:Presentation|Presentasi): .*$/im;
  const correction=/\b(moved|changed|rescheduled|actually|instead|correction|now)\b/i;
  if (!day || /\?\s*$/.test(text) || !(/\bpresentation\b/i.test(text) || (previous.test(memory) && correction.test(text)))) return memory;
  const note='Presentation: '+day[0].toUpperCase()+day.slice(1).toLowerCase()+'.';
  return (previous.test(memory)?memory.replace(previous,note):[memory,note].filter(Boolean).join('\n')).slice(0,1000);
}
export function transcript(events){
  const runs=[];
  for(const e of [...events].sort((a,b)=>a.time-b.time||a.order-b.order)){
    if(!e.text)continue;
    const last=runs.at(-1);
    if(last && last.role===e.role && e.time-last.end<2200){last.text+=e.text;last.end=e.end;}
    else runs.push({role:e.role,text:e.text,end:e.end});
  }
  return runs.map(({role,text})=>({role,text:text.trim()})).filter(m=>m.text);
}
