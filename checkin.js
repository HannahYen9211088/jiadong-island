'use strict';

// 現場拍照打卡：確認手機定位在景點附近，再用相機拍一張照片，才算完成該景點任務。
// 座標順序與 places 前七個景點相同；verified:false 的座標是依門牌估算，需到現場校正。
const checkinSpots = [
  {lat:24.008643, lng:120.538877, radius:200, verified:true},  // 茄苳社區活動中心（OpenStreetMap）
  {lat:24.008369, lng:120.540115, radius:200, verified:true},  // 杏林宮（台灣寺廟地圖）
  {lat:24.012200, lng:120.539200, radius:400, verified:false}, // 福林宮（依茄苳路二段 241 號估算）
  {lat:24.007778, lng:120.534417, radius:250, verified:true},  // 劍門生態花果園（旅遊部落格 GPS）
  {lat:24.012200, lng:120.539200, radius:400, verified:false}, // 夫妻樹，在福林宮前庭園
  {lat:24.008000, lng:120.539800, radius:250, verified:false}, // 再發商店（依茄苳路二段 138 號估算）
  {lat:24.013176, lng:120.537129, radius:200, verified:true}   // 慈悲寺淑女祠（維基百科）
];

{
const stateKey = 'jiadong-checkins-v1';
const fixLifetime = 10 * 60 * 1000;
const photoLifetime = 30 * 60 * 1000;
const box = byId('checkin');
const text = byId('checkin-text');
const photo = byId('checkin-photo');
const locate = byId('checkin-locate');
const shoot = byId('checkin-shoot');
const fileInput = byId('checkin-file');
const status = byId('checkin-status');
let state = {};
let fix;
let syncing = false;

try {
  const savedState = JSON.parse(localStorage.getItem(stateKey));
  for(const [index, entry] of Object.entries(savedState ?? {})){
    if(checkinSpots[index] && Number.isFinite(entry?.at)) state[index] = entry;
  }
} catch {}

function saveState(){
  try { localStorage.setItem(stateKey, JSON.stringify(state)); } catch {}
}

const spotName = index => places[index].name;

function metersBetween(lat1, lng1, lat2, lng2){
  const rad = Math.PI / 180;
  const a = Math.sin((lat2-lat1)*rad/2)**2 + Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin((lng2-lng1)*rad/2)**2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

function formatDistance(meters){
  return meters >= 1000 ? (meters/1000).toFixed(1)+' 公里' : Math.round(meters)+' 公尺';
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

function cloudNote(entry){
  if(entry.synced) return '照片已保存到雲端。';
  if(entry.rejected) return '雲端沒有通過這次的位置驗證，照片只留在這台裝置。';
  if(entry.localOnly) return '這個瀏覽器無法暫存照片，這次只留下縮圖紀錄。';
  if(!hooks.accountId()) return '照片先存在這台裝置，登入帳號後會自動上傳。';
  return '照片正在上傳，若網路不穩會稍後再試。';
}

let current;
let afterCheckin = () => {};

function render(){
  if(current === undefined) return;
  const index = current;
  const entry = state[index];
  const name = spotName(index);
  fix = fix?.index === index ? fix : undefined;
  photo.hidden = true;
  if(entry){
    text.textContent = '已在「'+name+'」完成現場打卡 ✓ '+cloudNote(entry);
    locate.hidden = shoot.hidden = true;
    if(entry.thumb){
      Object.assign(photo, {src:entry.thumb, alt:name+'的打卡照片'});
      photo.hidden = false;
    }
    return;
  }
  text.textContent = '到「'+name+'」現場，先確認位置，再用相機拍一張這裡的照片。';
  locate.hidden = !!fix;
  shoot.hidden = !fix;
}

hooks.checkinDone = index => !!state[index];

hooks.renderCheckin = (index, onDone) => {
  current = index;
  afterCheckin = onDone;
  status.textContent = '';
  locate.disabled = false;
  render();
};

locate.onclick = () => {
  const index = current;
  if(!navigator.geolocation || !isSecureContext){
    status.textContent = '這個瀏覽器無法定位，請改用手機瀏覽器開啟茄苳島。';
    return;
  }
  locate.disabled = true;
  status.textContent = '正在確認你的位置…';
  navigator.geolocation.getCurrentPosition(position => {
    locate.disabled = false;
    if(index !== current) return;
    const {latitude, longitude, accuracy} = position.coords;
    const spot = checkinSpots[index];
    const distance = metersBetween(latitude, longitude, spot.lat, spot.lng);
    if(accuracy > 150){
      status.textContent = '定位誤差約 '+formatDistance(accuracy)+'，還不夠準。請到戶外、開啟精確位置後再試一次。';
      return;
    }
    if(distance - Math.min(accuracy, 50) > spot.radius){
      status.textContent = '你距離「'+spotName(index)+'」約 '+formatDistance(distance)+'，走到現場再打卡吧。';
      return;
    }
    fix = {index, lat:latitude, lng:longitude, accuracy, distance, time:Date.now()};
    status.textContent = '你已經在「'+spotName(index)+'」附近了！按「拍下這裡」完成打卡。';
    render();
    shoot.focus();
  }, error => {
    locate.disabled = false;
    status.textContent = error.code === error.PERMISSION_DENIED
      ? '需要允許位置權限才能打卡，請到瀏覽器設定開啟定位。'
      : '暫時無法取得位置，請稍後再試。';
  }, {enableHighAccuracy:true, timeout:20000, maximumAge:0});
};

shoot.addEventListener('keydown', event => {
  if(event.key === 'Enter' || event.key === ' '){
    event.preventDefault();
    fileInput.click();
  }
});

fileInput.onchange = async () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  const index = current;
  if(!file || index === undefined) return;
  if(!fix || fix.index !== index || Date.now() - fix.time > fixLifetime){
    fix = undefined;
    status.textContent = '位置確認已超過 10 分鐘，請再確認一次位置。';
    render();
    return;
  }
  if(!file.type.startsWith('image/')){
    status.textContent = '請拍一張照片。';
    return;
  }
  if(Date.now() - file.lastModified > photoLifetime){
    status.textContent = '這張照片不是剛拍的，請用相機在現場拍一張新照片。';
    return;
  }
  status.textContent = '正在整理照片…';
  try {
    const full = await drawScaled(file, 1280);
    const blob = await jpeg(full, .82);
    const thumb = shrinkCanvas(full, 240).toDataURL('image/jpeg', .7);
    const location = {lat:fix.lat, lng:fix.lng, accuracy:fix.accuracy};
    state[index] = {at:Date.now(), distance:Math.round(fix.distance), thumb, synced:false};
    saveState();
    fix = undefined;
    try { await pending('readwrite', store => store.put({blob, location}, index)); }
    catch { state[index].localOnly = true; saveState(); }
    status.textContent = '打卡完成！';
    render();
    afterCheckin(index);
    void syncPending();
  } catch {
    status.textContent = '照片處理失敗，請再拍一次。';
  }
};

async function syncPending(){
  if(syncing || !hooks.accountId()) return;
  syncing = true;
  try {
    const waiting = await pending('readonly', store => store.getAllKeys());
    for(const index of waiting){
      const item = await pending('readonly', store => store.get(index));
      if(!item?.blob){ await pending('readwrite', store => store.delete(index)); continue; }
      const result = await hooks.uploadCheckin(index, item.blob, item.location);
      if(result.ok){
        await pending('readwrite', store => store.delete(index));
        state[index] = {...state[index], synced:true, rejected:false, path:result.path};
      }else if(result.reason === 'far'){
        await pending('readwrite', store => store.delete(index));
        if(state[index]) state[index].rejected = true;
      }else{
        break;
      }
      saveState();
    }
  } catch {} finally {
    syncing = false;
    render();
  }
}

async function mergeCloud(){
  const rows = await hooks.loadCheckins();
  for(const row of rows){
    if(!checkinSpots[row.landmark]) continue;
    const local = state[row.landmark] ?? {};
    state[row.landmark] = {...local, at:local.at ?? Date.parse(row.checked_at), synced:true, rejected:false, path:row.photo_path};
  }
  saveState();
  render();
}

hooks.accountChanged = () => {
  void mergeCloud().catch(() => {}).then(syncPending);
};

window.addEventListener('online', () => { void syncPending(); });

hooks.renderAlbum = host => {
  host.replaceChildren();
  checkinSpots.forEach((_, index) => {
    const entry = state[index];
    const card = document.createElement('figure');
    card.className = 'album-card' + (entry ? ' done' : '');
    card.setAttribute('role', 'listitem');
    const frame = document.createElement('div');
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
      frame.textContent = '📷';
    }
    const caption = document.createElement('figcaption');
    caption.textContent = spotName(index) + (entry ? ' ✓' : '');
    card.append(frame, caption);
    host.append(card);
  });
};

box.hidden = false;
}
