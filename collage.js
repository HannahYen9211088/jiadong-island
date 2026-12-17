'use strict';

// 拼貼作品：把自己的景點照片排進四格版型，可以儲存（同時備份到 Notion）、分享到「大家的作品」、列印或下載。
{
const dialog = byId('collage');
const canvas = byId('collage-canvas');
const tray = byId('collage-photos');
const slotGroup = byId('collage-slots');
const zoom = byId('collage-zoom');
const share = byId('collage-share');
const status = byId('collage-status');
const wall = byId('collage-wall');
const wallStatus = byId('collage-wall-status');
const viewer = byId('collage-view');
const draftKey = 'jiadong-collage-draft-v1';
// 版型 img/collage-template.webp（1122×1402）裡四格白色相框的位置。
const frames = [
  {x:61, y:79, w:370, h:276},
  {x:61, y:403, w:370, h:278},
  {x:61, y:726, w:370, h:281},
  {x:61, y:1053, w:370, h:280},
];
const images = new Map();
const thumbUrls = new Map();
const historyPanel = byId('collage-history');
const historyTray = byId('history-photos');
const historyStatus = byId('history-status');
let earlier = [];
let editorVersion = 0;
const requests = [0,0,0,0];
let template;
let templateReady;
let slots = [null, null, null, null];
let selected = 0;
let drag;
let restoredFor;
let wallLoaded = false;

// 即使登出後又登入同一帳號，也要重新讀取該帳號的排版和照片。
const accountChanged = hooks.accountChanged;
hooks.accountChanged = () => {
  editorVersion++;
  restoredFor = undefined;
  accountChanged();
};

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const spotName = spot => places[spot]?.name ?? '景點';

// 把相框裡的白色挖空，照片放在版型下面，壓在相框邊的花草貼紙就會留在照片上方。
function clearFrame(g, frame){
  const pad = 14;
  const x0 = frame.x - pad, y0 = frame.y - pad, w = frame.w + pad * 2, h = frame.h + pad * 2;
  const data = g.getImageData(x0, y0, w, h);
  const p = data.data;
  const light = i => Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]);
  const cleared = new Uint8Array(w * h);
  const stack = [Math.floor(h / 2) * w + Math.floor(w / 2)];
  while(stack.length){
    const i = stack.pop();
    if(cleared[i] || light(i) < 228) continue;
    cleared[i] = 1;
    const x = i % w, y = (i - x) / w;
    if(x > 0) stack.push(i - 1);
    if(x < w - 1) stack.push(i + 1);
    if(y > 0) stack.push(i - w);
    if(y < h - 1) stack.push(i + w);
  }
  for(let i = 0; i < w * h; i++){
    if(cleared[i]){ p[i * 4 + 3] = 0; continue; }
    const x = i % w, y = (i - x) / w;
    const near = (x > 0 && cleared[i - 1]) || (x < w - 1 && cleared[i + 1]) || (y > 0 && cleared[i - w]) || (y < h - 1 && cleared[i + w]);
    const l = light(i);
    if(near && l > 150) p[i * 4 + 3] = Math.round(255 * (255 - l) / 105);
  }
  g.putImageData(data, x0, y0);
}

function loadTemplate(){
  templateReady ??= (async () => {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = 'img/collage-template.webp';
    });
    const layer = document.createElement('canvas');
    layer.width = image.naturalWidth;
    layer.height = image.naturalHeight;
    const g = layer.getContext('2d', {willReadFrequently:true});
    g.drawImage(image, 0, 0);
    for(const frame of frames) clearFrame(g, frame);
    template = layer;
  })().catch(error => { templateReady = undefined; throw error; });
  return templateReady;
}

async function loadSpot(spot,path){
  const version = editorVersion;
  if(images.has(path)) return images.get(path);
  const blob = await hooks.checkinPhoto(spot,path).catch(() => null);
  if(!blob) return null;
  let image;
  try { image = await createImageBitmap(blob); }
  catch {
    image = new Image();
    await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      image.onload = () => { URL.revokeObjectURL(url); resolve(); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(); };
      image.src = url;
    });
  }
  if(version!==editorVersion){ image.close?.(); return null; }
  images.set(path,image);
  return image;
}

function placement(slot, frame, image){
  const iw = image.naturalWidth || image.width;
  const ih = image.naturalHeight || image.height;
  const scale = Math.max(frame.w / iw, frame.h / ih) * slot.zoom;
  const w = iw * scale, h = ih * scale;
  return {x:frame.x - (w - frame.w) * slot.px, y:frame.y - (h - frame.h) * slot.py, w, h};
}

