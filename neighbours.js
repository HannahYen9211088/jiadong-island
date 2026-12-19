'use strict';

// Ambient online crowd, routes, realistic player-like chatter, multi-pet companions and map interactions.
const MAX_COMPANIONS = 3;
const companions = [];
let companion; // kept synced to companions[0] for compatibility
function isFollowingPet(entry){ return companions.some(p => p.entry === entry); }
function clearCompanions(){ companions.length = 0; companion = undefined; }

// Comfortable online player count padding around ~80 with gentle live fluctuation.
const ONLINE_PAD_BASE = 76;
let onlinePadOffset = Math.floor(Math.random() * 7); // starts around 77..83
let lastRealOnline = null;
function getDisplayOnlineCount(realCount){
  const base = Number.isFinite(realCount) ? Math.max(1, realCount) : 1;
  return base + ONLINE_PAD_BASE + onlinePadOffset;
}
function syncLiveOnlineDisplay(){
  const node = byId('online-count');
  if(!node) return;
  const total = getDisplayOnlineCount(lastRealOnline);
  node.textContent = total + ' 人';
  const sub = byId('online-live-summary');
  if(sub) sub.textContent = '目前全島 ' + total + ' 位旅人在線，散步空間剛好很舒服！點名字聊聊，或邀動物一起逛。';
}
setInterval(() => {
  const delta = Math.floor(Math.random() * 5) - 2; // -2 .. +2
  onlinePadOffset = Math.max(-2, Math.min(10, onlinePadOffset + delta));
  syncLiveOnlineDisplay();
}, 11000);

function villageCircuits(){
  // Every route follows the exact paved road centerlines; sampleRoute() applies
  // real-world right-hand lane offsets automatically so opposite directions pass cleanly!
  const lane=pts=>pts.map(p=>({x:Math.round(p.x),y:Math.round(p.y)}));
  const outAndBack=pts=>[...lane(pts),...lane(pts.slice(1,-1).reverse())];
  const p=(x,y)=>({x:spreadX(x),y:spreadY(y)});
  const [,m1,m2,,m4]=mainRoad;
  const [,,,c3]=crossStreet;
  const [,t1,,,t4,,,,t8,,,t11,,t13]=communityTrail;
  return [
    // Inner & central paved road loops (both clockwise & counter-clockwise cleanly separated by right-hand lanes)
    lane([m2,plaza,m4,store,t1,shrine,west]),
    lane([west,t4,xing,north,m1,m2]),
    lane([north,fu,c3,plaza,m2,m1]),
    lane([plaza,c3,south,store,m4]),
    lane([fu,t8,pair,east,c3]),
    lane([c3,east,t11,gate,t13,south]),
    // Outer ring loops along the paved community trail
    lane([store,t1,shrine,west,t4,xing,north,m1,m2,plaza,m4]),
    lane([north,fu,t8,pair,east,t11,gate,t13,south,store,m4,plaza,c3,fu]),
    lane([west,m2,plaza,c3,east,t11,gate,t13,south,store,t1,shrine]),
    lane([shrine,west,t4,xing,north,fu,t8,pair,east,c3,plaza,m2]),
    // Wide paved cross-village avenues (out & back on right-hand lanes)
    outAndBack([p(45,396),west,m2,plaza,c3,east,p(838,388)]),
    outAndBack([p(312,62),north,m1,m2,plaza,m4,store,p(402,720)]),
    outAndBack([fu,c3,south,store,t1,shrine]),
    outAndBack([xing,north,fu,t8,pair,east,t11,gate]),
    // Paved outer country lanes (strictly on paved road surface)
    outAndBack([west,p(45,396)]),
    outAndBack([t4,p(118,208)]),
    outAndBack([p(657,212),p(769,128),p(860,124)]),
    outAndBack([east,p(843,388)]),
    outAndBack([t13,p(840,542)]),
    outAndBack([shrine,p(160,541),p(52,572)]),
    // Reverse-direction loops so both lanes feel naturally active
    lane([m1,m2,plaza,c3,fu,north]),
    lane([store,south,c3,plaza,m4]),
    lane([m2,m1,north,xing,t4,west]),
    lane([c3,south,t13,gate,t11,east])
  ];
}

function populateVillage(people,animals){
  const palette=['#427e80','#bb5960','#d69242','#6779a5','#e87954','#749348','#a96786','#4c88b8','#d46e8e','#658b62','#cc8c39'];
  const hairColors=['#412c26','#2c262b','#745640','#dcd6bc','#24232d','#5a3a28','#3b2b24'];
  const hairStyles=['短髮','長髮','鮑伯頭','丸子頭'];

  // 34 lively online travelers (+ 1 chief + 15 village residents = 50 people total)
  const travelers=[
    '大村小橘','珍奶微糖','彰化散步中','茄苳阿豪','愛吃巨峰','竹筒炮王者','橘子獵人','小丸子',
    '阿翰','芋頭控','晴天娃娃','單車少年','波霸奶茶','廟口阿伯','週末踏青','彰化小美',
    '小宇','豆花加花生','愛拍拼圖','大村阿誠','果園達人','柑仔店常客','茄苳小花','散步系女子',
    '放炮小隊長','微風騎士','陽光阿凱','甜甜橘子','小安安','大樹下乘涼','鄉間漫遊','麻吉小傑',
    '愛貓人士','遛狗日常'
  ];
  const travelerRoles=['線上旅人 · 逛村中','線上旅人 · 找拼圖','線上旅人 · 騎單車','線上旅人 · 拍景點','線上旅人 · 準備放炮','線上旅人 · 遛寵物','線上旅人 · 騎單車','線上旅人 · 散步中'];
  travelers.forEach((name,i)=>{
    const mod=i%8;
    const ride=(mod===2||mod===6)?'bike':(i%17===9?'scooter':undefined);
    const area=(i*5+6)%24;
    people.push([
      name,
      ride==='scooter'?'線上旅人 · 騎機車':travelerRoles[mod],
      area,
      hairColors[(i*3+1)%hairColors.length],
      palette[(i*2+3)%palette.length],
      hairStyles[(i*3)%4],
      ride,
      'traveler'
    ]);
  });

  // 20 additional animals (+ 10 original = 30 animals across all 9 species; 50 + 30 = 80 total!)
  const pets=[
    ['monkey','吱吱 阿蕉 桃桃 栗寶 皮皮',['#a76540','#bd8253','#8d5841','#c78c56']],
    ['dog','黑糖',['#654335']],
    ['cat','仙草',['#49414a']],
    ['capybara','柚子 柑仔 泡湯',['#9c6b48','#b27e54','#875b3c']],
    ['duck','蛋黃 阿呱 點點',['#ffcf4d','#fff4d5','#f7b74c']],
    ['squirrel','松果 栗子',['#b85d39','#d69059']],
    ['rabbit','奶酥',['#fff4da']],
    ['pig','粉圓 小豬仔',['#f5b2bc','#f7c5c8']],
    ['frog','呱呱 抹茶',['#6eb85c','#83c96e']]
  ];
  let idx=0;
  for(const [kind,names,colors] of pets){
    names.split(' ').forEach((name,j)=>{
      const area=(idx*5+7)%24;
      idx++;
      animals.push([name,kind,colors[j%colors.length],area]);
    });
  }
}

