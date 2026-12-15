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
const start = {x:450,y:420};
const storageKey = 'jiadong-island-v1';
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
const hooks = {objects:()=>[], openPlace:()=>false, clue:()=>{}, rewardShopRound:()=>{}, playShopMatch:()=>{}, accountId:()=>null, saveCharacter:async()=>true, onlineObjects:()=>[], onlineFrame:()=>{}, refreshRankings:()=>{}, submitResult:async()=>false, launchCannon:()=>{}, step:()=>{}, checkinDone:()=>false, renderCheckin:()=>{}, renderAlbum:()=>{}, uploadCheckin:async()=>({ok:false,reason:'offline'}), loadCheckins:async()=>[], photoUrl:async()=>null, accountChanged:()=>{}, photoAdded:()=>{}, checkinPhotos:()=>[], checkinPhoto:async()=>null, downloadPhoto:async()=>null, loadCollage:async()=>null, saveCollage:async()=>({ok:false,reason:'offline'}), listCollages:async()=>[], openCollage:()=>{}, viewImage:()=>{}, listWall:async()=>null, getWallShare:async()=>null, setWallShare:async()=>false};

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
  byId('enter').textContent = playing ? '儲存造型' : '登上茄苳島';
  byId('cancel').hidden = !playing;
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
byId('cancel').onclick=()=>{enterIsland();byId('edit').focus();};

function enterIsland(){
  playing=true;
  document.body.classList.add('playing');
  byId('setup').hidden=true;
  byId('explore').hidden=false;
  byId('welcome').textContent=profile.nickname+'，歡迎上島';
  buttons.forEach(button=>button.disabled=false);
  byId('status').textContent='從活動中心主島出發，點選一座島即可前往。';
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
  if(place===cannonIsland&&islandAt(player.x,player.y)!==place){hooks.launchCannon();return;}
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
  [450,354,109,112,'#a7c857','主島'],[250,151,76,70,'#b4ce5f','木橋'],
  [565,136,72,69,'#c1d461','滑索'],[718,305,75,76,'#afcb59','木橋'],
  [655,552,81,68,'#a1c65b','滑索'],[406,610,80,68,'#a8ca65','木橋'],
  [180,444,76,72,'#a9c677','木橋'],[132,275,64,61,'#c2d36b','火箭']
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
const links=places.slice(1,-1).map(place=>{
  const angle=Math.atan2(place.y-hub.y,place.x-hub.x);
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const radius=p=>.88/Math.hypot(dx/p.rx,dy/p.ry);
  return {place,kind:place.transport,
    inner:{x:hub.x+dx*radius(hub),y:hub.y+dy*radius(hub)},
    outer:{x:place.x-dx*radius(place),y:place.y-dy*radius(place)}};
});
const piazza={x:hub.x,y:hub.y+20};
const arrival=place=>({x:place.x,y:place.y+30});
const camera = {angle:-.12,zoom:1};
const projection = .70;
const center = {x:450,y:361};
const cameraHome = {x:450,y:370};
const random=rng(7157);
const waves=[];
const stillWater=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const walkable=document.createElement('canvas').getContext('2d');
const onIsland=(island,x,y)=>walkable.isPointInPath(island.outline,x,y);
const islandAt=(x,y)=>islands.find(island=>onIsland(island,x,y))?.place;
const plants=[];
const flowers=[];

function interpolate(a,b,t){return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};}

