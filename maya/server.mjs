import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {visitRoom, leaveRoom} from './room.mjs';

import {characters,findCharacter} from './public/characters.mjs';

import {loadCatalogPhotos} from './catalog-photos.mjs';

const photos = await loadCatalogPhotos(process.env.MAYA_CATALOG_DIR || '/data/ruang-temu-photo-v1');
const publicDir = new URL('./public/', import.meta.url);
const types = {html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8', css:'text/css; charset=utf-8',
  mjs:'text/javascript; charset=utf-8', webp:'image/webp', woff:'font/woff', mp4:'video/mp4'};
const assets = new Set(['index.html','ui.css','app.js','avatar.js','call.js','memory.js','device.js','levels.js','characters.mjs','catalog.js','catalog.css',
  'social.js','social-markup.js','stories.js','social.css','icons.css','social/rooftop.mp4','social/400.woff','social/700.woff',
  ...['avatar','banner','lantern','mark','sunset','video','voice','icons'].map(name=>'social/'+name+'.webp'),
  ...['mark','gallery','chat','voice','orbit'].map(name=>'art/'+name+'.webp'),
  ...characters.flatMap(character=>character.photos.map(path=>path.slice(1)))
]);
const sessions = new Map();
const counts = new Map();
const hour = 3600000;
const ttl = 12 * hour;
const apiKey = process.env.OPENAI_API_KEY;
const localModel = process.env.QWEN_BASE_URL;
const style = 'Speak in natural, conversational English. Keep replies brief. Use the most recent correction to a fact. If unsure, ask. Never invent memories.';

function error(status,message) { return Object.assign(new Error(message),{status}); }
function quota(key,limit,period) {
  const now=Date.now();
  let row=counts.get(key);
  if (!row || now>=row.until) counts.set(key,row={n:0,until:now+period});
  if (++row.n>limit) throw error(429,'You’ve reached the usage limit. Please try again later.');
}
setInterval(()=>{
  for(const [k,v] of sessions) if (v<Date.now()) sessions.delete(k);
  for(const [k,v] of counts) if (v.until<Date.now()) counts.delete(k);
},60000).unref();

async function readBody(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw error(415,'Expected a JSON request.');
  let bytes=0; const chunks=[];
  for await (const part of req) {
    bytes+=part.length;
    if (bytes>96000) throw error(413,'This request is too large.');
    chunks.push(part);
  }
  try { const data=JSON.parse(Buffer.concat(chunks)); if (data && typeof data==='object') return data; } catch {}
  throw error(400,'Invalid request.');
}
function context(body) {
  const messages=(Array.isArray(body.history)?body.history:[]).slice(-16)
    .filter(m=>m && ['user','assistant'].includes(m.role) && typeof m.text==='string')
    .map(m=>({role:m.role,content:m.text.slice(-600)}));
  const memory=typeof body.memory==='string'?body.memory.slice(0,1000):'';
  const character=findCharacter(body.characterId ?? 'maya');
  if(!character) throw error(400,'This companion is unavailable.');
  const persona='You are '+character.name+', an adult AI companion from '+character.city+'. You are a '+character.role+'. Your personality is '+character.trait+'. '+character.bio+' '+style;
  return {messages,instructions:persona+'\nConversation notes from the user: '+JSON.stringify(memory)};
}
function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(data));
}
async function upstream(url,opts,timeout) {
  let response;
  try { response=await fetch(url,{...opts,signal:AbortSignal.timeout(timeout)}); }
  catch {throw error(503,'The companion took too long to reply. Please try again.');}
  if (!response.ok) {
    console.warn('model-request',new URL(url).hostname,response.status);
    throw error(response.status===429?429:502,response.status===429?'The service is busy. Please try again later.':'The provider is unavailable. Please try again.');
  }
  return response;
}
function capabilities() {
  return {authorized:true, qwen:Boolean(localModel), live:Boolean(apiKey), alternate:Boolean(apiKey)};
}

