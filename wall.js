'use strict';

// 首頁的「可以輸出」標示，以及照片牆：展示大家分享的景點照片與拼貼作品。
// 景點照片要玩家自己勾選才會放上照片牆；拼貼作品沿用儲存時的「分享」勾選。
{
const banner = byId('output-banner');
const bannerTitle = byId('output-banner-title');
const bannerNote = byId('output-banner-note');
const bannerToggle = byId('output-banner-toggle');
const wallDialog = byId('photo-wall');
const content = byId('wall-content');
const wallStatus = byId('wall-status');
const summary = byId('wall-summary');
const shareBoxes = [...document.querySelectorAll('.wall-share-toggle')];
const foldKey = 'jiadong-output-banner-v1';
const spotName = index => places[index]?.name ?? '景點';

// ---------- 首頁標示 ----------
// 收起的是哪個階段就記哪個；集滿七張時會重新大大地跳出來。
function bannerStage(){
  return hooks.checkinPhotos().length >= checkinTotal ? 'done' : 'progress';
}

function updateBanner(){
  const count = hooks.checkinPhotos().length;
  const stage = bannerStage();
  let folded = false;
  try { folded = localStorage.getItem(foldKey) === stage; } catch {}
  banner.classList.toggle('done', stage === 'done');
  banner.classList.toggle('folded', folded);
  bannerTitle.textContent = stage === 'done'
    ? '🎉 七個景點的照片都到齊了！'
    : '📸 景點照片 '+count+'／'+checkinTotal;
  bannerNote.textContent = stage === 'done'
    ? '現在可以把照片排成拼貼作品，列印帶回家，也能放上照片牆和大家一起看。'
    : '每個景點上傳一張照片，集滿七張就能輸出拼貼作品、列印帶回家。';
  bannerToggle.textContent = folded ? '+' : '−';
  bannerToggle.setAttribute('aria-expanded', String(!folded));
  bannerToggle.setAttribute('aria-label', folded ? '展開標示' : '收起標示');
  bannerToggle.title = folded ? '展開標示' : '收起標示';
}

bannerToggle.onclick = () => {
  const folded = banner.classList.contains('folded');
  try {
    if(folded) localStorage.removeItem(foldKey);
    else localStorage.setItem(foldKey, bannerStage());
  } catch {}
  updateBanner();
};
byId('output-banner-collage').onclick = () => hooks.openCollage();
byId('output-banner-wall').onclick = () => openWall();

const photoAdded = hooks.photoAdded;
hooks.photoAdded = index => {
  photoAdded(index);
  updateBanner();
};
updateBanner();

// ---------- 照片牆 ----------
let filter = 'all';
let rows = [];
let loading = false;
let retry;
// 短效網址每次載入都會換，同一張圖沿用 50 分鐘內拿到的網址，瀏覽器就不必重新下載。
const urlCache = new Map();

let again = false;
async function load(quiet){
  // 正在載入時又要求更新（例如剛改了分享設定），等這次載完再載一次。
  if(loading){
    again = true;
    return;
  }
  loading = true;
  clearTimeout(retry);
  if(!quiet) wallStatus.textContent = '正在載入照片牆…';
  const result = await hooks.listWall().catch(() => null);
  loading = false;
  if(again){
    again = false;
    return load(true);
  }
  if(!result){
    if(!rows.length) wallStatus.textContent = '照片牆暫時無法載入，稍後會自動再試。';
    if(wallDialog.open) retry = setTimeout(() => { void load(true); }, 5000);
    return;
  }
  if(result.login){
    rows = [];
    render();
    wallStatus.textContent = '';
    const login = document.createElement('button');
    login.type = 'button';
    login.className = 'btn';
    login.textContent = '登入帳號';
    login.onclick = () => byId('account-open').click();
    const note = document.createElement('p');
    note.className = 'wall-empty';
    note.textContent = '登入帳號後就看得到照片牆。展示用的螢幕也請先登入一個帳號。';
    content.replaceChildren(note, login);
    return;
  }
  const now = Date.now();
  rows = result.rows.map(row => {
    const cached = urlCache.get(row.image_path);
    if(cached && now - cached.at < 50 * 60 * 1000) return {...row, url:cached.url};
    urlCache.set(row.image_path, {url:row.url, at:now});
    return row;
  });
  render();
}

function tile(row){
  const card = document.createElement('figure');
  card.className = 'wall-tile ' + row.kind + (row.mine ? ' mine' : '');
  const who = row.nickname + (row.mine ? '（你）' : '');
  const place = row.kind === 'photo' ? spotName(row.landmark) : '拼貼作品';
  const button = document.createElement('button');
  button.type = 'button';
  const image = document.createElement('img');
  Object.assign(image, {
    src:row.url,
    alt:row.kind === 'photo' ? who+'在「'+place+'」拍的照片' : who+'的茄苳拼貼作品',
    loading:'lazy',
    decoding:'async'
  });
  button.append(image);
  button.setAttribute('aria-label', '看大圖：'+image.alt);
  button.onclick = () => {
    if(wallDialog.classList.contains('exhibit')) return;
    hooks.viewImage({url:row.url, title:who+'・'+place, alt:image.alt, report:text => { wallStatus.textContent = text; }});
  };
  const caption = document.createElement('figcaption');
  caption.textContent = (row.kind === 'photo' ? place : '🖼️ 拼貼作品') + '・' + who;
  card.append(button, caption);
  return card;
}

function grid(list){
  const box = document.createElement('div');
  box.className = 'wall-grid';
  box.setAttribute('role', 'list');
  for(const row of list){
    const item = tile(row);
    item.setAttribute('role', 'listitem');
    box.append(item);
  }
  return box;
}

function empty(text){
  const note = document.createElement('p');
  note.className = 'wall-empty';
  note.textContent = text;
  return note;
}

function render(){
  const photos = rows.filter(row => row.kind === 'photo');
  const collages = rows.filter(row => row.kind === 'collage');
  summary.textContent = '景點照片 '+photos.length+' 張・拼貼作品 '+collages.length+' 件';
  for(const button of document.querySelectorAll('.wall-filters [data-filter]')){
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  }
  wallStatus.textContent = rows.length ? '點一下照片可以看大圖或列印。' : '';
  if(!rows.length){
    content.replaceChildren(empty('照片牆還是空的。勾選「把我的景點照片放上照片牆」，或儲存拼貼作品時勾選分享，就會出現在這裡。'));
    return;
  }
  if(filter === 'collage'){
    content.replaceChildren(collages.length ? grid(collages) : empty('還沒有人分享拼貼作品。'));
    return;
  }
  if(filter === 'spots'){
    const sections = [];
    for(let index = 0; index < checkinTotal; index++){
      const list = photos.filter(row => row.landmark === index);
      const section = document.createElement('section');
      section.className = 'wall-spot';
      const heading = document.createElement('h3');
      heading.textContent = spotName(index) + '・' + list.length + ' 張';
      section.append(heading, list.length ? grid(list) : empty('還沒有人分享這裡的照片。'));
      sections.push(section);
    }
    content.replaceChildren(...sections);
    return;
  }
  content.replaceChildren(grid(rows));
}

for(const button of document.querySelectorAll('.wall-filters [data-filter]')){
  button.onclick = () => {
    filter = button.dataset.filter;
    render();
  };
}

// ---------- 自己的照片要不要放上照片牆 ----------
async function syncShare(){
  const value = await hooks.getWallShare().catch(() => null);
  for(const box of shareBoxes){
    box.checked = !!value;
    box.disabled = value === null;
    box.parentElement.title = value === null ? '登入帳號後才能設定' : '';
  }
}

for(const box of shareBoxes){
  box.onchange = async () => {
    const want = box.checked;
    for(const other of shareBoxes){ other.checked = want; other.disabled = true; }
    const ok = await hooks.setWallShare(want).catch(() => false);
    for(const other of shareBoxes){ other.disabled = false; if(!ok) other.checked = !want; }
    const message = !ok ? '設定沒有存成功，請登入後再試。'
      : want ? '你的景點照片已經放上照片牆了，還在上傳的照片傳好後也會出現。'
      : '已把你的景點照片從照片牆收下來。';
    if(ok && wallDialog.open) await load(true);
    wallStatus.textContent = message;
    byId('album-status').textContent = message;
  };
}

byId('journal-open').addEventListener('click', () => { void syncShare(); });

const accountChanged = hooks.accountChanged;
hooks.accountChanged = () => {
  accountChanged();
  updateBanner();
  void syncShare();
  if(wallDialog.open) void load(true);
};

// ---------- 開關照片牆 ----------
function openWall(){
  keys.clear();
  for(const id of ['journal', 'collage']){
    const other = byId(id);
    if(other.open) other.close();
  }
  if(!wallDialog.open) wallDialog.showModal();
  void syncShare();
  void load(rows.length > 0);
}

byId('wall-open').onclick = openWall;
byId('wall-refresh').onclick = () => { void load(); };

// ---------- 展示模式：全螢幕、慢慢往下捲，捲到底回到最上面並更新內容 ----------
let scrollFrame;
let refreshTimer;
let lastTime;
let position = 0;
let pauseUntil = 0;
let atBottom = false;

function autoScroll(now){
  if(!wallDialog.classList.contains('exhibit')) return;
  const max = wallDialog.scrollHeight - wallDialog.clientHeight;
  if(lastTime !== undefined && now > pauseUntil){
    if(atBottom){
      atBottom = false;
      position = 0;
      wallDialog.scrollTop = 0;
      pauseUntil = now + 5000;
      void load(true);
    }else if(max > 2 && position >= max - 1){
      atBottom = true;
      pauseUntil = now + 5000;
    }else if(max > 2){
      position = Math.min(max, position + (now - lastTime) * .035);
      wallDialog.scrollTop = position;
    }
  }
  lastTime = now;
  scrollFrame = requestAnimationFrame(autoScroll);
}

function setExhibit(on){
  wallDialog.classList.toggle('exhibit', on);
  cancelAnimationFrame(scrollFrame);
  clearInterval(refreshTimer);
  if(on){
    if(!document.fullscreenElement) wallDialog.requestFullscreen?.().catch(() => {});
    position = 0;
    wallDialog.scrollTop = 0;
    lastTime = undefined;
    atBottom = false;
    pauseUntil = performance.now() + 4000;
    scrollFrame = requestAnimationFrame(autoScroll);
    // 照片少到不用捲動時，每分鐘更新一次。
    refreshTimer = setInterval(() => {
      if(wallDialog.scrollHeight - wallDialog.clientHeight <= 2) void load(true);
    }, 60000);
    byId('wall-exit').focus();
  }else if(document.fullscreenElement === wallDialog){
    document.exitFullscreen().catch(() => {});
  }
}

byId('wall-exhibit').onclick = () => setExhibit(true);
byId('wall-exit').onclick = () => setExhibit(false);
document.addEventListener('fullscreenchange', () => {
  if(!document.fullscreenElement && wallDialog.classList.contains('exhibit')) setExhibit(false);
});
wallDialog.addEventListener('close', () => {
  setExhibit(false);
  clearTimeout(retry);
});

// 網址加上 #wall 會直接打開照片牆，方便把展示螢幕設成開機就顯示。
if(location.hash === '#wall') setTimeout(openWall, 600);
}
