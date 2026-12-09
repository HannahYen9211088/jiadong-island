'use strict';

const places = [
  {name:'茄苳社區活動中心', type:'社區生活', icon:'🏠', art:'hall', x:255,y:343, info:'位在茄苳路二段141巷31號，是茄苳社區的活動空間。社區關懷據點名冊也記錄了這裡的共餐服務。', source:'https://social.chcg.gov.tw/files/8_20240903082737777_%E6%93%9A%E9%BB%9E349%E5%90%8D%E5%86%8A-%E6%88%AA%E8%87%B31130830_2025.pdf#page=5'},
  {name:'杏林宮',type:'地方信仰',icon:'🏮',art:'temple',x:389,y:232,info:'位於茄苳路二段153號。文化資源調查記載，杏林宮主祀康、趙元帥，是茄苳村的庄頭廟。',source:'https://crgis.rchss.sinica.edu.tw/resources/data_download/temple_list/ChanghuaCounty/5f7053167e23592767519109'},
  {name:'福林宮',type:'地方信仰',icon:'🏮',art:'temple',x:565,y:220,info:'茄苳村的宮廟之一。大村鄉投開票所資料曾以「茄苳路二段241號對面」標示福林宮的位置。',source:'https://web.cec.gov.tw/api/file/e594fc2d-a2d3-4549-ad23-5517ce53e462.pdf#page=17'},
  {name:'劍門',type:'生態花果園',icon:'🍊',art:'orchard',x:689,y:361,info:'劍門生態花果園位於大村鄉，園區以柑橘果園和農村景致為特色。',source:'https://files.chcg.gov.tw/files/38_20231025104115474_04-%E7%BE%8E%E5%91%B3%E9%A3%9F%E5%88%BB-%E8%83%8C%28%E4%B8%AD%29.pdf'},
  {name:'夫妻樹',type:'自然景點',icon:'🌳',art:'trees',x:600,y:495,info:'彰化縣旅遊資料介紹，劍門園區木平台上的一對夫妻樹，象徵浪漫的承諾。',source:'https://files.chcg.gov.tw/files/38_20231025104115474_04-%E7%BE%8E%E5%91%B3%E9%A3%9F%E5%88%BB-%E8%83%8C%28%E4%B8%AD%29.pdf'},
  {name:'再發商店',type:'社區生活',icon:'🧺',art:'shop',x:294,y:505,info:'位於茄苳路二段138號，商業登記的營業項目是日用什貨買賣。這間小店也是島上的街角地標。',source:'https://www.findcompany.com.tw/%E5%86%8D%E7%99%BC%E5%95%86%E5%BA%97/60273031'},
  {name:'淑女祠',type:'地方記憶',icon:'🪷',art:'shrine',x:460,y:403,info:'全名慈悲寺淑女祠，也稱十六仙姑廟。這裡供奉觀世音菩薩，也紀念1976年大村平交道事故中罹難的十六位女學生。',source:'https://www.bigmedia.com.tw/article/1750476614616'}
];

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
const start = {x:450,y:610};
const storageKey = 'jiadong-island-v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
let profile = saved.profile;
const visited = new Set(Array.isArray(saved.visited) ? saved.visited.filter(name => places.some(place => place.name === name)) : []);
let playing = false;
let destination;
let selected;
let player = {...start};
let facing = 1;
let walk = 0;
const keys = new Set();
const buttons = [];

function persist(){
  try {localStorage.setItem(storageKey,JSON.stringify({profile,visited:[...visited]}));} catch {}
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
  avatar(portrait,130,193,2.4,readProfile(),1,0);
}

form.addEventListener('input',drawPortrait);
form.addEventListener('submit',event=>{
  event.preventDefault();
  const next = readProfile();
  if(!next.nickname){byId('error').textContent='請輸入綽號。';byId('nickname').focus();return;}
  profile = next;
  persist();
  enterIsland();
  byId('welcome').focus({preventScroll:true});
  if(matchMedia('(max-width: 720px)').matches) map.scrollIntoView({block:'start'});
});
byId('edit').onclick=()=>{destination=undefined;selected=undefined;keys.clear();showForm(profile);byId('nickname').focus();};
byId('cancel').onclick=()=>{enterIsland();byId('edit').focus();};