// Compute exact right-hand-lane point & unit heading along a paved road circuit (used by vehicles).
function sampleRoute(entry,traveled){
  const {legs,distance,laneOffset}=entry;
  if(!distance||!legs.length) return {x:entry.route[0].x,y:entry.route[0].y,ux:1,uy:0};
  const d=((traveled%distance)+distance)%distance;
  const leg=legs.find(part=>d<part.start+part.length)||legs[0];
  const len=leg.length||1;
  const t=(d-leg.start)/len;
  const ux=leg.dx/len, uy=leg.dy/len;
  const rx=-uy*laneOffset, ry=ux*laneOffset;
  return {x:leg.from.x+leg.dx*t+rx, y:leg.from.y+leg.dy*t+ry, ux, uy};
}

function bodyRadius(entry){
  if(!entry) return 17;
  if(entry.ride==='truck') return 28;
  if(entry.ride) return 21;
  return entry.appearance?.species==='human' ? 17 : 15;
}

function openRoamPoint(x,y){
  return x>=-85 && x<=985 && y>=-70 && y<=790
    && !inCelebrationArea(x,y)
    && !isBlocked(x,y,14);
}

function pickRoamTarget(entry,randFn){
  const r=randFn||Math.random;
  const isChief=!!entry.appearance?.chief;
  const homeX=isChief?plaza.x:entry.x, homeY=isChief?plaza.y:entry.y;
  for(let tries=0;tries<28;tries++){
    const angle=r()*Math.PI*2;
    const dist=isChief ? (45+r()*165) : (95+r()*185);
    const gx=Math.max(-75,Math.min(975,homeX+Math.cos(angle)*dist));
    const gy=Math.max(-60,Math.min(780,homeY+Math.sin(angle)*dist));
    if(!openRoamPoint(gx,gy)) continue;
    if(!segmentBlocked({x:entry.x,y:entry.y},{x:gx,y:gy})) return {x:gx,y:gy};
  }
  // Fallback: shorter local step
  for(let tries=0;tries<16;tries++){
    const angle=r()*Math.PI*2;
    const gx=entry.x+Math.cos(angle)*60, gy=entry.y+Math.sin(angle)*60;
    if(openRoamPoint(gx,gy) && !segmentBlocked({x:entry.x,y:entry.y},{x:gx,y:gy})) return {x:gx,y:gy};
  }
  return {x:entry.x,y:entry.y};
}

let residentsInitialized=false;
function initResidentStates(){
  if(residentsInitialized) return;
  residentsInitialized=true;
  const roamRnd=rng(9021);
  const placed=[{x:start.x,y:start.y,r:28}];
  for(const entry of residents){
    entry.radius=bodyRadius(entry);
    entry.laneOffset=entry.ride==='truck'?0:entry.ride?8:0;
    entry.walkPhase=(entry.phase||0)*6.28;
    entry.waitTime=0;
    entry.flipCooldown=0;
    entry.step=0;

    if(entry.ride){
      // Vehicles (bikes, scooters, garbage truck) cruise along the wide paved roads.
      entry.traveled=(entry.phase||0)*(entry.distance||0);
      if(entry.distance>120){
        for(let tries=0;tries<20;tries++){
          const cand=sampleRoute(entry,entry.traveled);
          if(!placed.some(p=>Math.hypot(p.x-cand.x,p.y-cand.y)<p.r+entry.radius+18)) break;
          entry.traveled=(entry.traveled+entry.distance/19)%entry.distance;
        }
      }
      const pos=sampleRoute(entry,entry.traveled);
      entry.x=pos.x; entry.y=pos.y;
      entry.ux=pos.ux; entry.uy=pos.uy;
      entry.vx=pos.ux*entry.speed; entry.vy=pos.uy*entry.speed;
      entry.curSpeed=entry.speed;
      entry.facing=Math.sign(pos.ux*Math.cos(camera.angle)-pos.uy*Math.sin(camera.angle))||1;
    }else{
      // Pedestrians, Chief Wu & all animals roam freely across the entire open village!
      let sx,sy;
      if(entry.appearance?.chief){
        sx=plaza.x+56; sy=plaza.y+8;
      }else{
        for(let tries=0;tries<40;tries++){
          const cx=-65+roamRnd()*1030, cy=-50+roamRnd()*820;
          if(!openRoamPoint(cx,cy)) continue;
          if(placed.some(p=>Math.hypot(p.x-cx,p.y-cy)<p.r+entry.radius+26)) continue;
          sx=cx; sy=cy; break;
        }
        if(sx===undefined){
          const fallback=sampleRoute(entry,(entry.phase||0)*(entry.distance||0));
          sx=fallback.x; sy=fallback.y;
        }
      }
      entry.x=sx; entry.y=sy;
      entry.goal=pickRoamTarget(entry,roamRnd);
      const dx=entry.goal.x-sx, dy=entry.goal.y-sy, d=Math.hypot(dx,dy)||1;
      entry.ux=dx/d; entry.uy=dy/d;
      entry.vx=entry.ux*entry.speed*.5; entry.vy=entry.uy*entry.speed*.5;
      entry.curSpeed=entry.speed*.5;
      entry.pauseLeft=entry.index%4===0?1+roamRnd()*2.5:0;
      entry.facing=Math.sign(entry.ux*Math.cos(camera.angle)-entry.uy*Math.sin(camera.angle))||1;
    }
    placed.push({x:entry.x,y:entry.y,r:entry.radius});
  }
}

