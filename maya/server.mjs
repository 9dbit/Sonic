import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto';

import {characters,findCharacter} from './public/characters.mjs';

import {loadCatalogPhotos} from './catalog-photos.mjs';

const photos = await loadCatalogPhotos(process.env.MAYA_CATALOG_DIR || '/data/ruang-temu-photo-v1');
const publicDir = new URL('./public/', import.meta.url);
const types = {html:'text/html',js:'text/javascript',css:'text/css',mjs:'text/javascript',webp:'image/webp'};
const assets = new Set(['index.html','ui.css','app.js','avatar.js','call.js','memory.js','device.js','levels.js','characters.mjs','catalog.js','catalog.css',
  ...characters.flatMap(character=>character.photos.map(path=>path.slice(1)))
]);
const sessions = new Map();
const counts = new Map();
const hour = 3600000;
const ttl = 12 * hour;
const code = process.env.MAYA_TEST_CODE || '';
const apiKey = process.env.OPENAI_API_KEY;
const localModel = process.env.QWEN_BASE_URL;
const style = 'Jawab dalam bahasa Indonesia secara singkat dan natural memakai aku dan kamu. Ikuti koreksi fakta yang paling baru. Kalau belum tahu, tanya. Jangan mengarang kenangan.';

function error(status,message) { return Object.assign(new Error(message),{status}); }
function quota(key,limit,period) {
  const now=Date.now();
  let row=counts.get(key);
  if (!row || now>=row.until) counts.set(key,row={n:0,until:now+period});
  if (++row.n>limit) throw error(429,'Batas uji tercapai. Coba lagi nanti.');
}
setInterval(()=>{
  for(const [k,v] of sessions) if (v<Date.now()) sessions.delete(k);
  for(const [k,v] of counts) if (v.until<Date.now()) counts.delete(k);
},60000).unref();

async function readBody(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw error(415,'Diperlukan data JSON.');
  let bytes=0; const chunks=[];
  for await (const part of req) {
    bytes+=part.length;
    if (bytes>96000) throw error(413,'Data terlalu besar.');
    chunks.push(part);
  }
  try { const data=JSON.parse(Buffer.concat(chunks)); if (data && typeof data==='object') return data; } catch {}
  throw error(400,'Data tidak valid.');
}
function context(body) {
  const messages=(Array.isArray(body.history)?body.history:[]).slice(-16)
    .filter(m=>m && ['user','assistant'].includes(m.role) && typeof m.text==='string')
    .map(m=>({role:m.role,content:m.text.slice(-600)}));
  const memory=typeof body.memory==='string'?body.memory.slice(0,1000):'';
  const character=findCharacter(body.characterId ?? 'maya');
  if(!character) throw error(400,'Karakter tidak tersedia.');
  const persona='Kamu '+character.name+', karakter AI dewasa dari '+character.city+'. '+character.role+'. Sifat: '+character.trait+'. '+character.bio+' '+style;
  return {messages,instructions:persona+'\nCatatan pengguna untuk konteks percakapan: '+JSON.stringify(memory)};
}
function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(data));
}
async function upstream(url,opts,timeout) {
  let response;
  try { response=await fetch(url,{...opts,signal:AbortSignal.timeout(timeout)}); }
  catch {throw error(503,'Model belum merespons. Coba lagi sebentar.');}
  if (!response.ok) {
    console.warn('model-request',new URL(url).hostname,response.status);
    throw error(response.status===429?429:502,response.status===429?'Kuota model sedang penuh.':'Penyedia model belum dapat melayani sesi ini.');
  }
  return response;
}
function sameSecret(a,b){
  const hash=v=>createHash('sha256').update(v).digest();
  return Boolean(b)&&typeof a==='string'&&timingSafeEqual(hash(a),hash(b));
}

