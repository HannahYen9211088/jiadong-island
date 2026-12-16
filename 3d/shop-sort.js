'use strict';

{
const goods = {
  salt: {name:'鹽巴'},
  soy: {name:'醬油'},
  ice: {name:'冰'},
  egg: {name:'雞蛋'},
  tin: {name:'罐頭'},
  tissue: {name:'衛生紙'},
  candy: {name:'古早味糖果'},
  soda: {name:'汽水'},
  juice: {name:'鋁箔包'},
  joss: {name:'金紙'}
};
const kinds = Object.keys(goods);
const shelfSize = 3;
const copiesPerKind = 6;
const stockCount = kinds.length * copiesPerKind;
const sortingSlots = shelfSize * 2;
const slotCount = sortingSlots + stockCount;
const basketCount = stockCount / shelfSize;
const storageKey = 'jiadong-3d-shop-sort-v3';
const shopGame = byId('shop-sort');
const shelves = byId('shop-shelves');
const message = byId('shop-sort-status');
const again = byId('shop-sort-again');
const rankedStart = byId('shop-ranked-start');
let slots;
let roundId;
const wonMessage = '貨架清空了！二十籃貨物都整理好了，獲得 1 個電土。';
let origins = Array(sortingSlots).fill(null);
let lastTrayTap;
let elapsed = 0;
let runningSince;
let roundAccount;
let ownershipSet = false;
let timer;
let submitted = false;

function elapsedMilliseconds(){
  return Math.round(elapsed + (runningSince === undefined ? 0 : performance.now() - runningSince));
}

function renderTime(){
  const ms = elapsedMilliseconds();
  const minutes = String(Math.floor(ms / 60000)).padStart(2,'0');
  const seconds = String(Math.floor(ms / 1000) % 60).padStart(2,'0');
  byId('shop-time').textContent = minutes+':'+seconds+'.'+Math.floor(ms / 100) % 10;
}

function startTimer(){
  if(!slots.some(Boolean) || document.hidden || runningSince !== undefined) return;
  runningSince = performance.now();
  renderTime();
  timer = setInterval(renderTime,100);
}

function stopTimer(){
  elapsed = elapsedMilliseconds();
  runningSince = undefined;
  clearInterval(timer);
  renderTime();
}

function beginOwnership(){
  if(ownershipSet) return;
  roundAccount = hooks.accountId();
  ownershipSet = true;
}

function shuffled(values){
  const copy = [...values];
  for(let i = copy.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}

function newBoard(){
  const stock = Array.from({length:copiesPerKind}, () => shuffled(kinds)).flat();
  return [...Array(sortingSlots).fill(null), ...stock];
}

function saveBoard(){
  try { localStorage.setItem(storageKey, JSON.stringify({roundId, slots, origins, elapsed:elapsedMilliseconds(), roundAccount, ownershipSet, submitted})); } catch {}
}

function newRoundId(){
  return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
}

function loadBoard(){
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const board = saved?.slots;
    if(!Array.isArray(board) || board.length !== slotCount) return;
    if(!board.every(item => item === null || kinds.includes(item))) return;
    if(!kinds.every(kind => [0, shelfSize, copiesPerKind].includes(board.filter(item => item === kind).length))) return;
    const storedOrigins = saved.origins;
    if(!Array.isArray(storedOrigins) || storedOrigins.length !== sortingSlots) return;
    if(!storedOrigins.every((origin,index) => board[index] === null ? origin === null
      : Number.isInteger(origin) && origin >= sortingSlots && origin < slotCount && board[origin] === null)) return;
    const occupiedOrigins = storedOrigins.filter(origin => origin !== null);
    if(new Set(occupiedOrigins).size !== occupiedOrigins.length) return;
    origins = storedOrigins;
    elapsed = Number.isFinite(saved.elapsed) && saved.elapsed >= 0 ? saved.elapsed : 0;
    roundAccount = typeof saved.roundAccount === 'string' ? saved.roundAccount : null;
    ownershipSet = saved.ownershipSet === true || board.filter(Boolean).length !== stockCount;
    submitted = saved.submitted === true;
    roundId = typeof saved.roundId === 'string' && saved.roundId ? saved.roundId : newRoundId();
    return board;
  } catch {}
}

function rewardCompletion(){
  hooks.rewardShopRound(roundId);
  message.textContent = wonMessage + ' 用時 '+byId('shop-time').textContent+'。';
  byId('shop-ranking').open = true;
  if(submitted) return;
  const completedId = roundId;
  hooks.submitResult('shop',elapsedMilliseconds(),roundAccount,byId('shop-submit-status')).then(ok => {
    if(!ok || completedId !== roundId) return;
    submitted = true;
    saveBoard();
  });
}

function render(){
  shelves.replaceChildren();
  for(let start = 0; start < slotCount; start += shelfSize){
    const shelf = document.createElement('div');
    shelf.className = 'shop-shelf';
    shelf.setAttribute('role','group');
    if(start < sortingSlots){
      shelf.classList.add('shop-sorting-shelf');
      const label = document.createElement('span');
      label.className = 'shop-sorting-label';
      label.textContent = '整理區 '+(start / shelfSize + 1);
      shelf.append(label);
      shelf.setAttribute('aria-label',label.textContent);
    }else{
      shelf.setAttribute('aria-label','第 '+((start - sortingSlots) / shelfSize + 1)+' 層展示貨架');
    }
    for(let index = start; index < start + shelfSize; index++){
      const kind = slots[index];
      const item = document.createElement('button');
      item.className = 'shop-slot';
      item.type = 'button';
      item.dataset.slot = index;
      item.setAttribute('aria-label', (kind ? goods[kind].name : '空格')+'，第 '+(index % shelfSize + 1)+' 格');
      item.disabled = !kind;
      if(kind && index < sortingSlots) item.setAttribute('aria-description','快速點兩下退回原位');
      if(kind){
        const packageArt = document.createElement('img');
        packageArt.className = 'shop-package';
        packageArt.src = 'img/shop/'+kind+'.png';
        packageArt.alt = '';
        packageArt.draggable = false;
        packageArt.setAttribute('aria-hidden','true');
        const label = document.createElement('span');
        label.className = 'shop-item-name';
        label.textContent = goods[kind].name;
        item.append(packageArt,label);
      }
      shelf.append(item);
    }
    shelves.append(shelf);
  }
  const remaining = slots.filter(Boolean).length;
  byId('shop-sort-count').textContent = '已裝籃 '+(basketCount - remaining / shelfSize)+'／'+basketCount;
  again.hidden = remaining !== 0;
  rankedStart.hidden = !remaining || !hooks.accountId() || !ownershipSet || roundAccount === hooks.accountId();
}

function slotButton(index){
  return shelves.querySelector('[data-slot="'+index+'"]');
}

function animateTransfer(before, sprite, target){
  if(!before || !sprite || !target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const end = target.getBoundingClientRect();
  const ghost = sprite.cloneNode(true);
  ghost.classList.add('shop-moving-item');
  Object.assign(ghost.style, {left:before.left+'px',top:before.top+'px',width:before.width+'px',height:before.height+'px'});
  shopGame.append(ghost);
  if(!ghost.animate){
    ghost.remove();
    return;
  }
  const dx = end.left + (end.width - before.width) / 2 - before.left;
  const dy = end.top + (end.height - before.height) / 2 - before.top;
  const animation = ghost.animate([
    {transform:'translate(0,0)'},
    {transform:'translate('+dx+'px,'+dy+'px)',opacity:.3}
  ], {duration:240,easing:'ease-out'});
  animation.onfinish = animation.oncancel = () => ghost.remove();
}

function availableTraySlot(kind){
  let empty = -1;
  for(let start = 0; start < sortingSlots; start += shelfSize){
    const tray = slots.slice(start,start+shelfSize);
    const vacancy = tray.indexOf(null);
    if(vacancy < 0) continue;
    if(tray.includes(kind)) return start + vacancy;
    if(empty < 0 && tray.every(item => item === null)) empty = start;
  }
  return empty;
}

function collect(index){
  const kind = slots[index];
  const target = availableTraySlot(kind);
  if(target < 0){
    message.textContent = '兩組整理區已有其他商品。可以湊齊其中一組，或連點兩下把商品退回。';
    return;
  }
  const sprite = slotButton(index)?.firstElementChild;
  const before = sprite?.getBoundingClientRect?.();
  slots[index] = null;
  slots[target] = kind;
  origins[target] = index;
  lastTrayTap = undefined;
  const start = target - target % shelfSize;
  const matched = slots.slice(start,start+shelfSize).every(item => item === kind);
  if(matched){
    slots.fill(null,start,start+shelfSize);
    origins.fill(null,start,start+shelfSize);
  }
  saveBoard();
  render();
  const tray = shelves.children[start / shelfSize];
  if(matched){
    tray.classList.add('shop-shelf-packed');
    hooks.playShopMatch();
  }
  animateTransfer(before,sprite,matched ? tray : slotButton(target));
  if(!slots.some(Boolean)){
    stopTimer();
    saveBoard();
    rewardCompletion();
    again.focus();
    return;
  }
  message.textContent = matched ? goods[kind].name+'裝成一籃了！' : goods[kind].name+'已送到整理區。';
  slotButton(matched ? slots.findIndex((item,position) => item && position >= sortingSlots) : target)?.focus({preventScroll:true});
}

function returnToShelf(index){
  const origin = origins[index];
  if(origin === null || slots[origin] !== null) return;
  const kind = slots[index];
  const sprite = slotButton(index)?.firstElementChild;
  const before = sprite?.getBoundingClientRect?.();
  slots[origin] = kind;
  slots[index] = null;
  origins[index] = null;
  lastTrayTap = undefined;
  saveBoard();
  render();
  animateTransfer(before,sprite,slotButton(origin));
  message.textContent = goods[kind].name+'已退回原本的貨架。';
  slotButton(origin)?.focus({preventScroll:true});
}

shelves.addEventListener('click',event => {
  const button = event.target.closest('[data-slot]');
  if(!button) return;
  const index = Number(button.dataset.slot);
  if(!slots[index]) return;
  if(index >= sortingSlots){
    collect(index);
    return;
  }
  const now = Date.now();
  if(lastTrayTap?.index === index && now - lastTrayTap.time <= 550){
    returnToShelf(index);
  }else{
    lastTrayTap = {index,time:now};
    message.textContent = '再點一下'+goods[slots[index]].name+'，就能退回原位。';
  }
});

function openSort(){
  if(landmarkPreview.open) landmarkPreview.close();
  if(dialog.open) dialog.close();
  slots ??= loadBoard() ?? newBoard();
  roundId ??= newRoundId();
  saveBoard();
  lastTrayTap = undefined;
  message.textContent = '';
  if(slots.some(Boolean)) beginOwnership();
  render();
  renderTime();
  shopGame.showModal();
  hooks.refreshRankings();
  if(slots.some(Boolean)){
    startTimer();
    saveBoard();
  }else{
    rewardCompletion();
  }
}

byId('shop-preview-start').onclick = openSort;
byId('shop-story-start').onclick = openSort;
shopGame.addEventListener('close',() => {
  stopTimer();
  saveBoard();
  lastTrayTap = undefined;
  openPlaceDetails(places.find(place => place.art === 'shop'));
});
again.onclick = rankedStart.onclick = () => {
  stopTimer();
  elapsed = 0;
  ownershipSet = false;
  submitted = false;
  beginOwnership();
  slots = newBoard();
  roundId = newRoundId();
  origins.fill(null);
  lastTrayTap = undefined;
  saveBoard();
  render();
  byId('shop-submit-status').textContent = '';
  startTimer();
  message.textContent = '新的一批貨到囉！';
  slotButton(sortingSlots)?.focus({preventScroll:true});
};
document.addEventListener('visibilitychange',() => {
  if(!shopGame.open) return;
  if(document.hidden) {stopTimer();saveBoard();}
  else startTimer();
});
window.addEventListener('pagehide',() => {
  if(!shopGame.open) return;
  stopTimer();
  saveBoard();
});
}