// Smooth free-roam strolling + predictive avoidance + hard solid-body non-overlap.
function stepResidents(simDt,simNow){
  initResidentStates();
  const dt=Math.min(simDt,.08);
  const co=Math.cos(camera.angle), si=Math.sin(camera.angle);

  for(const entry of residents){
    const followIndex=companions.findIndex(p=>p.entry===entry);
    if(followIndex>=0){
      const pet=companions[followIndex];
      const leader=followIndex===0?player:companions[followIndex-1];
      const gap=followIndex===0?(riding?52:40):34;
      const dx=leader.x-pet.x, dy=leader.y-pet.y, dist=Math.hypot(dx,dy);
      const elapsed=Math.max(0,simNow-pet.last);
      pet.last=simNow;
      let moved=0;
      if(dist>gap){
        const t=(dist-gap)/dist*(reducedMotion||dist>160?1:1-Math.exp(-elapsed/80));
        const nx=pet.x+dx*t, ny=pet.y+dy*t;
        if(!isBlocked(nx,ny,5)){moved=Math.hypot(nx-pet.x,ny-pet.y);pet.x=nx;pet.y=ny;}
        else if(!isBlocked(nx,pet.y,5)){moved=Math.abs(nx-pet.x);pet.x=nx;}
        else if(!isBlocked(pet.x,ny,5)){moved=Math.abs(ny-pet.y);pet.y=ny;}
      }
      entry.x=pet.x; entry.y=pet.y;
      const screenDir=dx*co-dy*si;
      if(Math.abs(screenDir)>2.5) entry.facing=Math.sign(screenDir);
      if(moved>.15 && !reducedMotion){
        entry.walkPhase+=moved*.28;
        entry.step=Math.sin(entry.walkPhase)*1.35;
      }else{
        entry.step*=.82;
        if(Math.abs(entry.step)<.04) entry.step=0;
      }
      continue;
    }

    if(reducedMotion){entry.step=0;continue;}
    if(entry.flipCooldown>0) entry.flipCooldown=Math.max(0,entry.flipCooldown-dt);

    if(entry.ride){
      // Vehicles follow paved right-hand lanes and yield smoothly to anyone ahead.
      let wantSpeed=entry.speed;
      const ux=entry.ux, uy=entry.uy;
      const minGap=entry.ride==='truck'?70:56;
      const corridor=entry.ride==='truck'?30:26;
      let factor=1;
      for(const other of residents){
        if(other===entry) continue;
        const dx=other.x-entry.x, dy=other.y-entry.y;
        if(Math.abs(dx)>minGap+10||Math.abs(dy)>minGap+10) continue;
        const ahead=dx*ux+dy*uy;
        if(ahead<=2||ahead>=minGap) continue;
        const side=Math.abs(-dx*uy+dy*ux);
        if(side>=corridor) continue;
        const dot=ux*(other.ux||0)+uy*(other.uy||0);
        if(other.ride && dot<-.5 && side>14) continue;
        const stopAt=minGap*.58;
        factor=Math.min(factor,ahead<=stopAt?0:(ahead-stopAt)/(minGap-stopAt));
      }
      if(playing&&!crossing){
        const dx=player.x-entry.x, dy=player.y-entry.y;
        const ahead=dx*ux+dy*uy, side=Math.abs(-dx*uy+dy*ux);
        if(ahead>2&&ahead<minGap+4&&side<corridor){
          const stopAt=(minGap+4)*.55;
          factor=Math.min(factor,ahead<=stopAt?0:(ahead-stopAt)/(minGap+4-stopAt));
        }
      }
      if(factor<.15){
        entry.waitTime+=dt;
        // Never deadlock permanently at an intersection; creep past slowly after a brief polite pause
        if(entry.waitTime>1.4) factor=.38;
      }else{
        entry.waitTime=0;
      }
      wantSpeed*=factor;
      entry.curSpeed+=(wantSpeed-entry.curSpeed)*Math.min(1,dt*5);
      if(entry.curSpeed<.15 && wantSpeed===0) entry.curSpeed=0;
      entry.traveled=(entry.traveled+entry.curSpeed*dt)%entry.distance;
      const target=sampleRoute(entry,entry.traveled);
      entry.ux=target.ux; entry.uy=target.uy;
      const follow=Math.min(1,dt*7);
      const nx=entry.x+(target.x-entry.x)*follow, ny=entry.y+(target.y-entry.y)*follow;
      if(!isBlocked(nx,ny,5)){entry.x=nx;entry.y=ny;}
      else{entry.x=target.x;entry.y=target.y;}
      entry.vx=entry.ux*entry.curSpeed; entry.vy=entry.uy*entry.curSpeed;

      const screenDir=entry.ux*co-entry.uy*si;
      if(Math.abs(screenDir)>.24 && entry.flipCooldown<=0){
        const nextFace=Math.sign(screenDir);
        if(nextFace!==entry.facing){entry.facing=nextFace;entry.flipCooldown=.35;}
      }
      if(entry.curSpeed>.6){
        entry.walkPhase+=entry.curSpeed*dt*.28;
        entry.step=Math.sin(entry.walkPhase)*Math.min(1.35,(entry.curSpeed/entry.speed)*1.35);
      }else{
        entry.step*=.82; if(Math.abs(entry.step)<.04) entry.step=0;
      }
      continue;
    }

    // Free-roaming pedestrians, Chief Wu & animals!
    if(entry.pauseLeft>0){
      entry.pauseLeft-=dt;
      entry.vx*=.85; entry.vy*=.85;
      entry.curSpeed=Math.hypot(entry.vx,entry.vy);
      entry.step*=.8; if(Math.abs(entry.step)<.04) entry.step=0;
      if(entry.pauseLeft<=0) entry.goal=pickRoamTarget(entry);
      continue;
    }

    const gdx=entry.goal.x-entry.x, gdy=entry.goal.y-entry.y;
    const gdist=Math.hypot(gdx,gdy);
    if(gdist<14){
      entry.pauseLeft=2.0+Math.random()*3.2;
      entry.step*=.8;
      continue;
    }
    let dirX=gdx/gdist, dirY=gdy/gdist;
    // Gentle predictive steering so approaching walkers smoothly arc around each other
    let steerX=0, steerY=0, slowFactor=1;
    const lookDist=58;
    // Include the player in the same steering pass so an idle player
    // doesn't pin a walker coming straight towards them.
    const count=residents.length+(playing&&!crossing?1:0);
    for(let i=0;i<count;i++){
      const other=i===residents.length?player:residents[i];
      if(other===entry) continue;
      const dx=entry.x-other.x, dy=entry.y-other.y;
      if(Math.abs(dx)>lookDist||Math.abs(dy)>lookDist) continue;
      const d=Math.hypot(dx,dy);
      const minSep=entry.radius+(other===player?40:other.radius+18);
      if(d>=minSep||d<.01) continue;
      const w=(minSep-d)/minSep;
      const repel=w*(other===player?1.1:.85);
      steerX+=(dx/d)*repel;
      steerY+=(dy/d)*repel;
      // Radial repulsion alone cancels out in a head-on encounter.
      // Both keep right when aligned, then continue on their nearer side.
      const ahead=-dx*dirX-dy*dirY;
      if(ahead>0){
        const side=dy*dirX-dx*dirY;
        const turn=(side<0?-1:1)*w*2*(ahead/d);
        steerX-=dirY*turn;
        steerY+=dirX*turn;
        if(d<minSep*.72) slowFactor=Math.min(slowFactor,.45);
      }
    }

    let desX=dirX+steerX, desY=dirY+steerY;
    const dLen=Math.hypot(desX,desY)||1;
    desX/=dLen; desY/=dLen;
    const targetSpeed=entry.speed*slowFactor*Math.min(1,gdist/28);
    // Smooth velocity blending (natural human turning, ZERO twitchy 閃身步!)
    const blend=Math.min(1,dt*3.2);
    entry.vx+=(desX*targetSpeed-entry.vx)*blend;
    entry.vy+=(desY*targetSpeed-entry.vy)*blend;
    const nx=entry.x+entry.vx*dt, ny=entry.y+entry.vy*dt;

    if(openRoamPoint(nx,ny)){
      entry.x=nx; entry.y=ny;
      entry.waitTime=0;
    }else if(openRoamPoint(nx,entry.y)){
      entry.x=nx; entry.vy*=.3;
    }else if(openRoamPoint(entry.x,ny)){
      entry.y=ny; entry.vx*=.3;
    }else{
      entry.waitTime+=dt;
      entry.vx*=.4; entry.vy*=.4;
      if(entry.waitTime>.45){entry.goal=pickRoamTarget(entry);entry.waitTime=0;}
    }

    entry.curSpeed=Math.hypot(entry.vx,entry.vy);
    if(entry.curSpeed>.4){
      entry.ux=entry.vx/entry.curSpeed; entry.uy=entry.vy/entry.curSpeed;
      const screenVx=entry.vx*co-entry.vy*si;
      if(Math.abs(screenVx)>2.0 && entry.flipCooldown<=0){
        const nextFace=Math.sign(screenVx);
        if(nextFace!==entry.facing){entry.facing=nextFace;entry.flipCooldown=.4;}
      }
      entry.walkPhase+=entry.curSpeed*dt*.5;
      entry.step=Math.sin(entry.walkPhase)*Math.min(1.35,(entry.curSpeed/Math.max(5,entry.speed))*1.35);
    }else{
      entry.step*=.82;
      if(Math.abs(entry.step)<.04) entry.step=0;
    }
  }

  // Hard solid-body non-overlap constraint (3 fast passes): guarantees nobody EVER steps on anyone!
  for(let pass=0;pass<3;pass++){
    for(let i=0;i<residents.length;i++){
      const a=residents[i];
      const aComp=isFollowingPet(a);
      // Keep clear of the player's solid body too (companions keep their own leash gap)
      if(playing && !crossing && !aComp && !a.ride){
        const dx=a.x-player.x, dy=a.y-player.y;
        const min=a.radius+18;
        const d=Math.hypot(dx,dy);
        if(d<min){
          const ux=d>.01?dx/d:1, uy=d>.01?dy/d:0;
          const push=min-d;
          const nx=a.x+ux*push, ny=a.y+uy*push;
          if(openRoamPoint(nx,ny)){a.x=nx;a.y=ny;}
        }
      }
      for(let j=i+1;j<residents.length;j++){
        const b=residents[j];
        const min=a.radius+b.radius+4;
        const dx=b.x-a.x, dy=b.y-a.y;
        if(Math.abs(dx)>=min||Math.abs(dy)>=min) continue;
        const d=Math.hypot(dx,dy);
        if(d>=min) continue;
        const ux=d>.01?dx/d:Math.cos(i+j), uy=d>.01?dy/d:Math.sin(i+j);
        const overlap=min-d;
        const aFixed=!!a.ride, bFixed=!!b.ride;
        if(aFixed && bFixed) continue;
        if(aFixed){
          const nx=b.x+ux*overlap, ny=b.y+uy*overlap;
          if(openRoamPoint(nx,ny)){b.x=nx;b.y=ny;}
        }else if(bFixed){
          const nx=a.x-ux*overlap, ny=a.y-uy*overlap;
          if(openRoamPoint(nx,ny)){a.x=nx;a.y=ny;}
        }else{
          const half=overlap*.5;
          const ax=a.x-ux*half, ay=a.y-uy*half;
          const bx=b.x+ux*half, by=b.y+uy*half;
          if(openRoamPoint(ax,ay)){a.x=ax;a.y=ay;}
          if(openRoamPoint(bx,by)){b.x=bx;b.y=by;}
        }
        // Sync companion record if pushed
        const ca=companions.find(p=>p.entry===a); if(ca){ca.x=a.x;ca.y=a.y;}
        const cb=companions.find(p=>p.entry===b); if(cb){cb.x=b.x;cb.y=b.y;}
      }
    }
  }
}