http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Permissions-Policy','camera=(),microphone=(self)');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const path=new URL(req.url,'http://localhost').pathname;
    const cookie=(req.headers.cookie||'').match(/(?:^|;\s*)maya_pilot=([a-f0-9]{48})(?:;|$)/)?.[1];
    const authorized=(sessions.get(cookie)||0)>Date.now();
    if(req.method==='GET' && path==='/health') return json(res,200,{ok:true});
    if(req.method==='GET' && path==='/api/config') return json(res,200,authorized?
      {authorized:true,qwen:Boolean(localModel),live:Boolean(apiKey),alternate:Boolean(apiKey)}:{authorized:false});
    if(req.method==='GET' && !path.startsWith('/api/')) {
      const file=path==='/'?'index.html':path.slice(1);
      if(!assets.has(file)) throw error(404,'Halaman tidak ditemukan.');
      const data=photos.get(path) ?? await readFile(new URL(file,publicDir));
      res.writeHead(200,{'Content-Type':(file.endsWith('.webp')?types.webp:types[file.split('.').pop()]+'; charset=utf-8')});return res.end(data);
    }
    if(req.method!=='POST'||!path.startsWith('/api/')) throw error(404,'Endpoint tidak ditemukan.');
    const origin=req.headers.origin;
    if(!origin || new URL(origin).host!==req.headers.host) throw error(403,'Asal permintaan tidak sesuai.');
    if(path==='/api/login'){
      const ip=(req.headers['x-real-ip']||req.socket.remoteAddress||'').slice(0,80);
      quota('login:'+ip,100,60000);
      const body=await readBody(req);
      if(!sameSecret(body.code,code)) throw error(401,'Kode undangan tidak cocok.');
      const id=randomBytes(24).toString('hex');
      sessions.set(id,Date.now()+ttl);
      const secure=origin.startsWith('https:')?'; Secure':'';
      res.setHeader('Set-Cookie','maya_pilot='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200'+secure);
      return json(res,200,{ok:true});
    }
    if(!authorized) throw error(401,'Buka kembali tautan undangan untuk masuk.');
    const body=await readBody(req);
    if(path==='/api/logout'){sessions.delete(cookie);return json(res,200,{ok:true});}
    const {messages,instructions}=context(body);
    if(path==='/api/chat'){
      if(!localModel) throw error(503,'Qwen belum terhubung.');
      if(messages.at(-1)?.role!=='user') throw error(400,'Tulis pesan dulu.');
      quota('chat:'+cookie,40,hour);quota('chat-all',400,hour);
      const result=await upstream(localModel+'/v1/chat/completions',{
        method:'POST',headers:{'Content-Type':'application/json',...(process.env.QWEN_TOKEN?{Authorization:'Bearer '+process.env.QWEN_TOKEN}:{})},
        body:JSON.stringify({model:'maya-qwen',messages:[{role:'system',content:instructions},...messages],max_tokens:160,temperature:0.55})
      },60000);
      const text=(await result.json()).choices?.[0]?.message?.content?.trim();
      if(!text) throw error(502,'Model belum memberikan jawaban.');
      return json(res,200,{text});
    }
    if(path==='/api/call'){
      if(!apiKey) throw error(503,'Akses model suara belum diaktifkan untuk pilot.');
      if(!['live','realtime'].includes(body.provider)||typeof body.sdp!=='string'||!body.sdp.startsWith('v=0')||body.sdp.length>64000) throw error(400,'Penawaran panggilan tidak valid.');
      quota('call:'+cookie,4,hour);quota('call-all',18,hour);
      const voiceInstructions=instructions+'\nPercakapan sebelumnya untuk konteks: '+JSON.stringify(messages).slice(-6500);
      const headers={Authorization:'Bearer '+apiKey};
      if(body.provider==='live'){
        const result=await upstream('https://api.openai.com/v1/live/sessions',{
          method:'POST',headers:{...headers,'Content-Type':'application/json'},
          body:JSON.stringify({session:{model:'gpt-live-1.1',instructions:voiceInstructions,audio:{output:{voice:'alloy'}}},transport:{type:'webrtc',sdp:body.sdp}})
        },25000);
        const sdp=(await result.json()).transport?.sdp;
        if(!sdp) throw error(502,'Penyedia tidak mengirim jawaban WebRTC.');
        return json(res,201,{sdp});
      }
      const form=new FormData();form.set('sdp',body.sdp);
      form.set('session',JSON.stringify({type:'realtime',model:'gpt-realtime-2.1',instructions:voiceInstructions,audio:{input:{transcription:{model:'gpt-4o-mini-transcribe',language:'id'},turn_detection:{type:'server_vad',interrupt_response:true,create_response:true}},output:{voice:'marin'}}}));
      const result=await upstream('https://api.openai.com/v1/realtime/calls',{method:'POST',headers,body:form},25000);
      return json(res,201,{sdp:await result.text()});
    }
    throw error(404,'Endpoint tidak ditemukan.');
  } catch(e){json(res,e.status||500,{error:e.status?e.message:'Terjadi gangguan pada server Maya.'});}
}).listen(Number(process.env.PORT||8080),'0.0.0.0');

if(process.env.MAYA_QA_ON_BOOT==='1' && localModel){
  import('./pilot-probe.mjs').then(({probe})=>probe(localModel,process.env.QWEN_TOKEN)).catch(()=>console.warn('maya-pilot-probe failed'));
}
