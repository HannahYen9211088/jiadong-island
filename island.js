'use strict';

const places = [
  {name:'茄苳社區活動中心', type:'社區生活', icon:'🏠', art:'hall', x:255,y:343, info:'位在茄苳路二段141巷31號，是茄苳社區的活動空間。社區關懷據點名冊也記錄了這裡的共餐服務。', source:'https://social.chcg.gov.tw/files/8_20240903082737777_%E6%93%9A%E9%BB%9E349%E5%90%8D%E5%86%8A-%E6%88%AA%E8%87%B31130830_2025.pdf#page=5'},
  {name:'杏林宮',type:'地方信仰',icon:'🏮',art:'temple',x:389,y:232,info:'位於茄苳路二段153號。文化資源調查記載，杏林宮主祀康、趙元帥，是茄苳村的庄頭廟。',source:'https://crgis.rchss.sinica.edu.tw/resources/data_download/temple_list/ChanghuaCounty/5f7053167e23592767519109'},
  {name:'福林宮',type:'地方信仰',icon:'🏮',art:'temple',x:565,y:220,info:'茄苳村的宮廟之一。大村鄉投開票所資料曾以「茄苳路二段241號對面」標示福林宮的位置。',source:'https://web.cec.gov.tw/api/file/e594fc2d-a2d3-4549-ad23-5517ce53e462.pdf#page=17'},
  {name:'劍門',type:'生態花果園',icon:'🍊',art:'orchard',x:689,y:361,info:'劍門生態花果園位於大村鄉，園區以柑橘果園和農村景致為特色。',source:'https://fae.moa.gov.tw/theme_data.php?id=184&theme=field'},
  {name:'夫妻樹',type:'自然景點',icon:'🌳',art:'trees',x:600,y:495,info:'島上的兩株樹並肩而立。現地位置與命名故事待查證。'},
  {name:'再發商店',type:'社區生活',icon:'🧺',art:'shop',x:294,y:505,info:'位於茄苳路二段138號，商業登記的營業項目是日用什貨買賣。這間小店也是島上的街角地標。',source:'https://www.findcompany.com.tw/%E5%86%8D%E7%99%BC%E5%95%86%E5%BA%97/60273031'},
  {name:'淑女祠',type:'地方記憶',icon:'🪷',art:'shrine',x:460,y:403,info:'全名慈悲寺淑女祠，也稱十六仙姑廟。這裡供奉觀世音菩薩，也紀念1976年大村平交道事故中罹難的十六位女學生。',source:'https://www.bigmedia.com.tw/article/1750476614616'},
  {name:'竹筒炮島',type:'遊戲島',icon:'🚀',art:'cannon'}
];
const cannonIsland=places[places.length-1];

const options = [
  ['hair','髮型',['短髮','鮑伯頭','長髮','丸子頭'],'頭髮顏色','#39291f'],
  ['eyes','眼睛',['圓眼','杏眼','亮晶晶'],'眼睛顏色','#47362a'],
  ['face','表情',['微笑','開心','淡定']],
  ['shirt','上衣',['短袖','背心','條紋衫'],'上衣顏色','#d7794d'],
  ['pants','下身',['長褲','短褲','裙子'],'下身顏色','#406779'],
  ['shoe','鞋子',['球鞋','短靴','便鞋'],'鞋子顏色','#423831']
];

const byId = id => document.getElementById(id);
const form = byId('character');
const portrait = byId('portrait').getContext('2d');
const canvas = byId('world');
const ctx = canvas.getContext('2d');
const map = byId('map');
const dialog = byId('dialog');
const landmarkPreview = byId('landmark-preview');
const start = {x:396,y:404};
const storageKey = 'jiadong-island-v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
let profile;
const visited = new Set(Array.isArray(saved.visited) ? saved.visited.filter(name => places.some(place => place.name === name)) : []);
let playing = false;
let player = {...start};
let facing = 1;
let walk = 0;
const keys = new Set();
const buttons = [];
// 給其他玩法（orchard.js）接上的掛勾
const hooks = {objects:()=>[], openPlace:()=>false, clue:()=>{}, rewardShopRound:()=>{}, playShopMatch:()=>{}, playBell:()=>{}, playWave:()=>{}, playHeart:()=>{}, playChat:()=>{}, playPet:()=>{}, playFeed:()=>{}, playJoin:()=>{}, playCute:()=>{}, onCannonFired:()=>{}, accountId:()=>null, saveCharacter:async()=>true, onlineObjects:()=>[], onlineFrame:()=>{}, refreshRankings:()=>{}, submitResult:async()=>false, launchCannon:()=>{}, step:()=>{}, checkinDone:()=>false, renderCheckin:()=>{}, renderAlbum:()=>{}, uploadCheckin:async()=>({ok:false,reason:'offline'}), loadCheckins:async()=>[], photoUrl:async()=>null, accountChanged:()=>{}, photoAdded:()=>{}, checkinPhotos:()=>[], checkinPhoto:async()=>null, downloadPhoto:async()=>null, loadCollage:async()=>null, saveCollage:async()=>({ok:false,reason:'offline'}), listCollages:async()=>[], openCollage:()=>{}, viewImage:()=>{}, listWall:async()=>null, getWallShare:async()=>null, setWallShare:async()=>false};

