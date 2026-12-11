// Turn-based comparison route. Safari/Chrome provide recognition and the device voice.
export const recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
export const deviceAvailable=Boolean(recognition&&window.speechSynthesis);
export function deviceCall({mode,context,post,finish,name='Maya'}){
  const $=id=>document.getElementById(id),panel=$('calling');
  let ending=false,listening=false,pending=false,controller,animation=0;
  const started=Date.now(),lines=[];
  const rec=new recognition();rec.lang='en-US';rec.continuous=false;rec.interimResults=false;
  const talk=$('deviceTalk');
  const done=reason=>{
    if(ending)return;ending=true;clearInterval(timer);controller?.abort();rec.abort();speechSynthesis.cancel();
    talk.hidden=true;talk.onclick=null;$('end').removeEventListener('click',onEnd);
    panel.removeEventListener('cancel',onCancel);window.removeEventListener('pagehide',onHide);panel.close();
    finish(lines,{provider:'qwen-device',mode,duration:Math.round((Date.now()-started)/1000),reason});
  };
  const onEnd=()=>done('Call ended.'),onCancel=e=>{e.preventDefault();onEnd();},onHide=()=>done('Page closed.');
  panel.addEventListener('cancel',onCancel);window.addEventListener('pagehide',onHide);$('end').addEventListener('click',onEnd);
  $('mute').hidden=true;$('play').hidden=true;talk.hidden=false;talk.disabled=false;talk.textContent='Tap to talk';
  panel.querySelector('.call-art').hidden=mode!=='avatar';$('callEngine').textContent='Qwen · device voice';
  $('callTitle').textContent=(mode==='avatar'?'Avatar call with ':'Call ')+name;$('clock').textContent='00:00 / 05:00';$('captions').textContent='';
  $('callState').textContent='Tap to speak or interrupt '+name+'.';panel.showModal();
  const timer=setInterval(()=>{const t=Math.floor((Date.now()-started)/1000);if(t>=300)return done('Your five-minute call has ended.');$('clock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+' / 05:00';},300);
  talk.onclick=()=>{
    if(listening){rec.stop();return;}
    if(pending)return;
    animation++;speechSynthesis.cancel();
    try{rec.start();listening=true;talk.textContent='Finish speaking';$('callState').textContent='Listening…';}catch{$('callState').textContent='The microphone isn’t ready. Tap to try again.';}
  };
  rec.onerror=e=>{if(!ending)$('callState').textContent=e.error==='not-allowed'?'Allow microphone access and speech recognition in your browser.':'We didn’t catch that. Try again.';};
  rec.onend=()=>{listening=false;talk.textContent='Tap to talk';};
  rec.onresult=async e=>{
    const text=e.results[0]?.[0]?.transcript?.trim();if(ending||pending||!text)return;
    lines.push({role:'user',text});$('captions').textContent='You · '+text;pending=true;talk.disabled=true;
    $('callState').textContent=name+' is replying…';controller=new AbortController();
    try{
      const reply=await post('/api/chat',{...context,history:[...context.history,...lines]},controller.signal);
      if(ending)return;lines.push({role:'assistant',text:reply.text});$('captions').textContent=name+' · '+reply.text;
      const voice=new SpeechSynthesisUtterance(reply.text);voice.lang='en-US';
      const englishVoice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('en'));if(englishVoice)voice.voice=englishVoice;
      const turn=++animation;
      voice.onend=()=>{if(!ending && turn===animation)$('callState').textContent='Your turn.';};
      voice.onerror=()=>{if(!ending && turn===animation)$('callState').textContent='Read the reply from '+name+' in the transcript.';};
      $('callState').textContent=name+' is speaking. Tap to interrupt.';speechSynthesis.speak(voice);
    }catch(err){if(!ending)$('callState').textContent=err.message;}
    finally{pending=false;talk.disabled=false;}
  };
}
