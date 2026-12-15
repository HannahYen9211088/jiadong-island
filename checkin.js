'use strict';

// 景點照片打卡：每個景點都要上傳一張照片，才算完成該景點任務。
// 不檢查定位，照片可以當場拍，也可以之後從相簿選；旅程最後也能在「我的旅遊拼圖」一次補齊。
const checkinTotal = 7;

{
const stateKey = 'jiadong-checkins-v1';
const box = byId('checkin');
const text = byId('checkin-text');
const photo = byId('checkin-photo');
const shoot = byId('checkin-shoot');
const fileInput = byId('checkin-file');
const albumInput = byId('album-file');
const status = byId('checkin-status');
let state = {};
let syncing = false;

const isSpot = index => Number.isInteger(index) && index >= 0 && index < checkinTotal;

try {
  const savedState = JSON.parse(localStorage.getItem(stateKey));
  for(const [key, entry] of Object.entries(savedState ?? {})){
    if(isSpot(Number(key)) && Number.isFinite(entry?.at) && !entry.rejected) state[key] = entry;
  }
} catch {}

function saveState(){
  try { localStorage.setItem(stateKey, JSON.stringify(state)); } catch {}
}

const spotName = index => places[index].name;

// 只把待上傳的照片留在這台裝置的 IndexedDB，上傳成功就刪除。
function pending(mode, action){
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('jiadong-checkins', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('pending');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('pending', mode);
      const request = action(transaction.objectStore('pending'));
      transaction.oncomplete = () => { db.close(); resolve(request?.result); };
      transaction.onerror = () => { db.close(); reject(transaction.error); };
    };
  });
}

async function drawScaled(file, longest){
  let source;
  let width;
  let height;
  let url;
  try {
    source = await createImageBitmap(file, {imageOrientation:'from-image'});
    ({width, height} = source);
  } catch {
    url = URL.createObjectURL(file);
    source = new Image();
    source.src = url;
    await source.decode();
    width = source.naturalWidth;
    height = source.naturalHeight;
  }
  const scale = Math.min(1, longest / Math.max(width, height));
  const output = document.createElement('canvas');
  output.width = Math.round(width * scale);
  output.height = Math.round(height * scale);
  output.getContext('2d').drawImage(source, 0, 0, output.width, output.height);
  source.close?.();
  if(url) URL.revokeObjectURL(url);
  return output;
}

function shrinkCanvas(canvasSource, longest){
  const scale = Math.min(1, longest / Math.max(canvasSource.width, canvasSource.height));
  const output = document.createElement('canvas');
  output.width = Math.round(canvasSource.width * scale);
  output.height = Math.round(canvasSource.height * scale);
  output.getContext('2d').drawImage(canvasSource, 0, 0, output.width, output.height);
  return output;
}

const jpeg = (canvasSource, quality) => new Promise((resolve, reject) => {
  canvasSource.toBlob(blob => blob ? resolve(blob) : reject(Error('encode')), 'image/jpeg', quality);
});

function cloudNote(entry){
  if(entry.synced) return '照片已保存到雲端。';
  if(entry.localOnly) return '這個瀏覽器無法暫存照片，這次只留下縮圖紀錄。';
  if(!hooks.accountId()) return '照片先存在這台裝置，登入帳號後會自動上傳。';
  return '照片正在上傳，若網路不穩會稍後再試。';
}

let current;
let afterCheckin = () => {};
let albumHost;
let albumTarget;

function render(){
  if(current === undefined) return;
  const index = current;
  const entry = state[index];
  const name = spotName(index);
  photo.hidden = true;
  if(entry){
    text.textContent = '已上傳「'+name+'」的照片 ✓ '+cloudNote(entry);
    shoot.hidden = true;
    if(entry.thumb){
      Object.assign(photo, {src:entry.thumb, alt:name+'的打卡照片'});
      photo.hidden = false;
    }
    return;
  }
  text.textContent = '上傳一張在「'+name+'」拍的照片，就完成這裡的任務。可以現在拍，也可以之後從相簿選，到最後再到「我的旅遊拼圖」一次補齊。';
  shoot.hidden = false;
}

hooks.checkinDone = index => !!state[index];

// 給拼貼作品用：列出已上傳照片的景點，並取回原尺寸照片（還沒上傳的先用這台裝置暫存的那張）。
hooks.checkinPhotos = () => Object.keys(state).map(Number).filter(isSpot).sort((a, b) => a - b)
  .map(index => ({index, name:spotName(index), thumb:state[index].thumb, path:state[index].path}));

