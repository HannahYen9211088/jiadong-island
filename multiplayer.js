'use strict';

{
const onlineCard = byId('online-card');
const accountDialog = byId('account-dialog');
const accountForm = byId('account-form');
const accountStatus = byId('account-status');
const onlineDialog = byId('online-dialog');
const {url,key,registrationKey} = onlineCard.dataset;
const onlineRoom = 'jiadong-village-walk-v1' + (location.protocol === 'file:' ? '-preview' : '');
const browserKey = visitorKey();
const sessionKey = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const movementEvent = 'position';
const peers = new Map();
const sdk = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm';
let client;
let user;
let presence;
let rankChannel;
let connectionVersion = 0;
let lastPresence = '';
let lastPosition = '';
let lastCheck = 0;
let lastBroadcast = 0;
let onlineCount = null;
let sessions = new Set();
let joined = false;
let rankRequest = 0;

function visitorKey(){
  const name = 'jiadong-island-visitor-v1';
  const id = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  try {
    const existing = localStorage.getItem(name);
    if(existing) return existing;
    localStorage.setItem(name,id);
  } catch {}
  return id;
}

function cleanCharacter(data){
  if(typeof data?.nickname !== 'string' || !data.nickname.trim()) return;
  const character = {nickname:[...data.nickname.trim()].slice(0,16).join(''),body:data.body === '女生' ? '女生' : '男生'};
  character.species = Object.prototype.hasOwnProperty.call(speciesNames,data.species) ? data.species : 'human';
  character.furColor = /^#[0-9a-f]{6}$/i.test(data.furColor) ? data.furColor : defaultFurColor;
  for(const [field,,choices,colorTitle,defaultColor] of options){
    character[field] = choices.includes(data[field]) ? data[field] : choices[0];
    if(colorTitle) character[field+'Color'] = /^#[0-9a-f]{6}$/i.test(data[field+'Color']) ? data[field+'Color'] : defaultColor;
  }
  return character;
}

function drawIdentity(){
  const face = byId('identity-portrait').getContext('2d');
  face.clearRect(0,0,190,170);
  if(profile&&figures) figures.portrait(face,profile);
  byId('identity-nickname').textContent = profile?.nickname ?? '尚未建立角色';
}

function updateAccountUI(){
  accountForm.hidden = !!user;
  byId('account-close').hidden = !user;
  byId('account-card').hidden = !user;
  byId('account-open').textContent = user ? '我的遊戲身分證' : '登入帳號';
  byId('account-setup-open').textContent = user ? '我的遊戲身分證' : '登入或註冊';
  byId('account-title').textContent = user ? '我的遊戲身分證' : '登入茄苳島';
  if(user) drawIdentity();
}

function showAccount(){
  if(user) accountStatus.textContent = '';
  updateAccountUI();
  keys.clear();
  if(!accountDialog.open) accountDialog.showModal();
}
accountDialog.addEventListener('cancel',event=>{if(!user) event.preventDefault();});
const accountSubmitButtons = accountForm.querySelectorAll('button[type="submit"]');
function setAccountReady(ready){
  accountSubmitButtons.forEach(button=>button.disabled=!ready);
}
byId('account-open').onclick = byId('account-setup-open').onclick = showAccount;
onlineCard.onclick = () => {
  keys.clear();
  syncLiveOnlineDisplay();
  updateOnlineList();
  renderDirectory('traveler');
  onlineDialog.showModal();
};

async function aliasFor(name){
  const normalized = name.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
  if(!/^[\p{L}\p{M}\p{N} ._·-]{2,32}$/u.test(normalized) || !/[\p{L}\p{N}]/u.test(normalized)){
    throw Error('請輸入 2–32 個字的姓名。');
  }
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(normalized));
  const hash = Array.from(new Uint8Array(digest),value => value.toString(16).padStart(2,'0')).join('');
  return hash.slice(0,48)+'@accounts.jiadong-island.example.com';
}

