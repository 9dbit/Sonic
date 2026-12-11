import {glyph, escapeHTML} from './social-markup.js';
import {characters, findCharacter} from './characters.mjs';
import {openViewer, closeViewer} from './stories.js';

const root = document.querySelector('#social');
const dock = document.querySelector('#dock');
const sheet = document.querySelector('#socialSheet');
const storageKey = 'terra.social.v1';
const defaults = {name: 'Ari', bio: '', photo: '', saved: [], liked: [], posts: [], ownStory: null, reducedMotion: false};
const tabs = [
  ['explore', 'Explore'], ['contact', 'Contact'], ['call', 'Call'], ['inbox', 'Chat'], ['me', 'Profile']
];
const posts = [
  {id:'lanterns', by:'maya', title:'Lanterns after dark', image:'/social/lantern.webp', type:'Photo'},
  {id:'rooftop', by:'nara', title:'Last light on the roof', image:'/social/sunset.webp', type:'Video', video:'/social/rooftop.mp4'},
  {id:'studio', by:'kira', title:'The studio, slowly', image:'/photos/kira-03.webp', type:'Photo'},
  {id:'run', by:'alina', title:'After the morning run', image:'/photos/alina-02.webp', type:'Photo'}
];

const companions = ['maya','nara','alina','kira'].map(findCharacter);
const socialArt = '/social/';
let state = {...defaults};
try {
  const data = JSON.parse(localStorage.getItem(storageKey));
  if (data && typeof data === 'object') {
    for (const key of Object.keys(defaults)) {
      if (Array.isArray(defaults[key]) ? Array.isArray(data[key]) : typeof data[key] === typeof defaults[key]) {
        state[key] = data[key];
      }
    }
  }
} catch {}
let page = 'explore', filter = 'All', callFilter = 'All', query = '', profileFilter = 'Posts';
let engine;
let viewerOrigin = '#explore';

const button = (action, label, inner, cls = '') =>
  '<button type="button" class="' + cls + '" data-action="' + action + '" aria-label="' + escapeHTML(label) + '">' + inner + '</button>';
const portrait = person => '<img class="face" src="' + person.photos[0] + '" alt="">';
const safePhoto = value => typeof value === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value);
const profilePhoto = () => safePhoto(state.photo) ? state.photo : socialArt + 'avatar.webp';
const myStory = () => state.ownStory && state.ownStory.until > Date.now() && safePhoto(state.ownStory.photo) ? state.ownStory : null;
const heading = title => '<h1>' + title + '</h1>';
const row = (person, href, detail, end = glyph('Go')) =>
  '<a class="person-row" href="' + href + '">' + portrait(person) + '<span class="row-body"><b>' + person.name +
  '</b><small>' + escapeHTML(detail) + '</small></span>' + end + '</a>';
const empty = text => '<p class="empty">' + escapeHTML(text) + '</p>';
const chips = (items, selected, action) => '<div class="chips" role="group">' + items.map(item =>
  '<button type="button" data-action="' + action + ':' + item + '" aria-pressed="' + (selected === item) + '">' + item + '</button>').join('') + '</div>';
