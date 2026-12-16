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
const cannonIsland=places.at(-1);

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
const start = {x:450,y:401};
const storageKey = 'jiadong-3d-island-v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
let profile = saved.profile;
const visited = new Set(Array.isArray(saved.visited) ? saved.visited.filter(name => places.some(place => place.name === name)) : []);
let playing = false;
let player = {...start};
let facing = 1;
let walk = 0;
const keys = new Set();
const buttons = [];
// 給其他玩法（orchard.js）接上的掛勾
const hooks = {objects:()=>[], openPlace:()=>false, clue:()=>{}, rewardShopRound:()=>{}, playShopMatch:()=>{}, accountId:()=>null, saveCharacter:async()=>true, onlineObjects:()=>[], onlineFrame:()=>{}, refreshRankings:()=>{}, submitResult:async()=>false, launchCannon:()=>{}, step:()=>{}};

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
  byId('customize').append(label(title,select));
  if(colorTitle){
    const color = document.createElement('input');
    color.type = 'color';
    color.id = key+'Color';
    color.defaultValue = defaultColor;
    byId('customize').append(label(colorTitle,color));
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
  byId('cancel').hidden = false;
  byId('cancel').textContent=playing?'取消更衣':'回到地圖';
  byId('error').textContent = '';
  drawPortrait();
}

function drawPortrait(){
  portrait.clearRect(0,0,260,260);
  avatar(portrait,130,198,2.55,readProfile(),1,0);
}

form.addEventListener('input',drawPortrait);
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const next = readProfile();
  if(!next.nickname){byId('error').textContent='請輸入綽號。';byId('nickname').focus();return;}
  if(hooks.accountId()){
    const submit=byId('enter');
    submit.disabled=true;
    const stored=await hooks.saveCharacter(next);
    submit.disabled=false;
    if(!stored){byId('error').textContent='角色暫時無法儲存，請稍後再試。';return;}
  }
  profile = next;
  persist();
  enterIsland();
  byId('welcome').focus({preventScroll:true});
  if(matchMedia('(max-width: 720px)').matches) map.scrollIntoView({block:'start'});
});
byId('edit').onclick=()=>{if(crossing)return;destination=undefined;selected=undefined;keys.clear();showForm(profile);byId('nickname').focus();};
byId('cancel').onclick=()=>{pendingVisit=null;byId('setup').hidden=true;if(playing){enterIsland();byId('edit').focus();}};