for(let i=0;i<115;i++) waves.push([random()*950,random()*735,8+random()*26,random()]);
for(const island of islands){
  const {place:p}=island;
  for(let i=0;i<25;i++){
    const x=p.x+(random()*2-1)*(p.rx-8),y=p.y+(random()*2-1)*(p.ry-8);
    if(!onIsland(island,x,y)||Math.hypot(x-p.x,y-p.y)<42)continue;
    const nearLanding=links.some(l=>Math.hypot(x-l.inner.x,y-l.inner.y)<23||Math.hypot(x-l.outer.x,y-l.outer.y)<23);
    if(i%5===0&&!nearLanding&&!plants.some(a=>Math.hypot(x-a.x,y-a.y)<35)){
      plants.push({x,y,size:.45+random()*.22,variant:i%3});
    }else flowers.push({x,y,variant:i%3});
  }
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
function ground(c, height=0){
  c.translate(cameraHome.x,cameraHome.y-height*camera.zoom);
  c.scale(camera.zoom,camera.zoom*projection);
  c.rotate(camera.angle);
  c.translate(-center.x,-center.y);
}
function rng(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
function fatTree(c,x,y,s,variant=0,fruit=false){
  c.save();c.translate(x,y);c.scale(s,s);
  const main=['#acc94a','#8ab54d','#75a659'][variant];
  const shade=['#738f36','#63863a','#4f7642'][variant];
  ellipse(c,3,2,22,7,'#16845544');
  rect(c,-6,-40,12,43,4,'#b97d51');inkPath(c,2.5);
  rect(c,-1,-34,7,34,3,'#7e543d');
  if(variant===0){
    rect(c,-25,-68,51,54,14,shade);
    rect(c,-25,-72,51,49,14,main);inkPath(c,2.5);
  }else if(variant===1){
    rect(c,-25,-56,52,37,16,shade);
    rect(c,-27,-61,54,35,15,main);inkPath(c,2.5);
    rect(c,-17,-78,35,29,12,main);inkPath(c,2.5);
  }else{
    rect(c,-15,-76,31,55,11,shade);
    rect(c,-17,-81,33,53,11,main);inkPath(c,2.5);
    rect(c,-28,-57,27,25,9,shade);
    rect(c,-28,-61,27,24,9,main);inkPath(c,2.5);
  }
  for(const [px,py,w] of [[-12,-58,9],[0,-50,13],[5,-38,8]]) rect(c,px,py,w,4,2,fruit?'#d2ef80':'#b6ec785e');
  if(fruit) for(const [fx,fy] of [[-12,-50],[9,-57],[5,-34]]) {
    ellipse(c,fx,fy,5,5,'#ffab2e');inkPath(c,2);
    ellipse(c,fx-1.4,fy-1.7,1.4,1.4,'#ffe09a');
  }
  c.restore();
}

function wall(c,x,y,w,d,h,colors){
  const p=[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]];
  const faces=p.map((point,i)=>{
    const next=p[(i+1)%4];
    const a=project(...point),b=project(...next);
    return {i,depth:(a[1]+b[1])/2,points:[a,b,project(...next,h),project(...point,h)]};
  });
  faces.sort((a,b)=>a.depth-b.depth).forEach(face=>polygon(c,face.points,colors[face.i%2],true));
  polygon(c,p.map(point=>project(...point,h)),colors[2],true);
}
function onFacade(c,x,y,z,w,h,depth,color){
  const ySide=y+depth/2+.3;
  polygon(c,[project(x-w/2,ySide,z),project(x+w/2,ySide,z),project(x+w/2,ySide,z+h),project(x-w/2,ySide,z+h)],color);
}
function roof(c,x,y,w,d,h,temple,palette){
  const e=w/2+8;
  const half=d/2+6;
  if(!temple){
    const a=project(x-e,y-half,h),b=project(x+e,y-half,h);
    const q=project(x-e,y,h+20),r=project(x+e,y,h+20);
    c.save();c.lineJoin='round';
    polygon(c,[a,b,r,q],palette[0],true);
    polygon(c,[project(x-e,y+half,h),project(x+e,y+half,h),r,q],palette[1],true);
    polygon(c,[project(x-e,y+half,h),a,q],palette[2],true);
    polygon(c,[project(x+e,y+half,h),b,r],palette[2],true);
    stroke(c,[q,r],4*camera.zoom,palette[0]);
    c.restore();
    return;
  }
  const left=project(x-e-4,y+half,h+6),right=project(x+e+4,y+half,h+6);
  const frontLeft=project(x-e+3,y+half,h-2),frontRight=project(x+e-3,y+half,h-2);
  const crestL=project(x-e+12,y-8,h+22),crestR=project(x+e-12,y-8,h+22);
  polygon(c,[project(x-e,y-half,h+4),project(x+e,y-half,h+4),crestR,crestL],palette[0],true);
  c.beginPath();c.moveTo(...left);c.quadraticCurveTo(...project(x-e+12,y+half,h+4),...crestL);
  c.lineTo(...crestR);c.quadraticCurveTo(...project(x+e-12,y+half,h+4),...right);
  c.lineTo(...frontRight);c.lineTo(...frontLeft);c.closePath();c.fillStyle=palette[1];c.fill();inkPath(c,2*camera.zoom);
  stroke(c,[left,frontLeft,frontRight,right],4*camera.zoom,palette[2]);
  stroke(c,[project(x-e+9,y-8,h+26),crestL,crestR,project(x+e-9,y-8,h+26)],4*camera.zoom,palette[2]);
  const crown=project(x,y-8,h+26);
  ellipse(c,...crown,5*camera.zoom,4*camera.zoom,'#ffe18a');
}

function drawPlace(c,p){
  const [sx,sy]=project(p.x,p.y);
  const scale=camera.zoom;
  const art=p.art;
  if(art==='cannon'){
    c.save();c.translate(sx,sy);c.scale(scale,scale);
    ellipse(c,0,0,38,13,'#ffe1a0');
    stroke(c,[[-28,0],[-22,-34],[21,-34],[28,0]],4,'#805d49');
    for(const x of [-20,0,20]){
      stroke(c,[[x-5,0],[x+6,-36]],9,'#daa15d');
      stroke(c,[[x+4,-29],[x+8,-43]],9,'#ec6052');
    }
    c.restore();
    return;
  }
  if(art==='trees'||art==='orchard'){
    c.save();c.translate(sx,sy);c.scale(scale,scale);
    ellipse(c,0,0,41,15,art==='orchard'?'#bcdb61':'#85de76');
    fatTree(c,-18,-2,art==='orchard'?.79:1.05,art==='orchard'?1:0,art==='orchard');
    fatTree(c,17,5,art==='orchard'?.86:1.12,2,art==='orchard');
    if(art==='orchard') fatTree(c,0,7,.65,0,true);
    c.restore();
    return;
  }
  const temple=art==='temple'||art==='shrine';
  const shrine=art==='shrine';
  const w=art==='hall'?78:shrine?51:64,d=art==='hall'?43:shrine?37:43,h=shrine?31:36;
  const hall=art==='hall';
  const palette=hall?['#527b81','#72a6a6','#426369']:art==='shop'?['#388060','#66af75','#2e674d']:shrine?['#f99049','#ffb365','#ed6f4a']:p.name==='福林宮'?['#d94064','#f85c79','#ffc158']:['#ed6644','#ff8a52','#ffd36b'];
  wall(c,p.x,p.y,w+17,d+15,5,['#d9aa65','#eac079','#ffdf91']);
  wall(c,p.x,p.y,w,d,h,temple?['#df7f50','#ffbd73','#ffe2a4']:hall?['#a69cdd','#e4dafb','#eee5ff']:['#eebc72','#ffe1a3','#fff0c5']);
  onFacade(c,p.x,p.y,4,temple?18:15,23,d,temple?'#824355':hall?'#5e61a8':'#a45c67');
  for(const n of [-1,1]){
    if(temple){
      onFacade(c,p.x+n*(w*.34),p.y,5,4,30,d,'#bc4d4f');
      const lamp=project(p.x+n*(w*.29),p.y+d/2+1,h-10);
      ellipse(c,...lamp,4.6*scale,5.3*scale,'#ff6350');
      ellipse(c,lamp[0],lamp[1]-4*scale,2.5*scale,1.2*scale,'#ffd97b');
    }else{
      onFacade(c,p.x+n*w*.28,p.y,12,13,13,d,hall?'#8ed7f7':'#fb9fb9');
    }
  }
  roof(c,p.x,p.y,w,d,h,temple,palette);
  if(art==='shop'){
    for(let i=0;i<7;i++){
      const bx=p.x-w/2+i*w/7;
      polygon(c,[project(bx,p.y+d/2,31),project(bx+w/7,p.y+d/2,31),project(bx+w/7,p.y+d/2+11,24),project(bx,p.y+d/2+11,24)],i%2?'#64a774':'#fff2c9');
    }
  }
}

function drawBridge(c,link){
  const {inner,outer}=link;
  const a=[inner.x,inner.y],b=[outer.x,outer.y];
  const span=Math.hypot(outer.x-inner.x,outer.y-inner.y);
  const nx=(inner.y-outer.y)/span,ny=(outer.x-inner.x)/span;
  c.save();ground(c,-9);
  stroke(c,[a,b],31,'#3687a85e');
  c.restore();
  c.save();ground(c);
  stroke(c,[a,b],28,'#965735');
  stroke(c,[a,b],23,'#ffd187');
  for(let t=.05;t<1;t+=8/span){
    const p=interpolate(inner,outer,t);
    stroke(c,[[p.x+nx*10,p.y+ny*10],[p.x-nx*10,p.y-ny*10]],1.7,'#c78655');
  }
  for(const side of [-1,1]){
    stroke(c,[[a[0]+nx*12*side,a[1]+ny*12*side],[b[0]+nx*12*side,b[1]+ny*12*side]],3,'#a76743');
  }
  c.restore();
}

function paintGround(c){
  for(const [elevation,color,width] of [[-41,'#d2edf0',16],[-36,'#e5b88b',0],[-25,'#c98a65',0],[-15,'#a16a4b',0],[-5,'#78933f',0],[0,null,0]]){
    c.save();ground(c,elevation);
    for(const {outline,place} of islands){
      c.fillStyle=color||place.color;
      c.fill(outline);
      if(elevation===0){c.lineWidth=2.2;c.strokeStyle='#523c2d';c.stroke(outline);}
      if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke(outline);}
    }
    c.restore();
  }
  for(const {place:p,outline} of islands){
    c.save();ground(c);c.clip(outline);
    for(const {x,y,variant} of flowers){
      if(!onIsland({outline},x,y)) continue;
      ellipse(c,x+7,y+3,4,1.6,variant?'#709a4f66':'#f2e78f99');
    }
    for(const l of links){
      if(p===hub) stroke(c,[[l.inner.x,l.inner.y],[piazza.x,piazza.y]],18,'#ffe1a0');
      else if(l.place===p) stroke(c,[[l.outer.x,l.outer.y],[p.x,p.y+30]],18,'#ffe1a0');
    }
    if(p===hub){
      ellipse(c,piazza.x,piazza.y,46,30,'#ffd890');
      ellipse(c,piazza.x,piazza.y,36,23,'#ffe7ac');
    }
    for(const {x,y,variant} of flowers){
      if(!onIsland({outline},x,y))continue;
      const color=variant?'#ff8d9d':'#fff6ce';
      for(const [dx,dy] of [[-2.5,0],[2.5,0],[0,-2.5],[0,2.5]]) ellipse(c,x+dx,y+dy,2.6,2.6,color);
      ellipse(c,x,y,1.8,1.8,'#ffa452');
    }
    c.restore();
  }
  links.filter(link=>link.kind==='木橋').forEach(link=>drawBridge(c,link));
}

