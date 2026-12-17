'use strict';
// 劍門果園：摘橘子競賽、電土、竹筒砲
// 依賴 island.js 的 places、player、profile、hooks、islands、onIsland、project、camera、ellipse、rect、byId、active、crossing

{
const legacyKey = 'jiadong-island-orchard-v1';
const welcomeGift = 150;
let orchardKey;
const sessions = new Map();
const GAME_SECONDS = 30;
const CANNON_COST = 10;
const BOARD_SIZE = 10;
const kinds = {
  ripe: {points: 1, label: '橘子', chance: .68},
  gold: {points: 3, label: '金橘子', chance: .12},
  green: {points: -5, label: '青橘子', chance: .20}
};

function loadState(key = orchardKey){
  if(!key) return;
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if(!data || typeof data !== 'object') return;
    return {
      carbide: Math.max(0, Math.floor(Number(data.carbide) || 0)),
      fired: Math.max(0, Math.floor(Number(data.fired) || 0)),
      sound: data.soundChosen === true ? data.sound === true : true,
      soundChosen: data.soundChosen === true,
      board: Array.isArray(data.board) ? data.board.filter(e => e && typeof e.name === 'string' && Number.isFinite(e.score)).slice(0, BOARD_SIZE) : [],
      rewardedShopRounds: Array.isArray(data.rewardedShopRounds) ? data.rewardedShopRounds.filter(id => typeof id === 'string') : []
    };
  } catch {}
}
const freshState = () => ({carbide:0, fired:0, board:[], sound:true, soundChosen:false, rewardedShopRounds:[]});
let state = loadState(legacyKey) ?? freshState();

// The original wallet was browser-wide. Only the first player on this browser
// inherits its balance and history. Never top up a returning player's zero.
hooks.startOrchard = () => {
  const account = hooks.accountId();
  if(!account) return;
  const key = legacyKey + ':' + account;
  if(key === orchardKey) return;
  orchardKey = key;
  ground.length = 0;
  spawnIn = 6;
  const previous = loadState() ?? sessions.get(key);
  if(previous) state = previous;
  else {
    const legacy = loadState(legacyKey);
    let inherit = false;
    if(legacy){
      try {
        const owner = legacyKey + ':migrated';
        if(!localStorage.getItem(owner)) localStorage.setItem(owner, account);
        inherit = localStorage.getItem(owner) === account;
      } catch {}
    }
    state = inherit ? legacy : freshState();
    if(legacy?.soundChosen) Object.assign(state,{soundChosen:true, sound:legacy.sound});
    state.carbide += welcomeGift;
    save();
  }
  updateCarbide();
  updateSound();
};

function save(){
  if(!orchardKey) return;
  sessions.set(orchardKey,state);
  try { localStorage.setItem(orchardKey, JSON.stringify(state)); } catch {}
}

const carbideImg = new Image();
carbideImg.src = 'img/carbide.png';
const orchard = byId('orchard');
const tree = byId('og-tree');
const show = id => ['og-intro', 'og-play', 'og-result'].forEach(name => byId(name).hidden = name !== id);

/* ---------- 電土與竹筒砲的畫面 ---------- */
const cannonReady = () => state.carbide >= CANNON_COST;

function updateCarbide(){
  byId('carbide-count').textContent = String(state.carbide);
  byId('cannon-fired-count').textContent = String(state.fired);
  const ready = cannonReady();
  byId('carbide-note').textContent = ready ? '可放 ' + Math.floor(state.carbide / CANNON_COST) + ' 次竹筒炮' : '集滿 10 個即可搭火箭';
  const button = byId('cannon');
  button.classList.toggle('is-ready',ready);
  button.setAttribute('aria-disabled',String(!ready));
}
function gainCarbide(amount, message){
  state.carbide += amount;
  save();
  updateCarbide();
  const card = byId('carbide-card');
  card.classList.remove('gain'); void card.offsetWidth; card.classList.add('gain');
  if(message) byId('status').textContent = message + '（' + String(state.carbide) + '）';
}