async function applyAccount(next){
  let character;
  if(next){
    const result = await client.from('jiadong_characters').select('nickname,avatar').eq('player_id',next.id).maybeSingle();
    if(result.error) throw Error('角色資料暫時無法載入，請稍後再試。');
    if(result.data) character = cleanCharacter({...result.data.avatar,nickname:result.data.nickname});
  }
  riding = false;
  clearCompanions();
  user = next;
  profile = character;
  route = [];
  destination = selected = crossing = undefined;
  keys.clear();
  player = {...start};
  wasNear = hub;
  if(profile){
    enterIsland();
  }else{
    playing = false;
    document.body.classList.remove('playing');
    byId('explore').hidden = true;
    if(user){
      showForm(cleanCharacter(saved.profile));
    }else{
      byId('setup').hidden = true;
      byId('status').textContent = '';
      showAccount();
    }
  }
  updateAccountUI();
  void joinPresence();
  void joinRanking();
  hooks.accountChanged();
  if(user){
    syncNotion({});
    void syncCollageNotion();
  }
}

// 打卡成功後請伺服器把照片寫進 Notion；不帶 landmark 時補送這個帳號尚未同步的打卡。
function syncNotion(body){
  if(!client || !user) return;
  void client.functions.invoke('jiadong-checkin-notion',{body}).catch(() => {});
}

accountForm.addEventListener('submit',async event => {
  event.preventDefault();
  if(!client) {accountStatus.textContent = '目前無法連線。';return;}
  const name = byId('account-name').value;
  const passwordField = byId('account-password');
  const password = passwordField.value;
  const controls = accountForm.querySelectorAll('input,button');
  controls.forEach(control => control.disabled = true);
  accountStatus.textContent = '連線中…';
  try{
    const email = await aliasFor(name);
    if(new TextEncoder().encode(password).length > 72) throw Error('請縮短密碼，最多 72 位元組。');
    if(event.submitter?.value === 'register'){
      const registered = await fetch(url+'/functions/v1/jiadong-register',{
        method:'POST',headers:{apikey:registrationKey,Authorization:'Bearer '+registrationKey,'Content-Type':'application/json'},
        body:JSON.stringify({name,password})
      });
      if(!registered.ok){
        const payload = await registered.json().catch(() => null);
        throw Error(payload?.error || '暫時無法註冊，請稍後再試。');
      }
    }
    const {data,error} = await client.auth.signInWithPassword({email,password});
    if(error || !data.user) throw Error('登入失敗，請確認姓名與密碼。');
    await applyAccount(data.user);
    accountDialog.close();
    (profile ? byId('welcome') : byId('nickname')).focus({preventScroll:true});
  }catch(error){
    accountStatus.textContent = error.message || '連線失敗，請稍後再試。';
  }finally{
    passwordField.value = '';
    controls.forEach(control => control.disabled = false);
  }
});

byId('account-logout').onclick = async () => {
  const button = byId('account-logout');
  button.disabled = true;
  try{
    const {error} = await client.auth.signOut({scope:'local'});
    if(error) throw error;
    await applyAccount(undefined);
    accountStatus.textContent = '已登出。';
  }catch{
    accountStatus.textContent = '暫時無法登出，請稍後再試。';
  }finally{
    button.disabled = false;
  }
};

hooks.accountId = () => user?.id ?? null;
hooks.saveCharacter = async input => {
  const character = cleanCharacter(input);
  if(!user || !character) return false;
  const {nickname,...avatarData} = character;
  try{
    const {error} = await client.from('jiadong_characters').upsert({player_id:user.id,nickname,avatar:avatarData});
    return !error;
  }catch{return false;}
};

function updateOnlineList(){
  const list = byId('online-list');
  list.replaceChildren();
  const status = byId('online-status');
  status.textContent = onlineCount === null
    ? '多人連線暫時無法使用。'
    : '點暱稱可把地圖移到對方的位置。';
  if(playing && profile){
    const self = document.createElement('li');
    self.textContent = profile.nickname+'（你）';
    list.append(self);
  }
  for(const [id,entry] of peers){
    const row = document.createElement('li');
    const locate = document.createElement('button');
    locate.type = 'button';
    locate.className = 'online-locate';
    locate.textContent = entry.character.nickname;
    locate.setAttribute('aria-label','查看 '+entry.character.nickname+' 的位置');
    locate.onclick = () => {
      const latest = peers.get(id);
      if(!latest || !village) return;
      village.focusPlayer(latest.targetX,latest.targetY);
      onlineDialog.close();
    };
    row.append(locate);
    list.append(row);
  }
  if(!list.children.length){
    const empty = document.createElement('li');
    empty.textContent = '目前沒有可顯示的旅人。';
    list.append(empty);
  }
}

