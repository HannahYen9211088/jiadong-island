'use strict';

const speciesNames = {
  human:'人物',dog:'狗狗',cat:'貓咪',monkey:'猴子',
  capybara:'水豚',rabbit:'兔子',duck:'小鴨',squirrel:'松鼠',pig:'小豬',frog:'青蛙'
};
const defaultFurColor = '#d8a063';

function figureHeight(a){
  if(!a) return 40;
  if(a.species==='rabbit') return 58;
  if(a.species==='cat') return 47;
  if(a.species==='dog') return 41;
  if(a.species==='capybara') return 49;
  if(a.species==='monkey'||a.species==='squirrel'||a.species==='duck') return 47;
  if(a.species==='pig'||a.species==='frog') return 42;
  return a.hair==='丸子頭'?70:61;
}

function avatarLabelHeight(character){
  return figureHeight(character);
}

let chiefLivePos;

function createResidents(){
  const at=(x,y)=>({x,y});
  const loops=villageCircuits();
  // Chief Wu strolls warmly along the wide plaza & main street around the Community Center!
  const chief={
    name:'吳家榮',role:'茄苳村村長',category:'local',
    note:'村長正在活動中心前與大家打招呼！沿著村裡的寬敞道路，可以輕鬆走訪七個景點喔。',
    route:[
      plaza,
      at(Math.round((plaza.x+crossStreet[3].x)/2),plaza.y+4),
      crossStreet[3],
      at(crossStreet[3].x-12,Math.round((crossStreet[3].y+south.y)/3)),
      crossStreet[3],
      plaza,
      mainRoad[2],
      at(mainRoad[2].x,Math.round((mainRoad[2].y+mainRoad[1].y)/2)),
      mainRoad[2],
      plaza
    ],
    appearance:{species:'human',chief:true,hair:'短髮',hairColor:'#73736d',shirtColor:'#354859',pants:'長褲',pantsColor:'#46505a'}
  };
  const people=[
    ['阿秀','社區志工',0,'#282220','#ea8a6e','鮑伯頭',undefined,'local'],
    ['阿松','晨間散步',0,'#eee9df','#4f938b','短髮',undefined,'local'],
    ['小芸','騎單車',0,'#432d22','#e6aa50','丸子頭','bike','local'],
    ['阿春','廟埕散步',1,'#dfdbd3','#a95569','短髮',undefined,'local'],
    ['阿德','騎機車',1,'#212328','#527791','短髮','scooter','local'],
    ['小禾','出門買菜',1,'#362920','#da8044','長髮',undefined,'local'],
    ['阿葉','公園散步',2,'#eae4da','#8a602e','鮑伯頭',undefined,'local'],
    ['小晴','路上散步',2,'#262025','#558882','丸子頭',undefined,'local'],
    ['阿明','騎單車',2,'#50332a','#bc6455','短髮','bike','local'],
    ['阿桂','果園散步',3,'#ddd8d0','#be7c35','短髮',undefined,'local'],
    ['阿秋','路上散步',3,'#362928','#677751','鮑伯頭',undefined,'local'],
    ['小光','騎機車',3,'#25242a','#dd9f47','短髮','scooter','local'],
    ['阿梅','柑仔店街坊',4,'#efebe1','#a55770','丸子頭',undefined,'local'],
    ['阿木','買完日用品',4,'#392923','#577d89','短髮',undefined,'local'],
    ['小芳','回家路上',5,'#3b2620','#aa644e','長髮',undefined,'local'],
  ];
  const animals=[
    ['橘皮','cat','#dd9a49',0],['烏龍','cat','#57515b',1],
    ['米糕','cat','#f2ddba',2],['花卷','cat','#ac8978',4],
    ['旺來','dog','#c28e55',0],['豆豆','dog','#f3e6c9',1],
    ['小麥','dog','#754d37',3],['麥茶','dog','#ba7963',5],
    ['糯米','rabbit','#e4d8ca',2],['芋圓','rabbit','#a49bb2',4],
  ];
  populateVillage(people,animals);
  const bikeColors=['#d65539','#4a90b8','#5ba67b','#e0a43b','#b26ba8','#d95f76'];
  const entries=[chief,...people.map(([name,role,area,hairColor,shirtColor,hair,ride,category],index)=>({
    name,role,area:area%loops.length,route:loops[area%loops.length],ride,category:category||'traveler',
    bikeColor:ride==='bike'?bikeColors[index%bikeColors.length]:undefined,
    appearance:{species:'human',hairColor,shirtColor,hair,shirt:['短袖','條紋衫','背心'][index%3],pants:['長褲','短褲','長褲','裙子'][index%4],face:['微笑','開心','淡定'][index%3],
      pantsColor:['#426775','#8c6143','#4d565c','#526c58'][index%4]},
  })),...animals.map(([name,species,furColor,area])=>({
    name,area:area%loops.length,role:speciesNames[species],category:'pet',route:loops[area%loops.length],
    appearance:{species,furColor,face:['微笑','開心','微笑'][name.charCodeAt(0)%3]},
  })),{
    name:'垃圾車',role:'村裡的清潔車',category:'local',note:'黃色垃圾車沿著社區大路慢慢行駛。',ride:'truck',
    route:[at(spreadX(43),spreadY(399)),west,crossStreet[1],plaza,crossStreet[3],east,at(spreadX(843),spreadY(388))],
    shuttle:true,
  }];

  // Give each circuit its own evenly spaced starting points and calm 1× speeds.
  const slots=new Map();
  return entries.map((entry,index)=>{
    const route=entry.shuttle ? [...entry.route,...entry.route.slice(1,-1).reverse()] : entry.route;
    let distance=0;
    const legs=route.map((from,i)=>{
      const to=route[(i+1)%route.length];
      const dx=to.x-from.x,dy=to.y-from.y;
      const length=Math.hypot(dx,dy);
      const leg={from,dx,dy,length,start:distance};
      distance+=length;
      return leg;
    });
    const speed=entry.appearance?.chief ? 8.2
      : entry.ride==='truck' ? 24
      : entry.ride==='scooter' ? 30
      : entry.ride==='bike' ? 22+(index%5)*1.0
      : entry.appearance?.species==='human' ? 8.5+(index%4)*.75
      : 11+(index%4)*.8;
    const slot=slots.get(route)||0;
    slots.set(route,slot+1);
    const total=entries.filter(item=>item.route===route).length || 1;
    const phase=entry.appearance?.chief ? 0 : (slot+.27)/total;
    return {...entry,index,legs,distance,speed,phase,slot};
  });
}