function residentPosition(entry){
  initResidentStates();
  return {x:entry.x,y:entry.y,facing:entry.facing,step:entry.step};
}

const villageTalk=[
  ['來坐一下呀！','我剛把活動中心的椅子排好，還有一張留給你。','坐久了腳癢，走，去巷口繞一圈！'],
  ['有聞到花香嗎？','剛才風從廟埕那邊吹過來，整條路都是香的。','我想找找看，究竟是哪棵樹開花了。'],
  ['一起去乘涼？','福林宮那邊好涼。我喜歡坐著聽樹葉沙沙響。','你有發現嗎？兩棵大樹的樹蔭連在一起了。'],
  ['橘子甜不甜呀？','今天想去劍門比一場摘橘子，你要不要也來？','我一緊張就會摘到青的，這次要慢一點。'],
  ['去買支冰吧！','我小時候吃冰都從底下咬，結果滴得整手都是。','再發商店那邊有人在理貨，我也來去幫忙。'],
  ['看到小蝴蝶了！','那隻蝴蝶從花叢飛過來，我都走到果園了，牠還跟著。','噓，牠停在那邊的葉子上。'],
  ['慢慢走喔。','我喜歡沿著這條小路散步，留點時間看看周圍。','樹蔭下很適合歇腳。你先坐，我再走一段。'],
  ['今天逛哪裡？','我跟朋友約在柑仔店碰面，說好要去找地圖上的拼圖。','出發前記得看看旅遊拼圖，看看哪一站還沒拍照。'],
  ['叮鈴，借過喔！','我從果園一路騎來，風把頭髮吹得亂七八糟。','按右上角「騎單車」就可以跟上我囉！按鈴還有聲音喔。'],
  ['剛才誰在放炮？','聽見「碰」一聲，我還以為要下雨了！原來是竹筒炮。','開局就送 150 個電土，可以連放 15 炮超爽的！'],
  ['等一下我呀！','出門才發現忘了帶購物袋，又回頭跑了一趟。','還好再發商店就在前面，我先去買醬油囉。'],
  ['那隻猴子好靈活！','剛才有隻小猴子，尾巴捲得像個問號。','點牠一下可以摸摸、餵點心，還能邀牠一起散步喔！']
];