function persist(){
  if(!hooks.accountId()) saved.profile=profile;
  try {localStorage.setItem(storageKey,JSON.stringify({profile:saved.profile,visited:[...visited]}));} catch {}
}

function label(text, control){
  const node = document.createElement('label');
  node.className = 'field';
  node.append(text,control);
  return node;
}

for(const [key,title,values,colorTitle,defaultColor] of options){
  const select = document.createElement('select');
  select.id = key;
  values.forEach(value => select.add(new Option(value)));
  const humanOnly = !['eyes','face'].includes(key);
  const field = label(title,select);
  field.classList.toggle('human-option',humanOnly);
  byId('customize').append(field);
  if(colorTitle){
    const color = document.createElement('input');
    color.type = 'color';
    color.id = key+'Color';
    color.defaultValue = defaultColor;
    const colorField = label(colorTitle,color);
    colorField.classList.toggle('human-option',humanOnly);
    if(key==='eyes') colorField.classList.add('human-option');
    byId('customize').append(colorField);
  }else{
    byId('customize').append(document.createElement('div'));
  }
}

function readProfile(){
  return Object.fromEntries(Array.from(form.elements).filter(el=>el.id && ['INPUT','SELECT'].includes(el.tagName)).map(el=>[el.id,el.value.trim()]));
}

function showForm(data){
  form.reset();
  if(data) for(const [key,value] of Object.entries(data)){
    const input = byId(key);
    if(input?.form === form) input.value = value;
  }
  byId('setup').hidden = false;
  byId('explore').hidden = true;
  byId('setup-title').textContent = playing ? '更換造型' : '捏出你的角色';
  byId('enter').textContent = playing ? '儲存造型' : '開始散步';
  byId('cancel').hidden = !playing;
  byId('error').textContent = '';
  updateCharacterFields();
  drawPortrait();
}

function updateCharacterFields(){
  const isHuman=byId('species').value==='human';
  for(const field of form.querySelectorAll('.human-option')) field.hidden=!isHuman;
  byId('animal-fur-field').hidden=isHuman;
}

function drawPortrait(){
  if(figures) figures.portrait(portrait,readProfile());
}

form.addEventListener('input',drawPortrait);
byId('species').addEventListener('change',updateCharacterFields);
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const next = readProfile();
  if(!next.nickname){byId('error').textContent='請輸入綽號。';byId('nickname').focus();return;}
  // 每位旅人都要綁定帳號，打卡照片才能存進雲端並彙整。
  if(!hooks.accountId()){byId('error').textContent='請先登入或註冊，才能登上茄苳島。';byId('account-setup-open').click();return;}
  const submit=byId('enter');
  submit.disabled=true;
  const stored=await hooks.saveCharacter(next);
  submit.disabled=false;
  if(!stored){byId('error').textContent='角色暫時無法儲存，請稍後再試。';return;}
  profile = next;
  persist();
  enterIsland();
  byId('welcome').focus({preventScroll:true});
  if(matchMedia('(max-width: 720px)').matches) map.scrollIntoView({block:'start'});
});
byId('edit').onclick=()=>{if(crossing)return;destination=undefined;selected=undefined;keys.clear();showForm(profile);byId('nickname').focus();};
byId('cancel').onclick=()=>{if(playing){enterIsland();byId('edit').focus();}};

function enterIsland(){
  hooks.startOrchard();
  refreshBike();
  if(!playing && map.clientWidth<720){
    camera.zoom=1.22;
    village.focusPlayer(439,371);
  }
  playing=true;
  document.body.classList.add('playing');
  byId('setup').hidden=true;
  byId('explore').hidden=false;
  byId('welcome').textContent=profile.nickname+'，歡迎來到茄苳';
  buttons.forEach(button=>button.disabled=false);
  byId('status').textContent='點島民聊天送愛心，點小動物摸摸、餵食或邀牠一起散步！';
  updateCount();
}

function updateCount(){
  const landmarks=places.slice(0,-1);
  const count=landmarks.filter(place=>visited.has(place.name)).length;
  byId('count').textContent='走訪 '+count+'／'+landmarks.length+' 個景點';
  byId('progress').style.setProperty('--progress',count/landmarks.length*100+'%');
  places.forEach((place,index)=>{
    buttons[index].classList.toggle('visited',visited.has(place.name));
    byId('spots').children[index].classList.toggle('visited',visited.has(place.name));
  });
}

function openPlace(place){
  visited.add(place.name);
  persist();
  updateCount();
  byId('status').textContent='抵達 '+place.name;
  const preview=landmarkPreviews[place.name];
  if(!preview){
    openPlaceDetails(place);
    return;
  }
  byId('shop-preview-start').hidden=place.art!=='shop';
  byId('landmark-preview-title').textContent=place.name;
  Object.assign(byId('landmark-preview-image'),landmarkImage(...preview));
  byId('landmark-preview-continue').onclick=()=>{
    landmarkPreview.close();
    openPlaceDetails(place);
  };
  landmarkPreview.showModal();
}

