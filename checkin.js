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
const retry = byId('checkin-retry');
const albumRetry = byId('album-retry');
const albumStatus = byId('album-status');
const isSpot = index => Number.isInteger(index) && index >= 0 && index < checkinTotal;
const spotName = index => places[index].name;
let state = {};
let session;
let current;
let afterCheckin = () => {};
let albumHost;
let albumTarget;

function saveState(){
  if(!session) return;
  try { localStorage.setItem(session.key, JSON.stringify(state)); } catch {}
}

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

function preview(image,entry,index){
  image.alt = spotName(index)+'的打卡照片';
  image.removeAttribute('src');
  image.hidden = true;
  if(!entry) return;
  if(entry.thumb){
    image.src = entry.thumb;
    image.hidden = false;
  }else{
    void hooks.photoUrl(entry.path).then(url => {
      if(!url || state[index]!==entry || (image===photo && current!==index)) return;
      image.src = url;
      image.hidden = false;
    }).catch(() => {});
  }
}

function render(){
  if(current===undefined) return;
  const entry = state[current];
  const name = spotName(current);
  byId('checkin-action').textContent = entry ? '📷 更換照片' : '📷 上傳這裡的照片';
  retry.hidden = !entry?.failed;
  preview(photo,entry,current);
  if(!entry){
    text.textContent = '上傳一張在「'+name+'」拍的照片，就完成這裡的任務。也可以之後從「我的旅遊拼圖」補上。';
  }else{
    const note = entry.synced ? '已保存到雲端。' : entry.failed
      ? '已暫存在這台裝置，請連線後重試。' : '已暫存，正在上傳。';
    text.textContent = '「'+name+'」的照片'+note;
  }
}

function refreshPhotos(){
  render();
  if(albumHost && byId('journal').open) hooks.renderAlbum(albumHost);
}

hooks.checkinDone = index => !!state[index];
// 首頁與拼圖只計不同景點。拼貼另外按檔案路徑選取同景點的歷次照片。
hooks.checkinPhotos = () => Object.keys(state).map(Number).filter(isSpot).sort((a,b)=>a-b)
  .map(index => ({...state[index],index,name:spotName(index)}));
hooks.checkinsReady = () => session?.edits;

hooks.checkinHistory = async () => {
  const s = session;
  if(!s) return {photos:[]};
  const cloud = await hooks.listCheckinHistory().catch(()=>null);
  if(session!==s) return {photos:[]};
  const all = new Map((cloud ?? []).map(item => [item.path,item]));
  for(const [path,item] of s.history) all.set(path,item);
  for(const entry of Object.values(state)) all.delete(entry.path);
  const photos = [...all.values()].sort((a,b)=>b.at-a.at)
    .map(item=>({...item,name:spotName(item.index)}));
  return {photos,offline:cloud===null};
};