const travelerChatter=[
  ['哈囉～今天島上好熱鬧！','剛登進來就看到超多人在逛街，感覺好像逛廟會一樣！','你要去哪一站打卡？我們搞不好順路喔！'],
  ['開局 150 電土好爽！','一上島就可以直接搭火箭去竹筒炮島連放 15 炮耶 🧨','我剛剛放完三炮，那個碰的聲音超有感！'],
  ['有人要一起摘橘子嗎？','我剛剛在劍門拿到 42 分，差點就破紀錄了！','金橘子 +3 分超補，但千萬不要手滑點到青橘子哈哈。'],
  ['水豚頭上有橘子耶 🍊','那隻水豚超淡定，頂著橘子散步也不會掉！','聽說一次最多可以帶 3 隻寵物跟著走，我要組動物大隊！'],
  ['夫妻樹好大棵喔！','兩棵老茄苳樹以前在大村國小，後來一起搬到福林宮前。','站在樹蔭底下超舒服，拍照也很漂亮！'],
  ['再發商店理貨超紓壓','三件一樣的自動裝一籃，音效叮咚叮咚好療癒～','清空整架還能多拿 1 個電土，快去挑戰最快紀錄！'],
  ['剛找到第 5 片拼圖了！','七個景點解完線索就能拼出迎賓圖，好期待完成畫面！','記得每個景點都要點進去看故事，答案都藏在裡面喔。'],
  ['這隻猴子剛剛跟我擊掌！','點動物還可以餵點心，牠們開心到冒愛心超萌！','我剛剛帶了一隻狗一隻貓一隻猴子去騎車哈哈。'],
  ['借過～單車來囉 🚲','在茄苳島騎腳踏車吹風超舒服的！','騎車的時候按「叮鈴」大家還會回頭打招呼喔！'],
  ['切換傍晚超有氣氛！','右上角可以切換傍晚燈光，整座村子瞬間變得暖暖的。','杏林宮跟福林宮的燈籠亮起來一定更美！'],
  ['大村巨峰葡萄超甜！','路邊就能看到葡萄棚架，好想真的去彰化大村走一趟！','逛完線上茄苳島，下次週末就約實地旅遊吧！'],
  ['嗨嗨！一起逛嗎 👋','點左下角的招呼按鈕，附近的人跟寵物都會回應你喔！','這裡超像繪本裡的台灣小村莊，逛起來好放鬆。'],
  ['剛跟村長打過招呼了','吳村長一直站在活動中心門口迎賓，超親切！','活動中心旁邊就是起點，迷路按右下角房子就能回全圖。'],
  ['誰剛才在放鞭炮哈哈 🧨','遠遠就聽到竹筒炮「碰」的一聲，慶典氣氛滿分！','搭火箭不用扣電土，真的點火才扣 10 個喔。'],
  ['請問杏林宮怎麼走？','從活動中心往西北邊走一下就到囉，紅屋頂超好認！','對了，點下方景點按鈕也能自動導航走過去喔。'],
  ['小豬跟青蛙都好可愛！','除了貓狗猴子，島上還有水豚、松鼠、小鴨、兔子、小豬跟青蛙！','連自己都可以換造型變成動物騎單車耶！']
];

const bikeTalk=[
  ['叮鈴～借過喔 🚲','騎腳踏車逛茄苳島超快又涼快！','按右上角「騎單車」一起來飆風吧！'],
  ['微風吹起來好舒服！','從果園一路騎到柑仔店，沿路風景超讚！','騎車的時候記得按 🔔 按鈴跟大家打招呼喔！'],
  ['衝呀～單車小隊！','我剛剛帶著寵物一起騎車，牠們在後面跑超可愛！','要不要跟我比誰先騎到夫妻樹？']
];

const petTalk={
  cat:['喵嗚～','瞇起眼，在你手心舒服地蹭了蹭，發出呼嚕呼嚕聲。','伸了個大懶腰，露出一小截粉紅小舌頭！'],
  dog:['汪汪！','高興得尾巴搖成螺旋槳，繞著你轉了一圈！','把小樹枝放在你腳邊，眼睛亮晶晶等你陪牠玩！'],
  rabbit:['嗅嗅…','小鼻子一動一動，兩隻長耳朵開心地豎了起來！','往前蹦了兩步，又回頭搖搖小圓尾等你跟上！'],
  monkey:['吱吱！','靈活地伸出小手和你擊掌，尾巴開心地捲成愛心！','學你歪著頭，又頑皮地翻了個小跟斗！'],
  duck:['呱呱！','拍拍小翅膀，踮起腳尖開心地轉了一圈！','搖搖擺擺走了幾步，回頭呱呱叫你一起去池塘玩！'],
  squirrel:['啾啾！','抱著一顆小堅果，蓬鬆的大尾巴輕輕掃過你的手！','把果子藏進草叢，抬頭眨眨眼看你有沒有發現！'],
  capybara:['咕嚕～🍊','頂著頭上的小橘子一動也不動，超級療癒地看著你。','瞇著眼睛享受微風，讓你摸摸圓滾滾的背！'],
  pig:['哼哼！','圓圓的小鼻子湊過來聞了聞，捲尾巴晃個不停！','開心地小碎步原地踏步，看起來超期待點心！'],
  frog:['呱咯！','原地高高跳了一下，圓滾滾的大眼睛一眨一眨！','鼓起臉頰唱了一小段村莊夏夜小調，超可愛！']
};

