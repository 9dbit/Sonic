import {initial, persist, updateDiary} from './memory.js';
import {characters} from './characters.mjs';
import {startCatalog} from './catalog.js';
import {setupSocial, routeSocial, updateInbox, clearSocial} from './social.js';
import {portrait} from './avatar.js';
import {deviceAvailable, deviceCall} from './device.js';
import {call, voiceLevel} from './call.js';

const $ = id => document.getElementById(id);
const sessions = new Map();
const reports = [];
let character = characters[0];
let config = {};
let configError = '';
let busy = false;
let animateFrame;
const callHistory = [];
let pendingAction = null;

function session(id = character.id) {
  if (!sessions.has(id)) sessions.set(id, initial(id));
  return sessions.get(id);
}

let connecting;
function connect() {
  if (!connecting) {
    connecting = post('/api/session', {}).then(result => {
      config = result;
      configError = '';
    }).catch(err => {
      config = {};
      configError = 'Couldn’t connect to Terra. Please try again.';
      throw err;
    }).finally(() => { connecting = null; render(); });
  }
  return connecting;
}

async function post(path, data, signal, renew = true) {
  const response = await fetch(path, {method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data), signal});
  if (response.status === 401 && renew && ['/api/chat', '/api/call', '/api/room'].includes(path)) {
    await connect();
    return post(path, data, signal, false);
  }
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'The request failed. Please try again.');
  return result;
}

function context(id) {
  const state = session(id);
  return {characterId: id, history: state.history.slice(-16), memory: state.memory};
}

function add(id, role, text, source) {
  const state = session(id);
  if (role === 'user') state.memory = updateDiary(state.memory, text);
  state.history.push({role, text, source});
  state.history = state.history.slice(-120);
  persist(state, id);
}

function render() {
  const state = session();
  const authorized = Boolean(config.authorized);
  $('connection').textContent = authorized ? '' : configError || 'Connecting…';
  $('retry').hidden = !configError;
  if (!config.live && deviceAvailable && config.qwen) state.provider = 'device';
  const messages = $('messages');
  messages.replaceChildren();
  if (!state.history.length) {
    const intro = document.createElement('p');
    intro.className = 'welcome';
    intro.textContent = '“' + character.greeting + '”';
    messages.append(intro);
  }
  for (const message of state.history) {
    const line = document.createElement('div');
    line.className = 'bubble ' + message.role;
    const who = document.createElement('small');
    who.textContent = (message.role === 'user' ? 'You' : character.name) + (message.source === 'voice' ? ' · voice' : '');
    line.append(who, document.createTextNode(message.text));
    messages.append(line);
  }
  messages.scrollTop = messages.scrollHeight;
  $('send').disabled = $('message').disabled = busy || !config.qwen;
  $('phone').disabled = $('video').disabled = busy || !(state.provider === 'device' ? config.qwen && deviceAvailable : config.live);
  $('settings').disabled = busy || !authorized;
  $('voiceHint').textContent = config.live ? 'Calls last up to five minutes. Allow microphone access when you’re ready.' :
    deviceAvailable && config.qwen ? 'Use your device’s voice for turn-by-turn calls.' : authorized ? 'Voice calls are currently unavailable.' : '';
  const select = $('engine');
  select.options[0].disabled = select.options[1].disabled = !config.live;
  select.options[2].disabled = !deviceAvailable || !config.qwen;
}

function openChat(next, index) {
  const changed = next.id !== character.id;
  character = next;
  document.title = 'Chat with ' + next.name + ' · Terra';
  $('backProfile').href = '#profile/' + next.id + '/' + (index + 1);
  $('backProfile').textContent = '‹ ' + next.name + '’s profile';
  $('roomPhoto').src = next.photos[index]; $('roomPhoto').alt = 'Portrait of ' + next.name;
  $('roomName').textContent = next.name;
  $('messageLabel').textContent =  'Message for ' + next.name;
  $('message').placeholder = 'Message ' + next.name + '…';
  $('memoryLabel').textContent = 'Notes for ' + next.name;
  $('phoneLabel').textContent = 'Call ' + next.name;
  if (changed) { $('notice').textContent = ''; $('message').value = ''; }
  render();
  const pending = pendingAction;
  pendingAction = null;
  (async () => {
    if (!config.authorized) await connect();
    if (!pending || pending.id !== next.id || $('conversation').hidden || next.id !== character.id) return;
    if (pending.text) {
      $('message').value = pending.text;
      if (!$('send').disabled) $('composer').requestSubmit();
      else $('notice').textContent = 'Your reply is ready. Chat is currently unavailable.';
    } else if (!$('phone').disabled) begin(pending.type === 'Video' ? 'avatar' : 'voice');
    else $('notice').textContent = busy ? 'Finish the current conversation action first.' : 'Calling is unavailable on this device or provider.';
  })().catch(() => { if (pending?.text && character.id === next.id) $('message').value = pending.text; });
}