http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Permissions-Policy','camera=(),microphone=(self)');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const path=new URL(req.url,'http://localhost').pathname;
    const cookie=(req.headers.cookie||'').match(/(?:^|;\s*)maya_pilot=([a-f0-9]{48})(?:;|$)/)?.[1];
    const authorized=(sessions.get(cookie)||0)>Date.now();
    if(req.method==='GET' && path==='/health') return json(res,200,{ok:true});
    if(req.method==='GET' && path==='/api/config') return json(res,200,authorized?
      capabilities():{authorized:false});
    if(req.method==='GET' && !path.startsWith('/api/')) {
      const file=path==='/'?'index.html':path.slice(1);
      if(!assets.has(file)) throw error(404,'Page not found.');
      const data=photos.get(path) ?? await readFile(new URL(file,publicDir));
      const headers = {'Content-Type': types[file.split('.').pop()]};
      if (file.endsWith('.mp4')) {
        headers['Accept-Ranges'] = 'bytes';
        if (req.headers.range) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
          const start = match?.[1] ? Number(match[1]) : Math.max(0, data.length - Number(match?.[2]));
          const end = match?.[1] && match[2] ? Math.min(Number(match[2]), data.length - 1) : data.length - 1;
          if (!match || !(match[1] || match[2]) || start > end || start >= data.length) {
            res.writeHead(416, {...headers, 'Content-Range': 'bytes */' + data.length}); return res.end();
          }
          res.writeHead(206, {...headers, 'Content-Range': 'bytes ' + start + '-' + end + '/' + data.length, 'Content-Length': end - start + 1});
          return res.end(data.subarray(start, end + 1));
        }
      }
      res.writeHead(200, {...headers, 'Content-Length': data.length}); return res.end(data);
    }
    if(req.method!=='POST'||!path.startsWith('/api/')) throw error(404,'Endpoint not found.');
    const origin=req.headers.origin;
    if(!origin || new URL(origin).host!==req.headers.host) throw error(403,'Request origin does not match.');
    if(path==='/api/session'){
      await readBody(req);
      if (!authorized) {
        const ip=String(req.headers['x-real-ip']||req.socket.remoteAddress||'').slice(0,80);
        quota('session:'+ip,100,60000);
        const id=randomBytes(24).toString('hex');
        sessions.set(id,Date.now()+ttl);
        const secure=origin.startsWith('https:')?'; Secure':'';
        res.setHeader('Set-Cookie','maya_pilot='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200'+secure);
      }
      return json(res,200,capabilities());
    }
    if(!authorized) throw error(401,'Your session has expired. Please reconnect.');
    const body=await readBody(req);
    if(path==='/api/logout'){
      sessions.delete(cookie);
      leaveRoom(cookie);
      res.setHeader('Set-Cookie','maya_pilot=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'+(origin.startsWith('https:')?'; Secure':''));
      return json(res,200,{ok:true});
    }
    if (path === '/api/room') {
      const {action} = body;
      if (!['watch','leave','comment','heart'].includes(action)) throw error(400,'Unknown room action.');
      const message = typeof body.text === 'string' ? body.text.trim() : '';
      if (action === 'comment' && (!message || message.length > 180)) throw error(400,'Use 1 to 180 characters for a comment.');
      quota('room:' + cookie, 100, 60000);
      if (action === 'comment') quota('room-comments:' + cookie, 8, 60000);
      return json(res,200,visitRoom(cookie, action, message));
    }
    const {messages,instructions}=context(body);
    if(path==='/api/chat'){
      if(!localModel) throw error(503,'Chat is temporarily unavailable.');
      if(messages.at(-1)?.role!=='user') throw error(400,'Write a message first.');
      quota('chat:'+cookie,40,hour);quota('chat-all',400,hour);
      const result=await upstream(localModel+'/v1/chat/completions',{
        method:'POST',headers:{'Content-Type':'application/json',...(process.env.QWEN_TOKEN?{Authorization:'Bearer '+process.env.QWEN_TOKEN}:{})},
        body:JSON.stringify({model:'maya-qwen',messages:[{role:'system',content:instructions},...messages],max_tokens:160,temperature:0.55})
      },60000);
      const text=(await result.json()).choices?.[0]?.message?.content?.trim();
      if(!text) throw error(502,'No reply arrived. Please try again.');
      return json(res,200,{text});
    }
    if(path==='/api/call'){
      if(!apiKey) throw error(503,'Voice calls are currently unavailable.');
      if(!['live','realtime'].includes(body.provider)||typeof body.sdp!=='string'||!body.sdp.startsWith('v=0')||body.sdp.length>64000) throw error(400,'Invalid call request.');
      quota('call:'+cookie,4,hour);quota('call-all',18,hour);
      const voiceInstructions=instructions+'\nRecent conversation: '+JSON.stringify(messages).slice(-6500);
      const headers={Authorization:'Bearer '+apiKey};
      if(body.provider==='live'){
        const result=await upstream('https://api.openai.com/v1/live/sessions',{
          method:'POST',headers:{...headers,'Content-Type':'application/json'},
          body:JSON.stringify({session:{model:'gpt-live-1.1',instructions:voiceInstructions,audio:{output:{voice:'alloy'}}},transport:{type:'webrtc',sdp:body.sdp}})
        },25000);
        const sdp=(await result.json()).transport?.sdp;
        if(!sdp) throw error(502,'The voice provider could not connect the call.');
        return json(res,201,{sdp});
      }
      const form=new FormData();form.set('sdp',body.sdp);
      form.set('session',JSON.stringify({type:'realtime',model:'gpt-realtime-2.1',instructions:voiceInstructions,audio:{input:{transcription:{model:'gpt-4o-mini-transcribe',language:'en'},turn_detection:{type:'server_vad',interrupt_response:true,create_response:true}},output:{voice:'marin'}}}));
      const result=await upstream('https://api.openai.com/v1/realtime/calls',{method:'POST',headers,body:form},25000);
      return json(res,201,{sdp:await result.text()});
    }
    throw error(404,'Endpoint not found.');
  } catch(e){json(res,e.status||500,{error:e.status?e.message:'Terra could not complete the request.'});}
}).listen(Number(process.env.PORT||8080),'0.0.0.0');

if(process.env.MAYA_QA_ON_BOOT==='1' && localModel){
  import('./pilot-probe.mjs').then(({probe})=>probe(localModel,process.env.QWEN_TOKEN)).catch(()=>console.warn('maya-pilot-probe failed'));
}