function showCount(count){
  const changed = onlineCount !== count;
  onlineCount = count;
  lastRealOnline = count;
  syncLiveOnlineDisplay();
  onlineCard.classList.add('online-connected');
  if(changed && onlineDialog.open) updateOnlineList();
}

function clearPresence(){
  joined = false;
  lastPresence = '';
  lastPosition = '';
  sessions.clear();
  peers.clear();
  showCount(null);
}

function validPosition(data){
  return Number.isFinite(data?.x) && data.x >= -160 && data.x <= 1060
    && Number.isFinite(data.y) && data.y >= -150 && data.y <= 880;
}

function receivePresence(state,ownKey){
  const current = new Set();
  let listChanged = false;
  for(const [id,items] of Object.entries(state)){
    for(const item of items){
      if(typeof item.session === 'string') current.add(item.session);
    }
    if(id === ownKey) continue;
    const sample = items.filter(item => item.character && validPosition(item))
      .sort((a,b) => (b.joinedAt || 0) - (a.joinedAt || 0))[0];
    const character = cleanCharacter(sample?.character);
    const previous = peers.get(id);
    if(!character || typeof sample.session !== 'string'){
      listChanged = peers.delete(id) || listChanged;
      continue;
    }
    if(previous?.session === sample.session){
      listChanged ||= previous.character.nickname !== character.nickname;
      previous.character = character;
      previous.riding = sample.riding === true;
    }else{
      peers.set(id,{session:sample.session,character,riding:sample.riding===true,x:sample.x,y:sample.y,
        targetX:sample.x,targetY:sample.y,facing:sample.facing,updatedAt:performance.now()});
      listChanged = true;
    }
  }
  for(const id of peers.keys()) if(!state[id]){
    peers.delete(id);
    listChanged = true;
  }
  // New listeners need a fresh position from players who are already standing still.
  if([...current].some(session => !sessions.has(session))) lastPosition = '';
  sessions = current;
  showCount(state[ownKey]?.length ? peers.size + (playing && profile ? 1 : 0) : null);
  if(listChanged && onlineDialog.open) updateOnlineList();
}

async function joinPresence(){
  if(!client) return;
  const version = ++connectionVersion;
  const previous = presence;
  const ownKey = user?.id || browserKey;
  const joinedAt = Date.now();
  presence = undefined;
  clearPresence();
  if(previous) await client.removeChannel(previous);
  if(version !== connectionVersion) return;
  const channel = client.channel(onlineRoom,{config:{presence:{key:ownKey}}});
  presence = channel;
  channel.on('presence',{event:'sync'},() => {
    if(presence === channel && joined) receivePresence(channel.presenceState(),ownKey);
  }).on('broadcast',{event:movementEvent},({payload}) => {
    if(presence !== channel || !joined || !validPosition(payload)) return;
    const entry = peers.get(payload.id);
    if(!entry || entry.session !== payload.session) return;
    entry.riding = payload.riding === true;
    entry.targetX = payload.x;
    entry.targetY = payload.y;
    entry.facing = payload.facing === -1 ? -1 : 1;
  }).subscribe(status => {
    if(presence !== channel) return;
    if(status === 'SUBSCRIBED'){
      joined = true;
      publishPosition(performance.now(),ownKey,joinedAt);
    }else clearPresence();
  });
  hooks.onlineFrame = now => {
    if(presence !== channel || !joined || now - lastCheck < 200) return;
    lastCheck = now;
    publishPosition(now,ownKey,joinedAt);
  };
}