function drawZipline(c,{inner,outer}){
  const a=project(inner.x,inner.y,39),b=project(outer.x,outer.y,39);
  const mid=project((inner.x+outer.x)/2,(inner.y+outer.y)/2,34);
  for(const p of [inner,outer]){
    const base=project(p.x,p.y);
    const top=project(p.x,p.y,43);
    ellipse(c,...base,9*camera.zoom,4*camera.zoom,'#9b5abc');
    stroke(c,[base,top],6*camera.zoom,'#5e4494');
    rect(c,top[0]-8*camera.zoom,top[1]-3*camera.zoom,16*camera.zoom,8*camera.zoom,4,'#f398d1');
  }
  c.save();c.strokeStyle='#563d92';c.lineWidth=3*camera.zoom;c.lineCap='round';
  c.beginPath();c.moveTo(...a);c.quadraticCurveTo(...mid,...b);c.stroke();
  c.restore();
}

function drawZipRider(c,profile,facing){
  const cabin=project(player.x,player.y,36);
  const feet=project(player.x,player.y,10);
  const scale=.52*camera.zoom;
  stroke(c,[cabin,[feet[0],feet[1]-17*camera.zoom]],3*camera.zoom,'#6a4386');
  ellipse(c,...cabin,6*camera.zoom,5*camera.zoom,'#ffcc62');
  avatar(c,...feet,scale,profile,facing,0);
}