function enterIsland(){
  playing=true;
  document.body.classList.add('playing');
  byId('setup').hidden=true;
  byId('explore').hidden=false;
  byId('welcome').textContent=profile.nickname+'，歡迎上島';
  buttons.forEach(button=>button.disabled=false);
  updateCount();
}

function updateCount(){
  byId('count').textContent='已走訪 '+visited.size+'／'+places.length+' 個景點';
}

function openPlace(place){
  visited.add(place.name);
  persist();
  updateCount();
  byId('status').textContent='抵達 '+place.name;
  byId('category').textContent=place.type;
  byId('spot-title').textContent=place.name;
  byId('description').textContent=place.info;
  byId('source').href=place.source;
  dialog.showModal();
}

function goTo(place){
  if(!playing || !byId('setup').hidden || dialog.open) return;
  selected=place;
  destination={x:place.x,y:place.y+19};
  byId('status').textContent='正在前往 '+place.name;
}

for(const place of places){
  const pin=document.createElement('button');
  pin.className='pin';
  pin.type='button';
  pin.style.left=place.x/9+'%';
  pin.style.top=place.y/7.2+'%';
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
  row.append(icon,place.name);
  row.onclick=()=>goTo(place);
  byId('spots').append(row);
}

function ellipse(c,x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function rect(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function polygon(c,points,color){
  c.fillStyle=color;c.beginPath();
  points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.closePath();c.fill();
}
function stroke(c,points,width,color){
  c.beginPath();c.lineCap='round';c.lineJoin='round';c.lineWidth=width;c.strokeStyle=color;
  points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.stroke();
}

function avatar(c,x,y,scale,a,direction,step){
  ellipse(c,x,y+3,13*scale,4*scale,'#29483348');
  c.save();c.translate(x,y);c.scale(scale,scale);
  const skin='#eeb98b', hair=a.hairColor, eyes=a.eyesColor;
  if(a.hair==='長髮'||a.hair==='鮑伯頭') rect(c,-15,-50,30,a.hair==='長髮'?39:29,12,hair);
  if(a.hair==='丸子頭') ellipse(c,4,-53,7,7,hair);
  [-1,1].forEach(side=>{
    const lift=side*step;
    rect(c,side*5-3,-14+lift,6,10,2,a.pants==='長褲'?a.pantsColor:skin);
    rect(c,side*5-4,-6+lift,9,6,a.shoe==='短靴'?1:3,a.shoeColor);
    if(a.shoe==='球鞋') rect(c,side*5-4,-2+lift,9,2,1,'#f5e7cd');
  });
  rect(c,-11,-28,22,15,5,a.shirtColor);
  if(a.shirt==='條紋衫') for(const stripe of [-24,-20,-16]) rect(c,-10,stripe,20,1.5,0,'#fff4dc');
  for(const arm of [-1,1]) rect(c,arm*11-2.5,-26,5,12,2,a.shirt==='背心'?skin:a.shirtColor);
  for(const hand of [-1,1]) ellipse(c,hand*11,-15,2.4,2.7,skin);
  if(a.pants==='裙子') polygon(c,[[-8,-15],[8,-15],[12,-7],[-12,-7]],a.pantsColor);
  else rect(c,-9,-15,18,a.pants==='短褲'?6:4,2,a.pantsColor);
  rect(c,-14,-51,28,25,a.body==='女生'?12:9,skin);
  ellipse(c,-14,-36,2.3,3,skin);ellipse(c,14,-36,2.3,3,skin);
  ellipse(c,0,-48,14.8,7.8,hair);
  polygon(c,[[-14,-47],[-10,-49],[13,-49],[13,-43],[6,-43],[3,-46],[-3,-42],[-11,-42],[-14,-39]],hair);
  if(a.hair==='鮑伯頭'||a.hair==='長髮'){
    rect(c,-15,-46,4,19,3,hair);rect(c,12,-46,4,19,3,hair);
  }
  for(const side of [-1,1]){
    const ex=side*5.5+direction;
    ellipse(c,ex,-37,a.eyes==='杏眼'?2.6:1.9,a.eyes==='亮晶晶'?3.1:2,eyes);
    if(a.eyes==='亮晶晶') ellipse(c,ex-.5,-38,0.65,0.65,'white');
    ellipse(c,side*9,-32.5,2.1,1.1,'#df896e');
  }
  if(a.face==='開心') ellipse(c,direction,-31,2.8,2.2,'#763d31');
  else if(a.face==='淡定') stroke(c,[[-1,-31],[3,-31]],1.1,'#763d31');
  else stroke(c,[[-1,-32],[1,-30.5],[3,-32]],1.1,'#763d31');
  c.restore();
}

const shore=new Path2D('M 134,314 C 126,269 162,225 247,208 C 281,183 317,160 352,163 C 393,107 484,98 546,128 C 594,132 616,174 657,192 C 711,208 747,240 748,290 C 798,312 818,368 775,411 C 786,460 760,518 700,531 C 675,584 596,618 519,612 C 477,654 410,651 357,621 C 300,629 264,592 235,573 C 177,572 145,537 145,496 C 101,473 102,412 126,380 C 102,359 108,332 134,314 Z');
const roads=[
  [[450,620],[450,552],[449,492],[460,422],[452,347],[469,282],[481,247]],
  [[158,416],[218,391],[255,363],[335,341],[452,347],[550,327],[621,333],[689,380],[749,390]],
  [[335,341],[356,289],[389,251],[481,247],[565,239],[620,270],[621,333]],
  [[255,363],[222,434],[247,484],[294,524],[367,549],[450,552],[531,557],[600,514],[654,462],[689,380]]
];

function rng(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function tree(c,x,y,s,style=0,fruit=false){
  c.save();c.translate(x,y);c.scale(s,s);
  ellipse(c,4,2,20,7,'#4c742f45');
  rect(c,-3,-27,6,28,2,'#86583b');
  ellipse(c,0,-31,19,22,['#3c7548','#487a3e','#547f3b'][style]);
  ellipse(c,-10,-33,11,15,'#568c4d');
  ellipse(c,3,-44,13,13,['#6b9c54','#7ca354','#8cab54'][style]);
  ellipse(c,10,-32,8,11,'#598b48');
  if(fruit) for(const [fx,fy] of [[-8,-32],[3,-37],[10,-28],[-3,-25]]) ellipse(c,fx,fy,2.6,2.6,'#f4aa49');
  c.restore();
}

function building(c,place){
  const {x,y,art}=place;
  c.save();c.translate(x,y-12);
  if(art==='trees'||art==='orchard'){
    ellipse(c,1,-4,51,16,'#c1c97c');
    tree(c,-21,-1,art==='trees'?1.06:.8,0,art==='orchard');
    tree(c,21,0,art==='trees'?1.18:.9,2,art==='orchard');
    if(art==='orchard') tree(c,2,-10,.82,1,true);
  }else{
    const temple=art==='temple'||art==='shrine';
    const w=art==='hall'?94:art==='shrine'?60:76;
    const roof=art==='hall'?'#426c68':art==='shop'?'#b15e45':art==='shrine'?'#bc714c':'#a84834';
    ellipse(c,5,4,w*.65,14,'#506d3c55');
    polygon(c,[[-w/2,0],[w/2,0],[w/2+15,-12],[-w/2+15,-12]],'#ead6a0');
    rect(c,-w/2,-40,w,39,2,temple?'#c98751':'#e5bd81');
    polygon(c,[[w/2,0],[w/2+14,-12],[w/2+14,-48],[w/2,-38]],'#a17950');
    if(temple){
      rect(c,-w*.43,-34,w*.86,33,2,'#e0a663');
      rect(c,-10,-34,20,34,3,'#563b32');
      for(const px of [-w*.33,w*.33]){
        rect(c,px-3,-35,6,35,2,'#9e463b');
        ellipse(c,px,-30,5,6,'#e35f43');
      }
      c.beginPath();c.moveTo(-w/2-10,-39);c.quadraticCurveTo(-w/4,-42,0,-63);c.quadraticCurveTo(w/4,-54,w/2+14,-47);c.lineTo(w/2+2,-35);c.lineTo(-w/2-10,-35);c.closePath();c.fillStyle=roof;c.fill();
      stroke(c,[[-w/2-9,-36],[-w/4,-37],[0,-39],[w/2+1,-36]],3,'#e9aa5e');
      stroke(c,[[-w/2-6,-41],[-w/2-10,-48],[-w/2-14,-48]],2,'#c26940');
      ellipse(c,0,-63,4,4,'#ecd28c');
    }else{
      polygon(c,[[-w/2-8,-39],[-w/2+12,-64],[w/2+8,-64],[w/2+18,-48],[w/2+8,-39]],roof);
      for(let i=-w/2+15;i<w/2+4;i+=11) stroke(c,[[i,-62],[i-11,-42]],1,'#ffffff35');
      rect(c,-9,-29,18,29,2,'#5a715e');
      rect(c,-w/2+7,-28,17,14,2,'#789b88');
      rect(c,w/2-24,-28,17,14,2,'#789b88');
      if(art==='shop'){
        rect(c,-w/2-1,-35,w+2,10,2,'#f7e5b0');
        for(let i=-w/2;i<w/2;i+=12) rect(c,i,-35,6,10,1,'#bd624a');
      }
    }
  }
  c.restore();
}

const scenery=document.createElement('canvas');
scenery.width=1350;scenery.height=1080;
const sc=scenery.getContext('2d');
sc.scale(1.5,1.5);
const walkable=document.createElement('canvas').getContext('2d');
const isLand=(x,y)=>walkable.isPointInPath(shore,x,y);
const random=rng(7157);

function paintScene(){
  const sea=sc.createLinearGradient(0,0,900,720);
  sea.addColorStop(0,'#27616d');sea.addColorStop(.6,'#438488');sea.addColorStop(1,'#285965');
  sc.fillStyle=sea;sc.fillRect(0,0,900,720);
  for(let i=0;i<330;i++){
    const x=random()*900,y=random()*720;
    stroke(sc,[[x,y],[x+4+random()*26,y]],random()>.9?1.6:.75,i%5===0?'#b1dcbe58':'#a5d7cb30');
  }
  sc.save();sc.translate(0,12);sc.fillStyle='#163f4a66';sc.fill(shore);sc.restore();
  for(const [width,color] of [[53,'#70a9a16d'],[38,'#87bfb080'],[26,'#e8e9b5'],[16,'#cfb985']]){
    sc.lineWidth=width;sc.strokeStyle=color;sc.stroke(shore);
  }
  const grass=sc.createLinearGradient(130,100,720,600);
  grass.addColorStop(0,'#9ab860');grass.addColorStop(.52,'#82a757');grass.addColorStop(1,'#668e50');
  sc.fillStyle=grass;sc.fill(shore);
  sc.save();sc.clip(shore);
  for(let i=0;i<9000;i++){
    const x=110+random()*690,y=110+random()*550;
    ellipse(sc,x,y,random()*2.4+.4,random()*1.4+.3,i%3?'#e2e5a521':'#3c723629');
  }
  for(const [x,y,rx,ry] of [[244,266,71,31],[663,267,49,31],[668,431,71,26],[342,590,66,27],[515,177,73,30],[175,463,38,30]]){
    ellipse(sc,x,y,rx,ry,'#a7ba67');
    for(let j=-2;j<=2;j++){
      const half=Math.sqrt(1-(j/3)**2)*rx*.8;
      stroke(sc,[[x-half,y+j*8+7],[x,y+j*7],[x+half,y+j*8-7]],3,'#bdd081');
    }
  }
  for(const path of roads){
    stroke(sc,path,32,'#799750');
    stroke(sc,path,26,'#d8c08d');
    stroke(sc,path,19,'#ebd5a4');
    stroke(sc,path,1,'#f6e1b0');
  }
  const trees=[];
  for(let i=0;i<155;i++){
    const x=120+random()*670,y=125+random()*495;
    const nearRoad=roads.some(path=>path.some((point,index)=>{
      if(index===0)return false;
      const [ax,ay]=path[index-1],[bx,by]=point;
      const dx=bx-ax,dy=by-ay;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
      return Math.hypot(x-ax-t*dx,y-ay-t*dy)<25;
    }));
    if(isLand(x,y)&&!nearRoad&&!places.some(p=>Math.hypot(x-p.x,(y+18)-p.y)<57)) trees.push([x,y,.38+random()*.57,i%3]);
  }
  trees.sort((a,b)=>a[1]-b[1]).forEach(args=>tree(sc,...args));
  [...places].sort((a,b)=>a.y-b.y).forEach(place=>building(sc,place));
  sc.restore();
  rect(sc,428,607,44,67,3,'#a4774d');
  for(let y=611;y<671;y+=6) stroke(sc,[[431,y],[469,y]],1.4,'#d8aa71');
  for(const x of [431,469])for(const y of [614,641,668])ellipse(sc,x,y,3.8,4,'#704933');
  sc.font='700 13px system-ui';sc.textAlign='center';sc.fillStyle='#f6ead0';sc.fillText('登島碼頭',450,695);
}

const movement=new Map([['arrowleft',[-1,0]],['a',[-1,0]],['arrowright',[1,0]],['d',[1,0]],['arrowup',[0,-1]],['w',[0,-1]],['arrowdown',[0,1]],['s',[0,1]]]);
function active(){return playing&&byId('setup').hidden&&!dialog.open;}
window.addEventListener('keydown',event=>{
  const key=event.key.toLowerCase();
  if(!active()||!movement.has(key)||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  event.preventDefault();
  if(destination) byId('status').textContent='';
  destination=undefined;selected=undefined;keys.add(key);
});
window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());
canvas.addEventListener('pointerdown',event=>{
  if(!active())return;
  const bounds=canvas.getBoundingClientRect();
  const target={x:(event.clientX-bounds.left)*900/bounds.width,y:(event.clientY-bounds.top)*720/bounds.height};
  if(isLand(target.x,target.y)){selected=undefined;destination=target;byId('status').textContent='';}
});

let lastFrame=0;
let wasNear;
function frame(now){
  const dt=Math.min((now-lastFrame)/1000,.04);
  lastFrame=now;
  if(active()){
    let dx=0,dy=0;
    for(const key of keys){
      const [kx,ky]=movement.get(key);
      dx+=kx;dy+=ky;
    }
    if(destination){dx=destination.x-player.x;dy=destination.y-player.y;}
    const distance=Math.hypot(dx,dy);
    const pace=245*dt;
    if(distance>0){
      const ratio=destination?Math.min(1,pace/distance):pace/distance;
      const x=player.x+dx*ratio,y=player.y+dy*ratio;
      const stand=(ax,ay)=>isLand(ax,ay)||(ax>=430&&ax<=470&&ay>=605&&ay<=670);
      if(stand(x,y)){player={x,y};walk=Math.sin(now/83)*1.3;}
      else if(stand(x,player.y)){player.x=x;}
      else if(stand(player.x,y)){player.y=y;}
      else if(destination){destination=undefined;selected=undefined;byId('status').textContent='請點選島上的路段。';}
      if(Math.abs(dx)>.05) facing=Math.sign(dx);
    }else walk=0;
    if(destination&&Math.hypot(destination.x-player.x,destination.y-player.y)<2){
      const place=selected;
      destination=undefined;selected=undefined;
      if(place){wasNear=place;openPlace(place);}
    }
    if(!destination&&!dialog.open){
      const nearest=places.find(p=>Math.hypot(p.x-player.x,p.y+19-player.y)<22);
      if(nearest&&nearest!==wasNear){keys.clear();openPlace(nearest);}
      wasNear=nearest;
    }
  }
  ctx.setTransform(1,0,0,1,0,0);
  ctx.drawImage(scenery,0,0);
  if(playing){
    ctx.scale(1.5,1.5);
    avatar(ctx,player.x,player.y,.66,profile,facing,walk);
    ctx.font='700 13px system-ui';ctx.textAlign='center';
    const width=ctx.measureText(profile.nickname).width+14;
    rect(ctx,player.x-width/2,player.y-52,width,19,8,'#214438');
    ctx.fillStyle='#fff7dd';ctx.fillText(profile.nickname,player.x,player.y-38);
  }
  requestAnimationFrame(frame);
}

paintScene();
showForm(profile);
if(profile?.nickname) enterIsland();
requestAnimationFrame(frame);