function publishPosition(now,ownKey,joinedAt){
  const channel = presence;
  const character = village && playing && profile && byId('setup').hidden
    ? cleanCharacter(profile) : undefined;
  const position = {
    x:Math.round(player.x),y:Math.round(player.y),riding,facing:facing === -1 ? -1 : 1
  };
  const metadata = JSON.stringify(character ?? null);
  if(metadata !== lastPresence){
    lastPresence = metadata;
    lastPosition = '';
    void channel.track({session:sessionKey,joinedAt,character,...(character ? position : {})})
      .then(result => {
        if(result !== 'ok' && presence === channel && lastPresence === metadata) lastPresence = '';
      }).catch(() => {
        if(presence === channel && lastPresence === metadata) lastPresence = '';
      });
    return;
  }

  // Every update fans out to the room. Slow the send rate as more tabs subscribe.
  const listeners = Math.max(sessions.size,1);
  const interval = Math.max(350,1000 * listeners * listeners / 60);
  if(!character || listeners < 2 || now - lastBroadcast < interval) return;
  const signature = JSON.stringify(position);
  if(signature === lastPosition && now - lastBroadcast < Math.max(15000,interval)) return;
  lastPosition = signature;
  lastBroadcast = now;
  void channel.send({type:'broadcast',event:movementEvent,payload:{id:ownKey,session:sessionKey,...position}})
    .then(result => {
      if(result !== 'ok' && presence === channel && lastPosition === signature) lastPosition = '';
    }).catch(() => {
      if(presence === channel && lastPosition === signature) lastPosition = '';
    });
}

hooks.onlineObjects = (context,now) => Array.from(peers.values(), entry => {
  const distance = Math.hypot(entry.x-entry.targetX,entry.y-entry.targetY);
  const moving = distance > 2;
  const elapsed = Math.max(0,now-entry.updatedAt);
  entry.updatedAt = now;
  const step = reducedMotion || distance < 1 ? 1 : 1-Math.exp(-elapsed/160);
  entry.x += (entry.targetX-entry.x)*step;
  entry.y += (entry.targetY-entry.y)*step;
  return {x:entry.x,y:entry.y,draw(x,y){
    if(x < -85 || x > map.clientWidth+85 || y < -35 || y > map.clientHeight+110*camera.zoom) return;
    const pedal=moving && !reducedMotion ? Math.sin(simTime/115) : 0;
    const s=(entry.riding?.62:.56)*camera.zoom;
    if(figures) figures.figure(x,y,s,entry.character,entry.facing,pedal,entry.riding?'bike':null,true);
    context.font = '12px Huninn,sans-serif';
    context.textAlign = 'center';
    const w = context.measureText(entry.character.nickname).width + 14;
    const labelY = y-figureHeight(entry.character)*s-16;
    rect(context,x-w/2,labelY,w,17,8,'#fff0ba');
    context.fillStyle = '#463529';
    context.fillText(entry.character.nickname,x,labelY+12);
  }};
});

function formatTime(ms){
  const sec = Math.floor(ms/1000);
  return Math.floor(sec/60)+' 分 '+(sec%60)+'.'+Math.floor(ms/100)%10+' 秒';
}

function drawRanking(ids,records,game){
  for(const id of ids){
    const list = byId(id);
    list.replaceChildren();
    if(!records.length){
      const empty = document.createElement('li');
      empty.className = 'og-empty';
      empty.textContent = '還沒有玩家上榜。';
      list.append(empty);
    }
    records.forEach((record,index) => {
      const row = document.createElement('li');
      if(record.player_id === user?.id) row.className = 'mine';
      const rank = document.createElement('span');
      rank.className = 'og-rank';
      rank.textContent = index+1;
      const name = document.createElement('span');
      name.className = 'og-name';
      name.textContent = record.nickname;
      const value = document.createElement('b');
      value.textContent = game === 'orange' ? record.value+' 分' : formatTime(record.value);
      row.append(rank,name,value);
      list.append(row);
    });
  }
}

async function refreshRankings(){
  if(!client) return;
  const ticket = ++rankRequest;
  const games = [['orange',['og-board','og-board2']],['shop',['shop-online-board']]];
  const ranks = await Promise.all(games.map(([game]) => client.from('jiadong_records')
    .select('player_id,nickname,value,achieved_at').eq('game',game)
    .order('value',{ascending:game === 'shop'}).order('achieved_at').order('player_id').limit(10)));
  if(ticket !== rankRequest) return;
  ranks.forEach((rank,index) => {
    if(rank.error) return;
    const [game,ids] = games[index];
    drawRanking(ids,rank.data,game);
  });
}
hooks.refreshRankings = () => { void refreshRankings().catch(() => {}); };

