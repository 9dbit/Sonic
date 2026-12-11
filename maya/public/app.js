import {initial,persist,updateDiary} from './memory.js';
import {portrait} from './avatar.js';
import {deviceAvailable,deviceCall} from './device.js';
import {call,voiceLevel} from './call.js';
const $=id=>document.getElementById(id);
let state=initial(),config={},busy=false;const report=[];
const cover=portrait($('art')),stage=portrait($('callArt'));let last=0;
function frames(now){if(now-last>65){if($('calling').open){if(!$('calling').querySelector('.call-art').hidden)stage(now,voiceLevel()||($('deviceTalk').hidden||!window.speechSynthesis?.speaking?0:0.06*(1+Math.sin(now/80))));}else cover(now);last=now;}requestAnimationFrame(frames);}
requestAnimationFrame(frames);
async function post(path,data,signal){
  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal});
  const result=await r.json();if(!r.ok)throw Error(result.error||'Permintaan gagal.');return result;
}
function context(){return {history:state.history.slice(-16),memory:state.memory};}
function add(role,text,source){
  if(role==='user')state.memory=updateDiary(state.memory,text);
  state.history.push({role,text,source});state.history=state.history.slice(-120);
  persist(state);
}
function render(){
  const messages=$('messages');messages.replaceChildren();
  if(!state.history.length){const intro=document.createElement('p');intro.className='welcome';intro.textContent='“Hai, aku Maya. Ada cerita apa hari ini?”';messages.append(intro);}
  for(const m of state.history){
    const line=document.createElement('div');line.className='bubble '+m.role;
    const who=document.createElement('small');who.textContent=(m.role==='user'?'Kamu':'Maya')+(m.source==='voice'?' · panggilan':'');
    line.append(who,document.createTextNode(m.text));messages.append(line);
  }
  messages.scrollTop=messages.scrollHeight;
  $('send').disabled=busy||!config.qwen;$('message').disabled=busy||!config.qwen;
  $('phone').disabled=$('video').disabled=busy||!(state.provider==='device'?(config.qwen&&deviceAvailable):config.live);
}
async function boot(){
  const res=await fetch('/api/config');config=await res.json();
  $('room').hidden=$('settings').hidden=!config.authorized;$('access').hidden=Boolean(config.authorized);
  if(config.authorized){
    const select=$('engine');select.options[0].disabled=select.options[1].disabled=!config.live;select.options[2].disabled=!deviceAvailable||!config.qwen;
    if(!config.live && deviceAvailable && config.qwen)state.provider='device';
    $('voiceHint').textContent=config.live?'Panggilan maksimal 5 menit. Mikrofon aktif setelah kamu memberi izin.':(deviceAvailable&&config.qwen?'Qwen tersedia dengan suara perangkat. GPT-Live menunggu aktivasi.':'GPT-Live menunggu aktivasi. Chat Qwen tersedia.');render();}
}
const token=new URLSearchParams(location.hash.slice(1)).get('invite');if(token){$('invite').value=token;history.replaceState(null,'',location.pathname+location.search);}
$('entry').onsubmit=async e=>{e.preventDefault();try{await post('/api/login',{code:$('invite').value});$('invite').value='';await boot();}catch(err){$('entryText').textContent=err.message;}};
$('composer').onsubmit=async e=>{
  e.preventDefault();if(busy)return;const text=$('message').value.trim();if(!text)return;
  const previous=structuredClone(state);busy=true;$('message').value='';add('user',text,'chat');render();$('notice').textContent='Maya sedang menjawab…';
  const start=performance.now();
  try{const result=await post('/api/chat',context());add('assistant',result.text,'chat');report.push({type:'chat',ms:Math.round(performance.now()-start)});$('notice').textContent='';}
  catch(err){state=previous;persist(state);$('message').value=text;$('notice').textContent=err.message;}
  finally{busy=false;render();$('message').focus();}
};
function begin(mode){
  if(busy)return;busy=true;render();$('notice').textContent='';
  const dial=state.provider==='device'?deviceCall:call;
  dial({mode,provider:state.provider,context:context(),post,finish:(lines,summary)=>{
    for(const l of lines)add(l.role,l.text,'voice');
    report.push({type:'call',...summary});$('notice').textContent=summary.reason;busy=false;render();
  }});
}
$('phone').onclick=()=>begin('suara');$('video').onclick=()=>begin('avatar');
$('settings').onclick=()=>{if(busy)return;$('engine').value=state.provider;$('remember').checked=state.persist;$('memory').value=state.memory;$('options').showModal();};
$('save').onclick=()=>{state.provider=$('engine').value;state.persist=$('remember').checked;state.memory=$('memory').value.trim();persist(state);$('options').close();render();$('notice').textContent='Pengaturan disimpan.';};
$('clear').onclick=()=>{if(!confirm('Hapus semua obrolan dan catatan Maya di perangkat ini?'))return;state.history=[];state.memory='';persist(state);$('options').close();render();};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify({version:1,results:report},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='maya-ringkasan-uji.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('logout').onclick=async()=>{try{await post('/api/logout',{});state.persist=false;persist(state);location.reload();}catch(e){$('options').close();$('notice').textContent=e.message;}};
boot().catch(()=>{$('entryText').textContent='Server belum dapat dijangkau. Muat ulang halaman.';});