function residentSprite(c,t,entry){
  const {x,y,facing,step}=residentPosition(entry,t);
  if(entry.appearance?.chief) chiefLivePos={x,y};
  const isCompanion=isFollowingPet(entry);
  const s=entry.ride==='truck' ? .76
    : entry.ride ? .58
    : entry.appearance?.chief ? .59
    : isCompanion ? .52
    : entry.appearance?.species==='human' ? .49 : .43;
  const height=s*(entry.ride==='truck'?38:entry.ride?54:figureHeight(entry.appearance));
  return {x,y,height,entry,draw(sx,sy){
    if(isCompanion && crossing)return;
    if(sx < -100 || sx > map.clientWidth+100 || sy < -30 || sy > map.clientHeight+camera.zoom*100) return;
    if(figures) figures.figure(sx,sy,s*camera.zoom,entry.appearance,facing,step,entry.ride,isCompanion,entry.bikeColor);
  }};
}

function openResidentAt(x,y){
  let hit;
  let best=Infinity;
  for(const resident of residentSprites){
    const [sx,sy]=project(resident.x,resident.y);
    const distance=Math.hypot(x-sx,y-(sy-resident.height*camera.zoom*.46));
    if(distance < Math.max(10,(isFollowingPet(resident.entry)?20:15)*camera.zoom) && distance<best){
      best=distance;
      hit=resident.entry;
    }
  }
  if(!hit) return false;
  showResident(hit);
  return true;
}