function openPlaceDetails(place){
  if(hooks.openPlace(place))return;
  byId('shop-story-start').hidden=place.art!=='shop';
  byId('category').textContent=place.type;
  byId('spot-title').textContent=place.name;
  renderLandmarkStory(place, byId('description'));
  const source=byId('source');
  source.hidden=!place.source;
  if(place.source) source.href=place.source;
  hooks.clue(place, byId('place-clue'));
  dialog.showModal();
}

function goTo(place){
  if(!active()) return;
  if(place===cannonIsland&&!inCelebrationArea(player.x,player.y)){hooks.launchCannon();return;}
  if(!active()||!setDestination(arrival(place),place))return;
  keys.clear();selected=place;
  byId('status').textContent='正在前往 '+place.name;
}

function ellipse(c,x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
// 部分手機已支援 3D 地圖，卻沒有 Canvas 的 roundRect。
function roundedPath(c,x,y,w,h,r){
  if(c.roundRect) return c.roundRect(x,y,w,h,r);
  r=Math.min(r,w/2,h/2);
  c.moveTo(x+r,y);
  c.arcTo(x+w,y,x+w,y+h,r);
  c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);
  c.arcTo(x,y,x+w,y,r);
  c.closePath();
}
function rect(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();roundedPath(c,x,y,w,h,r);c.fill();
}
function polygon(c,points,color,outline=false){
  c.fillStyle=color;c.beginPath();
  points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.closePath();c.fill();
  if(outline) inkPath(c, 1.7 * camera.zoom);
}
function inkPath(c,width){
  c.save();c.lineJoin='round';c.lineWidth=width;c.strokeStyle='#523c2d';c.stroke();c.restore();
}
function stroke(c,points,width,color){
  c.beginPath();c.lineCap='round';c.lineJoin='round';c.lineWidth=width;c.strokeStyle=color;
  points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.stroke();
}

function avatar(c,x,y,scale,a,direction,step){
  if(a.species!=='human' && Object.prototype.hasOwnProperty.call(speciesNames,a.species)){
    animalAvatar(c,x,y,scale,a,direction,step);
    return;
  }
  ellipse(c,x,y+2,15*scale,4*scale,'#65473543');
  c.save();c.translate(x,y);c.scale(scale,scale);
  const ink='#513629';
  const skin='#f8cf9c';
  const hair=a.hairColor||'#573927';
  const shirt=a.shirtColor||'#ce694f';
  const pants=a.pantsColor||'#45687e';
  const shoe=a.shoeColor||'#714634';
  const faceX=direction*1.4;
  const longHair=a.hair==='長髮';
  const bob=a.hair==='鮑伯頭';
  const bun=a.hair==='丸子頭';
  const outlinedRect=(x,y,w,h,r,color)=>{
    rect(c,x,y,w,h,r,color);
    inkPath(c,2.4);
  };
  const outlinedOval=(x,y,rx,ry,color)=>{
    ellipse(c,x,y,rx,ry,color);
    inkPath(c,2.4);
  };

  for(const side of [-1,1]){
    const lift=side*step;
    const foot=side*6+direction*lift*.65;
    outlinedRect(foot-3.3,-16+lift,6.6,13,2.4,a.pants==='長褲'?pants:skin);
    const boot=a.shoe==='短靴';
    outlinedRect(foot-4+direction,-(boot?9:5)+lift,10,boot?9:5,2.7,shoe);
    if(a.shoe==='球鞋') stroke(c,[[foot-2+direction,-1.8+lift],[foot+4+direction,-1.8+lift]],1.4,'#fff3d3');
  }
  if(a.pants==='裙子'){
    c.beginPath();
    c.moveTo(-10,-18);c.lineTo(9,-18);
    c.quadraticCurveTo(10,-13,13,-9);
    c.quadraticCurveTo(0,-5,-13,-9);
    c.closePath();c.fillStyle=pants;c.fill();inkPath(c,2.4);
    stroke(c,[[-4,-14],[-5,-10]],1,'#fff0d480');
  }else{
    outlinedRect(-10,-19,20,a.pants==='短褲'?10:6,3,pants);
    if(a.pants==='短褲') stroke(c,[[0,-13],[0,-10]],1.3,ink);
  }
  if(longHair||bob) outlinedRect(-17,-54,34,longHair?36:29,12,hair);

  for(const side of [-1,1]){
    const swing=side*step*.75;
    c.save();c.translate(side*9,-26);c.rotate(side*.18+swing*.10);
    outlinedRect(-3.5,-3,7,14,3.5,a.shirt==='背心'?skin:shirt);
    outlinedOval(0,8.6,2.8,3.1,skin);
    c.restore();
  }
  outlinedRect(-10.8,-30,21.6,13.5,4.5,shirt);
  if(a.shirt==='條紋衫'){
    for(const y of [-26,-22,-19]) stroke(c,[[-8,y],[8,y]],1.5,'#fff1d4');
  }else{
    stroke(c,[[-6,-25],[-7,-20]],1.3,'#fff3d58a');
  }
  if(a.shirt==='背心'){
    stroke(c,[[-8,-28],[-6,-25]],1.4,ink);
    stroke(c,[[8,-28],[6,-25]],1.4,ink);
  }

  if(a.chief){
    // Dark vest, olive shirt, silver hair and glasses from the portrait reference.
    outlinedRect(-11,-29,22,12,2.8,'#354653');
    polygon(c,[[-5,-29],[5,-29],[3,-19],[-3,-19]],'#6c7554');
    stroke(c,[[0,-24],[0,-17]],1,'#d0ccc4');
    for(const side of [-1,1]){
      stroke(c,[[side*7,-24.5],[side*7,-20]],1.3,'#f3c769');
    }
  }

  if(bun){
    outlinedOval(6,-58,6.8,6.2,hair);
    stroke(c,[[3,-61],[7,-62],[9,-60]],1.3,'#f8b8878a');
  }
  const cheekWidth=a.body==='女生'?16:15.4;
  outlinedOval(faceX-15,-40,3.4,4.1,skin);
  outlinedOval(faceX+15,-40,3.4,4.1,skin);
  outlinedOval(faceX,-42,cheekWidth,15.2,skin);
  c.beginPath();
  c.moveTo(faceX-15.7,-42);
  c.bezierCurveTo(faceX-20,-56,faceX-7,-61,faceX+2,-58);
  c.bezierCurveTo(faceX+14,-58,faceX+18,-52,faceX+15.5,-42);
  c.quadraticCurveTo(faceX+8,-43,faceX+4,-49);
  c.quadraticCurveTo(faceX-3,-43,faceX-15.7,-42);
  c.closePath();c.fillStyle=hair;c.fill();inkPath(c,2.5);
  c.beginPath();c.moveTo(faceX-12,-51);c.quadraticCurveTo(faceX-6,-56,faceX+1,-54);
  c.strokeStyle='#ffca9e93';c.lineWidth=1.5;c.lineCap='round';c.stroke();
  if(longHair||bob){
    stroke(c,[[faceX-15,-47],[faceX-16,-39],[faceX-15,-35]],3,hair);
    stroke(c,[[faceX+15,-46],[faceX+16,-39],[faceX+15,-35]],3,hair);
  }
  for(const side of [-1,1]){
    const ex=faceX+side*6.2;
    const bright=a.eyes==='亮晶晶';
    ellipse(c,ex,-39.5,a.eyes==='杏眼'?2.3:1.75,bright?2.8:2.05,a.eyesColor||ink);
    if(bright) ellipse(c,ex-.45,-40.6,.56,.62,'#fffdf0');
    ellipse(c,faceX+side*10.4,-35,2.5,1.15,'#e58f72');
  }
  if(a.chief){
    for(const side of [-1,1]){
      c.beginPath();
      roundedPath(c,faceX+side*6.2-5,-43,10,6.6,1.8);
      c.strokeStyle='#64646b';
      c.lineWidth=1.15;
      c.stroke();
    }
    stroke(c,[[faceX-1.3,-41.4],[faceX+1.3,-41.4]],1.05,'#64646b');
  }
  if(a.face==='開心'){
    ellipse(c,faceX,-33,3.1,2.3,'#8e4737');
    ellipse(c,faceX,-32.2,1.5,.65,'#ed9b88');
  }else if(a.face==='淡定'){
    stroke(c,[[faceX-1.8,-33],[faceX+1.8,-33]],1.3,ink);
  }else{
    c.beginPath();c.moveTo(faceX-2.8,-34);c.quadraticCurveTo(faceX,-30.2,faceX+2.8,-34);
    c.strokeStyle='#864837';c.lineWidth=1.55;c.stroke();
  }
  c.restore();
}

