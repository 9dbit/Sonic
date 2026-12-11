// Operator-only probe for a private deployment. Uses a synthetic two-turn conversation.
export async function probe(url,token){
  const headers={'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})};
  for(let i=0;i<6;i++){
    try{
      const res=await fetch(url+'/v1/chat/completions',{method:'POST',headers,
        body:JSON.stringify({model:'maya-qwen',messages:[
          {role:'system',content:'Reply briefly in English. Follow the most recent correction.'},
          {role:'user',content:'My presentation is on Friday.'},
          {role:'assistant',content:'Friday it is.'},
          {role:'user',content:'Correction: it moved to Monday. What day is my presentation?'}
        ],temperature:0,max_tokens:32}),signal:AbortSignal.timeout(55000)});
      if(res.ok){
        const t=(await res.json()).choices?.[0]?.message?.content||'';
        console.info('maya-pilot-probe',JSON.stringify({status:200,hasReply:!!t.trim(),recalledCorrection:/monday/i.test(t)}));return;
      }
      console.info('maya-pilot-probe HTTP',res.status);
    }catch{console.info('maya-pilot-probe waiting');}
    if(i<5)await new Promise(r=>setTimeout(r,5000));
  }
}