hooks.submitResult = async (game,value,account,status) => {
  if(!user || user.id !== account || !profile){
    status.textContent = '登入並開始一局，即可提交成績。';
    return false;
  }
  status.textContent = '正在提交成績…';
  try{
    const result = await client.rpc('submit_jiadong_record',{game_code:game,result:Math.round(value)});
    if(result.error) throw result.error;
    status.textContent = '成績已提交，排行榜保留你的最佳紀錄。';
    hooks.refreshRankings();
    return true;
  }catch{
    status.textContent = '成績暫時無法提交。';
    return false;
  }
};

// 景點打卡照片：存在私人 Storage 的「玩家 ID/」資料夾，不檢查定位。
const checkinBucket = 'jiadong-checkins';

hooks.uploadCheckin = async (spot, blob, path) => {
  if(!client) return {ok:false,reason:'offline'};
  const owner = user?.id;
  if(!owner || !path.startsWith(owner+'/'+spot+'-')) return {ok:false,reason:'login'};
  try{
    const upload = await client.storage.from(checkinBucket).upload(path,blob,{contentType:'image/jpeg',upsert:false});
    // 斷線重試時，原檔可能已經送達，沿用同一路徑補登打卡。
    if(upload.error && Number(upload.error.statusCode)!==409 && upload.error.error!=='Duplicate'){
      return {ok:false,reason:'server'};
    }
    if(user?.id!==owner) return {ok:false,reason:'login'};
    const result = await client.rpc('submit_jiadong_photo',{spot,photo:path});
    if(result.error || user?.id!==owner) return {ok:false,reason:'server'};
    syncNotion({landmark:spot});
    return {ok:true,path};
  }catch{
    return {ok:false,reason:'offline'};
  }
};

// 打卡表只記目前的照片。舊照仍在本人私人資料夾，排除拼貼成品與其他檔案。
hooks.listCheckinHistory = async () => {
  const owner = user?.id;
  if(!client || !owner) return [];
  const rows = [];
  const limit = 100;
  for(let offset=0; user?.id===owner; offset+=limit){
    const {data,error} = await client.storage.from(checkinBucket).list(owner,{
      limit,offset,sortBy:{column:'name',order:'asc'}
    });
    if(error) throw error;
    for(const {name} of data){
      const match = /^([0-6])-(\d{13})(?:-[a-z0-9-]+)?\.jpg$/i.exec(name);
      if(match) rows.push({index:Number(match[1]), at:Number(match[2]), path:owner+'/'+name});
    }
    if(data.length<limit) break;
  }
  return user?.id===owner ? rows : [];
};

hooks.loadCheckins = async () => {
  if(!client || !user) return [];
  const {data,error} = await client.from('jiadong_checkins').select('landmark,photo_path,checked_at').eq('player_id',user.id);
  return error ? [] : data;
};

hooks.photoUrl = async path => {
  if(!client || !user) return null;
  const {data,error} = await client.storage.from(checkinBucket).createSignedUrl(path,3600);
  return error ? null : data.signedUrl;
};

hooks.downloadPhoto = async path => {
  if(!client || !user) return null;
  const {data,error} = await client.storage.from(checkinBucket).download(path);
  return error ? null : data;
};

// 拼貼作品：一人一件，每次儲存都換新檔名，存好後刪掉舊圖，再請伺服器備份到 Notion。
function syncCollageNotion(){
  if(!client || !user) return Promise.resolve(false);
  return client.functions.invoke('jiadong-collage-notion',{body:{}})
    .then(result => !result.error).catch(() => false);
}

hooks.loadCollage = async () => {
  if(!client || !user) return null;
  const {data,error} = await client.from('jiadong_collages').select('image_path,spots,layout,shared,updated_at').eq('player_id',user.id).maybeSingle();
  return error ? null : data;
};