const hub=places[0];
const spreadX=x=>Math.round(450+(x-450)*1.32);
const spreadY=y=>Math.round(360+(y-360)*1.38);
const islandDesign=[
  [spreadX(450),spreadY(354),124,126,'#a7c857','起點'],
  [spreadX(296),spreadY(174),86,80,'#b4ce5f','步行'],
  [spreadX(556),spreadY(145),82,78,'#c1d461','步行'],
  [spreadX(739),spreadY(427),86,86,'#afcb59','步行'],
  [spreadX(704),spreadY(255),90,78,'#a1c65b','步行'],
  [spreadX(421),spreadY(563),90,78,'#a8ca65','步行'],
  [spreadX(179),spreadY(445),86,82,'#a9c677','步行'],
  [spreadX(112),spreadY(153),68,62,'#c2d36b','火箭']
];
const islands=places.map((place,index)=>{
  const [x,y,rx,ry,color,transport]=islandDesign[index];
  Object.assign(place,{x,y,rx,ry,color,transport});
  const outline=new Path2D();
  outline.moveTo(x-rx,y);
  outline.bezierCurveTo(x-rx,y-ry*.67,x-rx*.68,y-ry,x+rx*.04,y-ry);
  outline.bezierCurveTo(x+rx*.68,y-ry,x+rx,y-ry*.55,x+rx,y+ry*.04);
  outline.bezierCurveTo(x+rx,y+ry*.65,x+rx*.65,y+ry,x-rx*.03,y+ry);
  outline.bezierCurveTo(x-rx*.73,y+ry,x-rx,y+ry*.5,x-rx,y);
  outline.closePath();
  return {place,outline};
});
const arrival=place=>({x:place.x,y:place.y+34});
const piazza=arrival(hub);
const [plaza,xing,fu,gate,pair,store,shrine]=places.map(arrival);
const pt=(x,y)=>({x:spreadX(x),y:spreadY(y)});
const west=pt(217,361), north=pt(394,197), east=pt(690,385), south=pt(552,570);
const trailOrder=[hub,places[5],places[3],places[4],places[2],places[1],places[6]];
// Each shared intersection is a node on the walking network.
const mainRoad=[north,pt(387,291),pt(390,365),plaza,pt(467,480),store];
const crossStreet=[west,mainRoad[2],plaza,pt(571,371),east];
const communityTrail=[store,pt(312,581),shrine,west,pt(230,244),xing,north,fu,
  pt(633,212),pair,east,pt(739,402),gate,pt(668,524),south,store];