hooks.rewardShopRound = roundId => {
  state = loadState() ?? state;
  if(state.rewardedShopRounds.includes(roundId)){
    updateCarbide();
    return;
  }
  state.rewardedShopRounds.push(roundId);
  gainCarbide(1, '理貨完成，獲得 1 個電土！');
};

window.addEventListener('storage', event => {
  if(event.key !== orchardKey) return;
  state = loadState() ?? state;
  updateCarbide();
  updateSound();
});

/* ---------- 島上隨機出現的電土 ---------- */
const ground = [];
let spawnIn = 6;
const randomBetween = (a, b) => a + Math.random() * (b - a);
function spawnCarbide(){
  for(let tries = 0; tries < 40; tries++){
    const {place: p, outline} = islands[Math.floor(Math.random() * (islands.length - 1))];
    const x = p.x + randomBetween(-1, 1) * (p.rx - 14), y = p.y + randomBetween(-1, 1) * (p.ry - 14);
    if(!onIsland({outline}, x, y)) continue;
    if(Math.hypot(x - p.x, y - p.y) < 34) continue;               // 不要卡在建築裡
    if(Math.hypot(x - player.x, y - player.y) < 40) continue;     // 不要直接生在腳邊
    if(Math.hypot(x - p.x, y - (p.y + 30)) < 18) continue;
    if(ground.some(g => Math.hypot(x - g.x, y - g.y) < 30)) continue;
    ground.push({x, y, born: performance.now()});
    return;
  }
}

/* ---------- 竹筒砲 ---------- */
const cannonDialog = byId('cannon-island');
const cannonScene = byId('cannon-scene');
const cannonMessage = byId('cannon-message');
const ignite = byId('cannon-ignite');
const leave = cannonDialog.querySelector('form button');
const fireworks = createCannonFireworks(byId('cannon-fireworks'), cannonScene);
const fireworksMode = byId('fireworks-mode');
const modeKey = 'jiadong-fireworks-mode-v1';
fireworksMode.onchange = () => {
  try { localStorage.setItem(modeKey,fireworksMode.value); } catch {}
};
const soundButton = byId('game-sound');
const music = byId('island-music');
music.volume = .28;
const IGNITION_MS = 650;
let audio;
let firing = false;

function updateSound(){
  soundButton.textContent = state.sound ? '🔊' : '🔇';
  soundButton.setAttribute('aria-pressed', String(state.sound));
  soundButton.title = state.sound ? '關閉音樂與音效' : '開啟音樂與音效';
  syncMusic();
}

function syncMusic(){
  if(!state.sound || document.hidden) fireworks.stopSound();
  if(state.sound && !document.hidden){
    if(music.paused) music.play().catch(() => {});
  }else if(!music.paused){
    music.pause();
  }
}

document.addEventListener('visibilitychange',syncMusic);
for(const type of ['click','keydown']){
  document.addEventListener(type, event => {
    if(event.target.closest?.('#game-sound')) return;
    syncMusic();
  },true);
}

soundButton.onclick = () => {
  state.sound = !state.sound;
  state.soundChosen = true;
  save();
  updateSound();
};
updateSound();

