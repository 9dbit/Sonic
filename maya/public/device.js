// Turn-based comparison route. Safari/Chrome provide recognition and the device voice.
export const recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
export const deviceAvailable=Boolean(recognition&&window.speechSynthesis);
export function deviceCall({mode,context,post,finish,name='Maya'}){
  const $=id=>document.getElementById(id),panel=$('calling');
  let ending=false,listening=false,pending=false,controller,animation=0;
  const started=Date.now(),lines=[];
  const rec=new recognition();rec.lang='id-ID';rec.continuous=false;rec.interimResults=false;
  const talk=$('deviceTalk');
  const done=reason=>{
    if(ending)return;ending=true;clearInterval(timer);controller?.abort();rec.abort();speechSynthesis.cancel();
    talk.hidden=true;talk.onclick=null;$('end').removeEventListener('click',onEnd);
    panel.removeEventListener('cancel',onCancel);window.removeEventListener('pagehide',onHide);panel.close();
    finish(lines,{provider:'qwen-device',mode,duration:Math.round((Date.now()-started)/1000),reason});
  };
  const onEnd=()=>done('Panggilan Qwen selesai.'),onCancel=e=>{e.preventDefault();onEnd();},onHide=()=>done('Halaman ditutup.');
  panel.addEventListener('cancel',onCancel);window.addEventListener('pagehide',onHide);$('end').addEventListener('click',onEnd);
  $('mute').hidden=true;$('play').hidden=true;talk.hidden=false;talk.disabled=false;talk.textContent='Tekan untuk bicara';
  panel.querySelector('.call-art').hidden=mode!=='avatar';$('callEngine').textContent='Qwen · suara perangkat';
  $('callTitle').textContent=(mode==='avatar'?'Avatar ':'Telepon ')+name;$('clock').textContent='00:00 / 05:00';$('captions').textContent='';
  $('callState').textContent='Bicara bergiliran. Tekan tombol untuk menyela '+name+'.';panel.showModal();
  const timer=setInterval(()=>{const t=Math.floor((Date.now()-started)/1000);if(t>=300)return done('Batas lima menit tercapai.');$('clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+' / 05:00';},300);
  talk.onclick=()=>{
    if(listening){rec.stop();return;}
    if(pending)return;
    animation++;speechSynthesis.cancel();
    try{rec.start();listening=true;talk.textContent='Selesai bicara';$('callState').textContent='Mendengarkan…';}catch{$('callState').textContent='Mikrofon belum siap. Tekan untuk mencoba lagi.';}
  };
  rec.onerror=e=>{if(!ending)$('callState').textContent=e.error==='not-allowed'?'Izinkan mikrofon dan pengenalan suara di peramban.':'Ujaran belum terbaca. Coba sekali lagi.';};
  rec.onend=()=>{listening=false;talk.textContent='Tekan untuk bicara';};
  rec.onresult=async e=>{
    const text=e.results[0]?.[0]?.transcript?.trim();if(ending||pending||!text)return;
    lines.push({role:'user',text});$('captions').textContent='Kamu · '+text;pending=true;talk.disabled=true;
    $('callState').textContent='Qwen sedang menjawab…';controller=new AbortController();
    try{
      const reply=await post('/api/chat',{...context,history:[...context.history,...lines]},controller.signal);
      if(ending)return;lines.push({role:'assistant',text:reply.text});$('captions').textContent=name+' · '+reply.text;
      const voice=new SpeechSynthesisUtterance(reply.text);voice.lang='id-ID';
      const idVoice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('id'));if(idVoice)voice.voice=idVoice;
      const turn=++animation;
      voice.onend=()=>{if(!ending && turn===animation)$('callState').textContent='Giliran kamu.';};
      voice.onerror=()=>{if(!ending && turn===animation)$('callState').textContent='Lihat jawaban '+name+' di transkrip.';};
      $('callState').textContent=name+' berbicara. Tekan untuk menyela.';speechSynthesis.speak(voice);
    }catch(err){if(!ending)$('callState').textContent=err.message;}
    finally{pending=false;talk.disabled=false;}
  };
}