function draw(target, editing){
  const g = target.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, target.width, target.height);
  frames.forEach((frame, index) => {
    const slot = slots[index];
    const image = slot && images.get(slot.path);
    if(!image) return;
    const at = placement(slot, frame, image);
    g.save();
    g.beginPath();
    g.rect(frame.x - 4, frame.y - 4, frame.w + 8, frame.h + 8);
    g.clip();
    g.drawImage(image, at.x, at.y, at.w, at.h);
    g.restore();
  });
  if(template) g.drawImage(template, 0, 0);
  if(!editing) return;
  frames.forEach((frame, index) => {
    if(slots[index] && images.get(slots[index].path)) return;
    g.fillStyle = '#b9a47f';
    g.font = '30px Huninn, sans-serif';
    g.textAlign = 'center';
    g.fillText('第 '+(index + 1)+' 格', frame.x + frame.w / 2, frame.y + frame.h / 2 - 6);
    g.font = '24px Huninn, sans-serif';
    g.fillText('從右邊選一張照片', frame.x + frame.w / 2, frame.y + frame.h / 2 + 30);
  });
  const frame = frames[selected];
  g.save();
  g.lineWidth = 8;
  g.strokeStyle = '#5cb89e';
  g.setLineDash([20, 12]);
  g.strokeRect(frame.x - 7, frame.y - 7, frame.w + 14, frame.h + 14);
  g.restore();
}

const redraw = () => draw(canvas, true);

function cleanSlots(list){
  const number = (value, low, high, fallback) => Number.isFinite(value) ? clamp(value, low, high) : fallback;
  return [0, 1, 2, 3].map(index => {
    const slot = list?.[index];
    if(!slot || !Number.isInteger(slot.spot) || slot.spot < 0 || slot.spot > 6) return null;
    // 舊排版只記景點，第一次開啟時對應到該景點目前的照片。
    const path = slot.path ?? hooks.checkinPhotos().find(p=>p.index===slot.spot)?.path;
    if(typeof path!=='string' || !path.startsWith(hooks.accountId()+'/')) return null;
    return {spot:slot.spot, path, zoom:number(slot.zoom, 1, 3, 1), px:number(slot.px, 0, 1, .5), py:number(slot.py, 0, 1, .5)};
  });
}

function saveDraft(){
  try { localStorage.setItem(draftKey+':'+hooks.accountId(), JSON.stringify({account:hooks.accountId(), slots, shared:share.checked})); } catch {}
}

async function restore(version){
  const account = hooks.accountId();
  if(restoredFor === account) return;
  slots = [null, null, null, null];
  share.checked = false;
  savedSignature = undefined;
  // 記下雲端上次儲存的內容，列印或下載時排版有改過才自動再存一次。
  const saved = account ? await hooks.loadCollage().catch(() => null) : null;
  if(version!==editorVersion || hooks.accountId()!==account) return;
  restoredFor = account;
  if(saved){
    slots = cleanSlots(saved.layout?.slots);
    share.checked = !!saved.shared;
    if(saved.layout?.v===2) savedSignature = workSignature();
  }
  let draft;
  try { draft = JSON.parse(localStorage.getItem(draftKey+':'+account) ?? localStorage.getItem(draftKey)); } catch {}
  if(draft && draft.account === account){
    slots = cleanSlots(draft.slots);
    share.checked = !!draft.shared;
  }
  saveDraft();
}

function renderSlots(){
  slotGroup.querySelectorAll('button').forEach((button, index) => {
    button.setAttribute('aria-pressed', String(index === selected));
    button.classList.toggle('filled', !!slots[index]);
  });
  const slot = slots[selected];
  zoom.disabled = !slot;
  zoom.value = slot ? slot.zoom : 1;
  byId('collage-clear').disabled = !slot;
}