hooks.checkinPhoto = async index => {
  if(!state[index]) return null;
  const item = await pending('readonly', store => store.get(index)).catch(() => null);
  if(item?.blob) return item.blob;
  return state[index].path ? hooks.downloadPhoto(state[index].path) : null;
};

hooks.renderCheckin = (index, onDone) => {
  current = index;
  afterCheckin = onDone;
  status.textContent = '';
  render();
};

shoot.addEventListener('keydown', event => {
  if(event.key === 'Enter' || event.key === ' '){
    event.preventDefault();
    fileInput.click();
  }
});

// 把選好的照片縮小、存進待上傳清單，算是完成該景點的照片任務。
async function addPhoto(file, index, report){
  if(!file || !isSpot(index)) return false;
  if(!file.type.startsWith('image/')){
    report('請選一張照片。');
    return false;
  }
  report('正在整理照片…');
  try {
    const full = await drawScaled(file, 1280);
    const blob = await jpeg(full, .82);
    const thumb = shrinkCanvas(full, 240).toDataURL('image/jpeg', .7);
    state[index] = {at:Date.now(), thumb, synced:false};
    saveState();
    try { await pending('readwrite', store => store.put({blob}, index)); }
    catch { state[index].localOnly = true; saveState(); }
    report('「'+spotName(index)+'」的照片上傳完成！');
    if(index === current){
      render();
      afterCheckin(index);
    }
    hooks.photoAdded(index);
    void syncPending();
    return true;
  } catch {
    report('照片處理失敗，請換一張再試。');
    return false;
  }
}

fileInput.onchange = () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  void addPhoto(file, current, message => { status.textContent = message; });
};

albumInput.onchange = () => {
  const file = albumInput.files[0];
  albumInput.value = '';
  const index = albumTarget;
  albumTarget = undefined;
  const albumStatus = byId('album-status');
  void addPhoto(file, index, message => { albumStatus.textContent = message; })
    .then(() => { if(albumHost) hooks.renderAlbum(albumHost); });
};

async function syncPending(){
  if(syncing || !hooks.accountId()) return;
  syncing = true;
  try {
    const waiting = await pending('readonly', store => store.getAllKeys());
    for(const index of waiting){
      const item = await pending('readonly', store => store.get(index));
      if(!item?.blob){ await pending('readwrite', store => store.delete(index)); continue; }
      const result = await hooks.uploadCheckin(index, item.blob);
      if(!result.ok) break;
      await pending('readwrite', store => store.delete(index));
      state[index] = {...state[index], synced:true, path:result.path};
      saveState();
    }
  } catch {} finally {
    syncing = false;
    render();
    if(albumHost?.isConnected) hooks.renderAlbum(albumHost);
  }
}

async function mergeCloud(){
  const rows = await hooks.loadCheckins();
  for(const row of rows){
    if(!isSpot(row.landmark)) continue;
    const local = state[row.landmark] ?? {};
    state[row.landmark] = {...local, at:local.at ?? Date.parse(row.checked_at), synced:true, path:row.photo_path};
    hooks.photoAdded(row.landmark);
  }
  saveState();
  render();
}

hooks.accountChanged = () => {
  void mergeCloud().catch(() => {}).then(syncPending);
};

window.addEventListener('online', () => { void syncPending(); });

// 打卡相簿：還沒上傳的景點可以在這裡直接補上照片。
hooks.renderAlbum = host => {
  albumHost = host;
  host.replaceChildren();
  for(let index = 0; index < checkinTotal; index++){
    const entry = state[index];
    const card = document.createElement('figure');
    card.className = 'album-card' + (entry ? ' done' : '');
    card.setAttribute('role', 'listitem');
    const frame = document.createElement(entry ? 'div' : 'button');
    frame.className = 'album-photo';
    if(entry?.thumb){
      const image = document.createElement('img');
      Object.assign(image, {src:entry.thumb, alt:spotName(index)+'的打卡照片'});
      frame.append(image);
    }else if(entry?.path){
      frame.textContent = '☁️';
      void hooks.photoUrl(entry.path).then(url => {
        if(!url) return;
        const image = document.createElement('img');
        Object.assign(image, {src:url, alt:spotName(index)+'的打卡照片'});
        frame.replaceChildren(image);
      }).catch(() => {});
    }else{
      frame.type = 'button';
      frame.textContent = '📷';
      frame.setAttribute('aria-label', '上傳「'+spotName(index)+'」的照片');
      frame.onclick = () => {
        albumTarget = index;
        albumInput.click();
      };
    }
    const caption = document.createElement('figcaption');
    caption.textContent = spotName(index) + (entry ? ' ✓' : '');
    card.append(frame, caption);
    host.append(card);
  }
};

box.hidden = false;
}