function openCannonIsland(){
  const ready = cannonReady();
  let mode;
  try { mode = localStorage.getItem(modeKey); } catch {}
  fireworksMode.value = mode==='full' || mode==='gentle' ? mode
    : matchMedia('(prefers-reduced-motion: reduce)').matches ? 'gentle' : 'full';
  fireworksMode.disabled = false;
  cannonScene.classList.remove('igniting');
  cannonMessage.textContent = ready ? '現有 ' + state.carbide + ' 個電土，每次點火用 10 個。' : '集滿 10 個電土才能點火。';
  ignite.disabled = !ready;
  cannonDialog.showModal();
}
function soundContext(){
  if(!state.sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if(!Audio) return;
  try {
    if(!audio || audio.state==='closed') audio = new Audio();
    if(audio.state==='suspended' || audio.state==='interrupted') audio.resume().catch(() => {});
    return audio;
  } catch {}
}

function orangePop(){
  const context = soundContext();
  if(!context) return;
  const now = context.currentTime;
  const length = Math.round(context.sampleRate * .072);
  const buffer = context.createBuffer(1,length,context.sampleRate);
  const data = buffer.getChannelData(0);
  for(let i = 0; i < length; i++){
    const t = i / context.sampleRate;
    data[i] = (.65*(Math.random()*2-1)+.35*Math.sin(2*Math.PI*(780*t-4400*t*t)))*Math.exp(-78*t);
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const volume = context.createGain();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(3200,now);
  volume.gain.setValueAtTime(.24,now);
  source.connect(filter).connect(volume).connect(context.destination);
  source.start(now);
}

hooks.playShopMatch = () => {
  const context = soundContext();
  if(!context) return;
  const start = context.currentTime;
  [523.25,659.25,783.99].forEach((frequency,index) => {
    const at = start + index*.085;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(frequency,at);
    volume.gain.setValueAtTime(.001,at);
    volume.gain.exponentialRampToValueAtTime(.13,at+.02);
    volume.gain.exponentialRampToValueAtTime(.001,at+.28);
    tone.connect(volume).connect(context.destination);
    tone.start(at);
    tone.stop(at+.29);
  });
};

hooks.playBell = () => {
  const context = soundContext();
  if(!context) return;
  const start = context.currentTime;
  [0, .14].forEach(offset => {
    const at = start + offset;
    // Crisp metallic striker click + bicycle bell ring partials
    [[1318.5, .15, .42], [2637, .07, .34], [3955.5, .035, .24]].forEach(([freq, peak, dur]) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, at);
      gain.gain.setValueAtTime(.001, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + .006);
      gain.gain.exponentialRampToValueAtTime(.001, at + dur);
      osc.connect(gain).connect(context.destination);
      osc.start(at);
      osc.stop(at + dur + .02);
    });
  });
};

hooks.playWave = () => {
  const context = soundContext();
  if(!context) return;
  const start = context.currentTime;
  // Friendly rising 3-note "Hi~!" greeting marimba
  [523.25, 659.25, 1046.5].forEach((freq, idx) => {
    const at = start + idx * .075;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, at + .06);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(.14, at + .012);
    gain.gain.exponentialRampToValueAtTime(.001, at + .22);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(at + .24);
  });
};

hooks.playHeart = () => {
  const context = soundContext();
  if(!context) return;
  const start = context.currentTime;
  // Warm sparkling harp arpeggio
  [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((freq, idx) => {
    const at = start + idx * .055;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(.11, at + .014);
    gain.gain.exponentialRampToValueAtTime(.001, at + .36);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(at + .38);
  });
};

hooks.playChat = () => {
  const context = soundContext();
  if(!context) return;
  const start = context.currentTime;
  // Bubbly pop + soft speech chime
  const pop = context.createOscillator();
  const popGain = context.createGain();
  pop.type = 'sine';
  pop.frequency.setValueAtTime(420, start);
  pop.frequency.exponentialRampToValueAtTime(840, start + .075);
  popGain.gain.setValueAtTime(.001, start);
  popGain.gain.exponentialRampToValueAtTime(.14, start + .014);
  popGain.gain.exponentialRampToValueAtTime(.001, start + .12);
  pop.connect(popGain).connect(context.destination);
  pop.start(start);
  pop.stop(start + .13);

  const chime = context.createOscillator();
  const chimeGain = context.createGain();
  chime.type = 'triangle';
  chime.frequency.setValueAtTime(987.77, start + .06);
  chimeGain.gain.setValueAtTime(.001, start + .06);
  chimeGain.gain.exponentialRampToValueAtTime(.09, start + .075);
  chimeGain.gain.exponentialRampToValueAtTime(.001, start + .2);
  chime.connect(chimeGain).connect(context.destination);
  chime.start(start + .06);
  chime.stop(start + .22);
};

hooks.playPet = () => {
  const context = soundContext();
  if(!context) return;
  const start = context.currentTime;
  // Playful warm double chirp when petting an animal
  [[520, 700, 0], [660, 880, .1]].forEach(([from, to, offset]) => {
    const at = start + offset;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + .09);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(.12, at + .015);
    gain.gain.exponentialRampToValueAtTime(.001, at + .14);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(at + .15);
  });
};