const paths=[communityTrail,mainRoad,crossStreet,[fu,crossStreet[3],south]];
const roads=paths.map(points=>points.map(({x,y})=>[x,y]));
const graph=new Map();
for(const path of paths) path.forEach((a,i)=>{
  if(!graph.has(a))graph.set(a,new Set());
  if(i){graph.get(a).add(path[i-1]);graph.get(path[i-1]).add(a);}
});
function pathTo(origin,place){
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const nodes=new Set(graph.keys());
  const start=[...nodes].sort((a,b)=>distance(origin,a)-distance(origin,b))[0];
  const goal=[...nodes].find(p=>distance(p,arrival(place))<1);
  const costs=new Map([[start,0]]),prev=new Map();
  while(nodes.size){
    const a=[...nodes].sort((a,b)=>(costs.get(a)??Infinity)-(costs.get(b)??Infinity))[0];
    if(a===goal)break;
    nodes.delete(a);
    for(const b of graph.get(a)){
      const cost=costs.get(a)+distance(a,b);
      if(cost<(costs.get(b)??Infinity)){prev.set(b,a);costs.set(b,cost);}
    }
  }
  const result=[];
  for(let p=prev.get(goal);p;p=prev.get(p))result.unshift({to:p});
  return result;
}
const camera = {angle:-.12,zoom:1};
let projection = .70;
let village;
let figures;
const worldObstacles=[];
function isBlocked(x,y,pad=6){
  for(const o of worldObstacles){
    if(o.rx!==undefined){
      const dx=(x-o.x)/(o.rx+pad), dy=(y-o.z)/(o.ry+pad);
      if(dx*dx+dy*dy<1) return true;
    }else if(Math.abs(x-o.x)<o.hw+pad && Math.abs(y-o.z)<o.hd+pad){
      return true;
    }
  }
  return false;
}
function segmentBlocked(a,b){
  const dist=Math.hypot(b.x-a.x,b.y-a.y);
  const steps=Math.max(1,Math.ceil(dist/14));
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    if(isBlocked(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,6)) return true;
  }
  return false;
}
function nearestWalkable(target){
  if(canWalk(target.x,target.y)) return target;
  for(let r=16;r<=84;r+=14){
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      const cand={x:target.x+Math.cos(a)*r,y:target.y+Math.sin(a)*r};
      if(canWalk(cand.x,cand.y)) return cand;
    }
  }
  return null;
}
function pathBetween(origin,target){
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const nodes=new Set(graph.keys());
  const startNode=[...nodes].sort((a,b)=>distance(origin,a)-distance(origin,b))[0];
  const goalNode=[...nodes].sort((a,b)=>distance(target,a)-distance(target,b))[0];
  const costs=new Map([[startNode,0]]),prev=new Map();
  while(nodes.size){
    const a=[...nodes].sort((a,b)=>(costs.get(a)??Infinity)-(costs.get(b)??Infinity))[0];
    if(a===goalNode)break;
    nodes.delete(a);
    for(const b of graph.get(a)){
      const cost=costs.get(a)+distance(a,b);
      if(cost<(costs.get(b)??Infinity)){prev.set(b,a);costs.set(b,cost);}
    }
  }
  const result=[];
  for(let p=goalNode;p;p=prev.get(p))result.unshift({to:p});
  return result;
}
const center = {x:450,y:361};
const cameraHome = {x:450,y:370};
const random=rng(7157);
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const walkable=document.createElement('canvas').getContext('2d');
const onIsland=(island,x,y)=>walkable.isPointInPath(island.outline,x,y);
const celebrationGround=islands[islands.length-1];
const inCelebrationArea=(x,y)=>onIsland(celebrationGround,x,y);
function touchesResident(x,y,fromX=player.x,fromY=player.y){
  if(typeof residents==='undefined') return false;
  const pr=riding?19:16;
  for(const r of residents){
    if(r.x===undefined||isFollowingPet(r)) continue;
    const min=pr+(r.radius||16);
    const nextDist=Math.hypot(x-r.x,y-r.y);
    if(nextDist>=min*.84) continue;
    const curDist=Math.hypot(fromX-r.x,fromY-r.y);
    // Allow moving away or tangent so the player can never get trapped beside a passing cyclist
    if(nextDist<curDist-.05) return true;
  }
  return false;
}
function canWalk(x,y,ignorePeople=false){
  return x>=-115&&x<=1015&&y>=-100&&y<=825
    &&inCelebrationArea(x,y)===inCelebrationArea(player.x,player.y)
    &&!isBlocked(x,y,riding?8:5)
    &&(ignorePeople||!touchesResident(x,y));
}
const plants=[];
const flowers=[];