function renderTray(host,photos){
  host.replaceChildren();
  if(host===historyTray && !photos.length) return;
  if(!photos.length){
    const empty = document.createElement('p');
    empty.className = 'fine';
    empty.textContent = '還沒有景點照片。先到景點上傳照片，再回來排版。';
    host.append(empty);
    return;
  }
  const used = new Set(slots.filter(Boolean).map(slot => slot.path));
  for(const photo of photos){
    const when = host===historyTray ? new Date(photo.at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}) : '';
    const label = photo.name+(when ? ' '+when : '');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'collage-photo' + (used.has(photo.path) ? ' used' : '');
    button.setAttribute('aria-label', '把「'+label+'」的照片放進第 '+(selected + 1)+' 格');
    const frame = document.createElement('span');
    frame.className = 'thumb';
    const caption = document.createElement('span');
    caption.textContent = label + (used.has(photo.path) ? ' ✓' : '');
    if(photo.thumb){
      const image = document.createElement('img');
      Object.assign(image, {src:photo.thumb, alt:''});
      frame.append(image);
    }else{
      frame.textContent = '☁️';
      if(photo.path && !thumbUrls.has(photo.path)) thumbUrls.set(photo.path, hooks.photoUrl(photo.path).catch(() => null));
      if(photo.path) void thumbUrls.get(photo.path).then(url => {
        if(!url) return;
        const image = document.createElement('img');
        Object.assign(image, {src:url, alt:'', loading:'lazy'});
        frame.replaceChildren(image);
      }).catch(() => {});
    }
    button.append(frame, caption);
    button.onclick = () => { void placePhoto(photo.index,photo.path); };
    host.append(button);
  }
}

historyPanel.ontoggle = async () => {
  if(!historyPanel.open) return;
  const version = editorVersion;
  historyStatus.textContent = '正在載入歷次照片…';
  const result = await hooks.checkinHistory().catch(()=>null);
  if(version!==editorVersion || !dialog.open) return;
  earlier = result?.photos ?? [];
  historyStatus.textContent = !result || result.offline ? '雲端歷次照片暫時無法載入，請連線後重新展開。'
    : earlier.length ? '點選舊照放入相框，不會更換目前的打卡照片。' : '更換過的照片會出現在這裡。';
  renderTray(historyTray,earlier);
};

function refresh(){
  renderSlots();
  renderTray(tray,hooks.checkinPhotos());
  if(historyPanel.open) renderTray(historyTray,earlier);
  redraw();
}

function select(index){
  selected = index;
  refresh();
}

async function placePhoto(spot,path){
  const target = selected;
  const version = editorVersion, request = ++requests[target];
  status.textContent = '正在放入「'+spotName(spot)+'」的照片…';
  const image = await loadSpot(spot,path).catch(() => null);
  if(version!==editorVersion || request!==requests[target] || !dialog.open) return;
  if(!image){
    status.textContent = '這張照片暫時拿不到，請確認網路後再試。';
    return;
  }
  slots[target] = {spot, path, zoom:1, px:.5, py:.5};
  const next = slots.findIndex(slot => !slot);
  if(next >= 0) selected = next;
  status.textContent = '已放進第 '+(target + 1)+' 格。拖曳照片可以調整位置。';
  saveDraft();
  refresh();
}

function canvasPoint(event){
  const box = canvas.getBoundingClientRect();
  return {x:(event.clientX - box.left) * canvas.width / box.width, y:(event.clientY - box.top) * canvas.height / box.height};
}

function frameAt(point){
  return frames.findIndex(frame => point.x >= frame.x && point.x <= frame.x + frame.w && point.y >= frame.y && point.y <= frame.y + frame.h);
}

function pan(index, dx, dy){
  const slot = slots[index];
  const image = slot && images.get(slot.path);
  if(!image) return;
  const frame = frames[index];
  const at = placement(slot, frame, image);
  if(at.w > frame.w) slot.px = clamp(slot.px - dx / (at.w - frame.w), 0, 1);
  if(at.h > frame.h) slot.py = clamp(slot.py - dy / (at.h - frame.h), 0, 1);
}

function setZoom(index, value){
  const slot = slots[index];
  if(!slot) return;
  slot.zoom = clamp(value, 1, 3);
  if(index === selected) zoom.value = slot.zoom;
  redraw();
}