const feedback = text => {
  const el = document.getElementById('socialStatus');
  el.textContent = text;
  clearTimeout(feedback.timer);
  feedback.timer = setTimeout(() => { el.textContent = ''; }, 2500);
};
function save(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    state = next;
    updateAccount();
    return true;
  } catch {
    feedback('Could not save on this device. Check browser storage.');
    return false;
  }
}
function updateAccount() {
  document.querySelector('#accountPic').src = profilePhoto();
  document.documentElement.classList.toggle('still', Boolean(state.reducedMotion));
}
function storyLinks() {
  const own = myStory();
  const self = button(own ? 'own' : 'new-story', own ? 'Open your story' : 'Add a story on this device',
    '<span class="ring self"><img src="' + profilePhoto() + '" alt="">' + (own ? '' : '<b>+</b>') + '</span><span>Your story</span>', 'story-link');
  return '<div class="story-strip">' + self + companions.map(c => {
    const live = c.id === 'nara';
    return '<a class="story-link" href="#' + (live ? 'live/' : 'story/') + c.id + '"><span class="ring">' +
      portrait(c) + (live ? '<b class="live-tag">LIVE</b>' : '') + '</span><span>' + c.name + '</span></a>';
  }).join('') + '</div>';
}
function mediaTile(post) {
  const person = findCharacter(post.by);
  const label = post.type === 'Video' ? 'Video' : 'Photo';
  const isLiked = state.liked.includes(post.id), isSaved = state.saved.includes(post.id);
  return '<article class="feed-post"><div class="feed-image"><img src="' + post.image + '" alt="' + post.title + '" decoding="async">' +
    '<div class="post-top"><a href="#profile/' + person.id + '/1">' + portrait(person) + '<span><b>' + person.name + '</b><small>' + person.city +
    '</small></span></a><span class="media-type">' + glyph(label) + label + '</span></div>' +
    '<div class="post-bottom"><h3>' + post.title + '</h3>' + button('media:' + post.id,'Open ' + post.title,glyph(post.video ? 'Play' : 'Arrow'),'round') + '</div></div>' +
    '<div class="post-actions"><button type="button" data-action="like:' + post.id + '" aria-label="Like ' + post.title + '" aria-pressed="' + isLiked + '">' + glyph('Heart') +
    '</button><a href="#chat/' + person.id + '/1" aria-label="Chat with ' + person.name + '">' + glyph('Chat') + '</a>' +
    '<button type="button" data-action="save:' + post.id + '" aria-label="Save ' + post.title + '" aria-pressed="' + isSaved + '">' + glyph('Bookmark') + '</button></div></article>';
}
function explore() {
  const selected = posts.filter(p => filter === 'All' || filter === p.type + 's');
  const aside = '<aside class="explore-aside"><h2>Companions</h2>' +
    companions.map(c => row(c, '#profile/' + c.id + '/1', c.role)).join('') +
    '<a class="discover-link" href="#discover">Browse the catalog ' + glyph('Go') + '</a>' +
    '<a class="room-card" href="#live/nara"><img src="/social/sunset.webp" alt=""><span class="live-tag">LIVE</span><strong>Rooftop hour</strong><small>Join the room</small></a></aside>';
  return '<div class="explore-layout"><div>' + heading('Explore') + storyLinks() +
    '<div class="section-head"><h2>For you</h2>' + chips(['All','Photos','Videos'],filter,'filter') +
    '</div>' + selected.map(mediaTile).join('') + '</div>' + aside + '</div>';
}
function searchBox(label) {
  return '<label class="search-box">' + glyph('Search') + '<input type="search" id="socialSearch" maxlength="80" aria-label="' + label +
    '" placeholder="' + label + '" value="' + escapeHTML(query) + '"></label>';
}
function results() {
  const rows = companions.filter(c => [c.name,c.role,c.city, ...(page === 'inbox' ? [engine.latest(c.id)] : [])]
    .join(' ').toLowerCase().includes(query.toLowerCase()));
  return rows.map(c => page === 'contact' ? row(c, '#profile/' + c.id + '/1', c.role + ' · ' + c.city) :
    row(c, '#chat/' + c.id + '/1', engine.latest(c.id) || 'Start a conversation')).join('') || empty('No matches.');
}
function contacts() {
  return heading('Contact') + searchBox('Find a contact') + '<a class="favorite-card" href="#profile/maya/1"><img src="/social/lantern.webp" alt="">' +
    '<span><small>Featured companion</small><strong>Maya</strong>Storyteller in Bandung</span>' + glyph('Go') + '</a>' +
    '<div class="section-head"><h2>All contacts</h2><a href="#discover">Catalog</a></div><div id="people">' + results() + '</div>';
}
function chats() {
  return heading('Chat') + searchBox('Search conversations') + '<h2 class="section-title">Pinned</h2><div class="pin-grid">' +
    posts.slice(0,2).map(p => '<a href="#chat/' + p.by + '/1"><img src="' + p.image + '" alt=""><b>' + findCharacter(p.by).name + '</b></a>').join('') +
    '</div><h2 class="section-title">Messages</h2><div id="people">' + results() + '</div>';
}
function calls() {
  const list = engine.calls().filter(c => callFilter === 'All' || callFilter === c.type);
  const tiles = ['Video','Voice'].map(type => button('pick:' + type, type + ' call',
    '<img src="/social/' + type.toLowerCase() + '.webp" alt=""><b>' + type + ' call</b><small>' +
    (type === 'Video' ? 'Companion avatar' : 'Audio conversation') + '</small>', 'call-tile')).join('');
  return heading('Call') + '<div class="call-grid">' + tiles + '</div><div class="section-head"><h2>Recent calls</h2>' +
    chips(['All','Video','Voice'],callFilter,'call-filter') + '</div>' + (list.map(c => {
      const p = findCharacter(c.id);
      return button('dial:' + c.type + ':' + p.id, 'Call ' + p.name, portrait(p) + '<span class="row-body"><b>' + p.name +
        '</b><small>' + c.type + ' · ' + escapeHTML(c.outcome) + '</small></span>' + glyph(c.type === 'Video' ? 'Video' : 'Call'), 'person-row');
    }).join('') || empty('Your calls from this session will appear here.'));
}
function profile() {
  const savedPosts = posts.filter(p => state.saved.includes(p.id));
  const grid = profileFilter === 'Saved' ?
    savedPosts.map(p => button('media:' + p.id,p.title,'<img src="' + p.image + '" alt="">')) :
    state.posts.map((p, i) => safePhoto(p.photo) ? button('mine:' + i,p.caption || 'Open photo','<img src="' + p.photo + '" alt="">') : '');
  return '<div class="section-head">' + heading('Profile') + button('more','Profile menu',glyph('Menu'),'round') + '</div>' +
    '<div class="profile-cover"><img src="/social/banner.webp" alt="Sunset over the city"></div><div class="profile-intro"><img src="' + profilePhoto() +
    '" alt="Your profile picture">' + button('edit','Edit profile','Edit profile','minor') + '</div><h2 class="my-name">' + escapeHTML(state.name) +
    '</h2><p class="profile-bio">' + escapeHTML(state.bio) + '</p><div class="quick-links">' + ['Wallet','Settings','More'].map((k, i) =>
    button(k.toLowerCase(),k,glyph(['Wallet','Gear','More'][i]) + k)).join('') + '</div><div class="section-head">' +
    chips(['Posts','Saved'],profileFilter,'profile-filter') + button('new-post','Add photo',glyph('Plus') + ' Photo','minor') + '</div>' +
    (grid.length ? '<div class="photo-grid">' + grid.join('') + '</div>' : empty(profileFilter === 'Saved' ? 'Save a post in Explore to find it here.' : 'Add your first photo to your profile on this device.'));
}
function render() {
  root.innerHTML = ({explore, contact:contacts, call:calls, inbox:chats, me:profile})[page]();
}
function showSheet(title, content) {
  sheet.innerHTML = '<div class="section-head"><h2 id="sheetTitle">' + escapeHTML(title) + '</h2>' + button('close','Close',glyph('Close'),'round') + '</div>' + content;
  if (!sheet.open) sheet.showModal();
}
function media(p) {
  showSheet(p.title, p.video ? '<video class="full-media" playsinline controls autoplay muted src="' + p.video + '" poster="' + p.image + '"></video>' :
    '<img class="full-media" src="' + p.image + '" alt="' + escapeHTML(p.title) + '">');
}
function chooseCall(type) {
  showSheet(type + ' call', companions.map(c => button('dial:' + type + ':' + c.id,'Call ' + c.name,portrait(c) +
    '<span class="row-body"><b>' + c.name + '</b><small>' + c.role + '</small></span>' + glyph(type === 'Video' ? 'Video' : 'Call'),'person-row')).join(''));
}
function fileForm(kind) {
  if (kind === 'edit') return showSheet('Edit profile','<form data-form="edit"><label>Display name<input name="name" maxlength="32" value="' + escapeHTML(state.name) +
    '" required></label><label>Bio<textarea name="bio" maxlength="120">' + escapeHTML(state.bio) +
    '</textarea></label><label>Profile picture<input type="file" name="photo" accept="image/*"></label><p class="fine">Saved on this device.</p><button class="wide">Save changes</button><p role="status"></p></form>');
  showSheet(kind === 'new-story' ? 'Your story' : 'Add photo','<form data-form="' + kind + '"><label>Photo<input name="photo" type="file" accept="image/*" required></label>' +
    '<label>Caption<input name="caption" maxlength="120"></label><p class="fine">' + (kind === 'new-story' ? 'Visible on this device for 24 hours.' : 'Saved to your profile on this device.') +
    '</p><button class="wide">Save photo</button><p role="status"></p></form>');
}
async function readPhoto(file, maxSize) {
  if (!file.type.startsWith('image/') || file.size > 12 * 1024 * 1024) throw Error('Choose an image under 12 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(img.width * scale)); canvas.height = Math.max(1,Math.round(img.height * scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.78);
  } finally { URL.revokeObjectURL(url); }
}
sheet.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target, kind = form.dataset.form;
  const submit = form.querySelector('button');
  submit.disabled = true;
  try {
    const values = new FormData(form), file = values.get('photo');
    const photo = file?.size ? await readPhoto(file, kind === 'edit' ? 256 : 720) : '';
    if (!form.isConnected || !sheet.open) return;
    let next;
    if (kind === 'edit') {
      const name = values.get('name').trim();
      if (!name) throw Error('Enter a display name.');
      next = {...state,name,bio:values.get('bio').trim(),photo:photo || state.photo};
    } else {
      if (!photo) throw Error('Choose a photo first.');
      const item = {photo,caption:values.get('caption').trim()};
      if (kind === 'new-story') next = {...state,ownStory:{...item,until:Date.now()+86400000}};
      else {
        if (state.posts.length >= 12) throw Error('Remove a photo before adding another.');
        next = {...state,posts:[item,...state.posts]};
      }
    }
    if (!save(next)) throw Error('Storage is full or unavailable.');
    if (kind === 'new-post') profileFilter = 'Posts';
    sheet.close(); render(); feedback('Saved on this device');
  } catch (err) { form.querySelector('[role=status]').textContent = err.message || 'Could not open this image.'; }
  finally { submit.disabled = false; }
});
function perform(action, target) {
  const [key, value, id] = action.split(':');
  switch (key) {
    case 'close': sheet.close(); break;
    case 'filter': filter = value; render(); break;
    case 'call-filter': callFilter = value; render(); break;
    case 'profile-filter': profileFilter = value; render(); break;
    case 'edit': case 'new-post': case 'new-story': fileForm(key); break;
    case 'own': openOverlay('#story/me'); break;
    case 'media': media(posts.find(p => p.id === value)); break;
    case 'mine': {
      const p = state.posts[Number(value)];
      showSheet(p.caption || 'Your photo','<img class="full-media" src="' + p.photo + '" alt="Your photo">' + button('remove:'+value,'Remove photo','Remove from profile','minor')); break;
    }
    case 'remove':
      if (confirm('Remove this photo from your profile?') && save({...state,posts:state.posts.filter((_,i) => i !== Number(value))})) { sheet.close(); render(); }
      break;
    case 'like': case 'save': {
      const field = key === 'like' ? 'liked' : 'saved', set = new Set(state[field]);
      if (set.has(value)) set.delete(value); else set.add(value);
      if (save({...state,[field]:[...set]})) target.setAttribute('aria-pressed',String(set.has(value)));
      break;
    }
    case 'pick': chooseCall(value); break;
    case 'dial': sheet.close(); engine.dial(findCharacter(id),value); break;
    case 'wallet': showSheet('Wallet','<p class="muted">Available credits</p><strong class="balance">—</strong><p>Wallet service is not connected.</p>'); break;
    case 'settings': showSheet('Settings','<label class="setting-row">Reduce story motion<input type="checkbox" id="reduceMotion"' + (state.reducedMotion ? ' checked' : '') +
      '></label><div class="setting-row">Language <b>English</b></div><p class="fine">Manage chat history and companion notes in conversation settings.</p>'); break;
    case 'more': showSheet('Profile menu',button('saved-page','Saved posts','Saved posts '+glyph('Bookmark'),'setting-row') +
      button('settings','Settings','Settings '+glyph('Gear'),'setting-row') + button('wallet','Wallet','Wallet '+glyph('Wallet'),'setting-row')); break;
    case 'saved-page': sheet.close(); profileFilter='Saved'; render(); break;
  }
}
function openOverlay(hash) {
  viewerOrigin = location.hash || '#explore';
  history.pushState({terraOverlay:true},'',hash);
  window.dispatchEvent(new Event('hashchange'));
}
export function setupSocial(api) {
  engine = api;
  updateAccount();
  for (const element of [root,sheet]) element.addEventListener('click',e => {
    const btn = e.target.closest('[data-action]'); if (btn) perform(btn.dataset.action, btn);
  });
  root.addEventListener('input',e => {
    if (e.target.id !== 'socialSearch') return;
    query = e.target.value; root.querySelector('#people').innerHTML = results();
  });
  sheet.addEventListener('change',e => {
    if (e.target.id === 'reduceMotion' && !save({...state,reducedMotion:e.target.checked})) e.target.checked = state.reducedMotion;
  });
  sheet.addEventListener('close',() => { if (!sheet.open) sheet.replaceChildren(); });
  sheet.addEventListener('click',e => { if (e.target === sheet) sheet.close(); });
  document.addEventListener('click',e => {
    const link = e.target.closest('a[href^="#story/"],a[href^="#live/"]');
    if (link && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault(); openOverlay(link.hash);
    }
  });
}
export function routeSocial(view, id) {
  if (sheet.open) sheet.close();
  closeViewer();
  const isViewer = ['story','live'].includes(view) && (id === 'me' ? Boolean(myStory()) && view === 'story' : view === 'live' ? id === 'nara' : Boolean(findCharacter(id)));
  const tab = tabs.find(([k]) => k === view)?.[0];
  const current = tab || (isViewer || !view ? 'explore' : ['profile','gallery','discover'].includes(view) ? 'contact' : view === 'chat' ? 'inbox' : 'explore');
  dock.innerHTML = tabs.map(([key,label]) => '<a href="#' + key + '"' + (key === current ? ' aria-current="page"' : '') + '>' + glyph(label) + '<span>' + label + '</span></a>').join('');
  const social = Boolean(tab || isViewer || !view || ['story','live'].includes(view));
  root.hidden = !social;
  if (!social) return false;
  if (current !== page) query = '';
  page = current;
  document.title = tabs.find(([key]) => key === page)[1] + ' · Terra';
  render();
  if (isViewer) openViewer({
    person:findCharacter(id), own:id === 'me' ? {...myStory(),name:state.name,avatar:profilePhoto()} : null,
    live:view === 'live', reduced:state.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches,
    room:engine.room, reply:engine.reply,
    exit:() => {
      if (history.state?.terraOverlay) history.back();
      else location.replace(viewerOrigin);
    }
  });
  return true;
}
export function updateInbox() {
  if (page === 'inbox' && !root.hidden) root.querySelector('#people').innerHTML = results();
}
export function clearSocial() {
  try { localStorage.removeItem(storageKey); } catch {}
  state = {...defaults}; updateAccount();
}