const petTreats={
  cat:['小魚乾 🐟','開心地叼起小魚乾，舔舔嘴角發出滿足的呼嚕聲！'],
  dog:['骨頭餅乾 🦴','一口接住骨頭餅乾，尾巴搖得停不下來！'],
  rabbit:['甜胡蘿蔔 🥕','咔滋咔滋啃起胡蘿蔔，長耳朵晃啊晃！'],
  monkey:['香甜香蕉 🍌','一把接過香蕉剝皮大口吃，還跟你比了個讚！'],
  duck:['穀物點心 🌾','呱呱叫著啄起點心，拍拍翅膀好開心！'],
  squirrel:['脆核桃 🌰','兩隻小手緊緊抱住核桃，塞得兩頰鼓鼓的！'],
  capybara:['劍門橘子 🍊','把新橘子也疊在頭上，一臉超幸福地瞇起眼！'],
  pig:['地瓜球 🍠','哼哼哼大口吃掉地瓜球，開心地原地轉圈圈！'],
  frog:['薄荷露珠 💧','咕嚕一口喝下露珠，開心地跳得好高！']
};

const quickChatPhrases=[
  '哈囉大家好！👋',
  '一起來逛茄苳島吧！',
  '準備去放竹筒炮囉 🧨',
  '這裡的動物都好可愛 🐾',
  '有人要一起摘橘子嗎 🍊',
  '騎腳踏車吹風好舒服 🚲',
  '茄苳島超熱鬧的！✨'
];
let quickChatIndex = 0;

function dialogue(entry){
  if(entry.appearance?.chief) return [
    '歡迎來到茄苳社區！慢慢散步欣賞村莊風景喔！',
    '活動中心常有社區共餐跟彩繪展覽，歡迎有空來坐坐。',
    '沿著寬敞的道路走，杏林宮、福林宮、劍門果園跟再發商店都很好逛喔！'
  ];
  if(!entry.appearance) return [entry.note];
  const pet=petTalk[entry.appearance.species];
  if(pet)return pet;
  if(entry.ride==='bike')return bikeTalk[entry.index%bikeTalk.length];
  if(entry.category==='traveler')return travelerChatter[entry.index%travelerChatter.length];
  return villageTalk[entry.area<6 ? entry.area : [6,7,9,10,11][entry.index%5]];
}

// Floating canvas particle reactions (hearts, sparkles, waves, treats, bells)
const reactions=[];
function spawnReaction(x,y,emoji='❤️',count=3){
  const now=performance.now();
  for(let i=0;i<count;i++){
    reactions.push({
      x:x+(Math.random()-.5)*22,
      y:y+(Math.random()-.5)*10,
      vx:(Math.random()-.5)*16,
      vy:28+Math.random()*18,
      emoji,
      born:now+i*90,
      life:1350+Math.random()*350
    });
  }
}

function drawReactions(c,now){
  if(!reactions.length) return;
  c.save();
  c.textAlign='center';
  for(let i=reactions.length-1;i>=0;i--){
    const p=reactions[i];
    const age=now-p.born;
    if(age<0) continue;
    if(age>=p.life){reactions.splice(i,1);continue;}
    const t=age/p.life;
    const [sx,sy]=project(p.x+p.vx*t,p.y);
    const lift=34*camera.zoom+t*44*camera.zoom;
    c.globalAlpha=t<.2?t/.2:Math.max(0,1-(t-.2)/.8);
    c.font=Math.round((15+Math.sin(t*Math.PI)*5)*Math.max(.85,camera.zoom))+'px sans-serif';
    c.fillText(p.emoji,sx,sy-lift);
  }
  c.restore();
}

// Player speech bubble & nearby NPC reactions
let playerBubble=null;
const forcedBubbles=new Map(); // entry -> {text, until}

function sayAsPlayer(text,emoji){
  const now=performance.now();
  playerBubble={text,until:now+3600,born:now};
  if(emoji) spawnReaction(player.x,player.y,emoji,3);
}

function triggerNearbyReplies(kind){
  const now=performance.now();
  const radius=kind==='cannon'?240:155;
  const humanReplies={
    wave:['嗨嗨！👋','哈囉～一起逛嗎！','你好呀！✨','歡迎來茄苳島！','早安安～😊'],
    heart:['好溫暖 ❤️','謝謝你的愛心！','給你一個讚 👍','今天心情超好！'],
    bell:['叮鈴～借過借過！','騎車好帥喔 🚲','小心騎車喔～','等等我也要騎！'],
    chat:['真的超熱鬧！','一起去拍拼圖吧！','哈哈太讚了！','我也正要去逛～'],
    cannon:['碰！好響亮 🧨','放鞭炮好熱鬧！','哇～竹筒炮太震撼了！','慶典開始囉 ✨']
  };
  const list=humanReplies[kind]||humanReplies.wave;
  let replied=0;
  const nearby=residentSprites
    .filter(r=>r.entry.appearance && Math.hypot(r.x-player.x,r.y-player.y)<radius)
    .sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y));
  for(const r of nearby){
    if(replied>=4) break;
    const isPet=r.entry.appearance.species!=='human';
    const text=isPet
      ? petTalk[r.entry.appearance.species][0]
      : list[(r.entry.index+Math.floor(now/100))%list.length];
    forcedBubbles.set(r.entry,{text,until:now+3400+replied*250,born:now+replied*120});
    spawnReaction(r.x,r.y,kind==='heart'||isPet?'❤️':kind==='cannon'?'✨':'👋',2);
    replied++;
  }
  return replied;
}

function openChatBox(){
  if(!active()||crossing) return;
  const box=byId('chat-box');
  if(!box) return;
  keys.clear();
  const show=box.hidden;
  box.hidden=!show;
  if(show){
    const input=byId('chat-input');
    input.focus({preventScroll:true});
    input.select();
  }
}

function closeChatBox(){
  const box=byId('chat-box');
  if(box) box.hidden=true;
}

function submitPlayerChat(rawText){
  const text=(rawText||'').trim().slice(0,28);
  if(!text) return;
  closeChatBox();
  sayAsPlayer(text,'💬');
  hooks.playChat?.();
  const n=triggerNearbyReplies('chat');
  byId('status').textContent=n?'你說：「'+text+'」（附近 '+n+' 位夥伴回應了你！）':'你說：「'+text+'」';
}

function interactAction(kind){
  if(!active()||crossing) return;
  if(kind==='wave'){
    closeChatBox();
    sayAsPlayer('哈囉大家好！👋','👋');
    hooks.playWave?.();
    const n=triggerNearbyReplies('wave');
    byId('status').textContent=n?'你揮手打了招呼，附近有 '+n+' 位夥伴回應了你！':'你開心地向村莊揮手打招呼！';
  }else if(kind==='heart'){
    closeChatBox();
    sayAsPlayer('茄苳島超棒 ❤️','❤️');
    hooks.playHeart?.();
    const n=triggerNearbyReplies('heart');
    byId('status').textContent=n?'送出滿滿愛心，附近 '+n+' 位島民與寵物都好開心！':'你送出了滿滿的愛心！';
  }else if(kind==='bell'){
    closeChatBox();
    if(!riding){
      riding=true;
      refreshBike();
    }
    hooks.playBell?.();
    sayAsPlayer('叮鈴鈴～借過喔！🔔','🔔');
    const n=triggerNearbyReplies('bell');
    byId('status').textContent=n?'叮鈴鈴！附近 '+n+' 位島民回頭跟你揮手！':'叮鈴鈴～騎著單車吹風真舒服！';
  }else if(kind==='chat'){
    openChatBox();
  }
}