hooks.playFeed = () => {
  const context = soundContext();
  if(!context) return;
  const start = context.currentTime;
  // Two gentle crunch pops + happy sparkle chime
  [0, .1].forEach(offset => {
    const at = start + offset;
    const len = Math.round(context.sampleRate * .045);
    const buf = context.createBuffer(1, len, context.sampleRate);
    const d = buf.getChannelData(0);
    for(let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-65 * i / context.sampleRate);
    const src = context.createBufferSource();
    src.buffer = buf;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, at);
    const gain = context.createGain();
    gain.gain.setValueAtTime(.16, at);
    src.connect(filter).connect(gain).connect(context.destination);
    src.start(at);
  });
  [783.99, 1046.5].forEach((freq, idx) => {
    const at = start + .18 + idx * .07;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(.12, at + .012);
    gain.gain.exponentialRampToValueAtTime(.001, at + .22);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(at + .24);
  });
};

hooks.playJoin = () => {
  const context = soundContext();
  if(!context) return;
  const start = context.currentTime;
  // Bouncy 4-note companion join fanfare
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    const at = start + idx * .06;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(.12, at + .01);
    gain.gain.exponentialRampToValueAtTime(.001, at + .22);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(at + .24);
  });
};

hooks.playCute = hooks.playWave;

