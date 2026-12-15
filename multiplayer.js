'use strict';

{
const onlineCard = byId('online-card');
const accountDialog = byId('account-dialog');
const accountForm = byId('account-form');
const accountStatus = byId('account-status');
const onlineDialog = byId('online-dialog');
const {url,key,registrationKey} = onlineCard.dataset;
const onlineRoom = 'jiadong-multiplayer-v1' + (location.protocol === 'file:' ? '-preview' : '');
const browserKey = visitorKey();
const peers = new Map();
const sdk = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm';
let client;
let user;
let presence;
let rankChannel;
let lastSent = '';
let lastPublish = 0;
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
  for(const [field,,choices,colorTitle,defaultColor] of options){
    character[field] = choices.includes(data[field]) ? data[field] : choices[0];
    if(colorTitle) character[field+'Color'] = /^#[0-9a-f]{6}$/i.test(data[field+'Color']) ? data[field+'Color'] : defaultColor;
  }
  return character;
}

function drawIdentity(){
  const face = byId('identity-portrait').getContext('2d');
  face.clearRect(0,0,190,170);
  if(profile) avatar(face,95,145,2.15,profile,1,0);
  byId('identity-nickname').textContent = profile?.nickname ?? '尚未建立角色';
}

function updateAccountUI(){
  accountForm.hidden = !!user;
  byId('account-card').hidden = !user;
  byId('account-open').textContent = user ? '我的遊戲身分證' : '登入帳號';
  byId('account-setup-open').textContent = user ? '我的遊戲身分證' : '登入或註冊';
  byId('account-title').textContent = user ? '我的遊戲身分證' : '登入茄苳島';
  if(user) drawIdentity();
}

function showAccount(){
  accountStatus.textContent = client ? '' : '正在連線，若持續無法登入請重新整理。';
  updateAccountUI();
  keys.clear();
  accountDialog.showModal();
}
byId('account-open').onclick = byId('account-setup-open').onclick = showAccount;
onlineCard.onclick = () => {
  keys.clear();
  updateOnlineList();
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
    // 沒有雲端角色時，用這台裝置上次捏的造型預填。
    showForm(cleanCharacter(saved.profile));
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
    accountStatus.textContent = profile ? '已登入。' : '已登入，關閉視窗後可捏角色。';
    if(!profile) accountDialog.close();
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
  if(playing && profile){
    const self = document.createElement('li');
    self.textContent = profile.nickname+'（你）';
    list.append(self);
  }
  for(const entry of peers.values()){
    const row = document.createElement('li');
    row.textContent = entry.character.nickname;
    list.append(row);
  }
  if(!list.children.length){
    const empty = document.createElement('li');
    empty.textContent = '目前沒有可顯示的旅人。';
    list.append(empty);
  }
}

function showCount(count){
  byId('online-count').textContent = count === null ? '—' : count+' 人';
  onlineCard.classList.toggle('online-connected',count !== null);
  if(onlineDialog.open) updateOnlineList();
}

async function joinPresence(){
  if(!client) return;
  const previous = presence;
  const ownKey = user?.id || browserKey;
  presence = undefined;
  joined = false;
  lastSent = '';
  peers.clear();
  showCount(null);
  if(previous) await client.removeChannel(previous);
  if(presence) return;
  const channel = client.channel(onlineRoom,{config:{presence:{key:ownKey}}});
  presence = channel;
  channel.on('presence',{event:'sync'},() => {
    if(presence !== channel) return;
    const state = channel.presenceState();
    const present = new Set();
    for(const [id,items] of Object.entries(state)){
      if(id === ownKey) continue;
      const sample = items.filter(item => item.character && Number.isFinite(item.x) && Number.isFinite(item.y))
        .sort((a,b) => (b.time || 0) - (a.time || 0))[0];
      const character = cleanCharacter(sample?.character);
      if(!character || sample.x < 0 || sample.x > 900 || sample.y < 0 || sample.y > 720) continue;
      present.add(id);
      const entry = peers.get(id) ?? {x:sample.x,y:sample.y};
      Object.assign(entry,{targetX:sample.x,targetY:sample.y,character,facing:sample.facing === -1 ? -1 : 1});
      peers.set(id,entry);
    }
    for(const id of peers.keys()) if(!present.has(id)) peers.delete(id);
    showCount(state[ownKey]?.length ? Object.keys(state).length : null);
  }).subscribe(status => {
    if(presence !== channel) return;
    joined = status === 'SUBSCRIBED';
    lastSent = '';
    if(joined) publishPosition();
    else {peers.clear();showCount(null);}
  });
}

function publishPosition(){
  if(!joined || !presence) return;
  const position = playing && profile && byId('setup').hidden
    ? {x:Math.round(player.x/3)*3,y:Math.round(player.y/3)*3,facing,character:cleanCharacter(profile)}
    : {};
  const signature = JSON.stringify(position);
  if(signature === lastSent) return;
  lastSent = signature;
  const channel = presence;
  void channel.track({...position,time:Date.now()}).then(result => {
    if(result !== 'ok' && presence === channel && lastSent === signature) lastSent = '';
  }).catch(() => {
    if(presence === channel && lastSent === signature) lastSent = '';
  });
}

hooks.onlineFrame = now => {
  if(now - lastPublish < 750) return;
  lastPublish = now;
  publishPosition();
};

hooks.onlineObjects = (context,now) => Array.from(peers.values(), entry => {
  const moving = Math.hypot(entry.x-entry.targetX,entry.y-entry.targetY) > 3;
  entry.x += (entry.targetX-entry.x)*.12;
  entry.y += (entry.targetY-entry.y)*.12;
  return {x:entry.x,y:entry.y,draw(x,y){
    avatar(context,x,y,.8*camera.zoom,entry.character,entry.facing,moving ? Math.sin(now/85) : 0);
    context.font = '12px Huninn,sans-serif';
    context.textAlign = 'center';
    const w = context.measureText(entry.character.nickname).width + 14;
    rect(context,x-w/2,y-62*camera.zoom,w,17,8,'#fff0ba');
    context.fillStyle = '#463529';
    context.fillText(entry.character.nickname,x,y-62*camera.zoom+12);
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

hooks.uploadCheckin = async (spot, blob) => {
  if(!client) return {ok:false,reason:'offline'};
  if(!user) return {ok:false,reason:'login'};
  const path = user.id+'/'+spot+'-'+Date.now()+'.jpg';
  try{
    const upload = await client.storage.from(checkinBucket).upload(path,blob,{contentType:'image/jpeg',upsert:false});
    if(upload.error) return {ok:false,reason:'server'};
    const result = await client.rpc('submit_jiadong_photo',{spot,photo:path});
    if(result.error){
      await client.storage.from(checkinBucket).remove([path]).catch(() => {});
      return {ok:false,reason:'server'};
    }
    syncNotion({landmark:spot});
    return {ok:true,path};
  }catch{
    return {ok:false,reason:'offline'};
  }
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
  const {data} = await client.auth.getSession();
  if(data.session?.user){
    try { await applyAccount(data.session.user); }
    catch(error){ accountStatus.textContent = error.message; await joinPresence(); }
  }else{
    await joinPresence();
  }
  hooks.refreshRankings();
  setInterval(() => {
    if(!document.hidden && (byId('orchard').open || byId('shop-sort').open)) hooks.refreshRankings();
  },5000);
}

if(url && key) setupMultiplayer().catch(() => {
  showCount(null);
  accountStatus.textContent = '目前無法連上登入與排行榜服務。';
  byId('error').textContent = '目前連不上登入服務，請確認網路後重新整理。';
});
}
