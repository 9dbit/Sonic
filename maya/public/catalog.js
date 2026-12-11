import {characters, findCharacter} from './characters.mjs';

const root = document.getElementById('catalog');
const categories = ['Semua', ...new Set(characters.map(character => character.category))];
let activeCategory = 'Semua';
let dispose = () => {};

function path(view, character, index = 0) {
  return '#' + view + '/' + character.id + '/' + (index + 1);
}

function showCatalog() {
  const list = characters.filter(character => activeCategory === 'Semua' || character.category === activeCategory);
  root.className = 'body';
  document.title = 'Katalog karakter · Ruang Temu';
  const filters = categories.map(category => {
    const current = category === activeCategory;
    return '<button type="button" class="pill' + (current ? ' on' : '') +
      '" data-filter="' + category + '" aria-pressed="' + current + '">' + category + '</button>';
  }).join('');
  const cards = list.map(character => `
    <a class="card" href="${path('profil', character)}" aria-label="Buka profil ${character.name}">
      <img src="${character.photos[0]}" alt="Potret ${character.name}" decoding="async">
      <span class="piccount">${character.photos.length} foto</span>
      <div class="cardcopy"><h2>${character.name}</h2><span>${character.role}</span></div>
    </a>`).join('');
  root.innerHTML = `
    <div class="head"><div><div class="eyebrow">Jelajahi</div><h1>Katalog karakter</h1></div><p>${list.length} karakter</p></div>
    <div class="filters" role="group" aria-label="Filter karakter">${filters}</div>
    <div class="grid">${cards}</div>`;
  root.querySelectorAll('[data-filter]').forEach(button => {
    button.onclick = () => {
      activeCategory = button.dataset.filter;
      showCatalog();
      root.querySelector('[data-filter="' + activeCategory + '"]').focus({preventScroll: true});
    };
  });
}

function carousel(character) {
  const slides = character.photos.map((src, index) =>
    '<figure class="scene"><img draggable="false" src="' + src + '" alt="' +
    character.name + ' — ' + character.captions[index] + '"></figure>').join('');
  const thumbs = character.photos.map((src, index) =>
    '<button type="button" class="thumb" aria-label="Foto ' + (index + 1) +
    ' dari ' + character.photos.length + '"><img alt="" src="' + src + '"></button>').join('');
  return `<div class="stage">
    <div class="track" tabindex="0" role="region" aria-label="Carousel foto ${character.name}">${slides}</div>
    <span class="counter" aria-live="polite"></span>
    <button type="button" class="step prev" aria-label="Foto sebelumnya">‹</button>
    <button type="button" class="step next" aria-label="Foto berikutnya">›</button></div>
    <div class="thumbs" role="group" aria-label="Pilih foto">${thumbs}</div>`;
}

function showCharacter(view, character, initial) {
  const album = view === 'galeri';
  root.className = album ? 'body gallery' : 'body';
  document.title = character.name + ' · ' + (album ? 'Galeri' : 'Profil') + ' · Ruang Temu';
  const about = `<div class="identity"><p class="eyebrow">${character.category}</p><h1>${character.name}</h1></div>
    <div class="meta"><span>${character.trait}</span><span>${character.city}</span></div><p class="bio">${character.bio}</p>
    <div class="profileActions"><a class="galleryLink openAlbum">Buka galeri foto →</a>
    <a class="back openChat">Mulai obrolan</a></div>`;
  root.innerHTML = `<div class="navrow"><a class="back backPage"></a><span class="small">${album ? 'Galeri foto' : 'Profil karakter'}</span></div>
    ${album ? '<div class="album-top"><p class="eyebrow">Galeri karakter</p><h1>' + character.name + '</h1></div>' : ''}
    <div class="detail"><div>${carousel(character)}</div><div>${album ? '<p class="shots"></p>' : about}</div></div>`;

  const track = root.querySelector('.track');
  const thumbs = [...root.querySelectorAll('.thumb')];
  const size = thumbs.length;
  const back = root.querySelector('.backPage');
  back.textContent = album ? '‹ Profil ' + character.name : '‹ Katalog';
  let selected = initial;
  let frame = 0;

  function set(index) {
    selected = index;
    root.querySelector('.counter').textContent = (index + 1) + ' / ' + size;
    thumbs.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    back.href = album ? path('profil', character, index) : '#katalog';
    if (album) {
      root.querySelector('.shots').textContent = character.captions[index];
    } else {
      root.querySelector('.openAlbum').href = path('galeri', character, index);
      root.querySelector('.openChat').href = path('chat', character, index);
    }
    const hash = path(view, character, index);
    const route = location.hash.slice(1).split('/');
    if (route[0] === view && route[1] === character.id && location.hash !== hash) {
      history.replaceState(null, '', hash);
    }
  }

  function move(index, animate = true) {
    const next = (index + size) % size;
    const smooth = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({left: track.clientWidth * next, behavior: smooth ? 'smooth' : 'auto'});
    if (!smooth) set(next);
  }

  move(initial, false);
  track.onscroll = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const index = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      set(Math.max(0, Math.min(size - 1, index)));
    });
  };
  root.querySelector('.prev').onclick = () => move(selected - 1);
  root.querySelector('.next').onclick = () => move(selected + 1);
  thumbs.forEach((button, index) => { button.onclick = () => move(index); });
  track.onkeydown = event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    move(selected + (event.key === 'ArrowRight' ? 1 : -1));
  };
  let width = track.clientWidth;
  const observer = new ResizeObserver(() => {
    if (width !== track.clientWidth) {
      width = track.clientWidth;
      move(selected, false);
    }
  });
  observer.observe(track);
  dispose = () => { observer.disconnect(); cancelAnimationFrame(frame); };
}

export function startCatalog(onChat) {
  function render() {
    dispose();
    dispose = () => {};
    const [view, id, position] = location.hash.slice(1).split('/');
    const character = findCharacter(id);
    const count = character?.photos.length || 1;
    const index = Math.max(0, Math.min(count - 1, (Number.parseInt(position, 10) || 1) - 1));
    const chat = Boolean(character && view === 'chat');
    root.hidden = chat;
    document.getElementById('conversation').hidden = !chat;
    if (chat) onChat(character, index);
    else if (character && ['profil', 'galeri'].includes(view)) showCharacter(view, character, index);
    else showCatalog();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);
  render();
}