function boom(){
  if(!soundContext()) return;
  try {
    const now = audio.currentTime + IGNITION_MS / 1000;
    const length = Math.round(audio.sampleRate * .95);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for(let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(1800, now); filter.frequency.exponentialRampToValueAtTime(140, now + 1);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(.55, now); gain.gain.exponentialRampToValueAtTime(.001, now + .95);
    noise.connect(filter).connect(gain).connect(audio.destination);
    const thump = audio.createOscillator();
    const thumpGain = audio.createGain();
    thump.frequency.setValueAtTime(122, now); thump.frequency.exponentialRampToValueAtTime(46, now + .32);
    thumpGain.gain.setValueAtTime(.55, now); thumpGain.gain.exponentialRampToValueAtTime(.001, now + .5);
    thump.connect(thumpGain).connect(audio.destination);
    noise.start(now); thump.start(now); thump.stop(now + .55);
  } catch {}
}
hooks.launchCannon = byId('cannon').onclick = () => {
  if(!active() || crossing) return;
  if(!cannonReady()){
    byId('status').textContent = '還差 ' + (CANNON_COST - state.carbide) + ' 個電土，就能飛往竹筒炮島。';
    return;
  }
  if(inCelebrationArea(player.x, player.y)) goTo(cannonIsland);
  else launchToCannonIsland();
};

cannonDialog.addEventListener('cancel', event => {
  if(firing) event.preventDefault();
  else fireworks.stop();
});
// 點離開就停掉音效，不等轉向後瀏覽器排程的 close 事件。
leave.form.addEventListener('submit', () => fireworks.stop());
cannonDialog.addEventListener('close', () => {
  if(!cannonDialog.open && !byId('cannon-fireworks').hidden) fireworks.stop();
});

ignite.onclick = () => {
  if(!cannonDialog.open || firing || ignite.disabled) return;
  state = loadState() ?? state;
  if(!cannonReady()){
    ignite.disabled = true;
    cannonMessage.textContent = '集滿 10 個電土才能點火。';
    updateCarbide();
    return;
  }
  if(!fireworks.prepare()){
    cannonMessage.textContent = '煙火畫面暫時無法開啟，沒有扣電土。請再試一次。';
    return;
  }
  firing = true;
  fireworksMode.disabled = true;
  ignite.disabled = true;
  leave.disabled = true;
  state.carbide -= CANNON_COST;
  state.fired += 1;
  save();
  updateCarbide();
  cannonScene.classList.add('igniting');
  cannonMessage.textContent = '點火中…';
  boom();
  setTimeout(() => {
    cannonScene.classList.remove('igniting');
    cannonMessage.textContent = '第 ' + state.fired + ' 炮發射成功！剩下 ' + state.carbide + ' 個電土。';
    byId('status').textContent = '竹筒炮島・發射成功！附近島民都在歡呼！';
    firing = false;
    leave.disabled = false;
    fireworks.play(soundContext(), fireworksMode.value, completed => {
      if(!completed){
        // 播放途中兩種畫法都失敗才退回本次電土，主動離開仍算點火一次。
        state = loadState() ?? state;
        state.carbide += CANNON_COST;
        state.fired = Math.max(0,state.fired-1);
        save();
        updateCarbide();
        byId('status').textContent = cannonMessage.textContent = '煙火播放中斷，已退回 10 個電土。請再試一次。';
      }
      fireworksMode.disabled = false;
      ignite.disabled = !cannonReady();
    });
    hooks.onCannonFired?.();
  }, IGNITION_MS);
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
hooks.objects = (c, now) => ground.map(item => ({
  x: item.x,
  y: item.y,
  draw: (x, y) => drawCarbide(c, x, y, item, now)
}));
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
  if(place === cannonIsland){openCannonIsland();return true;}
  if(place.name !== '劍門') return false;
  renderLandmarkStory(place, byId('og-info'));
  hooks.clue(place, byId('orchard-clue'));
  const source = byId('og-source');
  source.hidden = !place.source;
  if(place.source) source.href = place.source;
  renderBoard(byId('og-board'));
  hooks.refreshRankings();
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
  const fruits = tree.querySelectorAll('.og-fruit:not(.picked):not(.gone)');
  if(fruits.length < 8){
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
    const life = 1380 - (GAME_SECONDS - game.left) * 14;
    fruit.onclick = () => {
      if(!game || fruit.classList.contains('picked') || fruit.classList.contains('gone')) return;
      fruit.classList.add('picked');
      orangePop();
      const points = kinds[kind].points;
      game.score = Math.max(0, game.score + points);
      if(points < 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches){
        game.shake?.cancel();
        game.shake = tree.animate([
          {transform:'translateX(0)'}, {transform:'translateX(-7px)'},
          {transform:'translateX(6px)'}, {transform:'translateX(-4px)'}, {transform:'translateX(0)'}
        ], {duration:230});
      }
      byId('og-score').textContent = game.score;
      popText(fruit, (points > 0 ? '+' : '−') + Math.abs(points), points < 0);
      setTimeout(() => fruit.remove(), 260);
    };
    tree.append(fruit);
    setTimeout(() => { if(!fruit.classList.contains('picked')){ fruit.classList.add('gone'); setTimeout(() => fruit.remove(), 300); } }, life);
  }
  game.spawn = setTimeout(spawnFruit, Math.max(185, 350 - (GAME_SECONDS - game.left) * 6));
}
function stopGame(){
  if(!game) return;
  game.shake?.cancel();
  clearTimeout(game.spawn); clearInterval(game.clock); clearTimeout(game.countdown);
  tree.querySelectorAll('.og-fruit,.og-pop').forEach(node => node.remove());
  game = undefined;
}
function startGame(){
  stopGame();
  game = {score: 0, left: GAME_SECONDS, account: hooks.accountId()};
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
  const {score, account} = game;
  stopGame();
  const entry = {name: profile?.nickname || '旅人', score, at: Date.now()};
  state.board.push(entry);
  state.board.sort((a, b) => b.score - a.score || a.at - b.at);
  state.board = state.board.slice(0, BOARD_SIZE);
  gainCarbide(1);
  const rank = state.board.indexOf(entry);
  byId('og-final').textContent = score;
  byId('og-rank').textContent = rank >= 0 ? '本機紀錄第 ' + (rank + 1) + ' 名。' : '';
  byId('og-have').textContent = state.carbide;
  byId('og-reward-note').textContent = '拼圖線索在劍門的景點故事裡。';
  renderBoard(byId('og-board2'), entry);
  hooks.submitResult('orange',score,account,byId('orange-submit-status'));
  hooks.refreshRankings();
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