hooks.checkinPhoto = async (index,path=state[index]?.path) => {
  const s = session;
  if(!s || !isSpot(index) || !path?.startsWith(s.owner+'/')) return null;
  const item = await pending('readonly',store=>store.get(path)).catch(()=>null);
  if(s!==session) return null;
  return item?.blob ?? hooks.downloadPhoto(path);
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

function remember(index,entry){
  const previous = state[index];
  if(previous && previous.path!==entry.path){
    session.history.set(previous.path,{...previous,index});
  }
  state[index] = entry;
}

// 每張照片有自己的待傳鍵，早一張完成時只移除自己的暫存。
function syncPending(){
  const s = session;
  if(!s) return;
  s.sync = s.sync.then(async () => {
    const range = IDBKeyRange.bound(s.owner+'/',s.owner+'/\uffff');
    const paths = await pending('readonly',store=>store.getAllKeys(range));
    const failed = new Set();
    for(const path of paths){
      if(session!==s) return;
      const item = await pending('readonly',store=>store.get(path));
      if(session!==s || !item?.blob || !isSpot(item.index)) continue;
      const index = item.index;
      // 同一景點按選照順序提交，較早的重試不可覆寫新照片。
      if(!failed.has(index)){
        const result = await hooks.uploadCheckin(index,item.blob,path);
        if(session!==s) return;
        if(result.ok) await pending('readwrite',store=>store.delete(path));
        else failed.add(index);
      }
      if(session!==s) return;
      if(state[index]?.path===path){
        state[index].synced = !failed.has(index);
        state[index].failed = failed.has(index);
        saveState();
      }
    }
  }).catch(() => {
    if(session===s){
      for(const entry of Object.values(state)) if(!entry.synced) entry.failed = true;
    }
  }).finally(() => { if(session===s) refreshPhotos(); });
  return s.sync;
}

retry.onclick = albumRetry.onclick = () => {
  retry.hidden = albumRetry.hidden = true;
  void syncPending();
};
window.addEventListener('online',syncPending);

async function addPhoto(file,index,report){
  const s = session;
  if(!s || !file || !isSpot(index)) return;
  if(!file.type.startsWith('image/')){ report('請選一張照片。'); return; }
  const at = Math.max(Date.now(),s.lastTime+1);
  s.lastTime = at;
  report('正在整理照片…');
  try {
    const id = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
    const path = s.owner+'/'+index+'-'+at+'-'+id+'.jpg';
    const full = await drawScaled(file,1280);
    const blob = await jpeg(full,.82);
    const thumb = shrinkCanvas(full,240).toDataURL('image/jpeg',.7);
    if(s!==session) return;
    const entry = {at,path,thumb,synced:false};
    try {
      await pending('readwrite',store=>store.put({index,at,thumb,blob},path));
    }catch{
      // 無法暫存時，等雲端成功才換掉舊照片。
      if(s!==session) return;
      const result = await hooks.uploadCheckin(index,blob,path);
      if(s!==session) return;
      if(!result.ok){report('照片未能儲存，請確認網路後再試。');return;}
      entry.synced = true;
    }
    if(s!==session) return;
    remember(index,entry);
    saveState();
    report('');
    refreshPhotos();
    if(index===current) afterCheckin(index);
    hooks.photoAdded(index);
    if(!entry.synced) void syncPending();
  }catch{
    if(s===session) report('照片處理失敗，請換一張再試。');
  }
}

// 依挑選順序處理，避免較大的舊圖晚解碼而蓋過新圖。
function choose(input,index,output){
  const file = input.files[0];
  input.value = '';
  const s = session;
  if(!s || !file) return;
  s.edits = s.edits.then(() => {
    if(session!==s) return;
    return addPhoto(file,index,message=>{
      if(output===albumStatus || current===index) output.textContent = message;
    });
  });
}
fileInput.onchange = () => choose(fileInput,current,status);
albumInput.onchange = () => {
  choose(albumInput,albumTarget,albumStatus);
  albumTarget = undefined;
};

async function restorePhotos(s){
  // 只讀本人資料夾。舊版未綁帳號的數字鍵不可直接交給下一位登入者。
  const range = IDBKeyRange.bound(s.owner+'/',s.owner+'/\uffff');
  const waiting = await pending('readonly',store=>store.getAllKeys(range)).catch(()=>[]);
  for(const path of waiting){
    const item = await pending('readonly',store=>store.get(path)).catch(()=>null);
    if(session!==s) return;
    if(item?.blob && isSpot(item.index)){
      remember(item.index,{path,thumb:item.thumb,at:item.at,synced:false});
    }
  }
  if(session!==s) return;
  const rows = await hooks.loadCheckins().catch(()=>[]);
  if(session!==s) return;
  for(const row of rows){
    const index = row.landmark;
    if(!isSpot(index) || !row.photo_path?.startsWith(s.owner+'/')) continue;
    const local = state[index];
    const entry = {at:Date.parse(row.checked_at),synced:true,path:row.photo_path};
    if(local?.path===entry.path){
      local.synced = true;
      local.failed = false;
    }else if(local && !local.synced){
      s.history.set(entry.path,{...entry,index});
    }else remember(index,entry);
  }
  saveState();
  for(const key of Object.keys(state)) hooks.photoAdded(Number(key));
  refreshPhotos();
}

hooks.accountChanged = () => {
  const owner = hooks.accountId();
  session = undefined;
  state = {};
  current = albumTarget = undefined;
  status.textContent = albumStatus.textContent = '';
  photo.removeAttribute('src');
  photo.hidden = true;
  albumHost?.replaceChildren();
  if(!owner) return;
  const s = session = {owner,key:stateKey+':'+owner,history:new Map(),lastTime:0,sync:Promise.resolve()};
  try{
    const cache = JSON.parse(localStorage.getItem(s.key) ?? localStorage.getItem(stateKey));
    for(const [key,entry] of Object.entries(cache ?? {})){
      if(isSpot(Number(key)) && entry?.path?.startsWith(owner+'/') && !entry.rejected) state[key]=entry;
    }
  }catch{}
  s.edits = restorePhotos(s).catch(()=>{ if(s===session) refreshPhotos(); });
  void s.edits.then(()=>{ if(s===session) void syncPending(); });
};

hooks.renderAlbum = host => {
  albumHost = host;
  host.replaceChildren();
  albumRetry.hidden = !Object.values(state).some(entry=>entry.failed);
  for(let index=0;index<checkinTotal;index++){
    const entry = state[index];
    const card = document.createElement('figure');
    card.className = 'album-card'+(entry ? ' done' : '');
    card.setAttribute('role','listitem');
    const frame = document.createElement('button');
    frame.type = 'button';
    frame.className = 'album-photo';
    frame.setAttribute('aria-label',(entry ? '更換' : '上傳')+'「'+spotName(index)+'」的照片');
    frame.onclick = () => { albumTarget=index; albumInput.click(); };
    if(entry){
      const image = document.createElement('img');
      preview(image,entry,index);
      frame.append(image);
    }else frame.textContent = '📷';
    const caption = document.createElement('figcaption');
    caption.textContent = spotName(index)+(entry ? entry.synced ? ' ✓' : entry.failed ? '（待重試）' : '（待上傳）' : '');
    card.append(frame,caption);
    host.append(card);
  }
};

box.hidden = false;
}