hooks.saveCollage = async ({blob,spots,layout,shared}) => {
  if(!client) return {ok:false,reason:'offline'};
  if(!user) return {ok:false,reason:'login'};
  const path = user.id+'/collage-'+Date.now()+'.jpg';
  try{
    const previous = await hooks.loadCollage();
    const upload = await client.storage.from(checkinBucket).upload(path,blob,{contentType:'image/jpeg',upsert:false});
    if(upload.error) return {ok:false,reason:'server'};
    const result = await client.rpc('save_jiadong_collage',{photo:path,spot_list:spots,arrangement:layout,share:shared});
    if(result.error){
      await client.storage.from(checkinBucket).remove([path]).catch(() => {});
      return {ok:false,reason:'server'};
    }
    if(previous?.image_path && previous.image_path !== path) await client.storage.from(checkinBucket).remove([previous.image_path]).catch(() => {});
    return {ok:true,path,notion:syncCollageNotion()};
  }catch{
    return {ok:false,reason:'offline'};
  }
};

hooks.listCollages = async () => {
  if(!client || !user) return [];
  const {data,error} = await client.rpc('list_jiadong_collages',{max_rows:60});
  if(error || !data?.length) return [];
  const signed = await client.storage.from(checkinBucket).createSignedUrls(data.map(row => row.image_path),3600);
  const urls = new Map((signed.data ?? []).filter(item => item.signedUrl).map(item => [item.path,item.signedUrl]));
  return data.map(row => ({...row,url:urls.get(row.image_path)})).filter(row => row.url);
};

// 照片牆：玩家自己選要不要放上景點照片；牆上只列出有分享的照片與拼貼作品。
hooks.getWallShare = async () => {
  if(!client || !user) return null;
  const {data,error} = await client.from('jiadong_photo_wall').select('shared').eq('player_id',user.id).maybeSingle();
  return error ? null : !!data?.shared;
};

hooks.setWallShare = async share => {
  if(!client || !user) return false;
  const {error} = await client.rpc('set_jiadong_photo_wall',{share:!!share});
  return !error;
};

hooks.listWall = async () => {
  if(!client) return null;
  if(!user) return {login:true,rows:[]};
  const {data,error} = await client.rpc('list_jiadong_wall',{max_rows:300});
  if(error) return null;
  if(!data?.length) return {rows:[]};
  const signed = await client.storage.from(checkinBucket).createSignedUrls(data.map(row => row.image_path),3600);
  const urls = new Map((signed.data ?? []).filter(item => item.signedUrl).map(item => [item.path,item.signedUrl]));
  return {rows:data.map(row => ({...row,url:urls.get(row.image_path)})).filter(row => row.url)};
};

async function joinRanking(){
  try{
    const previous = rankChannel;
    rankChannel = undefined;
    if(previous) await client.removeChannel(previous);
    hooks.refreshRankings();
    if(!user) return;
    rankChannel = client.channel('jiadong-leaderboards')
      .on('postgres_changes',{event:'*',schema:'public',table:'jiadong_records'},hooks.refreshRankings);
    rankChannel.subscribe(status => {
      if(status === 'SUBSCRIBED') hooks.refreshRankings();
    });
  }catch{}
}

async function setupMultiplayer(){
  const {createClient} = await import(sdk);
  client = createClient(url,key,{auth:{detectSessionInUrl:false}});
  const {data,error} = await client.auth.getSession();
  if(error) throw error;
  if(data.session?.user){
    try{
      await applyAccount(data.session.user);
      accountDialog.close();
    }catch(error){
      accountStatus.textContent = error.message;
      await joinPresence();
    }
  }else{
    accountStatus.textContent = '';
    await joinPresence();
  }
  setAccountReady(true);
  hooks.refreshRankings();
  setInterval(() => {
    if(!document.hidden && (byId('orchard').open || byId('shop-sort').open)) hooks.refreshRankings();
  },5000);
}

if(village){
  setAccountReady(false);
  accountStatus.textContent = '正在確認登入狀態…';
  showAccount();
}
if(village && url && key) setupMultiplayer().catch(() => {
  showCount(null);
  accountStatus.textContent = '目前無法連上登入與排行榜服務。';
});
}