function enterIsland(){
  playing=true;
  document.body.classList.add('playing');
  byId('setup').hidden=true;
  byId('explore').hidden=false;
  byId('welcome').textContent=profile.nickname+'，歡迎來到茄苳';
  buttons.forEach(button=>button.disabled=false);
  byId('status').textContent='點選景點前往，或點地面自由散步。';
  updateCount();
  if(pendingVisit){const place=pendingVisit;pendingVisit=null;goTo(place);}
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

let pendingVisit;
function goTo(place){
  if(!playing){
    const story=landmarkStories[place.name];
    byId('tour-name').textContent=place.name;
    const art=landmarkPreviews[place.name]||story?.illustrations?.[0];
    byId('tour-art').hidden=!art;
    if(art)Object.assign(byId('tour-art'),landmarkImage(...art));
    byId('tour-text').textContent=story?.sections[0][1] || '散步或玩小遊戲收集 10 個電土，就能搭火箭參加迎賓慶典。';
    byId('visit').textContent=place===cannonIsland?'開始收集電土':'捏角色去探索';
    byId('visit').onclick=()=>{
      byId('tour-place').close();
      pendingVisit=place===cannonIsland?null:place;
      showForm();
    };
    byId('tour-place').showModal();
    return;
  }
  if(place===cannonIsland&&!inCelebrationArea(player.x,player.y)){hooks.launchCannon();return;}
  if(!active()||!setDestination(arrival(place),place))return;
  keys.clear();selected=place;
  byId('status').textContent='正在前往 '+place.name;
}

function ellipse(c,x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function rect(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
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
const islandDesign=[
  [450,354,109,112,'#a7c857','起點'],[296,174,76,70,'#b4ce5f','步行'],
  [556,145,72,69,'#c1d461','步行'],[739,427,75,76,'#afcb59','步行'],
  [704,255,81,68,'#a1c65b','步行'],[421,563,80,68,'#a8ca65','步行'],
  [179,445,76,72,'#a9c677','步行'],[112,153,61,56,'#c2d36b','火箭']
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
const arrival=place=>({x:place.x,y:place.y+30});
const piazza=arrival(hub);
const [plaza,xing,fu,gate,pair,store,shrine]=places.map(arrival);
const west={x:217,y:361}, north={x:394,y:197}, east={x:690,y:385}, south={x:552,y:570};
const trailOrder=[hub,places[5],places[3],places[4],places[2],places[1],places[6]];
// Each shared intersection is a node on the walking network.
const mainRoad=[north,{x:387,y:291},{x:390,y:365},plaza,{x:467,y:480},store];
const crossStreet=[west,mainRoad[2],plaza,{x:571,y:371},east];
const communityTrail=[store,{x:312,y:581},shrine,west,{x:230,y:244},xing,north,fu,
  {x:633,y:212},pair,east,{x:739,y:402},gate,{x:668,y:524},south,store];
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
const center = {x:450,y:361};
const cameraHome = {x:450,y:370};
const random=rng(7157);
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const walkable=document.createElement('canvas').getContext('2d');
const onIsland=(island,x,y)=>walkable.isPointInPath(island.outline,x,y);
const celebrationGround=islands.at(-1);
const inCelebrationArea=(x,y)=>onIsland(celebrationGround,x,y);
function canWalk(x,y){
  return x>=35&&x<=865&&y>=35&&y<=690
    &&inCelebrationArea(x,y)===inCelebrationArea(player.x,player.y);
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
    for(let step=25;step<length-12;step+=47){
      for(const side of [-1,1]){
        const tx=x+dx*step/length-dy*side*34/length;
        const ty=y+dy*step/length+dx*side*34/length;
        if(nearRoad(tx,ty,25)||places.some(p=>Math.hypot(p.x-tx,p.y-ty)<48))continue;
        if(!plants.some(p=>Math.hypot(p.x-tx,p.y-ty)<31)) plants.push({x:tx,y:ty,size:.48,variant:0});
      }
    }
  }
}
for(let i=0;i<270;i++){
  const x=30+random()*840,y=30+random()*670;
  if(nearRoad(x,y,26)||places.some(p=>Math.hypot(x-p.x,y-p.y)<43))continue;
  if(i%4===0&&!plants.some(p=>Math.hypot(x-p.x,y-p.y)<44)){
    plants.push({x,y,size:.43+random()*.23,variant:i%3});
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
function drawWorld(now){
  village.render();
  const c=ctx;
  c.setTransform(1,0,0,1,0,0);
  c.clearRect(0,0,canvas.width,canvas.height);
  c.scale(canvas.width/map.clientWidth,canvas.height/map.clientHeight);
  const objects=[...hooks.objects(c,now),...hooks.onlineObjects(c,now)];
  if(playing&&crossing?.mode!=='火箭') objects.push({...player,draw:(x,y)=>{
    avatar(c,x,y,.84*camera.zoom,profile,facing,walk);
    c.font='13px Huninn,"PingFang TC","Noto Sans TC",sans-serif';c.textAlign='center';
    const width=c.measureText(profile.nickname).width+20;
    rect(c,x-width/2,y-66*camera.zoom,width,20,10,'#7fd0b8');
    c.fillStyle='#ffffff';c.fillText(profile.nickname,x,y-66*camera.zoom+14.5);
  }});
  for(const object of objects){
    [object.sx,object.sy]=project(object.x,object.y);
  }
  objects.sort((a,b)=>a.sy-b.sy).forEach(p=>p.draw(p.sx,p.sy));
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
    if(origin.x<190&&origin.y<235){
      const side=origin.x<cannonIsland.x?40:194;
      route.push({to:{x:side,y:origin.y}},{to:{x:side,y:232}},{to:{x:194,y:232}});
    }
    route.push(...pathTo(route.at(-1)?.to||origin,targetPlace));
  }
  route.push({to:target});
  destination=route.shift();
  return true;
}

window.addEventListener('keydown',event=>{
  const key=event.key.toLowerCase();
  if(!active()||!movement.has(key)||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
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
    const ratio=destination?Math.min(1,245*dt/distance):245*dt/distance;
    const x=player.x+dx*ratio,y=player.y+dy*ratio;
    if(canWalk(x,y)){player={x,y};walk=Math.sin(now/83)*1.3;}
    else if(destination&&!selected){destination=undefined;byId('status').textContent='竹筒炮島要搭火箭才能抵達。';}
    else if(canWalk(x,player.y))player.x=x;
    else if(canWalk(player.x,y))player.y=y;
    const [screenX]=project(player.x,player.y);
    const [aheadX]=project(player.x+dx,player.y+dy);
    if(Math.abs(aheadX-screenX)>.05)facing=Math.sign(aheadX-screenX);
  }else walk=0;
  if(destination&&Math.hypot(destination.to.x-player.x,destination.to.y-player.y)<2){
    player={...destination.to};
    finishStep();
  }
  if(!destination&&!document.querySelector('dialog[open]')){
    const nearby=places.find(p=>Math.hypot(p.x-player.x,p.y+30-player.y)<18);
    if(nearby&&nearby!==wasNear){keys.clear();openPlace(nearby);}
    wasNear=nearby;
  }
}
function frame(now){
  const dt=Math.min((now-lastFrame)/1000,.04);
  lastFrame=now;
  if(active()){updateMovement(now,dt);hooks.step(dt,now);}
  hooks.onlineFrame(now);
  village.follow();
  drawWorld(now);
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

byId('start-tour').onclick=()=>showForm();
byId('setup').hidden=true;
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
  if(profile?.nickname) enterIsland();
  requestAnimationFrame(frame);
}
