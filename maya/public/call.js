import {meter,timings} from './levels.js';
import {transcript} from './memory.js';
const el=id=>document.getElementById(id);
const panel=el('calling'),audio=el('audio');
let active;
function waitIce(pc){
  return new Promise(resolve=>{
    if(pc.iceGatheringState==='complete')return resolve();
    const done=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();};
    const check=()=>{if(pc.iceGatheringState==='complete')done();};
    const timer=setTimeout(done,4500);pc.addEventListener('icegatheringstatechange',check);
  });
}
export function endCall(reason='Panggilan selesai.'){
  const s=active;if(!s)return;
  active=null;s.controller.abort();clearInterval(s.clock);clearInterval(s.sampleTimer);clearTimeout(s.timeout);clearTimeout(s.disconnect);
  s.stream?.getTracks().forEach(t=>t.stop());s.pc?.close();audio.pause();audio.srcObject=null;
  if(s.ac && s.ac.state!=='closed')s.ac.close().catch(()=>{});
  panel.close();s.finish(transcript(s.events),{mode:s.mode,provider:s.provider,duration:s.start?Math.round((Date.now()-s.start)/1000):0,replyMs:s.stats.replyMs,interruptMs:s.stats.interruptMs,reason});
}
function handleEvent(s,event){
  if(active!==s)return;
  if(event.type==='error'||event.type==='session.failed')return endCall('Model suara melaporkan gangguan.');
  if(event.type==='session.started'||(s.provider==='realtime' && event.type==='session.created')){
    if(s.start)return;
    s.start=Date.now();clearTimeout(s.timeout);el('callState').textContent='Tersambung. Kamu bisa langsung bicara.';
    s.clock=setInterval(()=>{
      const t=Math.floor((Date.now()-s.start)/1000);
      if(t>=300)return endCall('Batas lima menit tercapai.');
      el('clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+' / 05:00';
    },250);return;
  }
  let role,text,start,end;
  if(s.provider==='live'){
    if(!['session.input_transcript.delta','session.output_transcript.delta'].includes(event.type))return;
    role=event.type.includes('input')?'user':'assistant';text=event.delta;
    start=event.start_ms;end=event.end_ms;
  }else{
    if(event.type==='input_audio_buffer.speech_started'||event.type==='response.output_item.added'){
      const id=event.item_id??event.item?.id;if(id)s.positions.set(id,performance.now()-s.base);return;
    }
    if(event.type==='conversation.item.input_audio_transcription.completed')role='user';
    else if(event.type==='response.output_audio_transcript.done')role='assistant';
    else return;
    text=event.transcript;start=s.positions.get(event.item_id);end=start;
  }
  if(typeof text!=='string'||!text || (event.event_id && s.seen.has(event.event_id)))return;
  if(event.event_id)s.seen.add(event.event_id);
  const time=Number.isFinite(start)?start:performance.now()-s.base;
  s.events.push({role,text,time,end:Number.isFinite(end)?end:time,order:s.events.length});
  el('captions').textContent=(role==='user'?'Kamu · ':s.name+' · ')+transcript(s.events.slice(-15)).at(-1)?.text.slice(-130);
}
export function voiceLevel(){
  return active?.outputLevel||0;
}
export async function call({mode,provider,context,post,finish,name='Maya'}){
  if(active)return;
  const s={mode,provider,finish,name,stats:timings(),controller:new AbortController(),events:[],seen:new Set(),positions:new Map(),base:performance.now()};
  active=s;
  panel.querySelector('.call-art').hidden=mode!=='avatar';
  el('deviceTalk').hidden=true;el('play').hidden=true;el('mute').hidden=false;el('mute').disabled=true;el('mute').textContent='Matikan mikrofon';
  el('callEngine').textContent=provider==='live'?'GPT-Live 1.1':'GPT-Realtime 2.1';
  el('callTitle').textContent=(mode==='avatar'?'Avatar ':'Telepon ')+name;
  el('captions').textContent='';el('clock').textContent='00:00 / 05:00';
  el('callState').textContent='Meminta izin mikrofon…';panel.showModal();
  try {
    if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw Error('Peramban ini memerlukan HTTPS dan dukungan WebRTC.');
    const AC=window.AudioContext||window.webkitAudioContext;
    if(AC){s.ac=new AC();s.ac.resume().catch(()=>{});}
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
    if(active!==s){stream.getTracks().forEach(t=>t.stop());return;}
    s.stream=stream;if(s.ac)s.input=meter(s.ac,stream);
    s.sampleTimer=setInterval(()=>{s.outputLevel=s.output?.()||0;if(s.start && s.input && s.output)s.stats.sample(performance.now(),s.input(),s.outputLevel);},40);
    el('mute').disabled=false;el('callState').textContent='Menghubungkan ke model…';
    s.timeout=setTimeout(()=>endCall('Model tidak tersambung dalam batas waktu.'),42000);
    const pc=new RTCPeerConnection();s.pc=pc;
    for(const t of stream.getAudioTracks())pc.addTrack(t,stream);
    pc.ontrack=e=>{
      if(active!==s)return;
      const remote=e.streams[0]||new MediaStream([e.track]);audio.srcObject=remote;
      audio.play().catch(()=>{if(active===s)el('play').hidden=false;});
      if(s.ac)s.output=meter(s.ac,remote);
    };
    pc.onconnectionstatechange=()=>{
      if(active!==s)return;
      clearTimeout(s.disconnect);
      if(pc.connectionState==='failed')endCall('Koneksi panggilan terputus.');
      if(pc.connectionState==='disconnected')s.disconnect=setTimeout(()=>endCall('Koneksi panggilan terputus.'),5000);
    };
    const dc=pc.createDataChannel('oai-events');
    dc.onmessage=e=>{try{handleEvent(s,JSON.parse(e.data));}catch{}};
    dc.onclose=()=>{if(active===s)endCall('Sesi suara telah ditutup.');};
    await pc.setLocalDescription(await pc.createOffer());await waitIce(pc);
    if(active!==s)return;
    const {sdp}=await post('/api/call',{provider,sdp:pc.localDescription.sdp,...context},s.controller.signal);
    if(active===s)await pc.setRemoteDescription({type:'answer',sdp});
  }catch(e){if(active===s)endCall(e.name==='NotAllowedError'?'Izin mikrofon diperlukan untuk berbicara.':e.message||'Panggilan gagal.');}
}
el('end').onclick=()=>endCall();panel.oncancel=e=>{e.preventDefault();endCall();};
el('mute').onclick=()=>{const track=active?.stream?.getAudioTracks()[0];if(track){track.enabled=!track.enabled;el('mute').textContent=track.enabled?'Matikan mikrofon':'Nyalakan mikrofon';}};
el('play').onclick=async()=>{try{await active?.ac?.resume();await audio.play();el('play').hidden=true;}catch{el('callState').textContent='Speaker belum aktif. Periksa keluaran audio perangkat.';}};
window.addEventListener('pagehide',()=>endCall('Halaman ditutup.'));