function drawPlayerBubble(c,now){
  if(!playerBubble || !playing || crossing) return;
  if(now>playerBubble.until){playerBubble=null;return;}
  const [px,py]=project(player.x,player.y);
  const age=now-playerBubble.born;
  const remain=playerBubble.until-now;
  const alpha=Math.min(1,age/220,remain/300);
  c.save();
  c.globalAlpha=Math.max(0,alpha);
  c.font='bold 13.5px Huninn,"PingFang TC",sans-serif';
  c.textAlign='center';
  const text=playerBubble.text;
  const width=c.measureText(text).width+24;
  const x=Math.max(width/2+8,Math.min(map.clientWidth-width/2-8,px));
  const topY=py-(riding?78:avatarLabelHeight(profile)*camera.zoom+34);
  const y=Math.max(58,topY);
  rect(c,x-width/2,y-14,width,28,13,'#e7fff4');inkPath(c,1.8);
  const tailX=Math.max(x-width/2+12,Math.min(x+width/2-12,px));
  const tail=[[tailX-5,y+13],[tailX,y+20],[tailX+5,y+13]];
  polygon(c,tail,'#e7fff4');
  stroke(c,tail,1.6,'#3a6b58');
  c.fillStyle='#244b3d';
  c.fillText(text,x,y+4.5);
  c.restore();
}

function setupDirectory(){
  const crowd=residents.filter(r=>r.appearance);
  const pets=crowd.filter(r=>r.appearance.species!=='human').length;
  const travelers=crowd.filter(r=>r.category==='traveler').length;
  const locals=crowd.length-pets-travelers;
  const localCountNode=byId('local-count');
  if(localCountNode) localCountNode.textContent='動物 '+pets;
  const title=byId('locals-title');
  if(title) title.textContent='島上旅人與動物 · '+travelers+' 位旅人、'+locals+' 位村民、'+pets+' 隻動物';
  const tabs=[
    ['traveler','線上旅人'],
    ['local','茄苳村民'],
    ['dog','狗狗'],
    ['cat','貓咪'],
    ['monkey','猴子'],
    ['capybara','水豚'],
    ['rabbit','兔子'],
    ['duck','小鴨'],
    ['squirrel','松鼠'],
    ['pig','小豬'],
    ['frog','青蛙']
  ];
  const filters=byId('local-filters');
  filters.replaceChildren();
  for(const [kind,label] of tabs){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.dataset.kind=kind;
    button.onclick=()=>renderDirectory(kind);
    filters.append(button);
  }
  syncLiveOnlineDisplay();
}

function renderDirectory(kind='traveler'){
  for(const btn of byId('local-filters').children)btn.setAttribute('aria-pressed',String(btn.dataset.kind===kind));
  const list=byId('local-list');
  list.replaceChildren();
  for(const entry of residents){
    if(!entry.appearance) continue;
    const match=kind==='traveler'
      ? entry.category==='traveler'
      : kind==='local'
        ? entry.category==='local'
        : entry.appearance.species===kind;
    if(!match)continue;
    const btn=document.createElement('button');
    btn.type='button';
    const face=document.createElement('canvas');
    face.width=100;face.height=100;
    if(figures) figures.portrait(face.getContext('2d'),entry.appearance,entry.ride,entry.bikeColor);
    const info=document.createElement('span');
    const note=document.createElement('small');
    note.textContent=isFollowingPet(entry)?'🐾 陪你散步中':entry.role.replace('線上旅人 · ','');
    info.append(entry.name,note);
    btn.append(face,info);
    btn.onclick=()=>{
      byId('online-dialog').close();
      showResident(entry);
    };
    list.append(btn);
  }
  list.scrollTop=0;
}

function showResident(entry){
  if(!active()||crossing)return;
  keys.clear();
  const dialog=byId('resident-dialog');
  const pet=!!entry.appearance && entry.appearance.species!=='human';
  const lines=dialogue(entry);
  const note=byId('resident-note');
  const talk=byId('local-talk'),treat=byId('local-treat'),join=byId('local-join');
  const portrait=byId('local-face').getContext('2d');
  portrait.clearRect(0,0,172,166);
  if(figures) figures.portrait(portrait,entry.appearance,entry.ride,entry.bikeColor);
  const roleLabel=entry.category==='traveler'
    ? entry.role
    : pet
      ? '島上寵物 · '+entry.role
      : '茄苳村民 · '+entry.role;
  byId('resident-role').textContent=roleLabel;
  byId('resident-name').textContent=entry.name;
  note.textContent=lines[0];
  let line=0;
  talk.hidden=lines.length===1;
  talk.textContent=pet?'摸摸牠 🐾':'打招呼 👋';
  const getTargetPos=()=>residentSprites.find(r=>r.entry===entry) || residentPosition(entry,performance.now());
  talk.onclick=()=>{
    line=line===1?2:1;
    note.textContent=(pet?entry.name:'')+lines[line];
    if(!pet)talk.textContent='再聊聊 💬';
    (pet?hooks.playPet:hooks.playWave)?.();
    const pos=getTargetPos();
    spawnReaction(pos.x,pos.y,pet?'❤️':'👋',3);
  };
  if(treat){
    treat.hidden=!entry.appearance;
    if(pet){
      const [food,resp]=petTreats[entry.appearance.species]||['小點心','開心地吃掉了點心！'];
      treat.textContent='餵'+food;
      treat.onclick=()=>{
        note.textContent=entry.name+resp;
        hooks.playFeed?.();
        const pos=getTargetPos();
        spawnReaction(pos.x,pos.y,'✨',4);
        forcedBubbles.set(entry,{text:'好好吃！❤️',until:performance.now()+3200,born:performance.now()});
      };
    }else if(entry.appearance){
      treat.textContent='送愛心 ❤️';
      treat.onclick=()=>{
        note.textContent=entry.name+'開心地跟你揮揮手：「謝謝你！在茄苳島逛得開心喔！」';
        hooks.playHeart?.();
        const pos=getTargetPos();
        spawnReaction(pos.x,pos.y,'❤️',4);
        forcedBubbles.set(entry,{text:'謝謝你的愛心 ❤️',until:performance.now()+3200,born:performance.now()});
      };
    }
  }
  join.hidden=!pet;
  const following=isFollowingPet(entry);
  join.textContent=following?'道別':'一起散步 🐾';
  join.onclick=()=>{
    const idx=companions.findIndex(p=>p.entry===entry);
    if(idx>=0){
      companions.splice(idx,1);
      companion=companions[0];
      dialog.close();
      village.focusPlayer(player.x,player.y);
      byId('status').textContent=entry.name+' 回去玩了。';
      return;
    }
    if(companions.length>=MAX_COMPANIONS){
      const oldest=companions.shift();
      byId('status').textContent=oldest.entry.name+' 先回去休息，換 '+entry.name+' 陪你散步囉！';
    }else{
      byId('status').textContent=entry.name+' 陪你散步囉！（目前同行 '+ (companions.length+1) +'/'+MAX_COMPANIONS+' 隻）';
    }
    const newPet={entry,x:player.x-34*facing,y:player.y+7+companions.length*6,last:simTime};
    if(isBlocked(newPet.x,newPet.y,5)){newPet.x=player.x;newPet.y=player.y+6;}
    companions.push(newPet);
    companion=companions[0];
    hooks.playJoin?.();
    spawnReaction(player.x,player.y,'🐾',4);
    dialog.close();
    village.focusPlayer(player.x,player.y);
  };
  byId('local-find').onclick=()=>{
    const target=getTargetPos();
    destination=selected=undefined;route=[];
    dialog.close();
    camera.zoom=Math.max(camera.zoom,1.3);
    village.focusPlayer(target.x,target.y);
    highlightLocal={entry,until:performance.now()+4500};
    byId('status').textContent='找到 '+entry.name+' 了！';
  };
  dialog.showModal();
}

