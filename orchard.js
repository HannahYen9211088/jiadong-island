'use strict';
// 劍門果園：摘橘子競賽、電土、竹筒砲
// 依賴 island.js 的 places、player、profile、hooks、islands、onIsland、links、project、camera、ellipse、rect、byId、active、crossing

{
const orchardKey = 'jiadong-island-orchard-v1';
const CANNON_COST = 10;
const GAME_SECONDS = 30;
const BOARD_SIZE = 10;
const kinds = {
  ripe: {points: 1, label: '橘子', chance: .68},
  gold: {points: 3, label: '金橘子', chance: .12},
  green: {points: -1, label: '青橘子', chance: .20}
};

let state = {carbide: 0, fired: 0, board: []};
try {
  const data = JSON.parse(localStorage.getItem(orchardKey)) || {};
  state = {
    carbide: Math.max(0, Math.floor(Number(data.carbide) || 0)),
    fired: Math.max(0, Math.floor(Number(data.fired) || 0)),
    board: Array.isArray(data.board) ? data.board.filter(e => e && typeof e.name === 'string' && Number.isFinite(e.score)).slice(0, BOARD_SIZE) : []
  };
} catch {}
function save(){
  try { localStorage.setItem(orchardKey, JSON.stringify(state)); } catch {}
}

const carbideImg = new Image();
carbideImg.src = 'img/carbide.png';
const orchard = byId('orchard');
const tree = byId('og-tree');
const show = id => ['og-intro', 'og-play', 'og-result'].forEach(name => byId(name).hidden = name !== id);

/* ---------- 電土與竹筒砲的畫面 ---------- */
function updateCarbide(){
  byId('carbide-count').textContent = state.carbide + '／' + CANNON_COST;
  byId('carbide-bar').style.setProperty('--progress', Math.min(1, state.carbide / CANNON_COST) * 100 + '%');
  const ready = state.carbide >= CANNON_COST;
  byId('cannon').hidden = !ready;
  byId('carbide-note').textContent = ready ? '可以放竹筒砲了！' : '集滿 ' + CANNON_COST + ' 個可以放竹筒砲';
}
function gainCarbide(amount, message){
  state.carbide += amount;
  save();
  updateCarbide();
  const card = byId('carbide-card');
  card.classList.remove('gain'); void card.offsetWidth; card.classList.add('gain');
  if(message) byId('status').textContent = message + '（' + state.carbide + '／' + CANNON_COST + '）';
}

/* ---------- 島上隨機出現的電土 ---------- */
const ground = [];
let spawnIn = 6;
const randomBetween = (a, b) => a + Math.random() * (b - a);
function spawnCarbide(){
  for(let tries = 0; tries < 40; tries++){
    const {place: p, outline} = islands[Math.floor(Math.random() * islands.length)];
    const x = p.x + randomBetween(-1, 1) * (p.rx - 14), y = p.y + randomBetween(-1, 1) * (p.ry - 14);
    if(!onIsland({outline}, x, y)) continue;
    if(Math.hypot(x - p.x, y - p.y) < 34) continue;               // 不要卡在建築裡
    if(Math.hypot(x - player.x, y - player.y) < 40) continue;     // 不要直接生在腳邊
    if(links.some(l => Math.hypot(x - l.inner.x, y - l.inner.y) < 18 || Math.hypot(x - l.outer.x, y - l.outer.y) < 18)) continue;
    if(ground.some(g => Math.hypot(x - g.x, y - g.y) < 30)) continue;
    ground.push({x, y, born: performance.now()});
    return;
  }
}

/* ---------- 竹筒砲 ---------- */
let blast;
let audio;
function boom(){
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const now = audio.currentTime;
    const length = audio.sampleRate * 1.2;
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for(let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(1800, now); filter.frequency.exponentialRampToValueAtTime(140, now + 1);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(.9, now); gain.gain.exponentialRampToValueAtTime(.001, now + 1.2);
    noise.connect(filter).connect(gain).connect(audio.destination);
    const thump = audio.createOscillator();
    const thumpGain = audio.createGain();
    thump.frequency.setValueAtTime(110, now); thump.frequency.exponentialRampToValueAtTime(38, now + .45);
    thumpGain.gain.setValueAtTime(.8, now); thumpGain.gain.exponentialRampToValueAtTime(.001, now + .5);
    thump.connect(thumpGain).connect(audio.destination);
    noise.start(now + .55); thump.start(now + .55); thump.stop(now + 1.1);
  } catch {}
}
byId('cannon').onclick = () => {
  if(!active() || crossing || state.carbide < CANNON_COST || blast) return;
  state.carbide -= CANNON_COST;
  state.fired += 1;
  save();
  updateCarbide();
  blast = {x: player.x + 16, y: player.y + 6, start: performance.now()};
  boom();
  byId('status').textContent = '點火……';
  setTimeout(() => { byId('status').textContent = '砰！竹筒砲響遍茄苳島！這是你放的第 ' + state.fired + ' 砲。'; }, 600);
};

function drawCarbide(c, x, y, item, now){
  const s = camera.zoom;
  const bob = Math.sin((now - item.born) / 300) * 1.5 * s;
  const glow = (Math.sin((now - item.born) / 380) + 1) / 2;
  ellipse(c, x, y + 1, (16 + glow * 3) * s, (6 + glow) * s, 'rgba(255,243,176,' + (.35 + glow * .35) + ')');
  ellipse(c, x, y + 2, 11 * s, 3.5 * s, '#29483340');
  if(carbideImg.complete && carbideImg.naturalWidth){
    const w = 28 * s, h = w * carbideImg.naturalHeight / carbideImg.naturalWidth;
    c.drawImage(carbideImg, x - w / 2, y - h + 2 * s + bob, w, h);
  }
  const glint = (Math.sin((now - item.born) / 260) + 1) / 2;
  c.globalAlpha = .45 + glint * .55;
  c.fillStyle = '#fffbe0';
  c.font = Math.round(11 * s) + 'px sans-serif';
  c.textAlign = 'center';
  c.fillText('✦', x + 13 * s, y - 22 * s + bob);
  c.globalAlpha = 1;
}
function drawCannon(c, x, y, now){
  const s = camera.zoom * 1.4;
  const t = (now - blast.start) / 1000;
  c.save();
  c.translate(x, y);
  ellipse(c, 0, 2 * s, 17 * s, 5 * s, '#29483348');
  // 竹筒：斜放在架子上
  c.save();
  c.rotate(-.5);
  const recoil = t > .55 && t < .75 ? -3 * s : 0;
  rect(c, -16 * s + recoil, -16 * s, 36 * s, 11 * s, 5 * s, '#5f9b46');
  rect(c, -16 * s + recoil, -16 * s, 36 * s, 4 * s, 3 * s, '#8fc26a');
  for(const n of [-6, 6]) rect(c, n * s + recoil, -17 * s, 2.5 * s, 13 * s, 1, '#3f7431');
  ellipse(c, 20 * s + recoil, -10.5 * s, 2.5 * s, 5.5 * s, '#2c4a23');
  if(t < .55){
    // 引火的小火花
    const flicker = Math.random() * 2;
    ellipse(c, -13 * s, -18 * s - flicker, 2.5 * s, 3.5 * s, '#ffb347');
    ellipse(c, -13 * s, -18 * s - flicker, 1.2 * s, 2 * s, '#fff3b0');
  }
  if(t > .55 && t < .9){
    const k = (t - .55) / .35;
    ellipse(c, 30 * s, -10 * s, (10 + 18 * k) * s, (8 + 12 * k) * s, 'rgba(255,214,90,' + (1 - k) + ')');
    ellipse(c, 27 * s, -10 * s, (6 + 9 * k) * s, (5 + 6 * k) * s, 'rgba(255,255,230,' + (1 - k) + ')');
  }
  c.restore();
  // 煙
  if(t > .55){
    const k = Math.min(1, (t - .55) / 2);
    for(let i = 0; i < 6; i++){
      const a = i / 6 * Math.PI * 2;
      const r = (10 + 26 * k) * s;
      ellipse(c, 22 * s + Math.cos(a) * r * .8, -30 * s - k * 22 * s + Math.sin(a) * r * .45, (7 + 9 * k) * s, (6 + 7 * k) * s, 'rgba(240,240,236,' + (.85 * (1 - k)) + ')');
    }
  }
  if(t > .6 && t < 2){
    const k = (t - .6) / 1.4;
    c.globalAlpha = 1 - k;
    c.font = Math.round(22 * s) + 'px Huninn,"PingFang TC","Noto Sans TC",sans-serif';
    c.textAlign = 'center';
    c.lineWidth = 5; c.strokeStyle = '#6f5a41'; c.strokeText('砰！', 18 * s, -52 * s - k * 16 * s);
    c.fillStyle = '#ffe27a'; c.fillText('砰！', 18 * s, -52 * s - k * 16 * s);
    c.globalAlpha = 1;
  }
  c.restore();
  if(t > 2.8) blast = undefined;
}

hooks.objects = (c, now) => {
  const list = ground.map(item => ({x: item.x, y: item.y, draw: (x, y) => drawCarbide(c, x, y, item, now)}));
  if(blast) list.push({x: blast.x, y: blast.y, draw: (x, y) => drawCannon(c, x, y, now)});
  return list;
};
hooks.step = dt => {
  if(crossing) return;
  spawnIn -= dt;
  if(spawnIn <= 0){
    if(ground.length < 3) spawnCarbide();
    spawnIn = randomBetween(14, 26);
  }
  const index = ground.findIndex(item => Math.hypot(item.x - player.x, item.y - player.y) < 14);
  if(index >= 0){
    ground.splice(index, 1);
    gainCarbide(1, '撿到 1 個電土！');
  }
};

/* ---------- 摘橘子競賽 ---------- */
let game;
function renderBoard(list, highlight){
  list.replaceChildren();
  if(!state.board.length){
    const empty = document.createElement('li');
    empty.className = 'og-empty';
    empty.textContent = '還沒有紀錄，來當第一名吧！';
    list.append(empty);
    return;
  }
  state.board.forEach((entry, index) => {
    const row = document.createElement('li');
    if(entry === highlight) row.className = 'mine';
    const rank = document.createElement('span'); rank.className = 'og-rank'; rank.textContent = index + 1;
    const name = document.createElement('span'); name.className = 'og-name'; name.textContent = entry.name;
    const score = document.createElement('b'); score.textContent = entry.score + ' 分';
    row.append(rank, name, score);
    list.append(row);
  });
}

hooks.openPlace = place => {
  if(place.name !== '劍門') return false;
  byId('og-info').textContent = place.info;
  const source = byId('og-source');
  source.hidden = !place.source;
  if(place.source) source.href = place.source;
  renderBoard(byId('og-board'));
  show('og-intro');
  orchard.showModal();
  byId('og-start').focus();
  return true;
};

function pickKind(){
  let roll = Math.random();
  for(const [name, kind] of Object.entries(kinds)){
    if((roll -= kind.chance) < 0) return name;
  }
  return 'ripe';
}
function popText(fruit, text, bad){
  const pop = document.createElement('span');
  pop.className = 'og-pop' + (bad ? ' bad' : '');
  pop.textContent = text;
  pop.style.left = fruit.style.left;
  pop.style.top = fruit.style.top;
  tree.append(pop);
  setTimeout(() => pop.remove(), 700);
}
function spawnFruit(){
  if(!game || game.left <= 0) return;
  const fruits = tree.querySelectorAll('.og-fruit:not(.picked)');
  if(fruits.length < 6){
    const kind = pickKind();
    const fruit = document.createElement('button');
    fruit.type = 'button';
    fruit.className = 'og-fruit ' + kind;
    fruit.setAttribute('aria-label', kinds[kind].label);
    let x, y, tries = 0;
    do {
      const angle = Math.random() * Math.PI * 2, radius = Math.sqrt(Math.random());
      x = 50 + Math.cos(angle) * radius * 36;
      y = 36 + Math.sin(angle) * radius * 24;
    } while(tries++ < 12 && [...fruits].some(f => Math.hypot(parseFloat(f.style.left) - x, parseFloat(f.style.top) - y) < 10));
    fruit.style.left = x + '%';
    fruit.style.top = y + '%';
    const life = 1700 - (GAME_SECONDS - game.left) * 18;
    fruit.onclick = () => {
      if(!game || fruit.classList.contains('picked')) return;
      fruit.classList.add('picked');
      const points = kinds[kind].points;
      game.score = Math.max(0, game.score + points);
      byId('og-score').textContent = game.score;
      popText(fruit, (points > 0 ? '+' : '−') + Math.abs(points), points < 0);
      setTimeout(() => fruit.remove(), 260);
    };
    tree.append(fruit);
    setTimeout(() => { if(!fruit.classList.contains('picked')){ fruit.classList.add('gone'); setTimeout(() => fruit.remove(), 300); } }, life);
  }
  game.spawn = setTimeout(spawnFruit, Math.max(260, 480 - (GAME_SECONDS - game.left) * 7));
}
function stopGame(){
  if(!game) return;
  clearTimeout(game.spawn); clearInterval(game.clock); clearTimeout(game.countdown);
  tree.querySelectorAll('.og-fruit,.og-pop').forEach(node => node.remove());
  game = undefined;
}
function startGame(){
  stopGame();
  game = {score: 0, left: GAME_SECONDS};
  byId('og-score').textContent = 0;
  byId('og-time').textContent = GAME_SECONDS;
  show('og-play');
  const count = byId('og-count');
  let n = 3;
  count.hidden = false;
  count.textContent = n;
  const tick = () => {
    if(!game) return;
    n -= 1;
    if(n > 0){ count.textContent = n; game.countdown = setTimeout(tick, 650); return; }
    count.textContent = '開始！';
    game.countdown = setTimeout(() => { count.hidden = true; }, 500);
    spawnFruit();
    game.clock = setInterval(() => {
      game.left -= 1;
      byId('og-time').textContent = game.left;
      byId('og-time').parentElement.classList.toggle('hurry', game.left <= 5);
      if(game.left <= 0) finishGame();
    }, 1000);
  };
  game.countdown = setTimeout(tick, 650);
}
function finishGame(){
  const score = game.score;
  stopGame();
  const entry = {name: profile?.nickname || '旅人', score, at: Date.now()};
  state.board.push(entry);
  state.board.sort((a, b) => b.score - a.score || a.at - b.at);
  state.board = state.board.slice(0, BOARD_SIZE);
  gainCarbide(1);
  const rank = state.board.indexOf(entry);
  byId('og-final').textContent = score;
  byId('og-rank').textContent = rank >= 0 ? '登上排行榜第 ' + (rank + 1) + ' 名！' : '這次沒擠進前 ' + BOARD_SIZE + ' 名，再挑戰一次吧。';
  byId('og-have').textContent = state.carbide;
  byId('og-reward-note').textContent = state.carbide >= CANNON_COST ? '電土夠了，回島上放竹筒砲吧！' : '再收集 ' + (CANNON_COST - state.carbide) + ' 個就能放竹筒砲。';
  renderBoard(byId('og-board2'), entry);
  show('og-result');
  byId('og-again').focus();
}

byId('og-start').onclick = startGame;
byId('og-again').onclick = startGame;
for(const id of ['og-leave', 'og-back']) byId(id).onclick = () => orchard.close();
orchard.addEventListener('close', () => {
  stopGame();
  byId('status').textContent = '離開劍門果園，繼續散步。';
});

updateCarbide();
}
