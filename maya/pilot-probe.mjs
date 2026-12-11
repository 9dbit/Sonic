// Operator-only probe for a private deployment. Uses a synthetic two-turn conversation.
export async function probe(url,token){
  const headers={'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})};
  for(let i=0;i<6;i++){
    try{
      const res=await fetch(url+'/v1/chat/completions',{method:'POST',headers,
        body:JSON.stringify({model:'maya-qwen',messages:[
          {role:'system',content:'Jawab singkat dalam bahasa Indonesia. Ikuti koreksi terbaru.'},
          {role:'user',content:'Presentasiku hari Jumat.'},
          {role:'assistant',content:'Oke, hari Jumat.'},
          {role:'user',content:'Koreksi: jadinya Senin. Presentasiku hari apa?'}
        ],temperature:0,max_tokens:32}),signal:AbortSignal.timeout(55000)});
      if(res.ok){
        const t=(await res.json()).choices?.[0]?.message?.content||'';
        console.info('maya-pilot-probe',JSON.stringify({status:200,hasReply:!!t.trim(),recalledCorrection:/senin/i.test(t)}));return;
      }
      console.info('maya-pilot-probe HTTP',res.status);
    }catch{console.info('maya-pilot-probe waiting');}
    if(i<5)await new Promise(r=>setTimeout(r,5000));
  }
}