function interpolate(a,b,t){return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};}

const fieldTexture=Array.from({length:280},()=>({
  x:random()*1040-70,y:random()*840-60,size:1+random()*2,tone:random()
}));
function nearRoad(x,y,clearance){
  return roads.some(road=>road.some(([ax,ay],index)=>{
    if(index===0)return false;
    const [bx,by]=road[index-1];
    const dx=bx-ax,dy=by-ay;
    const lengthSquared=dx*dx+dy*dy;
    const t=lengthSquared?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/lengthSquared)):0;
    return Math.hypot(x-ax-t*dx,y-ay-t*dy)<clearance;
  }));
}
for(const road of [mainRoad,crossStreet]){
  for(let index=1;index<road.length;index++){
    const {x,y}=road[index-1], end=road[index];
    const dx=end.x-x,dy=end.y-y,length=Math.hypot(dx,dy);
    for(let step=36;step<length-24;step+=68){
      for(const side of [-1,1]){
        const tx=x+dx*step/length-dy*side*52/length;
        const ty=y+dy*step/length+dx*side*52/length;
        if(nearRoad(tx,ty,42)||places.some(p=>Math.hypot(p.x-tx,p.y-ty)<64))continue;
        if(!plants.some(p=>Math.hypot(p.x-tx,p.y-ty)<52)) plants.push({x:tx,y:ty,size:.47,variant:0});
      }
    }
  }
}
for(let i=0;i<320;i++){
  const x=-125+random()*1150,y=-105+random()*930;
  if(nearRoad(x,y,42)||places.some(p=>Math.hypot(x-p.x,y-p.y)<62))continue;
  if(i%5===0&&!plants.some(p=>Math.hypot(x-p.x,y-p.y)<66)){
    plants.push({x,y,size:.45+random()*.22,variant:i%3});
  }else flowers.push({x,y,variant:i%3});
}

