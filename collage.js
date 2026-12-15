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
let template;
let templateReady;
let slots = [null, null, null, null];
let selected = 0;
let drag;
let restoredFor;
let wallLoaded = false;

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

async function loadSpot(spot){
  if(images.has(spot)) return images.get(spot);
  const blob = await hooks.checkinPhoto(spot).catch(() => null);
  if(!blob) return null;
  let image;
  try { image = await createImageBitmap(blob); }
  catch {
    image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = URL.createObjectURL(blob);
    });
  }
  images.set(spot, image);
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
    const image = slot && images.get(slot.spot);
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
    if(slots[index] && images.get(slots[index].spot)) return;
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
    return {spot:slot.spot, zoom:number(slot.zoom, 1, 3, 1), px:number(slot.px, 0, 1, .5), py:number(slot.py, 0, 1, .5)};
  });
}

function saveDraft(){
  try { localStorage.setItem(draftKey, JSON.stringify({account:hooks.accountId(), slots, shared:share.checked})); } catch {}
}

async function restore(){
  const account = hooks.accountId();
  if(restoredFor === account) return;
  restoredFor = account;
  slots = [null, null, null, null];
  share.checked = false;
  let draft;
  try { draft = JSON.parse(localStorage.getItem(draftKey)); } catch {}
  if(draft && draft.account === account){
    slots = cleanSlots(draft.slots);
    share.checked = !!draft.shared;
  }else if(account){
    const saved = await hooks.loadCollage().catch(() => null);
    if(saved){
      slots = cleanSlots(saved.layout?.slots);
      share.checked = !!saved.shared;
    }
  }
  const owned = new Set(hooks.checkinPhotos().map(photo => photo.index));
  slots = slots.map(slot => slot && owned.has(slot.spot) ? slot : null);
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

function renderTray(){
  const photos = hooks.checkinPhotos();
  tray.replaceChildren();
  if(!photos.length){
    const empty = document.createElement('p');
    empty.className = 'fine';
    empty.textContent = '還沒有景點照片。先到景點上傳照片，再回來排版。';
    tray.append(empty);
    return;
  }
  const used = new Set(slots.filter(Boolean).map(slot => slot.spot));
  for(const photo of photos){
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'collage-photo' + (used.has(photo.index) ? ' used' : '');
    button.setAttribute('aria-label', '把「'+photo.name+'」的照片放進第 '+(selected + 1)+' 格');
    const frame = document.createElement('span');
    frame.className = 'thumb';
    const caption = document.createElement('span');
    caption.textContent = photo.name + (used.has(photo.index) ? ' ✓' : '');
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
        Object.assign(image, {src:url, alt:''});
        frame.replaceChildren(image);
      }).catch(() => {});
    }
    button.append(frame, caption);
    button.onclick = () => { void placePhoto(photo.index); };
    tray.append(button);
  }
}

function refresh(){
  renderSlots();
  renderTray();
  redraw();
}

function select(index){
  selected = index;
  refresh();
}

async function placePhoto(spot){
  const target = selected;
  status.textContent = '正在放入「'+spotName(spot)+'」的照片…';
  const image = await loadSpot(spot).catch(() => null);
  if(!image){
    status.textContent = '這張照片暫時拿不到，請確認網路後再試。';
    return;
  }
  slots[target] = {spot, zoom:1, px:.5, py:.5};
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
  const image = slot && images.get(slot.spot);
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
  if(!slots[index] || !images.get(slots[index].spot)) return;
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

const hasPhoto = () => slots.some(slot => slot && images.get(slot.spot));

// 列印：只把作品放進列印用的版面，交給瀏覽器的列印視窗（可選印表機或存成 PDF）。
const printSheet = byId('print-image');
let printUrl;
function printImage(src){
  printSheet.onload = () => {
    printSheet.onload = null;
    requestAnimationFrame(() => window.print());
  };
  printSheet.onerror = () => {
    printSheet.onerror = null;
    status.textContent = wallStatus.textContent = '作品圖載入失敗，無法列印。';
  };
  printSheet.src = src;
}
window.addEventListener('afterprint', () => {
  printSheet.removeAttribute('src');
  if(printUrl){ URL.revokeObjectURL(printUrl); printUrl = undefined; }
});

byId('collage-print').onclick = async () => {
  if(!hasPhoto()){ status.textContent = '先放至少一張照片再列印。'; return; }
  const blob = await exportBlob();
  if(printUrl) URL.revokeObjectURL(printUrl);
  printUrl = URL.createObjectURL(blob);
  status.textContent = '已開啟列印視窗，可以選擇印表機。';
  printImage(printUrl);
};

byId('collage-download').onclick = async () => {
  if(!hasPhoto()){ status.textContent = '先放至少一張照片再下載。'; return; }
  const url = URL.createObjectURL(await exportBlob());
  const link = Object.assign(document.createElement('a'), {href:url, download:'茄苳島拼貼作品.jpg'});
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

byId('collage-save').onclick = async () => {
  const button = byId('collage-save');
  if(!hasPhoto()){ status.textContent = '先放至少一張照片再儲存。'; return; }
  if(!hooks.accountId()){ status.textContent = '請先登入，才能儲存作品。'; return; }
  button.disabled = true;
  status.textContent = '正在儲存作品…';
  try{
    const spots = [...new Set(slots.filter(Boolean).map(slot => slot.spot))];
    const result = await hooks.saveCollage({blob:await exportBlob(), spots, layout:{v:1, slots}, shared:share.checked});
    if(!result.ok){
      status.textContent = result.reason === 'login' ? '請先登入，才能儲存作品。' : '作品暫時無法儲存，請確認網路後再試。';
      return;
    }
    wallLoaded = false;
    const saved = '作品已儲存' + (share.checked ? '，也分享到「大家的作品」了' : '，只有你看得到');
    status.textContent = saved + '。正在備份到 Notion…';
    void result.notion.then(ok => {
      status.textContent = saved + (ok ? '，並已備份到 Notion。' : '。Notion 備份稍後會自動再試。');
    });
  }catch{
    status.textContent = '作品暫時無法儲存，請確認網路後再試。';
  }finally{
    button.disabled = false;
  }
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
byId('collage-view-print').onclick = () => { if(viewing) printImage(viewing.url); };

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
  const journal = byId('journal');
  if(journal.open) journal.close();
  images.clear();
  wallLoaded = false;
  showTab('edit');
  dialog.showModal();
  status.textContent = '正在準備版型…';
  try { await loadTemplate(); }
  catch { status.textContent = '版型載入失敗，請重新整理再試。'; return; }
  await restore();
  refresh();
  await Promise.all(slots.filter(Boolean).map(slot => loadSpot(slot.spot).catch(() => null)));
  refresh();
  status.textContent = hooks.accountId()
    ? '點一格相框，再從「我的景點照片」選一張放進去。'
    : '登入後才能儲存與分享作品，現在仍可以排版和列印。';
}

byId('collage-open').onclick = () => { void openCollage(); };
}