function drawBoat(c,x,y,scale){
  c.save();c.translate(x,y);c.scale(scale,scale);
    ellipse(c,0,3,25,8,'#319dd05e');
    polygon(c,[[-21,-2],[20,-2],[12,6],[-14,6]],'#f58874');
    stroke(c,[[1,0],[1,-32]],2.5,'#2675a7');
    polygon(c,[[3,-28],[3,-5],[18,-5]],'#fff0ac');
    polygon(c,[[-2,-23],[-2,-5],[-15,-5]],'#fffdf2');
  c.restore();
}

function drawWorld(now, overview=false){
  const c=ctx;
  c.setTransform(1.5,0,0,1.5,0,0);
  const sea=c.createLinearGradient(0,0,860,720);
  sea.addColorStop(0,'#c3e7e9');sea.addColorStop(1,'#79c7df');
  c.fillStyle=sea;c.fillRect(0,0,900,720);
  const clock=stillWater?0:now/1000;
  for(const [x,y,length,phase] of waves){
    const shift=Math.sin(clock*.8+phase*7)*4;
    rect(c,(x+shift)%950,y,length,phase>.94?5:2.8,3,phase>.72?'#effaf19e':'#579db754');
  }
  const [boatX,boatY]=project(805,523,-17);
  drawBoat(c,boatX+Math.sin(clock)*5,boatY+Math.sin(clock*1.6)*2,camera.zoom);
  paintGround(c);
  links.filter(link=>link.kind==='滑索').forEach(link=>drawZipline(c,link));
  const objects=[
    ...plants.map(p=>({...p,draw:(x,y)=>fatTree(c,x,y,p.size*camera.zoom,p.variant)})),
    ...places.map(p=>({...p,draw:()=>drawPlace(c,p)})),
    ...(overview?[]:[...hooks.objects(c,now),...hooks.onlineObjects(c,now)])
  ];
  if(!overview&&playing&&crossing?.mode!=='滑索'&&crossing?.mode!=='火箭') objects.push({...player,draw:(x,y)=>{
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
  if(crossing?.mode==='滑索')drawZipRider(c,profile,facing);
  if(crossing?.mode==='火箭'){
    const altitude=stillWater?0:65*Math.sin(Math.PI*crossing.progress);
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

function placePins(){
  places.forEach((p,index)=>{
    const lift=p.art==='trees'?85:p.art==='orchard'?72:70;
    const [x,y]=project(p.x,p.y,lift);
    buttons[index].style.left=x/9+'%';
    buttons[index].style.top=y/7.2+'%';
    buttons[index].style.zIndex=String(Math.round(y+100));
  });
}
function setZoom(value){
  camera.zoom=Math.max(.7,Math.min(1.46,value));
  byId('zoom-in').disabled=camera.zoom>=1.46;
  byId('zoom-out').disabled=camera.zoom<=.7;
  placePins();
}
byId('zoom-in').onclick=()=>setZoom(camera.zoom+.15);
byId('zoom-out').onclick=()=>setZoom(camera.zoom-.15);
byId('reset-view').onclick=()=>{camera.angle=-.12;setZoom(1);};
canvas.addEventListener('wheel',event=>{
  event.preventDefault();
  setZoom(camera.zoom+(event.deltaY<0?.10:-.10));
},{passive:false});

let drag;
canvas.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,angle:camera.angle,moved:false};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  const delta=event.clientX-drag.x;
  if(Math.hypot(delta,event.clientY-drag.y)>7) drag.moved=true;
  if(drag.moved){
    canvas.classList.add('dragging');
    camera.angle=drag.angle+delta*.007;
    placePins();
  }
});
canvas.addEventListener('pointerup',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  const moved=drag.moved;
  drag=undefined;canvas.classList.remove('dragging');
  if(moved||!active())return;
  const bounds=canvas.getBoundingClientRect();
  const x=(event.clientX-bounds.left)*900/bounds.width;
  const y=(event.clientY-bounds.top)*720/bounds.height;
  const landmark=places.map(place=>{
    const [sx,sy]=project(place.x,place.y,27);
    return {place,distance:Math.hypot(x-sx,y-sy)};
  }).sort((a,b)=>a.distance-b.distance)[0];
  if(landmark.distance<23*camera.zoom){
    goTo(landmark.place);
    return;
  }
  const connection=links.find(link=>{
    const height=link.kind==='滑索'?37:0;
    const [ax,ay]=project(link.inner.x,link.inner.y,height);
    const [bx,by]=project(link.outer.x,link.outer.y,height);
    const dx=bx-ax,dy=by-ay;
    const t=((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy);
    return t>.12&&t<.88&&Math.hypot(x-ax-t*dx,y-ay-t*dy)<11*camera.zoom;
  });
  if(connection){
    goTo(islandAt(player.x,player.y)===connection.place?hub:connection.place);
    return;
  }
  const target=fromScreen(x,y);
  const island=islandAt(target.x,target.y);
  if(island&&setDestination(target,island)){selected=undefined;keys.clear();byId('status').textContent='';}
});
canvas.addEventListener('lostpointercapture',()=>{drag=undefined;canvas.classList.remove('dragging');});

let route=[];
let destination;
let selected;
let crossing;
let lastFrame=0;
let wasNear=hub;
const movement=new Map([['arrowleft',[-1,0]],['a',[-1,0]],['arrowright',[1,0]],['d',[1,0]],['arrowup',[0,-1]],['w',[0,-1]],['arrowdown',[0,1]],['s',[0,1]]]);
function active(){return playing&&byId('setup').hidden&&!document.querySelector('dialog[open]');}

function crossingStep(link,returning){
  return {mode:link.kind,from:returning?link.outer:link.inner,to:returning?link.inner:link.outer,link};
}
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
function setDestination(target,targetIsland){
  if(crossing)return false;
  const current=islandAt(player.x,player.y);
  if(!current||!targetIsland||(targetIsland===cannonIsland&&current!==cannonIsland))return false;
  route=[];
  if(current!==targetIsland){
    if(current===cannonIsland)route.push(rocketStep(player,piazza));
    else if(current!==hub){
      const link=links.find(l=>l.place===current);
      route.push({to:link.outer},crossingStep(link,true));
    }
    if(targetIsland!==hub){
      const link=links.find(l=>l.place===targetIsland);
      if(current!==hub)route.push({to:piazza});
      route.push({to:link.inner},crossingStep(link,false));
    }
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
      if(crossing.mode==='火箭'){
        byId('status').textContent='搭火箭前往 '+(selected===cannonIsland?'竹筒炮島':'活動中心主島');
      }else{
        const name=crossing.to===crossing.link.inner?'活動中心主島':crossing.link.place.name;
        byId('status').textContent=(crossing.mode==='滑索'?'搭滑索前往 ':'走過木橋前往 ')+name;
      }
    }
    const length=Math.hypot(crossing.from.x-crossing.to.x,crossing.from.y-crossing.to.y);
    const speed=crossing.mode==='滑索'?180:135;
    crossing.progress=Math.min(1,crossing.progress+(crossing.mode==='火箭'?dt/(stillWater ? .25 : 1.6):dt*speed/length));
    player=interpolate(crossing.from,crossing.to,crossing.progress);
    facing=project(crossing.to.x,crossing.to.y)[0]>=project(crossing.from.x,crossing.from.y)[0]?1:-1;
    walk=crossing.mode==='滑索'?0:Math.sin(now/85)*1.2;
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
    if(islandAt(x,y)){player={x,y};walk=Math.sin(now/83)*1.3;}
    else if(islandAt(x,player.y))player.x=x;
    else if(islandAt(player.x,y))player.y=y;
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
  pin.disabled=true;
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

placePins();
// 不再有訪客模式：登入後由 multiplayer.js 載入角色並上島。
showForm(profile);
requestAnimationFrame(frame);