function project(x,y,z=0){
  const angle=camera.angle;
  const dx=x-center.x,dy=y-center.y;
  return [
    cameraHome.x+(dx*Math.cos(angle)-dy*Math.sin(angle))*camera.zoom,
    cameraHome.y+((dx*Math.sin(angle)+dy*Math.cos(angle))*projection-z)*camera.zoom
  ];
}
function fromScreen(x,y){
  const dx=(x-cameraHome.x)/camera.zoom;
  const dy=(y-cameraHome.y)/(camera.zoom*projection);
  const angle=camera.angle;
  return {x:center.x+dx*Math.cos(angle)+dy*Math.sin(angle),y:center.y-dx*Math.sin(angle)+dy*Math.cos(angle)};
}
function rng(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
const residents = createResidents();
let residentSprites = [];
let riding = false;
let pace = 1;
let simTime = 0;
function refreshBike(){
  const bike=byId('bike');
  bike.hidden=!profile;
  bike.textContent=riding?'🚲 下車':'🚲 騎單車';
  bike.setAttribute('aria-pressed',String(riding));
}
function refreshSpeed(){
  const btn=byId('speed');
  if(!btn) return;
  btn.textContent=pace>1?'⏩ 2× 快轉中':'⏩ 快轉';
  btn.setAttribute('aria-pressed',String(pace>1));
}
byId('bike').onclick=()=>{
  if(!active() || crossing) return;
  riding=!riding;
  refreshBike();
  if(riding){
    hooks.playBell?.();
    spawnReaction(player.x,player.y,'🚲',2);
    byId('status').textContent='上車囉！點地面或用方向鍵沿路騎車，按 🔔 可按鈴！';
  }else{
    byId('status').textContent='下車散步囉！';
  }
};
byId('speed').onclick=()=>{
  pace=pace>1?1:2;
  refreshSpeed();
  byId('status').textContent=pace>1?'已開啟 2× 快轉步調！再按一次切回悠閒慢步。':'已切回 1× 悠閒散步步調。';
};
refreshSpeed();
byId('act-wave').onclick=()=>interactAction('wave');
byId('act-heart').onclick=()=>interactAction('heart');
byId('act-chat').onclick=()=>interactAction('chat');
byId('act-bell').onclick=()=>interactAction('bell');
byId('chat-box').addEventListener('submit',event=>{
  event.preventDefault();
  const input=byId('chat-input');
  const val=input.value.trim();
  if(!val){input.focus();return;}
  input.value='';
  submitPlayerChat(val);
});
byId('chat-random').onclick=()=>{
  const phrase=quickChatPhrases[quickChatIndex++%quickChatPhrases.length];
  byId('chat-input').value='';
  submitPlayerChat(phrase);
};
byId('chat-close').onclick=closeChatBox;
for(const chip of byId('chat-presets').querySelectorAll('.chat-chip')){
  chip.onclick=()=>{
    byId('chat-input').value='';
    submitPlayerChat(chip.textContent);
  };
}
hooks.onCannonFired=()=>{
  spawnReaction(player.x,player.y,'🧨',5);
  triggerNearbyReplies('cannon');
};
setupDirectory();

function drawWorld(now){
  village.render();
  if(figures) figures.begin();
  const c=ctx;
  c.setTransform(1,0,0,1,0,0);
  c.clearRect(0,0,canvas.width,canvas.height);
  c.scale(canvas.width/map.clientWidth,canvas.height/map.clientHeight);
  residentSprites=residents.map(entry=>residentSprite(c,simTime,entry));
  separateResidents(residentSprites);
  const chiefSprite=residentSprites.find(r=>r.entry.appearance?.chief);
  if(chiefSprite) chiefLivePos={x:chiefSprite.x,y:chiefSprite.y};
  village.updateChiefPin();
  const objects=[...residentSprites,...hooks.objects(c,now),...hooks.onlineObjects(c,now)];
  for(const object of objects){
    [object.sx,object.sy]=project(object.x,object.y);
  }
  objects.sort((a,b)=>a.sy-b.sy).forEach(p=>p.draw(p.sx,p.sy));
  if(playing&&crossing?.mode!=='火箭'){
    const [x,y]=project(player.x,player.y);
    const s=(riding?.68:.62)*camera.zoom;
    ellipse(c,x,y+1,22*camera.zoom,6.5*camera.zoom,'#fff8d5');
    inkPath(c,1.3);
    ellipse(c,x,y+1,18*camera.zoom,4.5*camera.zoom,'#45ba96');
    if(figures) figures.figure(x,y,s,profile,facing,walk,riding?'bike':null,true,'#d65539');
    c.font='13px Huninn,"PingFang TC","Noto Sans TC",sans-serif';c.textAlign='center';
    const width=c.measureText(profile.nickname).width+20;
    const bottom=y+9*camera.zoom,top=y-figureHeight(profile)*s-20;
    const labelY=nearPin(x,bottom+10,width/2,28)&&!nearPin(x,top+10,width/2,28)?top:bottom;
    rect(c,x-width/2,labelY,width,20,10,'#baf7df');inkPath(c,1.6);
    c.fillStyle='#284b41';
    c.fillText(profile.nickname,x,labelY+14.5);
  }
  if(figures) figures.finish();
  if(playing && !crossing) drawChatter(c,now);
  if(playing) drawReactions(c,now);
  drawPlayerBubble(c,now);
  if(crossing?.mode==='火箭'){
    const altitude=reducedMotion?0:65*Math.sin(Math.PI*crossing.progress);
    const [x,y]=project(player.x,player.y,altitude);
    c.save();
    c.translate(x,y);
    c.scale(facing,1);
    c.font=(42*camera.zoom)+'px sans-serif';
    c.textAlign='center';
    c.fillText('🚀',0,0);
    c.restore();
  }
}

let route=[];
let destination;
let selected;
let crossing;
let lastFrame=0;
let wasNear=hub;
const movement=new Map([['arrowleft',[-1,0]],['a',[-1,0]],['arrowright',[1,0]],['d',[1,0]],['arrowup',[0,-1]],['w',[0,-1]],['arrowdown',[0,1]],['s',[0,1]]]);
function active(){return playing&&byId('setup').hidden&&!document.querySelector('dialog[open]');}

function rocketStep(from,to){
  return {mode:'火箭',from:{...from},to};
}
function launchToCannonIsland(){
  if(crossing)return;
  keys.clear();
  route=[];
  selected=cannonIsland;
  destination=rocketStep(player,arrival(cannonIsland));
  crossing={...destination,progress:0};
  byId('status').textContent='搭火箭前往 竹筒炮島';
}
function setDestination(target,targetPlace){
  if(crossing)return false;
  const atCelebration=inCelebrationArea(player.x,player.y);
  if(targetPlace===cannonIsland&&!atCelebration)return false;
  route=[];
  if(atCelebration&&targetPlace&&targetPlace!==cannonIsland) route.push(rocketStep(player,piazza));
  if(targetPlace&&targetPlace!==cannonIsland){
    const origin=atCelebration?piazza:player;
    // Route around the restricted festival area when approaching from its far side.
    if(origin.x<95&&origin.y<170){
      const side=origin.x<cannonIsland.x?-82:98;
      route.push({to:{x:side,y:origin.y}},{to:{x:side,y:172}},{to:{x:98,y:172}});
    }
    route.push(...pathTo(route[route.length-1]?.to||origin,targetPlace));
  }else if(!atCelebration && segmentBlocked(player,target)){
    route.push(...pathBetween(player,target));
  }
  route.push({to:target});
  destination=route.shift();
  return true;
}

window.addEventListener('keydown',event=>{
  const key=event.key.toLowerCase();
  if(event.target?.matches?.('input,textarea,select')){
    if(key==='escape') closeChatBox();
    return;
  }
  if(!active()||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  if(key==='escape'){closeChatBox();return;}
  if(key==='b'){event.preventDefault();interactAction('bell');return;}
  if(key==='h'){event.preventDefault();interactAction('wave');return;}
  if(key==='t'){event.preventDefault();openChatBox();return;}
  if(key==='f'){event.preventDefault();byId('speed').click();return;}
  if(!movement.has(key))return;
  event.preventDefault();
  if(crossing)return;
  if(destination)byId('status').textContent='';
  destination=undefined;selected=undefined;route=[];keys.add(key);
});
window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());

function finishStep(){
  destination=route.shift();
  if(destination||!selected)return;
  const place=selected;
  selected=undefined;wasNear=place;openPlace(place);
}
function updateMovement(now,dt){
  if(destination?.mode){
    if(!crossing){
      crossing={...destination,progress:0};
      byId('status').textContent='搭火箭返回活動中心';
    }
    crossing.progress=Math.min(1,crossing.progress+dt/(reducedMotion ? .25 : 1.6));
    player=interpolate(crossing.from,crossing.to,crossing.progress);
    facing=project(crossing.to.x,crossing.to.y)[0]>=project(crossing.from.x,crossing.from.y)[0]?1:-1;
    walk=0;
    if(crossing.progress>=1){crossing=undefined;finishStep();}
    return;
  }
  let dx=0,dy=0;
  for(const key of keys){
    const [kx,ky]=movement.get(key);
    dx+=kx;dy+=ky;
  }
  if(destination){dx=destination.to.x-player.x;dy=destination.to.y-player.y;}
  else if(dx||dy){
    const [x,y]=project(player.x,player.y);
    const target=fromScreen(x+dx,y+dy);
    dx=target.x-player.x;dy=target.y-player.y;
  }
  const distance=Math.hypot(dx,dy);
  if(distance>0){
    const stride=(riding?235:145)*dt*pace/distance;
    const ratio=destination?Math.min(1,stride):stride;
    const x=player.x+dx*ratio,y=player.y+dy*ratio;
    if(canWalk(x,y)){player={x,y};walk=Math.sin(simTime/120)*1.3;}
    else if(canWalk(x,player.y)){player.x=x;walk=Math.sin(simTime/120)*1.1;}
    else if(canWalk(player.x,y)){player.y=y;walk=Math.sin(simTime/120)*1.1;}
    else if(canWalk(x,y,true)){
      // Smoothly arc around a villager or cyclist in your path instead of deadlocking
      const ux=dx/distance, uy=dy/distance;
      const stepDist=Math.min(distance,(riding?235:145)*dt*pace);
      let moved=false;
      for(const angle of [Math.PI/3,-Math.PI/3,Math.PI/2,-Math.PI/2,2*Math.PI/3,-2*Math.PI/3]){
        const ca=Math.cos(angle), sa=Math.sin(angle);
        const ax=player.x+(ux*ca-uy*sa)*stepDist, ay=player.y+(ux*sa+uy*ca)*stepDist;
        if(canWalk(ax,ay)){player={x:ax,y:ay};walk=Math.sin(simTime/120)*1.15;moved=true;break;}
      }
      if(!moved) walk=0;
    }else if(destination&&!selected){
      destination=undefined;route=[];
      byId('status').textContent=inCelebrationArea(x,y)!==inCelebrationArea(player.x,player.y)
        ? '竹筒炮島要搭火箭才能抵達。'
        : '前方是房子或水池，請繞道而行喔！';
    }
    const [screenX]=project(player.x,player.y);
    const [aheadX]=project(player.x+dx,player.y+dy);
    if(Math.abs(aheadX-screenX)>.05)facing=Math.sign(aheadX-screenX);
  }else walk=0;
  if(destination&&Math.hypot(destination.to.x-player.x,destination.to.y-player.y)<2){
    player={...destination.to};
    finishStep();
  }
  if(!destination&&!document.querySelector('dialog[open]')){
    const nearby=places.find(p=>Math.hypot(p.x-player.x,p.y+34-player.y)<20);
    if(nearby&&nearby!==wasNear){keys.clear();openPlace(nearby);}
    wasNear=nearby;
  }
}
function frame(now){
  const dt=Math.min((now-lastFrame)/1000,.04);
  lastFrame=now;
  const simDt=dt*pace;
  simTime+=simDt*1000;
  stepResidents(simDt,simTime);
  if(active()){updateMovement(now,dt);hooks.step(dt,now);}
  hooks.onlineFrame(now);
  village.follow();
  // 煙火全螢幕播放時保留連線同步，省下背景 3D 地圖的繪製成本。
  if(byId('cannon-fireworks').hidden) drawWorld(now);
  requestAnimationFrame(frame);
}

for(const place of places){
  const pin=document.createElement('button');
  pin.className='pin';
  pin.type='button';
  pin.dataset.art=place.art;
  pin.dataset.transport=place.transport;
  pin.textContent=place.name;
  pin.setAttribute('aria-label',place.name);
  pin.disabled=false;
  pin.onclick=()=>goTo(place);
  map.append(pin);
  buttons.push(pin);
  const row=document.createElement('button');
  row.type='button';
  row.className='spot';
  const icon=document.createElement('span');
  icon.textContent=place.icon;
  icon.setAttribute('aria-hidden','true');
  const method=document.createElement('small');
  method.className='travel-method';
  method.textContent=place.transport;
  row.append(icon,place.name,method);
  row.onclick=()=>goTo(place);
  byId('spots').append(row);
}

const mapError=byId('map-error');
mapError.oncancel=e=>e.preventDefault();
byId('map-retry').onclick=()=>location.reload();
try{
  village=createVillage();
}catch(error){
  console.warn('無法使用 3D 地圖',error);
  mapError.showModal();
}
if(village){
  requestAnimationFrame(frame);
}
