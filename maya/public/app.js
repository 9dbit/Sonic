import {initial, persist, updateDiary} from './memory.js';
import {characters} from './characters.mjs';
import {startCatalog} from './catalog.js';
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

function session(id = character.id) {
  if (!sessions.has(id)) sessions.set(id, initial(id));
  return sessions.get(id);
}

async function post(path, data, signal) {
  const response = await fetch(path, {method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data), signal});
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && path !== '/api/login') {
      config = {authorized: false};
      $('entryText').textContent = result.error;
      render();
    }
    throw Error(result.error || 'Permintaan gagal.');
  }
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
  $('room').hidden = $('settings').hidden = !authorized;
  $('access').hidden = authorized;
  if (!authorized) {
    if (configError) $('entryText').textContent = configError;
    return;
  }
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
    who.textContent = (message.role === 'user' ? 'Kamu' : character.name) + (message.source === 'voice' ? ' · panggilan' : '');
    line.append(who, document.createTextNode(message.text));
    messages.append(line);
  }
  messages.scrollTop = messages.scrollHeight;
  $('send').disabled = $('message').disabled = busy || !config.qwen;
  $('phone').disabled = $('video').disabled = busy || !(state.provider === 'device' ? config.qwen && deviceAvailable : config.live);
  $('settings').disabled = busy;
  $('voiceHint').textContent = config.live ? 'Panggilan maksimal lima menit. Mikrofon aktif setelah kamu memberi izin.' :
    deviceAvailable && config.qwen ? 'Qwen tersedia dengan suara perangkat.' : 'Model suara belum terhubung.';
  const select = $('engine');
  select.options[0].disabled = select.options[1].disabled = !config.live;
  select.options[2].disabled = !deviceAvailable || !config.qwen;
}

function openChat(next, index) {
  const changed = next.id !== character.id;
  character = next;
  document.title = 'Obrolan ' + next.name + ' · Ruang Temu';
  $('backProfile').href = '#profil/' + next.id + '/' + (index + 1);
  $('backProfile').textContent = '‹ Profil ' + next.name;
  $('roomPhoto').src = next.photos[index]; $('roomPhoto').alt = 'Potret ' + next.name;
  $('roomName').textContent = next.name;
  $('messageLabel').textContent = 'Pesan untuk ' + next.name;
  $('message').placeholder = 'Tulis ke ' + next.name + '…';
  $('memoryLabel').textContent = 'Catatan untuk ' + next.name;
  $('phone').textContent = 'Telepon ' + next.name;
  if (changed) { $('notice').textContent = ''; $('message').value = ''; }
  render();
}

async function boot() {
  const response = await fetch('/api/config');
  if (!response.ok) throw Error('Konfigurasi tidak tersedia.');
  config = await response.json();
  configError = '';
  render();
}

const invite = new URLSearchParams(location.hash.slice(1)).get('invite');
if (invite) {
  $('invite').value = invite;
  history.replaceState(null, '', location.pathname + location.search + '#chat/maya/1');
}
startCatalog(openChat);
boot().catch(() => { configError = 'Server belum dapat dijangkau. Muat ulang halaman.'; render(); });
$('entry').onsubmit = async event => {
  event.preventDefault();
  try {
    await post('/api/login', {code: $('invite').value});
    $('invite').value = $('entryText').textContent = '';
    await boot();
  } catch (err) { $('entryText').textContent = err.message; }
};

$('composer').onsubmit = async event => {
  event.preventDefault();
  const text = $('message').value.trim();
  if (busy || !text || !config.authorized) return;
  const {id, name} = character;
  const previous = structuredClone(session(id));
  busy = true; $('message').value = '';
  add(id, 'user', text, 'chat'); render();
  $('notice').textContent = name + ' sedang menjawab…';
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
    busy = false; render();
    if (id === character.id && !$('conversation').hidden) $('message').focus();
  }
};

function begin(mode) {
  if (busy || !config.authorized) return;
  busy = true; render(); $('notice').textContent = '';
  const {id, name} = character;
  const provider = session(id).provider;
  const dial = provider === 'device' ? deviceCall : call;
  $('callPhoto').src = character.photos[0]; $('callPhoto').alt = 'Potret ' + name;
  $('callPhoto').hidden = false; $('callArt').hidden = true;
  $('avatarStyle').hidden = id !== 'maya' || mode !== 'avatar';
  $('avatarStyle').textContent = 'Gunakan avatar 2D';
  dial({mode, provider, name, context: context(id), post, finish: (lines, summary) => {
    cancelAnimationFrame(animateFrame);
    for (const line of lines) add(id, line.role, line.text, 'voice');
    reports.push({type:'call', ...summary});
    if (id === character.id) $('notice').textContent = summary.reason;
    busy = false; render();
  }});
}

let drawAvatar;
$('avatarStyle').onclick = () => {
  const canvas = $('callArt');
  canvas.hidden = !canvas.hidden;
  $('callPhoto').hidden = !canvas.hidden;
  $('avatarStyle').textContent = canvas.hidden ? 'Gunakan avatar 2D' : 'Tampilkan potret';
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
$('phone').onclick = () => begin('suara');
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
  $('options').close(); render(); $('notice').textContent = 'Pengaturan disimpan.';
};
$('clear').onclick = () => {
  if (!confirm('Hapus semua obrolan dan catatan ' + character.name + ' di perangkat ini?')) return;
  Object.assign(session(), {history: [], memory: ''}); persist(session(), character.id);
  $('options').close(); render();
};
$('export').onclick = () => {
  const blob = new Blob([JSON.stringify({version:1, results:reports}, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = 'maya-ringkasan-uji.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('logout').onclick = async () => {
  try {
    await post('/api/logout', {});
    for (const item of characters) persist({persist: false}, item.id);
    sessions.clear(); location.reload();
  } catch (err) { $('options').close(); $('notice').textContent = err.message; }
};
