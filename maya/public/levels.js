// Approximate acoustic timings on the tester's device. Headphones reduce speaker bleed.
export function meter(ac,stream){
  const source=ac.createMediaStreamSource(stream),node=ac.createAnalyser();
  node.fftSize=512;source.connect(node);const samples=new Uint8Array(node.fftSize);
  return ()=>{node.getByteTimeDomainData(samples);let energy=0;for(const x of samples)energy+=((x-128)/128)**2;return Math.sqrt(energy/samples.length);};
}
export function timings(){
  let mic=false,speaker=false,lastInput=0,lastOutput=0,awaitReply=0,barge=0;
  const replyMs=[],interruptMs=[];
  return {replyMs,interruptMs,sample(now,input,output){
    if(input>0.035){lastInput=now;if(!mic){mic=true;awaitReply=0;if(speaker)barge=now;}}
    else if(mic && now-lastInput>180){mic=false;awaitReply=lastInput;}
    if(output>0.022){
      lastOutput=now;
      if(!speaker){speaker=true;if(!mic && awaitReply && now-awaitReply<15000)replyMs.push(Math.round(now-awaitReply));awaitReply=0;}
    }else if(speaker && now-lastOutput>120){
      speaker=false;if(barge && now-barge<3500)interruptMs.push(Math.max(0,Math.round(lastOutput-barge)));barge=0;
    }
  }};
}