canvas.addEventListener('pointerdown', event => {
  const point = canvasPoint(event);
  const index = frameAt(point);
  if(index < 0) return;
  if(index !== selected) select(index);
  if(!slots[index] || !images.get(slots[index].path)) return;
  drag = {id:event.pointerId, index, x:point.x, y:point.y};
  try { canvas.setPointerCapture(event.pointerId); } catch {}
  canvas.classList.add('dragging');
  event.preventDefault();
});
canvas.addEventListener('pointermove', event => {
  if(drag?.id !== event.pointerId) return;
  const point = canvasPoint(event);
  pan(drag.index, point.x - drag.x, point.y - drag.y);
  drag.x = point.x;
  drag.y = point.y;
  redraw();
});
const endDrag = event => {
  if(drag?.id !== event.pointerId) return;
  drag = undefined;
  canvas.classList.remove('dragging');
  saveDraft();
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', event => {
  const index = frameAt(canvasPoint(event));
  if(index < 0 || !slots[index]) return;
  event.preventDefault();
  if(index !== selected) select(index);
  setZoom(index, slots[index].zoom * (1 - event.deltaY * .0012));
  saveDraft();
}, {passive:false});
canvas.addEventListener('keydown', event => {
  const moves = {ArrowLeft:[-20, 0], ArrowRight:[20, 0], ArrowUp:[0, -20], ArrowDown:[0, 20]};
  if(moves[event.key]){
    event.preventDefault();
    pan(selected, ...moves[event.key]);
    redraw();
    saveDraft();
  }else if(event.key === '+' || event.key === '='){
    setZoom(selected, (slots[selected]?.zoom ?? 1) + .1);
    saveDraft();
  }else if(event.key === '-'){
    setZoom(selected, (slots[selected]?.zoom ?? 1) - .1);
    saveDraft();
  }
});

slotGroup.querySelectorAll('button').forEach((button, index) => { button.onclick = () => select(index); });
zoom.oninput = () => setZoom(selected, Number(zoom.value));
zoom.onchange = saveDraft;
share.onchange = saveDraft;
byId('collage-clear').onclick = () => {
  requests[selected]++;
  slots[selected] = null;
  status.textContent = '已清空第 '+(selected + 1)+' 格。';
  saveDraft();
  refresh();
};

function exportBlob(){
  const output = document.createElement('canvas');
  output.width = canvas.width;
  output.height = canvas.height;
  draw(output, false);
  return new Promise((resolve, reject) => {
    output.toBlob(blob => blob ? resolve(blob) : reject(Error('encode')), 'image/jpeg', .9);
  });
}

const hasPhoto = () => slots.some(Boolean) && slots.every(slot => !slot || images.has(slot.path));
const workSignature = () => JSON.stringify({slots, shared:share.checked});
let savedSignature;
let saving;

// 儲存作品並備份到 Notion：不管有沒有分享都會備份，分享只決定其他玩家看不看得到。
function saveWork(auto){
  if(saving) return saving;
  if(!hasPhoto()){ if(!auto) status.textContent = '先放至少一張照片再儲存。'; return Promise.resolve(false); }
  if(!hooks.accountId()){ if(!auto) status.textContent = '請先登入，才能儲存作品。'; return Promise.resolve(false); }
  if(auto && workSignature() === savedSignature) return Promise.resolve(true);
  const button = byId('collage-save');
  const signature = workSignature();
  const shared = share.checked;
  button.disabled = true;
  status.textContent = auto ? '正在自動儲存作品…' : '正在儲存作品…';
  saving = (async () => {
    try{
      const spots = [...new Set(slots.filter(Boolean).map(slot => slot.spot))];
      const layout = {v:2,slots:JSON.parse(signature).slots};
      const result = await hooks.saveCollage({blob:await exportBlob(), spots, layout, shared});
      if(!result.ok){
        status.textContent = result.reason === 'login' ? '請先登入，才能儲存作品。' : '作品暫時無法儲存，請確認網路後再試。';
        return false;
      }
      savedSignature = signature;
      wallLoaded = false;
      const saved = (auto ? '已自動儲存作品' : '作品已儲存') + (shared ? '，也分享到「大家的作品」了' : '，只有你看得到');
      status.textContent = saved + '。正在備份到 Notion…';
      void result.notion.then(ok => {
        status.textContent = saved + (ok ? '，並已備份到 Notion。' : '。Notion 備份稍後會自動再試。');
      });
      return true;
    }catch{
      status.textContent = '作品暫時無法儲存，請確認網路後再試。';
      return false;
    }finally{
      button.disabled = false;
      saving = undefined;
    }
  })();
  return saving;
}
byId('collage-save').onclick = () => { void saveWork(false); };

byId('collage-download').onclick = async () => {
  if(!hasPhoto()){ status.textContent = '先放至少一張照片再下載。'; return; }
  downloadBlob(await exportBlob(), '茄苳島拼貼作品.jpg');
  void saveWork(true);
};

