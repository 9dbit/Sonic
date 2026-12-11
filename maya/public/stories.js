import {glyph, escapeHTML} from './social-markup.js';

const dialog = document.querySelector('#viewer');
let cleanup;
export function closeViewer() {
  if (cleanup) cleanup();
  cleanup = null;
  if (dialog.open) dialog.close();
  dialog.replaceChildren();
}
const control = (id, label, icon) => '<button type="button" class="round" id="' + id + '" aria-label="' + label + '">' + glyph(icon) + '</button>';

export function openViewer({person, own, live, reduced, room, exit, reply}) {
  const name = own?.name || person.name;
  const shots = own ? [{src:own.photo, caption:own.caption || 'Your story'}] :
    person.photos.map((src,i) => ({src,caption:person.captions[i]}));
  if (person?.id === 'maya') shots[0] = {src:'/social/lantern.webp',caption:'Lantern walk.'};
  const form = '<form id="storyForm"><input aria-label="' + (live ? 'Room comment' : 'Private reply') +
    '" placeholder="' + (live ? 'Comment in the room…' : 'Reply privately…') + '" maxlength="180" required>' +
    '<button class="round" aria-label="Send">' + glyph('Send') + '</button></form>';
  dialog.innerHTML = '<div class="story-frame">' +
    (live ? '<video id="scene" playsinline muted loop autoplay preload="metadata" src="/social/rooftop.mp4" poster="/social/sunset.webp"></video>' : '<img id="scene" alt="">') +
    '<header class="story-head">' + (live ? '' : '<div class="segments">' + shots.map(() => '<progress max="8500" value="0"></progress>').join('') + '</div>') +
    '<div class="viewer-info"><img class="face" src="' + (own?.avatar || person.photos[0]) + '" alt=""><b>' + escapeHTML(name) +
    '</b>' + (live ? '<span class="live-tag">LIVE</span><span id="viewers" class="viewer-count"></span>' : '') +
    control('storyPause','Pause','Pause') + control('storyClose','Close viewer','Close') + '</div></header>' +
    '<div class="story-foot"><small>' + (live ? 'Live watch room · Looping film' : 'Story') + '</small><h2 id="storyTitle"></h2>' +
    (live ? '<div id="roomComments" aria-label="Room comments"></div>' : '') +
    '<div class="story-reply">' + (own ? '' : form) + (live ? '<button type="button" id="roomHeart" class="round" aria-label="Send a heart">' + glyph('Heart') + '<span></span></button>' : '') +
    '</div><p role="status" id="viewerStatus"></p></div></div>';
  const get = sel => dialog.querySelector(sel);
  const scene = get('#scene'), title = get('#storyTitle'), pauseButton = get('#storyPause');
  const status = get('#viewerStatus'), input = get('input');
  const bars = [...dialog.querySelectorAll('progress')];
  const events = new AbortController();
  const on = (el,name,fn) => el?.addEventListener(name,fn,{signal:events.signal});
  let disposed = false, paused = reduced, held = false, index = 0, elapsed = 0, last = 0, frame = 0;
  let poll = 0, fetching = false, entered = false, synced = false;
  let requestId = 0, displayed = 0;
  function playState() {
    pauseButton.innerHTML = glyph(paused ? 'Play' : 'Pause');
    pauseButton.setAttribute('aria-label',paused ? 'Resume' : 'Pause');
    if (live) {
      if (paused) scene.pause();
      else scene.play().catch(() => {
        if (!disposed && scene.paused) { paused = true; playState(); }
      });
    }
  }
  function showShot() {
    scene.src = shots[index].src; scene.alt = shots[index].caption; title.textContent = shots[index].caption;
    bars.forEach((bar,i) => { bar.value = i < index ? 8500 : 0; });
    elapsed = last = 0;
  }
  function step(delta) {
    if (index + delta >= shots.length) return exit();
    index = Math.max(0,index + delta); showShot();
  }
  function tick(now) {
    if (disposed) return;
    if (last && !paused && !held && !document.hidden && document.activeElement !== input) elapsed += Math.min(150,now-last);
    bars[index].value = elapsed;
    if (elapsed >= 8500) step(1);
    last = now; frame = requestAnimationFrame(tick);
  }
  async function refresh(action='watch',text) {
    const sequence = ++requestId;
    const data = await room(action,text);
    if (disposed) {
      if (!entered && action === 'watch' && !dialog.open) room('leave').catch(() => {});
      return;
    }
    entered = true;
    if (sequence < displayed) return;
    displayed = sequence;
    get('#viewers').textContent = data.viewers + (data.viewers === 1 ? ' viewer' : ' viewers');
    get('#roomHeart span').textContent = data.hearts || '';
    get('#roomComments').innerHTML = data.comments.slice(-3).map(c => '<p><b>' + escapeHTML(c.name) + '</b> ' + escapeHTML(c.text) + '</p>').join('');
    if (!synced && scene.duration && !paused) { scene.currentTime = (data.elapsedMs / 1000) % scene.duration; synced = true; }
  }
  async function watch() {
    if (fetching || disposed || document.hidden) return;
    fetching = true;
    try { await refresh(); if (!disposed && status.dataset.connection) { status.textContent=''; delete status.dataset.connection; } }
    catch { if (!disposed) { status.textContent = 'Reconnecting to the room…'; status.dataset.connection='1'; } }
    finally { fetching = false; }
  }
  on(dialog,'cancel',e => { e.preventDefault(); exit(); });
  on(get('#storyClose'),'click',exit);
  on(pauseButton,'click',() => { paused=!paused; playState(); });
  on(get('#storyForm'),'submit',async e => {
    e.preventDefault(); const text=input.value.trim(); if (!text) return;
    if (!live) { reply(person,text); return; }
    if (input.disabled) return;
    input.disabled=true;
    try { await refresh('comment',text); if (!disposed) { input.value=''; status.textContent=''; } }
    catch (err) { if (!disposed) status.textContent=err.message; }
    finally { if (!disposed) input.disabled=false; }
  });
  on(get('#roomHeart'),'click',async () => {
    const b = get('#roomHeart'); b.disabled=true;
    try { await refresh('heart'); } catch (err) { if (!disposed) status.textContent=err.message; }
    finally { if (!disposed) b.disabled=false; }
  });
  if (!live) {
    let startX=0,startY=0,startTime=0;
    on(scene,'pointerdown',e => { held=true;startX=e.clientX;startY=e.clientY;startTime=performance.now();scene.setPointerCapture(e.pointerId); });
    on(scene,'pointerup',e => {
      if (!held) return; held=false;
      const dx=e.clientX-startX,dy=e.clientY-startY;
      if (dy > 64 && dy > Math.abs(dx)) exit();
      else if (Math.abs(dx)>40) step(dx<0 ? 1 : -1);
      else if (performance.now()-startTime<330) step(e.clientX > scene.getBoundingClientRect().left + scene.clientWidth/2 ? 1 : -1);
    });
    on(scene,'pointercancel',() => { held=false; });
    on(dialog,'keydown',e => {
      if (e.target.matches('input,textarea')) return;
      if (e.key==='ArrowRight' || e.key==='ArrowLeft') { e.preventDefault(); step(e.key==='ArrowRight' ? 1 : -1); }
    });
    showShot(); frame=requestAnimationFrame(tick);
  } else {
    title.textContent='Rooftop hour.';
    watch(); poll=setInterval(watch,5000); on(document,'visibilitychange',watch);
  }
  dialog.showModal(); playState();
  cleanup = () => {
    disposed=true; events.abort(); cancelAnimationFrame(frame); clearInterval(poll);
    if (live) { scene.pause(); if (entered) room('leave').catch(() => {}); }
  };
}