if (location.hash.startsWith('#invite=')) history.replaceState(null, '', '#chat/maya/1');
function openAction(person, data) {
  pendingAction = {id:person.id,...data};
  location.hash = 'chat/' + person.id + '/1';
}
setupSocial({
  latest: id => session(id).history.at(-1)?.text || '',
  calls: () => callHistory,
  dial: (person, type) => openAction(person,{type}),
  reply: (person, text) => openAction(person,{text}),
  room: async (action, text) => {
    if (!config.authorized) await connect();
    return post('/api/room',{action,text});
  }
});
startCatalog(openChat, routeSocial);
$('retry').onclick = () => { configError = ''; render(); connect().catch(() => {}); };

$('composer').onsubmit = async event => {
  event.preventDefault();
  const text = $('message').value.trim();
  if (busy || !text || !config.authorized) return;
  const {id, name} = character;
  const previous = structuredClone(session(id));
  busy = true; $('message').value = '';
  add(id, 'user', text, 'chat'); render();
  $('notice').textContent = name + ' is typing…';
  const start = performance.now();
  try {
    const result = await post('/api/chat', context(id));
    add(id, 'assistant', result.text, 'chat');
    reports.push({type:'chat', ms:Math.round(performance.now() - start)});
    if (id === character.id) $('notice').textContent = '';
  } catch (err) {
    sessions.set(id, previous); persist(previous, id);
    if (id === character.id) { $('message').value = text; $('notice').textContent = err.message; }
  } finally {
    busy = false; render(); updateInbox();
    if (id === character.id && !$('conversation').hidden) $('message').focus();
  }
};

function begin(mode) {
  if (busy || !config.authorized) return;
  busy = true; render(); $('notice').textContent = '';
  const {id, name} = character;
  const provider = session(id).provider;
  const dial = provider === 'device' ? deviceCall : call;
  $('callPhoto').src = character.photos[0]; $('callPhoto').alt = 'Portrait of ' + name;
  $('callPhoto').hidden = false; $('callArt').hidden = true;
  $('avatarStyle').hidden = id !== 'maya' || mode !== 'avatar';
  $('avatarStyle').textContent = 'Use animated avatar';
  dial({mode, provider, name, context: context(id), post, finish: (lines, summary) => {
    cancelAnimationFrame(animateFrame);
    for (const line of lines) add(id, line.role, line.text, 'voice');
    reports.push({type:'call', ...summary});
    const seconds = Math.max(0,summary.duration || 0);
    callHistory.unshift({id,type:mode === 'avatar' ? 'Video' : 'Voice',
      outcome:seconds ? Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0') : summary.reason});
    callHistory.length = Math.min(60,callHistory.length);
    if (id === character.id) $('notice').textContent = summary.reason;
    busy = false; render();
  }});
}

let drawAvatar;
$('avatarStyle').onclick = () => {
  const canvas = $('callArt');
  canvas.hidden = !canvas.hidden;
  $('callPhoto').hidden = !canvas.hidden;
  $('avatarStyle').textContent = canvas.hidden ? 'Use animated avatar' : 'Show portrait';
  cancelAnimationFrame(animateFrame);
  if (canvas.hidden) return;
  drawAvatar ||= portrait(canvas);
  let previous = -100;
  function frame(now) {
    if (canvas.hidden || !$('calling').open) return;
    if (now - previous >= 65) {
      const level = voiceLevel() || (session().provider === 'device' && window.speechSynthesis?.speaking ? 0.06 * (1 + Math.sin(now / 80)) : 0);
      drawAvatar(now, level); previous = now;
    }
    animateFrame = requestAnimationFrame(frame);
  }
  animateFrame = requestAnimationFrame(frame);
};
$('phone').onclick = () => begin('voice');
$('video').onclick = () => begin('avatar');
$('settings').onclick = () => {
  if (busy) return;
  const state = session();
  $('engine').value = state.provider; $('remember').checked = state.persist; $('memory').value = state.memory;
  $('options').showModal();
};
$('save').onclick = () => {
  Object.assign(session(), {provider: $('engine').value, persist: $('remember').checked, memory: $('memory').value.trim()});
  persist(session(), character.id);
  $('options').close(); render(); $('notice').textContent = 'Settings saved.';
};
$('clear').onclick = () => {
  if (!confirm('Clear your conversation and notes for ' + character.name + ' on this device?')) return;
  Object.assign(session(), {history: [], memory: ''}); persist(session(), character.id);
  $('options').close(); render();
};
$('export').onclick = () => {
  const blob = new Blob([JSON.stringify({version:1, results:reports}, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = 'terra-session-summary.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('logout').onclick = async () => {
  try {
    if (!confirm('End this session and erase all Terra chats, profile photos, and saved posts on this device?')) return;
    await post('/api/logout', {});
    for (const item of characters) persist({persist: false}, item.id);
    sessions.clear(); clearSocial(); location.hash = 'explore'; location.reload();
  } catch (err) { $('options').close(); $('notice').textContent = err.message; }
};