function downloadBlob(blob, name){
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), {href:url, download:name});
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// 列印：依選好的紙張把作品排在頁面中間，另開一頁只放作品，交給瀏覽器列印（可選印表機或存成 PDF）。
const printSetup = byId('print-setup');
const printKey = 'jiadong-print-paper-v1';
const papers = {
  a4:{w:210, h:297, name:'A4'},
  a5:{w:148, h:210, name:'A5'},
  a6:{w:105, h:148, name:'A6'},
  postcard:{w:100, h:148, name:'明信片'},
  photo4x6:{w:102, h:152, name:'4×6 相片'},
  photo5x7:{w:127, h:178, name:'5×7 相片'},
  letter:{w:216, h:279, name:'Letter'},
};
const paperSelect = byId('print-paper');
const orientation = byId('print-orientation');
const marginSelect = byId('print-margin');
const customWidth = byId('print-width');
const customHeight = byId('print-height');
const printInfo = byId('print-info');
const printGo = byId('print-go');
let printArt;
let printPage;
let printVersion = 0;

try{
  const saved = JSON.parse(localStorage.getItem(printKey));
  if(saved){
    if(papers[saved.paper] || saved.paper === 'custom') paperSelect.value = saved.paper;
    if(saved.orientation === 'landscape') orientation.value = 'landscape';
    if(['0', '5', '10', '15'].includes(String(saved.margin))) marginSelect.value = String(saved.margin);
    if(Number.isFinite(saved.width)) customWidth.value = saved.width;
    if(Number.isFinite(saved.height)) customHeight.value = saved.height;
  }
}catch{}

function paperSize(){
  let size = papers[paperSelect.value];
  if(!size){
    const read = (input, fallback) => clamp(Math.round(Number(input.value)) || fallback, 50, 600);
    size = {w:read(customWidth, 210), h:read(customHeight, 297), name:'自訂'};
  }
  const landscape = orientation.value === 'landscape';
  const w = landscape ? Math.max(size.w, size.h) : Math.min(size.w, size.h);
  const h = landscape ? Math.min(size.w, size.h) : Math.max(size.w, size.h);
  return {w, h, name:size.name, margin:Number(marginSelect.value) || 0};
}

// 作品維持原本比例，放進扣掉白邊的範圍再置中；作品用原解析度，不會被放大糊掉。
function composePage(art, paper){
  const aw = art.naturalWidth || art.width, ah = art.naturalHeight || art.height;
  const room = {w:paper.w - paper.margin * 2, h:paper.h - paper.margin * 2};
  const mmPerPx = Math.min(room.w / aw, room.h / ah);
  let k = 1 / mmPerPx;
  k = Math.min(k, 4000 / Math.max(paper.w, paper.h));
  const page = document.createElement('canvas');
  page.width = Math.round(paper.w * k);
  page.height = Math.round(paper.h * k);
  const g = page.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, page.width, page.height);
  const w = aw * mmPerPx * k, h = ah * mmPerPx * k;
  g.imageSmoothingQuality = 'high';
  g.drawImage(art, (page.width - w) / 2, (page.height - h) / 2, w, h);
  return {canvas:page, artWidth:aw * mmPerPx, artHeight:ah * mmPerPx};
}

async function renderPrintPage(){
  const version = ++printVersion;
  const paper = paperSize();
  byId('print-custom').hidden = paperSelect.value !== 'custom';
  try { localStorage.setItem(printKey, JSON.stringify({paper:paperSelect.value, orientation:orientation.value, margin:paper.margin, width:Number(customWidth.value), height:Number(customHeight.value)})); } catch {}
  printGo.disabled = byId('print-download').disabled = true;
  if(!printArt) return;
  const page = composePage(printArt, paper);
  const blob = await new Promise(resolve => page.canvas.toBlob(resolve, 'image/jpeg', .92));
  if(version !== printVersion || !blob) return;
  if(printPage) URL.revokeObjectURL(printPage.url);
  printPage = {url:URL.createObjectURL(blob), blob, paper};
  byId('print-preview').src = printPage.url;
  printInfo.textContent = paper.name + '：' + paper.w + ' × ' + paper.h + ' mm，作品約 ' + Math.round(page.artWidth) + ' × ' + Math.round(page.artHeight) + ' mm。';
  printGo.disabled = byId('print-download').disabled = false;
}
[paperSelect, orientation, marginSelect].forEach(input => { input.onchange = () => { void renderPrintPage(); }; });
[customWidth, customHeight].forEach(input => { input.onchange = () => { void renderPrintPage(); }; });