let highlightLocal;
const activeBubbles=[]; // [{entry, text, born, until}]
let nextBubbleAt=0;

function nearPin(x,y,halfWidth,space){
  return [...buttons,byId('resident-chief')].some(b=>!b.hidden
    &&Math.abs(parseFloat(b.style.left)-x)<halfWidth+Math.max(44,b.textContent.length*7+18)
    &&Math.abs(parseFloat(b.style.top)-y)<space);
}

function drawChatter(c,now){
  const w=map.clientWidth,h=map.clientHeight,compact=w<720;
  const maxBubbles=compact?2:5;
  const [px,py]=project(player.x,player.y);
  const quietArea=r=>Math.hypot(r.x-shrine.x,r.y-shrine.y)<82;
  const clear=(r,y)=>r.sx>72&&r.sx<w-72&&y>(compact?148:96)&&y<h-145
    &&(Math.abs(px-r.sx)>96||Math.abs(py-y)>86*camera.zoom+30)
    &&!nearPin(r.sx,y,66,34);
  const top=r=>r.sy-r.height*camera.zoom-16;

  // Prune expired bubbles
  for(let i=activeBubbles.length-1;i>=0;i--){
    if(now>activeBubbles[i].until) activeBubbles.splice(i,1);
  }
  for(const [entry,info] of forcedBubbles){
    if(now>info.until) forcedBubbles.delete(entry);
  }

  // Staggered organic spawn of new speech bubbles
  if(!reducedMotion && now>=nextBubbleAt && activeBubbles.length<maxBubbles && residentSprites.length){
    nextBubbleAt=now+(compact?1600:900);
    const startIdx=Math.floor(Math.random()*residentSprites.length);
    for(let i=0;i<residentSprites.length;i++){
      const r=residentSprites[(startIdx+i*13)%residentSprites.length];
      if(!r.entry.appearance||r.entry.appearance.chief||quietArea(r)||!clear(r,top(r)))continue;
      if(activeBubbles.some(b=>b.entry===r.entry))continue;
      const tooClose=activeBubbles.some(b=>{
        const other=residentSprites.find(s=>s.entry===b.entry);
        return other && Math.hypot(r.sx-other.sx,r.sy-other.sy)<(compact?170:195);
      });
      if(tooClose)continue;
      const lines=dialogue(r.entry);
      const isPet=r.entry.appearance.species!=='human';
      const raw=lines[0];
      const label=(!isPet && r.entry.category==='traveler' && raw.length<=13)
        ? r.entry.name+'：'+raw
        : raw;
      if(activeBubbles.some(b=>b.text===label))continue;
      activeBubbles.push({
        entry:r.entry,
        text:label,
        born:now,
        until:now+4400+Math.random()*2200
      });
      break;
    }
  }

  const focus=highlightLocal?.until>now?highlightLocal.entry:null;
  c.save();
  c.font='bold 12.5px Huninn,"PingFang TC",sans-serif';
  c.textAlign='center';
  for(const r of residentSprites){
    const isFocus=r.entry===focus;
    const forced=forcedBubbles.get(r.entry);
    const ambient=!isFocus && !forced ? activeBubbles.find(b=>b.entry===r.entry) : null;
    if(!isFocus && !forced && !ambient) continue;
    if(forced && now<forced.born) continue;
    if(!isFocus && !forced && (quietArea(r)||!clear(r,top(r)))) continue;
    const text=isFocus?r.entry.name:(forced?forced.text:ambient.text);
    const width=c.measureText(text).width+20;
    const x=Math.max(width/2+8,Math.min(w-width/2-8,r.sx));
    const y=isFocus && nearPin(x,top(r),width/2,32)?r.sy+22:top(r);
    if(y<28||y>h-24) continue;
    const info=forced||ambient;
    c.globalAlpha=isFocus?1:Math.max(0,Math.min(1,(info.until-now)/340,(now-info.born)/320));
    const paper=isFocus?'#ffcf65':forced?'#fff0c2':'#fff8e3';
    rect(c,x-width/2,y-13,width,25,12,paper);inkPath(c,1.5);
    const sign=y>r.sy?-1:1;
    const tailX=Math.max(x-width/2+10,Math.min(x+width/2-10,r.sx));
    const tail=[[tailX-4.5,y+11.5*sign],[tailX,y+18*sign],[tailX+4.5,y+11.5*sign]];
    polygon(c,tail,paper);
    stroke(c,tail,1.4,'#523c2d');
    c.fillStyle='#543923';c.fillText(text,x,y+4);
  }
  c.restore();
}

// Sideways dodge-stepping removed: spacing is handled smoothly by right-hand lanes
// and polite forward personal-space yielding in stepResidents().
function separateResidents(){}