async function openPrintSetup(loadArt, report){
  printArt = undefined;
  if(printPage){ URL.revokeObjectURL(printPage.url); printPage = undefined; }
  byId('print-preview').removeAttribute('src');
  printInfo.textContent = '正在準備預覽…';
  printGo.disabled = byId('print-download').disabled = true;
  printReport = report;
  printSetup.showModal();
  try { printArt = await loadArt(); }
  catch { printInfo.textContent = '作品圖載入失敗，請確認網路後再試。'; return; }
  await renderPrintPage();
}
let printReport = () => {};

function loadRemoteImage(url){
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

printGo.onclick = () => {
  if(!printPage) return;
  const {paper} = printPage;
  // 必須在按下按鈕的當下開新頁，瀏覽器才不會當成廣告視窗擋掉。
  const sheet = window.open('', '_blank');
  if(!sheet){
    printInfo.textContent = '瀏覽器擋住了列印頁。請允許這個網站開啟彈出式視窗，或改用「下載這個尺寸」再列印。';
    return;
  }
  const doc = sheet.document;
  doc.open();
  doc.write('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>茄苳島拼貼作品・列印</title></head><body></body></html>');
  doc.close();
  const style = doc.createElement('style');
  style.textContent = '@page{size:'+paper.w+'mm '+paper.h+'mm;margin:0}'
    + 'html,body{margin:0;padding:0;background:#ddd;font-family:sans-serif}'
    + '.bar{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:12px;background:#fff8e6;font-size:15px}'
    + '.bar button{padding:8px 18px;font:inherit;border-radius:10px;border:2px solid #c9b27c;background:#ffd76a;cursor:pointer}'
    + '.sheet{width:'+paper.w+'mm;height:calc('+paper.h+'mm - 1px);margin:16px auto;background:#fff;box-shadow:0 3px 14px rgba(0,0,0,.25);overflow:hidden}'
    + '.sheet img{display:block;width:100%;height:100%;object-fit:contain}'
    + '@media print{html,body{background:#fff}.bar{display:none}.sheet{margin:0;box-shadow:none;break-after:avoid;page-break-after:avoid}}';
  doc.head.append(style);
  const bar = doc.createElement('div');
  bar.className = 'bar';
  const note = doc.createElement('span');
  note.textContent = paper.name + '（' + paper.w + ' × ' + paper.h + ' mm）・列印視窗請選同樣的紙張、縮放選「預設」或 100%';
  const again = doc.createElement('button');
  again.textContent = '🖨️ 列印';
  again.onclick = () => sheet.print();
  const close = doc.createElement('button');
  close.textContent = '關閉這一頁';
  close.onclick = () => sheet.close();
  bar.append(note, again, close);
  const holder = doc.createElement('div');
  holder.className = 'sheet';
  const image = doc.createElement('img');
  image.alt = '茄苳島拼貼作品';
  holder.append(image);
  doc.body.append(bar, holder);
  // 等圖片解碼完成才叫出列印視窗，避免印出空白頁。
  const reader = new FileReader();
  reader.onload = async () => {
    image.src = reader.result;
    try { await image.decode(); } catch {}
    setTimeout(() => { try { sheet.focus(); sheet.print(); } catch {} }, 300);
  };
  reader.readAsDataURL(printPage.blob);
  printSetup.close();
  printReport('已開啟列印頁，可以選擇印表機。沒有跳出列印視窗時，按列印頁上方的「🖨️ 列印」。');
};

byId('print-download').onclick = () => {
  if(!printPage) return;
  const {paper} = printPage;
  downloadBlob(printPage.blob, '茄苳島拼貼作品-' + paper.name.replace(/\s/g, '') + '-' + paper.w + 'x' + paper.h + 'mm.jpg');
};

byId('collage-print').onclick = () => {
  if(!hasPhoto()){ status.textContent = '先放至少一張照片再列印。'; return; }
  void saveWork(true);
  void openPrintSetup(async () => {
    const output = document.createElement('canvas');
    output.width = canvas.width;
    output.height = canvas.height;
    draw(output, false);
    return output;
  }, text => { if(!saving) status.textContent = text; });
};

// 大家的作品：分享中的作品，加上自己的作品（標示只有你看得到）。
async function renderWall(){
  if(wallLoaded) return;
  wallLoaded = true;
  wall.replaceChildren();
  wallStatus.textContent = '正在載入大家的作品…';
  const rows = await hooks.listCollages().catch(() => null);
  if(!rows){
    wallLoaded = false;
    wallStatus.textContent = '作品牆暫時無法載入，請稍後再試。';
    return;
  }
  wallStatus.textContent = rows.length ? '共 '+rows.length+' 件作品，點一下可以看大圖或列印。' : '還沒有人分享作品。儲存時勾選「分享」，你的作品就會出現在這裡。';
  for(const row of rows){
    const card = document.createElement('figure');
    card.className = 'collage-card' + (row.mine ? ' mine' : '');
    card.setAttribute('role', 'listitem');
    const button = document.createElement('button');
    button.type = 'button';
    const image = document.createElement('img');
    Object.assign(image, {src:row.url, alt:row.nickname+'的茄苳拼貼作品', loading:'lazy'});
    button.append(image);
    const label = row.nickname + (row.mine ? (row.shared === false ? '（你・未分享）' : '（你）') : '');
    button.setAttribute('aria-label', '看大圖：'+label);
    button.onclick = () => openViewer(row, label);
    const caption = document.createElement('figcaption');
    caption.textContent = label + '・' + new Date(row.updated_at).toLocaleDateString('zh-TW');
    card.append(button, caption);
    wall.append(card);
  }
}

let viewing;
function openViewer(row, label){
  viewing = row;
  Object.assign(byId('collage-view-image'), {src:row.url, alt:label+'的茄苳拼貼作品'});
  byId('collage-view-title').textContent = label + ' 的作品';
  viewer.showModal();
}
// 照片牆也用這個大圖視窗：看大圖、列印。
hooks.viewImage = ({url, title, alt, report}) => {
  viewing = {url, report};
  Object.assign(byId('collage-view-image'), {src:url, alt});
  byId('collage-view-title').textContent = title;
  viewer.showModal();
};
byId('collage-view-print').onclick = () => {
  if(!viewing) return;
  const row = viewing;
  viewer.close();
  void openPrintSetup(() => loadRemoteImage(row.url), row.report ?? (text => { wallStatus.textContent = text; }));
};

function showTab(name){
  const editing = name === 'edit';
  byId('collage-tab-edit').setAttribute('aria-selected', String(editing));
  byId('collage-tab-wall').setAttribute('aria-selected', String(!editing));
  byId('collage-editor').hidden = !editing;
  byId('collage-gallery').hidden = editing;
  if(!editing) void renderWall();
}
byId('collage-tab-edit').onclick = () => showTab('edit');
byId('collage-tab-wall').onclick = () => { wallLoaded = false; showTab('wall'); };

async function openCollage(){
  keys.clear();
  for(const id of ['journal', 'photo-wall']){
    const other = byId(id);
    if(other.open) other.close();
  }
  const version = ++editorVersion;
  for(const image of images.values()) image.close?.();
  images.clear();
  thumbUrls.clear();
  earlier = [];
  historyPanel.open = false;
  historyTray.replaceChildren();
  tray.replaceChildren();
  selected = 0;
  canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  byId('collage-editor').inert = true;
  wallLoaded = false;
  showTab('edit');
  dialog.showModal();
  status.textContent = '正在準備版型…';
  try { await Promise.all([loadTemplate(),hooks.checkinsReady()]); }
  catch { status.textContent = '版型載入失敗，請重新整理再試。'; return; }
  if(version!==editorVersion || !dialog.open) return;
  await restore(version);
  if(version!==editorVersion || !dialog.open) return;
  refresh();
  await Promise.all(slots.filter(Boolean).map(slot => loadSpot(slot.spot,slot.path).catch(() => null)));
  if(version!==editorVersion || !dialog.open) return;
  byId('collage-editor').inert = false;
  refresh();
  if(slots.some(Boolean) && !hasPhoto()){
    status.textContent = '部分照片無法載入，請重新選照或清空該格。';
    return;
  }
  status.textContent = hooks.accountId()
    ? '點一格相框，再從「我的景點照片」選一張放進去。'
    : '登入後才能儲存與分享作品，現在仍可以排版和列印。';
}

byId('collage-open').onclick = () => { void openCollage(); };
hooks.openCollage = () => { void openCollage(); };
}
