'use strict';
// The map's x,y coordinates correspond to Three's X,Z. All lengths are in walking units.
function createVillage(){
  const T=window.THREE, surface=byId('village');
  worldObstacles.length=0;
  const blockBox=(x,z,hw,hd)=>worldObstacles.push({x,z,hw,hd});
  const blockOval=(x,z,rx,ry)=>worldObstacles.push({x,z,rx,ry});
  const renderer=new T.WebGLRenderer({canvas:surface,antialias:true,alpha:true});
  const scene=new T.Scene(), view=new T.OrthographicCamera(-450,450,360,-360,1,6200);
  const sun=new T.DirectionalLight();
  const sky=new T.HemisphereLight();
  scene.background=new T.Color('#b9d782');
  scene.add(sky,sun,sun.target);
  sun.target.position.set(450,0,360);
  const initialSun=villageSun(false);
  sun.position.copy(sun.target.position).add(new T.Vector3(...initialSun.direction));
  sun.color.set(initialSun.sun);sky.color.set(initialSun.sky);sky.groundColor.set(initialSun.bounce);
  sky.intensity=initialSun.fill;sun.intensity=initialSun.strength;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-960,right:960,top:960,bottom:-960,near:1,far:1900});
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.65;
  sun.shadow.bias=-.00023;
  sun.shadow.autoUpdate=false;
  sun.shadow.needsUpdate=true;
  const rnd=rng(1952), pick=list=>list[Math.floor(rnd()*list.length)];
  const ink='#51392e', cream='#fff1bf', red='#db4532', gold='#ffb635', wood='#965331';
  const colorLeaf=['#8ac744','#aedc47','#69b84e','#9dd73d','#74c96a'];
  const farm=['#aaca5a','#c9d65a','#89bf62','#e6d670','#8cca74'];
  const centerX=450,centerZ=360,size=2200;
  const paper=document.createElement('canvas');
  paper.width=paper.height=Math.min(matchMedia('(max-width: 640px)').matches?2560:4096,renderer.capabilities.maxTextureSize);
  const pen=paper.getContext('2d'), pixels=paper.width/size;
  pen.setTransform(pixels,0,0,pixels,paper.width/2-centerX*pixels,paper.height/2-centerZ*pixels);
  pen.fillStyle='#bedd87';pen.fillRect(centerX-size/2,centerZ-size/2,size,size);
  const oval=(x,z,w,d,color)=>ellipse(pen,x,z,w,d,color);
  const line=(points,width,color)=>stroke(pen,points,width,color);
  function shade(x,z,w,d){
    pen.save();pen.translate(x,z);pen.scale(w,d);
    const g=pen.createRadialGradient(0,0,.1,0,0,1);
    g.addColorStop(0,'#4d39236b');g.addColorStop(.65,'#61412c33');g.addColorStop(1,'#544c2700');
    oval(0,0,1,1,g);pen.restore();
  }
  // Continuous farmland extends beyond the walking area.
  function field(x,z,w,d,c,tilt=0){
    pen.save();pen.translate(x,z);pen.rotate(tilt);
    rect(pen,-w/2,-d/2,w,d,8,c);
    for(let j=-d/2+6;j<d/2-4;j+=9){
      line([[-w/2+6,j],[w/2-6,j]],5,'#51793647');
      line([[-w/2+6,j+2],[w/2-6,j+2]],2,'#ffef8b80');
    }
    pen.restore();
  }
  for(let i=-5;i<=5;i++) for(let j=-6;j<=6;j++){
    if(Math.abs(i)<3&&Math.abs(j)<3)continue;
    field(450+215*i,360+170*j,198,154,pick(farm));
  }
  for(const f of [[122,282,148,92,-.19],[85,378,152,96,-.15],[333,454,126,68,.05],
    [483,254,126,96,-.04],[635,439,98,94,.04],[864,304,142,106,.13],
    [407,89,148,72,-.06],[571,658,196,98,-.09],[195,625,184,96,.12],[780,596,154,102,-.12],
    [606,66,168,64,.04],[49,519,136,74,.08],[910,480,122,130,.14],[50,45,176,84,.04]]){
    field(spreadX(f[0]),spreadY(f[1]),f[2],f[3],pick(farm),f[4]);
  }
  for(let i=0;i<20000;i++){
    const x=rnd()*2050-575,z=rnd()*1860-570;
    oval(x,z,1+rnd()*4,.8+rnd(),pick(['#eaf88e75','#69a74552','#fff8bc5c']));
  }
  const lanes=[[[217,361],[35,399],[-90,496],[-490,518]],[[230,244],[118,208],[-85,208],[-500,150]],
    [[394,197],[312,62],[288,-113],[150,-560]],[[657,212],[769,128],[986,120],[1370,-49]],
    [[690,385],[843,388],[1025,273],[1370,245]],[[668,524],[865,546],[1370,788]],
    [[421,593],[397,797],[493,1280]],[[179,475],[160,541],[20,580],[-490,740]]].map(p=>p.map(([x,z])=>[spreadX(x),spreadY(z)]));
  for(const [w,c] of [[38,'#b69658'],[33,'#efce8f'],[27,'#ffe5ac']])for(const lane of lanes)line(lane,w,c);
  for(const [w,c] of [[52,'#ae9255'],[47,'#f7d99e'],[39,'#ffe9bb']]) for(const road of roads)line(road,w,c);
  pen.setLineDash([10,12]);
  for(const road of roads.slice(1,3))line(road,2.4,'#d5ae72');
  pen.setLineDash([]);
  for(const [x,z,a] of [[430,378,.33],[570,337,0],[391,332,0],[606,375,.12],[255,362,.025]]){
    pen.save();pen.translate(spreadX(x),spreadY(z));pen.rotate(a);
    for(let n=-3;n<=3;n++)rect(pen,-8,n*5.2-1.5,16,3,1,'#fffdf0');
    pen.restore();
  }
  for(const place of places){
    const {x,y:z}=place;
    if(place.art==='trees'||place.art==='orchard')continue;
    rect(pen,x-62,z-36,124,72,13,'#c69d65');
    rect(pen,x-60,z-34,120,68,12,'#f2cf99');
    for(let i=0;i<7;i++)line([[x-54+i*18,z+21],[x-54+i*18,z+31]],1,'#dfb481');
  }
  for(const f of flowers){
    if(nearRoad(f.x,f.y,33))continue;
    for(let i=0;i<4;i++) oval(f.x+Math.cos(i*1.57)*2,f.y+Math.sin(i*1.57)*2,2,2,f.variant?'#ff9088':'#fffbd3');
    oval(f.x,f.y,1.5,1.5,'#ef9f24');
  }
  // Batch repeated shapes by geometry. Silhouette shells give major forms an ink edge.
  const geometry={
    box:new T.BoxGeometry(),ball:new T.SphereGeometry(1,12,8),
    bead:new T.SphereGeometry(1,8,5),tube:new T.CylinderGeometry(1,1,1,10),
    cone:new T.CylinderGeometry(.08,1,1,12),arch:new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2)
  };
  const batches=new Map(), dummy=new T.Object3D();
  function part(type,x,h,z,w,d,l,color,edge=0,rx=0,ry=0,rz=0){
    dummy.position.set(x,h,z);dummy.rotation.set(rx,ry,rz);
    for(const outline of edge?[false,true]:[false]){
      const key=type+(outline?'Ink':'');
      if(!batches.has(key))batches.set(key,{type,outline,instances:[]});
      const e=outline?edge:0;
      dummy.scale.set(w+e,d+e,l+e);dummy.updateMatrix();
      batches.get(key).instances.push([dummy.matrix.clone(),outline?ink:color]);
    }
  }
  function box(x,h,z,w,d,l,c,edge=0,rx=0,ry=0,rz=0){part('box',x,h,z,w,d,l,c,edge,rx,ry,rz);}
  function ball(x,h,z,w,d,l,c,edge=0){part(w<6?'bead':'ball',x,h,z,w,d,l,c,edge);}
  function post(x,h,z,r,height,c){part('tube',x,h,z,r,height,r,c);}
  function sign(x,h,z,w,label){
    const card=document.createElement('canvas');card.width=512;card.height=128;
    const c=card.getContext('2d');
    c.fillStyle='#77402a';c.fillRect(0,0,512,128);
    c.strokeStyle='#ffcf67';c.lineWidth=8;c.strokeRect(6,6,500,116);
    c.fillStyle='#ffefb8';c.textAlign='center';c.textBaseline='middle';
    c.font='bold 88px "PingFang TC",sans-serif';c.fillText(label,256,68,468);
    const tex=new T.CanvasTexture(card);tex.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map:tex}));
    mesh.position.set(x,h,z);scene.add(mesh);
  }
  // Shared, gently scalloped foliage. Local height colours each crown from shade to sunlight.
  const tau=2*Math.PI;
  const botany=rng(4267);
  function crownMesh(seed,detail){
    const g=new T.IcosahedronGeometry(1,detail),v=g.attributes.position,colors=[];
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
      const r=1+.095*Math.sin(5*x+seed)*Math.cos(4.5*z-y)+.065*Math.cos(7*z+seed+2*y)+.038*Math.sin(9*y+5*x);
      v.setXYZ(i,r*x,r*y,r*z);
      const sunlit=.68+.30*y+.09*Math.sin(x*8+z*4);
      colors.push(sunlit,sunlit+.06,Math.min(1,.86-.12*y));
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    return g;
  }
  geometry.bough=new T.CylinderGeometry(.55,1,1,8);
  geometry.root=new T.CylinderGeometry(.07,1,1,8);
  geometry.cloud=crownMesh(4,2);
  geometry.tuft=crownMesh(1,1);
  geometry.petal=new T.OctahedronGeometry(1,0);
  geometry.leaf=new T.BufferGeometry();
  geometry.leaf.setAttribute('position',new T.Float32BufferAttribute([
    0,0,-1, -.86,.05,-.2, -.64,.16,.53, 0,.42,1, .64,.16,.53, .86,.05,-.2, 0,.47,0
  ],3));
  const triangles=[];
  for(let i=0;i<6;i++)triangles.push(6,i,(i+1)%6);
  geometry.leaf.setIndex(triangles);
  geometry.leaf.computeVertexNormals();
  const axisY=new T.Vector3(0,1,0),direction=new T.Vector3(),rot=new T.Quaternion(),angles=new T.Euler();
  function bar(a,b,r,c,taper=false){
    direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const len=direction.length();
    if(len<.001)return;
    rot.setFromUnitVectors(axisY,direction.normalize());angles.setFromQuaternion(rot);
    part(taper==='tip'?'root':taper?'bough':'tube',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
      r,len+.12*r,r,c,0,angles.x,angles.y,angles.z);
  }
  function leaf(x,h,z,s,a,c,tilt=-.48){
    part('leaf',x,h,z,s*.56,s*.65,s,c,0,tilt,a,.18*Math.sin(a));
  }
  function bloom(x,h,z,s,c){
    for(let j=0;j<5;j++){
      const t=tau*j/5;
      part('petal',x+s*.55*Math.sin(t),h+.12*s*Math.cos(t),z+s*.55*Math.cos(t),
        s*.52,s*.4,s*.62,c,0,-.65,t);
    }
    ball(x,h+.45*s,z+.15*s,s*.34,s*.34,s*.34,'#ffd157');
  }
  const greens=[
    ['#316849','#51973d','#80c141','#b1d842','#dae960'],
    ['#226754','#368c58','#58b65a','#90cf54','#d1eb68'],
    ['#427036','#739e32','#a6c441','#cadb49','#ffeb86'],
    ['#245e4e','#40834e','#5eab4e','#8aca4d','#c1e965']
  ];
  function tree(x,z,s=1,kind='leaf'){
    const orange=kind==='fruit',old=kind==='old',far=kind==='far',pink=kind==='flower';
    const palette=greens[old?0:orange?3:Math.floor(botany()*4)];
    const seed=botany()*tau,spread=old?1.29:orange?.89:.83+botany()*.2;
    const height=old?28:orange?16:19+botany()*6;
    const bark=old?'#93512b':'#9a5a34',base=old?4.1:orange?2.2:2.6;
    const P=(a,b,c)=>[x+a*s,b*s,z+c*s];
    const lean=Math.cos(seed)*2.2,heel=P(.3,0,0),joint=P(lean,height*.53,.7);
    shade(x,z,21*s*spread,16*s*spread);
    bar(heel,joint,base*s,bark,true);
    bar(joint,P(lean*.4,height+5,-1),base*s*.8,bark,true);
    if(!far)for(let i=0;i<(old?6:3);i++){
      const t=i*2.4+seed,reach=base*(1.42+botany()*.6);
      const u=Math.sin(t),v=Math.cos(t);
      const foot=P(u*reach*.59,base*.23,v*reach*.59);
      bar(P(lean*.35,base*1.28,0),foot,s*base*.44,bark,true);
      bar(foot,P(u*reach,-.25,v*reach),s*base*.27,bark,'tip');
    }
    if(old)for(let i=0;i<7;i++){
      const t=seed+i*tau/7,u=Math.cos(t),v=Math.sin(t);
      const bend=P(lean*.4+u*3.25,7,v*3.25);
      bar(P(u*3.95,.3,v*3.95),bend,.66*s,i%2?'#b57742':'#764028',true);
      bar(bend,P(lean+u*2.42,14,.7+v*2.42),.53*s,i%2?'#b57742':'#764028','tip');
    }
    const count=far?5:old?9:7;
    for(let i=0;i<count;i++){
      const t=seed+tau*i/count,u=Math.cos(t),v=Math.sin(t);
      const reach=spread*(10+botany()*3),level=height+1+botany()*4+(old?Math.cos(2*t)*2:0);
      const end=P(u*reach,level,v*reach);
      if(!far){
        const elbow=P(u*reach*.61+lean*.55,level*(old?.54:.68),v*reach*.54);
        bar(joint,elbow,s*base*.54,bark,true);
        bar(elbow,end,s*base*.36,'#9f5c2b',true);
        if(old){
          const fork=P(u*reach*1.23,level*.68,v*reach*1.18);
          bar(elbow,fork,s*1.45,bark,true);
          bar(fork,P(u*reach*1.39,level-2,v*reach*1.35),s*.97,bark,true);
        }
      }
      const radius=(7.6+botany()*2)*s*spread;
      part(far?'tuft':'cloud',...end,radius*1.1,radius*(old?.67:.9),radius,palette[1+i%2],s*.43,0,t);
      if(far)continue;
      const top=P(u*reach*.85,level+5.2,v*reach*.85);
      part('tuft',...top,radius*.92,radius*.76,radius*.92,palette[2+i%2],0,.15,-t);
      const tx=end[0]+u*radius*.8,tz=end[2]+v*radius*.8;
      if(orange){
        const h=end[1]+radius*.39;
        ball(tx,h,tz,3.65*s,3.5*s,3.65*s,'#ff8c0c',.42*s);
        ball(tx-s,h+2.3*s,tz+2*s,.89*s,.8*s,.76*s,'#ffe699');
        leaf(tx+u*2*s,h+3.7*s,tz+v*2*s,3.4*s,Math.PI/2-t,'#b4d746',-.34);
      }else if(pink&&i%2===0){
        for(let k=0;k<3;k++)bloom(tx+k*s*2,end[1]+radius*.55+Math.sin(k)*s,tz,s*2.15,k===0?'#ff797a':'#ffb1b8');
      }else{
        const tipX=top[0]+u*radius*.69,tipZ=top[2]+v*radius*.69;
        for(let k=-1;k<=1;k++){
          const angle=Math.PI/2-t+k*.96;
          leaf(tipX+s*1.55*Math.sin(angle),top[1]+radius*.49+s*.55,tipZ+s*1.55*Math.cos(angle),
            s*(old?3.5:2.9),angle,palette[k===0?4:3],-.34);
        }
        if(old){
          part('tuft',tx,end[1]+radius*.21,tz,5.5*s,3.75*s,5*s,palette[2],.26*s,0,t);
          for(let k=-1;k<=1;k++)leaf(tx+s*k*2,end[1]+radius*.21+s*3.6,tz+s,3.4*s,t+k*1.07,palette[3],-.6);
        }
      }
    }
    const crown=old?16:12;
    part(far?'tuft':'cloud',...P(lean,height+9,0),crown*s,10*s,crown*s,palette[2],.44*s,0,seed);
    for(let j=0;j<(far?2:5);j++){
      const t=seed+j*2.4;
      const pt=P(lean+Math.cos(t)*6,height+14+botany()*1.8,Math.sin(t)*6);
      part('tuft',...pt,7*s,5*s,7*s,palette[3],0,.16,t);
      if(!far&&!orange)for(const k of [-1,1]){
        leaf(pt[0]+k*s*1.7,pt[1]+s*4.9,pt[2]+s,2.85*s,k*1.12,palette[4],-.45);
      }
      if(orange&&j%2===1)ball(pt[0],pt[1]+4*s,pt[2],3.3*s,3.2*s,3.3*s,'#ffa116',.35*s);
    }
  }
  function hedge(x,z,c){
    shade(x,z,15,7);
    for(let i=-1;i<=1;i++){
      const u=x+i*6,h=7-Math.abs(i);
      part('tuft',u,3.9,z,7,h,6.4,i===0?'#69ad39':'#4e983e',.32,0,i);
      for(let j=0;j<3;j++){
        const t=j*2.1+i;
        leaf(u+Math.cos(t)*4,h+2,z+Math.sin(t)*3,3.2,t,'#a8d13a');
      }
      bloom(u,3.8+h,z+2.6,2.65,c);
      bloom(u+2.4,2+h,z+4.4,1.75,'#fff1ce');
    }
  }
  function potted(x,z,s,c='#fa8559'){
    part('bough',x,3*s,z,4.8*s,6*s,4.8*s,c,.38,Math.PI);
    post(x,6*s,z,4.9*s,1.5*s,cream);
    post(x,6.86*s,z,4.2*s,.3*s,wood);
    for(let i=0;i<9;i++){
      const t=i*2.4;
      leaf(x+Math.sin(t)*2.9*s,(9+i*.38)*s,z+Math.cos(t)*2.9*s,5.2*s,t,i%2?'#7abb38':'#3c9451',-.85);
    }
    bloom(x,15*s,z,2.55*s,'#fc8183');
  }
  function fence(x,z,n){
    for(let i=0;i<n;i++){
      box(x+i*12,5,z,3,10,3,'#f9db9e',.55);
      part('cone',x+i*12,11,z,2.15,2.5,2.15,cream);
    }
    for(const h of [3,7])box(x+6*(n-1),h,z+1,12*(n-1),1.8,1.4,'#fff0c3',.35);
  }
  // Roof panels and gable ends use continuous surfaces rather than stacked strips.
  const surfaces=[],tints=[];
  function triangle(a,b,c,tint){
    const rgb=new T.Color(tint);
    for(const point of [a,b,c]){surfaces.push(...point);tints.push(rgb.r,rgb.g,rgb.b);}
  }
  function panel(a,b,c,d,tint){
    triangle(a,b,c,tint);triangle(a,c,d,tint);
  }
  function blend(a,b,amount){return new T.Color(a).lerp(new T.Color(b),amount);}
  function tiledRoof(x,h,z,w,d,c,rise){
    const slope=Math.atan2(rise,d/2),length=Math.hypot(rise,d/2);
    const ribs=Math.max(6,Math.round(w/4.1));
    for(const side of [-1,1]){
      box(x,h+rise/2,z+side*d/4,w,2.2,length,c,1,side*slope);
      for(let j=0;j<=ribs;j++){
        const xx=x+(j/ribs-.5)*w;
        bar([xx,h+rise+1,z],[xx,h+1,z+side*d*.5],.81,blend(c,'#ffcd8f',j%3===0?.35:.17));
      }
      for(let j=1;j<4;j++){
        const t=j/4;
        box(x,h+rise*(1-t)+1.2,z+side*d*t/2,w,.48,.72,blend(c,ink,.35),0,side*slope);
      }
      box(x,h-.8,z+side*d/2,w+1,2.5,2,wood,.5);
      const edge=x+side*(w/2-3);
      triangle([edge,h,z-d*.49],[edge,h,z+d*.49],[edge,h+rise,z],'#f9cf8b');
      for(const k of [-1,1])bar([edge+side*.6,h-1.4,z+k*d/2],[edge+side*.6,h+rise-1.4,z],1.1,cream);
    }
    bar([x-w*.52,h+rise+1,z],[x+w*.52,h+rise+1,z],1.8,blend(c,ink,.22));
  }
  function windowFrame(x,h,z,w,d,sill=cream){
    box(x,h,z,w+2,d+2,1.4,'#70402b',.45);
    box(x,h,z+.86,w,d,.8,'#568795');
    box(x,h-d*.13,z+1.3,w-.9,d*.55,.21,'#94c6c0');
    box(x,h,z+1.7,1,d,.7,sill);
    box(x,h+d*.14,z+1.7,w,.85,.7,sill);
    box(x,h-d*.5-.6,z+1,w+3,1.4,3,sill,.32);
    box(x-w*.23,h+d*.08,z+1.84,.75,d*.49,.16,'#ffefc2',0,0,0,-.59);
  }
  function bench(x,z,s=1){
    for(const dx of [-7,7]){
      box(x+dx*s,2*s,z,1.7*s,4*s,5*s,ink);
      box(x+dx*s,6*s,z-2*s,1.6*s,8*s,1.6*s,ink);
    }
    for(const k of [-1,1])box(x,4*s,z+k*1.25*s,20*s,1.3*s,2.3*s,'#db893c',.32);
    box(x,8*s,z-2.3*s,20*s,3*s,1.3*s,'#dd9446',.34);
  }
  function homeModel(x,z,s,roof,type){
    const walls=['#ed9e64','#ffd48e','#f7dfb9','#f4c08d'],color=walls[type];
    const h=type===1?32:23;
    shade(x,z,42*s,26*s);
    box(x,h*s/2,z,58*s,h*s,30*s,color,1.1);
    box(x,2*s,z,61*s,4*s,32*s,'#aa7152',.65);
    for(const side of [-1,1]){
      windowFrame(x+side*18*s,12*s,z+15*s,11*s,10*s);
      box(x+side*29*s,12*s,z,1.5*s,10*s,12*s,'#537e83',.6);
      for(const dz of [-5,0,5])box(x+side*30*s,12*s,z+dz*s,1.5*s,11*s,1*s,cream);
      box(x,11*s,z-side*15*s,12*s,19*s,1.1*s,wood,.75);
      box(x,11*s,z-side*15.8*s,8*s,16*s,1*s,'#754938');
      box(x+side*26*s,12*s,z+15*s,1.5*s,23*s,2*s,wood);
      if(type===1)box(x+side*16*s,26*s,z+15*s,19*s,5*s,1*s,'#698491',.75);
    }
    box(x,1,z+18*s,17*s,2,6*s,'#f9d399',.6);
    box(x,h*s-.6,z,61*s,2,33*s,wood,.52);
    tiledRoof(x,h*s,z,66*s,38*s,roof,10*s);
    if(type===1||type===3){
      box(x,20*s,z+18*s,50*s,1.6*s,8*s,'#508c87',.7,.24);
      for(const a of [-1,1])post(x+22*a*s,9*s,z+20*s,1.1*s,18*s,wood);
    }
    if(type===2){
      box(x+17*s,34*s,z-5*s,7*s,10*s,8*s,'#b97757',.6);
      box(x+17*s,39*s,z-5*s,9*s,2*s,10*s,cream,.6);
    }
    if(type!==0)potted(x-26*s,z+21*s,.74*s);
    if(type===0)bench(x+17*s,z+20*s,s);
  }
  function lantern(x,h,z,s,c=red){
    post(x,h+5.8*s,z,.44*s,4*s,ink);
    ball(x,h,z,4.1*s,4.5*s,4.1*s,c,.45*s);
    for(const k of [-1,1]){
      post(x,h+4.1*s*k,z,2.5*s,1.4*s,gold);
      post(x,h+4.9*s*k,z,1.85*s,.66*s,wood);
    }
    part('bough',x,h-6.25*s,z,.97*s,3*s,.97*s,gold);
    ball(x-1.7*s,h+1.6*s,z+3.3*s,.6*s,1.35*s,.42*s,'#ffdaa1');
  }
  // Recessed bays, stock shelves, tile courses and deep scalloped sunshade.
  function shopModel(x,z){
    shade(x,z,53,31);
    box(x,21,z-5,75,42,35,'#9bdab0',1.25);
    box(x,1,z-1,79,2,46,'#e9b17b',.7);
    for(let i=0;i<4;i++)box(x,29+i*4,z+12.9,75,.5,.38,'#64ad91');
    for(let i=-8;i<=8;i++)box(x+i*4.3,35,z+12.9,.4,13,.38,'#72b596');
    for(const dx of [-24,0,24])windowFrame(x+dx,37,z+13,15,4);
    box(x,42,z-4,79,2.6,40,cream,.7);
    box(x,43.6,z-4,76,1,37,'#609f91');
    for(const side of [-1,1]){
      box(x,45,z-4+side*18.5,78,4,2,'#a9dec2',.35);
      box(x+side*38,45,z-4,2,4,36,'#a9dec2',.35);
      box(x+side*37,21,z+14,4,41,5,'#ffd48a',.6);
      box(x+side*37,14,z+17,3.7,20,1,'#d9452e');
      for(let i=0;i<4;i++)box(x+side*37,8+i*4,z+17.7,1.7,1.7,.6,gold,0,0,0,.79);
      box(x+side*37.9,21,z-5,1,13,18,'#386978',.35);
      for(const dz of [-8,0,8])box(x+side*38.6,21,z-5+dz,.8,14,1.5,cream);
    }
    box(x,13,z+13,67,23,1.6,'#68351f');
    for(const k of [-1,1]){
      for(let i=0;i<3;i++){
        const h=4+i*6;
        box(x+k*22,h,z+16,23,1.2,6,'#eda457',.28);
        for(let j=0;j<5;j++){
          const xx=x+k*(13+j*4.3);
          const c=['#fa6740','#ffbe43','#71c7b8','#ffec98','#90c33b'][(j+i*3+(k+1))%5];
          if(i%2)post(xx,h+2.4,z+16,1.65,3.8,c);
          else box(xx,h+2.65,z+16,3,4,3.4,c,.18);
          box(xx,h+2.8,z+17.8,2.1,1,.2,cream);
        }
      }
      for(const dx of [10,23,34])box(x+k*dx,13,z+19,.84,22,1.3,'#653924');
    }
    box(x,12,z+14.1,15,21,1,'#32535a');
    box(x,4,z+17,17,2,6,cream,.3);
    box(x,15,z+15,6,6,.7,'#df3726',.32,0,0,.785);
    box(x,15,z+15.5,2.5,2.5,.4,gold);
    for(let i=-6;i<=6;i++){
      const col=i%2?'#309964':'#62c78e';
      box(x+i*6,30.5,z+19,6,1.8,14,col,.28,.3);
      ball(x+i*6,28.1,z+25,3.02,2.3,1.1,col,.24);
      if(i%4===0)box(x+i*6,31.5,z+19,1.8,.5,14,'#ffe673',0,.3);
    }
    box(x,22.6,z+24,53,9.9,3,wood,.65);
    sign(x,22.6,z+25.6,39,'再發商店');
    for(const k of [-1,1])lantern(x+30*k,21,z+24,.84);
    bench(x+21,z+25,.92);
    for(let i=0;i<3;i++){
      box(x-30+7*i,4,z+24,6.7,6.4,6.6,['#cb5437','#ffa72d','#45b99c'][i],.4);
      for(const d of [-1.3,1.3])ball(x-30+7*i+d,7.5,z+24,1.8,1.8,1.8,i===1?'#aecc41':'#ff9526');
    }
    potted(x+41,z+15,1.1);
    post(x-23,49,z-10,5,10,'#689f9c');post(x-23,54,z-10,5.4,1.3,cream);
    for(const h of [46,51])post(x-23,h,z-10,5.2,.75,'#d0ece1');
  }
  function hallModel(x,z){
    shade(x,z,59,35);
    for(const k of [-1,1]){
      const xx=x+32*k;
      box(xx,14,z-8,31,28,35,'#ffc777',1.2);
      for(const dx of [-7,7])windowFrame(xx+dx,15,z+10,9,14);
      for(const sign of [-1,1])box(xx+15.5*k,14,z-8+sign*8,1,14,10,'#508790',.6);
      tiledRoof(xx,28,z-8,36,40,'#3d9091',9);
      box(xx,2,z-8,32,4,36,'#b96337');
      for(let i=0;i<3;i++)bloom(xx+6*i-6,5,z+12,2.6,['#ef5742','#fce753','#fb91a3'][i]);
    }
    box(x,19,z-4,42,38,42,'#fff0c0',1);
    box(x,3,z+9,47,5,28,'#c98451',.65);
    for(let j=0;j<3;j++)box(x,1+j*1.5,z+26-j*2,31-j*2,1.5,6,'#f6dfb5',.38);
    for(const k of [-1,1]){
      windowFrame(x+k*6,14,z+17,10,17,'#a54e27');
      post(x+18*k,16,z+20,2.5,29,'#da5a35');
      post(x+18*k,5,z+20,3.1,5,cream);
      potted(x+24*k,z+20,.9);
    }
    tiledRoof(x,39,z-5,50,48,'#da512f',13);
    box(x,28,z+19,47,2,14,'#b85031',.5,.14);
    for(let i=-4;i<=4;i++)box(x+i*5,28.6,z+19,.9,1.8,14,'#ffab54',0,.14);
    box(x,23.3,z+24,39,9.4,3,wood,.45);
    sign(x,23.3,z+25.6,37,'社區活動中心');
    for(const [r,zz,c] of [[7,19,wood],[5.9,19.6,cream]])part('tube',x,36,z+zz+1.2,r,1,r,c,0,Math.PI/2);
    box(x,37.7,z+21.5,.9,3.6,.5,ink);
    box(x+1.4,35.4,z+21.5,3.4,.85,.5,ink,0,0,0,-.4);
    for(const k of [-1,1])for(let j=0;j<6;j++){
      const xx=x+k*(21+j*4.5),yy=24-Math.sin(j*.6)*2;
      triangle([xx-2,yy,z+16],[xx+2,yy,z+16],[xx,yy-5,z+16],['#f95441','#ffd25a','#32a499'][j%3]);
      if(j)bar([xx,yy,z+16],[xx-k*4.5,24-Math.sin((j-1)*.6)*2,z+16],.24,wood);
    }
  }
  // A continuous hipped roof lofted from a short ridge to four swept corners.
  function eaves(x,y,z,w,d,rise,c,trim){
    const ridge=w*.29,half=w/2;
    function surface(u,t,side,dx=0){
      const sweep=Math.pow(Math.abs(u),4);
      return [x+u*(ridge+(half-ridge)*t)+dx,
        y+rise*(1-t)**1.6+(3.2+4.6*t)*sweep,
        z+side*d*.5*t];
    }
    const crown=blend(c,'#ffe1a5',.24);
    for(const side of [-1,1]){
      for(let i=0;i<18;i++){
        const u=i/9-1,v=(i+1)/9-1;
        for(let j=0;j<5;j++){
          const a=j/5,b=(j+1)/5;
          const p=surface(u,a,side),q=surface(u,b,side);
          panel(p,q,surface(v,b,side),surface(v,a,side),blend(c,ink,.028*((i+j)%3)));
          bar(p,q,.65,crown);
          if(j===4){
            bar(q,surface(v,1,side),1.25,trim);
            ball(q[0],q[1]-.2,q[2]+side*.65,1,1,1,gold);
          }
        }
      }
      for(let j=0;j<5;j++){
        const a=j/5,b=(j+1)/5;
        const A=surface(side,a,-1),B=surface(side,b,-1),C=surface(side,b,1),D=surface(side,a,1);
        panel(A,B,C,D,c);
        bar(A,B,1.4,gold);bar(D,C,1.4,gold);
      }
      bar(surface(side,1,-1),surface(side,1,1),1.35,trim);
      const tip=surface(side,0,1),bend=[tip[0]+side*6,tip[1]+2,z];
      bar(tip,bend,1.95,trim);
      bar(bend,[bend[0]+side*3,bend[1]+6,z],1.7,gold,true);
      for(const k of [-1,1]){
        const corner=surface(side,1,k);
        bar(corner,[corner[0]+3*side,corner[1]+5,corner[2]+2*k],1.3,trim,true);
      }
    }
    for(let i=-8;i<8;i++)bar(surface(i/8,0,1),surface((i+1)/8,0,1),2.25,trim);
    box(x,y-1,z,w*.87,3.5,d*.86,'#713324',.75);
    box(x,y-3,z,w*.84,1.2,d*.84,gold,.28);
  }
  function temple(i,color){
    const {x,y:z,name}=places[i],shrine=i===6,main=i===1;
    const trim=shrine?'#9a4f37':'#c43c21';
    shade(x,z,58,35);
    for(let j=0;j<3;j++)box(x,1+j*2,z-j,88-j*5,2.1,47-j*2,shrine?'#eadaca':'#edd0ab',.55);
    box(x,18,z-5,67,25,31,shrine?'#f8e2c4':'#cb4527',1.1);
    for(const dx of [-22,0,22]){
      box(x+dx,16.5,z+11,17,21,2.5,'#68291d',.66);
      for(const k of [-1,1]){
        const xx=x+dx+k*3.9;
        box(xx,16.5,z+12.5,7.1,18,.8,dx?'#9b492c':'#b53521');
        box(xx,20,z+13,5.6,9,.55,'#482c29');
        for(const j of [-2,0,2]){
          box(xx+j,20,z+13.4,.52,9,.38,gold);
          box(xx,20+j*1.5,z+13.45,5.8,.48,.42,'#ffc969');
        }
        ball(xx-k*2.2,14,z+13.5,.9,.9,1,gold);
      }
    }
    for(const k of [-1,1]){
      for(const j of [-1,1]){
        const zz=z-5+j*7;
        part('tube',x+33.7*k,18,zz,5,1,5,'#713628',0,0,0,Math.PI/2);
        part('tube',x+34.4*k,18,zz,3.7,1,3.7,'#ffc861',0,0,0,Math.PI/2);
      }
      box(x+k*22,17,z-20.5,13,13,1.4,wood,.5);
      box(x+k*22,17,z-21.6,9,9,.9,cream,0,0,0,.785);
      for(let j=0;j<4;j++){
        const xx=x+(14+j*7)*k;
        post(xx,7,z+22,1.2,6,'#e6bd89');
        ball(xx,10.4,z+22,1.45,1.5,1.45,'#fee5b2');
      }
      box(x+24.5*k,8.5,z+22,22,1.3,1.8,'#dcac74');
      hedge(x+k*45,z+10,shrine?'#fff2da':'#ff8091');
    }
    for(const dx of [-32,-11,11,32]){
      post(x+dx,18,z+17,2.25,24,shrine?'#9f5137':'#e03921');
      for(const h of [7,9,24,26])post(x+dx,h,z+17,2.9,1.1,h===7?'#96816a':gold);
      for(let j=0;j<3;j++)box(x+dx,25+j*1.7,z+17,5+j*3,1.6,6+j*2,j%2?gold:'#267b74',.2);
    }
    box(x,29,z-1,72,3,39,'#157b71',.65);
    eaves(x,31,z-1,87,49,13,color,trim);
    if(!shrine){
      box(x,43,z-1,43,12,19,trim,.6);
      for(const k of [-1,1])for(let dx=-17;dx<=17;dx+=5.66)
        box(x+dx,45,z-1+k*10,3.7,4,1.3,'#ffd270',.2);
      eaves(x,50,z-1,57,32,10,main?'#e95027':'#278984',trim);
    }
    const top=shrine?44:60;
    for(const k of [-1,1]){
      const a=[x+k*5,top+2,z-1],b=[x+k*10,top+6,z-1],end=[x+k*14,top+4,z-1];
      bar(a,b,1.6,gold);bar(b,end,1.4,gold,true);
    }
    post(x,top+3,z-1,3.6,4,gold);
    ball(x,top+7,z-1,3.7,4.2,3.7,main?'#ffca37':'#ec8840',.45);
    part('cone',x,top+12,z-1,1.8,4,1.8,gold);
    box(x,26,z+22,28,8,3,wood,.65);
    sign(x,26,z+23.65,26,name);
    for(const k of [-1,1])for(const dx of [17,26,35])lantern(x+dx*k,23+(dx===35?2:0),z+23,.86,shrine?'#ffe9af':'#fa3920');
  }
  temple(1,'#dd4b28');temple(2,'#137775');temple(6,'#415b86');
  hallModel(places[0].x,places[0].y);shopModel(places[5].x,places[5].y);
  blockBox(places[0].x,places[0].y-6,46,22);
  blockBox(places[1].x,places[1].y-4,40,22);
  blockBox(places[2].x,places[2].y-4,40,22);
  blockBox(places[5].x,places[5].y-4,38,22);
  blockBox(places[6].x,places[6].y-4,40,22);
  const homes=[[272,302],[329,300],[280,426],[526,311],[624,303],[327,512],
    [83,471],[227,577],[729,84],[794,89],[507,494],[863,223],[838,174],[100,681],
    [253,703],[877,653],[979,363],[-42,378],[486,31],[188,53],[53,245],[686,706],[317,742]].map(([x,z])=>[spreadX(x),spreadY(z)]);
  homes.forEach(([x,z],i)=>{
    homeModel(x,z,.62+rnd()*.18,['#bf4d2d','#3d8085','#cf6a30','#537398','#d96937'][i%5],i%4);
    blockBox(x,z,23,14);
  });
  // Garden pond, water lilies, reeds and the two old trees (anchored to Twin Trees landmark).
  const tdx=places[4].x-704, tdz=places[4].y-255;
  blockOval(788+tdx,239+tdz,44,27);
  oval(788+tdx,239+tdz,48,31,'#739743');oval(788+tdx,239+tdz,45,28,'#f5d897');
  oval(788+tdx,239+tdz,43,26,'#479d9a');oval(788+tdx,240+tdz,40,23,'#70d3cb');
  for(let i=0;i<23;i++){
    const a=tau*i/23,u=Math.cos(a),v=Math.sin(a);
    const x=788+tdx+u*44,z=239+tdz+v*26;
    if(i%5===1){
      for(let j=0;j<5;j++)leaf(x+Math.sin(j*2)*2,4,z+Math.cos(j*2)*2,6,j*2,'#66a331',-1.05);
    }else ball(x,1,z,4+rnd()*2,2+rnd()*2,3+rnd()*2,pick(['#dbb989','#a5926f','#ebce93']),.35);
  }
  for(const [ox,oz] of [[762,240],[770,243],[778,250],[800,227],[806,232],[814,238],[791,248]]){
    const x=ox+tdx,z=oz+tdz;
    oval(x,z,5.6,4.7,'#438e54');oval(x,z-.8,4.4,3.7,'#8dbe42');
    if(ox%4===2)bloom(x,1.5,z,2.6,'#ff8ab3');
  }
  for(const [ox,oz] of [[779,229],[795,237],[801,248]])line([[ox+tdx-4,oz+tdz],[ox+tdx+5,oz+tdz]],1.25,'#d8fff0');
  for(let i=0;i<12;i++){
    const t=i/11;
    oval(708+tdx+t*64,280+tdz-11*Math.sin(t*2.4),3.5,2.3,i%2?'#fed99e':'#ffe6b9');
  }
  for(const [ox,oz,s] of [[690,231,1.38],[732,237,1.64]]){
    const x=ox+tdx,z=oz+tdz;
    oval(x,z,12*s,10*s,'#7eaf49');
    tree(x,z,s,'old');
    blockOval(x,z,10*s,8*s);
    for(let j=0;j<12;j++){
      const t=tau*j/12,xx=x+Math.cos(t)*10*s,zz=z+Math.sin(t)*8*s;
      for(let k=-1;k<=1;k++)leaf(xx+k,1.9,zz,3.2,k*1.03+t,k?'#7dba36':'#bcd549',-.9);
      if(j%3===1)bloom(xx,3,zz,1.72,'#ffe695');
    }
  }
  bench(777+tdx,278+tdz,1.25);fence(799+tdx,278+tdz,4);
  for(const ox of [647,746])hedge(ox+tdx,270+tdz,'#ff7599');
  // Fruit rows and a flower-covered entrance tunnel (anchored to Jianmen Orchard landmark).
  const odx=places[3].x-739, odz=places[3].y-427;
  const rows=[[732,336],[775,336],[816,337],[784,410],[826,413],[794,453],[837,455]];
  for(const [ox,oz] of rows){
    tree(ox+odx,oz+odz,.95,'fruit');
    blockOval(ox+odx,oz+odz,11,9);
  }
  for(const side of [-1,1]){
    const x=739+odx+side*27;
    box(x,17,433+odz,5,34,6,wood,1.1);
    box(x,5,433+odz,8,10,9,'#efc793',.6);
    potted(x+side*7,440+odz,.86);
  }
  for(const oz of [410,420,430]){
    const z=oz+odz;
    const points=[];
    for(let i=0;i<=14;i++){
      const angle=i*Math.PI/14;
      const pt=[739+odx+24*Math.cos(angle),11+21*Math.sin(angle),z];
      if(i)bar(points[i-1],pt,1.2,'#94785b');
      points.push(pt);
      if(oz===430||i%2===0)leaf(pt[0],pt[1]+1,z,4,angle+z,'#7dba40');
      if(i===0||i===14)post(pt[0],5.5,z,1.15,11,wood);
    }
  }
  box(739+odx,33,434+odz,69,13.6,6,'#b96731',1.4);
  sign(739+odx,33,437.15+odz,50,'劍門生態花果園');
  for(let i=0;i<15;i++){
    const x=707+odx+i*4.5;
    part('tuft',x,40.5,434+odz,5,3.8,5,pick(colorLeaf),.24);
    leaf(x+1,43,437+odz,3.5,i*2.1,'#c4dd48');
    if(i%2===0)bloom(x,41,439+odz,3.2,i%4?'#ffb1bf':'#f76189');
  }
  for(let i=0;i<5;i++)bloom(711+odx+i%2*3,35-i*3.3,438+odz,2.8,'#ff81a1');
  fence(796+odx,477+odz,5);
  function vineyard(x,z){
    for(const dz of [0,23]){
      for(const dx of [0,35,70]){
        post(x+dx,10,z+dz,1.65,20,wood);
        for(const k of [-1,1])bar([x+dx,12,z+dz],[x+dx+k*7,20,z+dz],.85,wood);
      }
      box(x+35,20,z+dz,78,2,4.5,'#ad7148',.45);
      for(let i=0;i<9;i++){
        const xx=x+i*8.8,zz=z+dz;
        part('tuft',xx,22+botany()*3,zz,7.3,4.7,7.5,pick(['#679838','#89bd33','#428945']),.26,0,i);
        for(let k=0;k<3;k++)leaf(xx+(k-1)*2.6,28.5,zz+(k-1)*3,5.2,i+k*2.2,pick(colorLeaf),-.31);
        if(i%2)continue;
        const h=18+botany()*2;
        bar([xx,23,zz],[xx,h,zz+5],.66,wood);
        for(let n=0;n<8;n++){
          const t=n*2.4,r=n===7?0:3.2-n*.26;
          const a=xx+r*Math.cos(t),b=h-n*1.26;
          ball(a,b,zz+5+r*Math.sin(t),2.38,2.55,2.38,n%2?'#653f90':'#9750b3',.2);
        }
        leaf(xx+3,h+2,zz+8,4.5,1.3,'#bbd445');
        leaf(xx-3,h+2,zz+8,4.1,-1.28,'#84bd37');
      }
    }
    for(let i=0;i<6;i++)box(x+i*14,21,z+11.5,1.6,1.4,26,wood);
  }
  const vines=[[74,287],[285,640],[584,633],[848,273]].map(([x,z])=>[spreadX(x),spreadY(z)]);
  for(const [x,z] of vines){
    vineyard(x,z);
    blockBox(x+35,z+12,40,16);
  }
  // Leave clear margins along the main roads, small farm lanes and building entrances.
  function byLane(x,z,r){
    return lanes.some(path=>path.slice(1).some(([a,b],i)=>{
      const dx=path[i][0]-a,dz=path[i][1]-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
      return Math.hypot(x-a-t*dx,z-b-t*dz)<r;
    }));
  }
  const ghX=spreadX(107), ghZ=spreadY(614);
  blockBox(ghX,ghZ,52,34);
  const footprints=[...places.map(p=>[p.x,p.y,74,56]),...homes.map(([x,z])=>[x,z,46,38]),
    [775+odx,340+odz,78,38],[795+odx,432+odz,70,60],[789+tdx,249+tdz,72,54],
    ...vines.map(([x,z])=>[x+36,z+12,64,40]),
    [ghX,ghZ,74,54],[spreadX(316),spreadY(331),30,24],[spreadX(478),spreadY(551),30,24]];
  const lamps=[[312,246],[611,353],[496,529],[266,498],[174,333],[358,131],[514,216],[617,506]]
    .map(([x,z])=>[spreadX(x),spreadY(z)])
    .filter(([x,z])=>!nearRoad(x,z,30)&&!byLane(x,z,24));
  const planted=[];
  function plant(x,z,s,kind){
    const r=s*20;
    if(nearRoad(x,z,33+r)||byLane(x,z,25+r))return;
    if(footprints.some(([a,b,w,d])=>Math.abs(x-a)<w&&Math.abs(z-b)<d))return;
    if(lamps.some(([a,b])=>Math.hypot(x-a,z-b)<r+10))return;
    if(planted.some(([a,b,q])=>Math.hypot(x-a,z-b)<(r+q)*1.28))return;
    tree(x,z,s,kind);planted.push([x,z,r]);
  }
  for(const [ox,oz] of [[265,331],[352,333],[423,228],[423,270],[498,336],[544,338],[605,343],[502,532],
      [498,450],[656,327],[188,403],[248,462],[206,319],[610,179],[629,228],[637,483],[510,412],
      [375,636],[322,128],[603,251],[594,287],[454,144],[351,230],[163,91],[727,552],[109,411],
      [398,491],[372,461],[720,558],[546,78],[597,72],[151,320],[76,422],[722,603],[451,644],
      [553,282],[455,299],[335,398],[846,352],[188,292],[322,247],[118,536],[225,121],[240,133]]){
    plant(spreadX(ox),spreadY(oz),.68+botany()*.14,botany()<.26?'flower':'leaf');
  }
  plants.forEach((p,i)=>plant(p.x,p.y,p.size*1.17,i%7===0?'flower':'leaf'));
  for(let i=0;i<185;i++){
    const x=rnd()*1850-475,z=rnd()*1630-450;
    if(x>-125&&x<1025&&z>-105&&z<830)continue;
    plant(x,z,.64+rnd()*.67,'far');
  }
  for(const [ox,oz] of [[274,391],[301,391],[537,410],[356,274],[382,494],[618,258],[165,232],
    [250,480],[501,133],[565,611],[286,522],[598,459],[329,111],[734,556],[456,297],[219,387]]){
    const x=spreadX(ox),z=spreadY(oz);
    if(!nearRoad(x,z,38)&&!byLane(x,z,30))hedge(x,z,pick(['#ff89a4','#fff1ba','#ffb552']));
  }
  for(const [ox,oz,n] of [[250,399,7],[194,607,6],[513,463,4],[462,290,7],[74,345,6],[840,356,5],[581,609,6],[270,617,5],[82,537,4],[613,575,4]]){
    const fx=spreadX(ox),fz=spreadY(oz);
    if(!nearRoad(fx,fz,32)&&!nearRoad(fx+(n-1)*12,fz,32))fence(fx,fz,n);
  }
  for(const dx of [-34,0,34]){
    const x=ghX+dx;
    part('arch',x,0,ghZ,15,18,36,'#b7dfd5',.6);
    for(let dz=-30;dz<=30;dz+=12){
      const z=ghZ+dz;
      const t=Math.asin(dz/36);
      for(let i=0;i<10;i++){
        const arc=k=>[x+15.3*Math.cos(t)*Math.cos(k*Math.PI/10),18.4*Math.cos(t)*Math.sin(k*Math.PI/10),z];
        bar(arc(i),arc(i+1),.58,'#5b9c8c');
      }
    }
    box(x,4.6,ghZ+34,10,9,2,'#639394',.6);
  }
  const facade=new T.BufferGeometry();
  facade.setAttribute('position',new T.Float32BufferAttribute(surfaces,3));
  facade.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  facade.computeVertexNormals();
  const roofs=new T.Mesh(facade,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  roofs.castShadow=roofs.receiveShadow=true;scene.add(roofs);
  // Celebration pavilion and rocket monument (anchored to Cannon Island landmark).
  const cdx=places[7].x-112, cdz=places[7].y-153;
  for(const x of [82,142]) for(const z of [141,167])post(x+cdx,14,z+cdz,2,28,wood);
  tiledRoof(112+cdx,28,154+cdz,76,46,'#d4533a',14);
  for(const x of [96,110,124]){
    box(x+cdx,13,172+cdz,6,24,6,'#f0ae42',1,0,0,-.23);
    box(x+cdx+2.5,24,172+cdz,6.5,5,6.5,red,1,0,0,-.23);
  }
  post(153+cdx,17,159+cdz,7,26,cream);
  part('cone',153+cdx,38,159+cdz,8,17,8,red,1);
  ball(153+cdx,20,166+cdz,4,4,2,'#3da8ca',.8);
  for(const s of [-1,1])box(153+cdx+s*7,8,159+cdz,5,14,6,red,1,0,0,s*.35);
  for(const [x,z] of lamps){
    post(x,13,z,1.2,26,ink);post(x,3,z,2.3,6,ink);
    ball(x,27,z,3.5,4.5,3.5,'#fff3a0',.7);
    part('cone',x,32,z,5,4,5,ink);
  }
  // A pair of neighborhood delivery vans and small roadside planters.
  for(const [ox,oz,color] of [[316,331,'#58b7ca'],[477,551,'#f27643']]){
    const x=spreadX(ox),z=spreadY(oz);
    blockBox(x,z,13,8);
    box(x,5,z,23,6,12,color,1);
    box(x-5,9,z,10,6,11,'#5c889c',.8);
    box(x-5,13,z,12,2,12,cream,.6);
    box(x+6,9,z,11,4,12,wood,.6);
    for(const k of [-1,1])for(const side of [-1,1]){
      ball(x+7*k,3,z+side*6,3,3,1.5,ink);
      ball(x+7*k,3,z+side*7,1.4,1.4,1,cream);
    }
    for(const dx of [3,8])for(const dz of [-3,2])ball(x+dx,12,z+dz,2.4,2.4,2.4,'#ff9818',.3);
  }
  const texture=new T.CanvasTexture(paper);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
  texture.repeat.set(5,5);
  const groundMesh=new T.Mesh(new T.PlaneGeometry(size*5,size*5),new T.MeshLambertMaterial({map:texture}));
  groundMesh.rotation.x=-Math.PI/2;groundMesh.position.set(centerX,0,centerZ);groundMesh.receiveShadow=true;scene.add(groundMesh);
  const canopy=new T.MeshLambertMaterial({vertexColors:true});
  const foliage=new T.MeshLambertMaterial({side:T.DoubleSide});
  const paint=new T.MeshLambertMaterial(), outline=new T.MeshBasicMaterial({side:T.BackSide});
  for(const {type,outline:edge,instances} of batches.values()){
    const material=geometry[type].attributes.color?canopy:type==='leaf'?foliage:paint;
    const batch=new T.InstancedMesh(geometry[type],edge?outline:material,instances.length);
    instances.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,new T.Color(c));});
    batch.castShadow=!edge;batch.receiveShadow=!edge;
    scene.add(batch);
  }
  batches.clear();
  // Reuse both the painted scenery and its depth while 3D clay villagers move.
  const useDepth=renderer.capabilities.isWebGL2;
  const backdrop=new T.WebGLRenderTarget(1,1,{
    colorSpace:T.SRGBColorSpace,
    samples:useDepth?Math.min(4,renderer.capabilities.maxSamples):0,
    depthTexture:useDepth?new T.DepthTexture(1,1,T.UnsignedIntType):null
  });
  figures=createFigures(renderer,backdrop,view);
  function renderScene(w,h,x,z,angle,pitch,scale,postcard=false){
    const tilt=Math.sqrt(1-pitch*pitch);
    Object.assign(view,{left:-w/scale/2,right:w/scale/2,top:h/scale/2,bottom:-h/scale/2});
    view.position.set(x+2000*Math.sin(angle)*tilt,2000*pitch,z+2000*Math.cos(angle)*tilt);
    view.lookAt(x,0,z);view.updateProjectionMatrix();
    if(!postcard){
      backdrop.setSize(surface.width,surface.height);
      renderer.setRenderTarget(backdrop);
    }
    try{ renderer.render(scene,view); }
    finally{ renderer.setRenderTarget(null); }
  }
  function light(dusk){
    const source=villageSun(dusk);
    sun.position.copy(sun.target.position).add(new T.Vector3(...source.direction));
    sun.color.set(source.sun);sky.color.set(source.sky);sky.groundColor.set(source.bounce);
    sky.intensity=source.fill;sun.intensity=source.strength;
    map.classList.toggle('dusk',dusk);
    sun.shadow.needsUpdate=true;
  }
  function capture(){
    const before=renderer.getSize(new T.Vector2());
    try{
      renderer.setSize(1600,1280,false);
      renderScene(1600,1280,450,350,-.12,.72,1.34,true);
      return surface.toDataURL('image/png');
    }finally{
      renderer.setSize(before.x,before.y,false);
    }
  }
  return createMapView({renderer,renderScene,capture,light});
}

function createMapView(model){
  const surface=byId('village');
  const errorDialog=byId('map-error');
  let lost=false;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  let width,height,base=1,dirty=true,dusk=false,locked=false;
  const touches=new Map();
  let gesture;
  const heights=[62,77,77,59,106,65,62,55];
  const chief=residents.find(resident=>resident.appearance?.chief);
  const chiefButton=byId('resident-chief');
  chiefButton.addEventListener('click',()=>showResident(chief));
  function render(){
    if(!dirty||lost)return;
    model.renderScene(width,height,center.x,center.y,camera.angle,projection,camera.zoom);
    dirty=false;
  }
  function postcard(){
    try{return model.capture();}
    finally{dirty=true;render();}
  }
  let usedPins=[];
  function updateChiefPin(){
    if(!chief) return;
    const pos=chiefLivePos || chief.route[0];
    const compact=width<620;
    const small=compact||camera.zoom<1.05;
    const [chiefX,chiefY]=project(pos.x,pos.y);
    chiefButton.hidden=chiefX<0 || chiefX>width || chiefY<0 || chiefY>height;
    chiefButton.textContent=small?'村長':'村長 吳家榮';
    chiefButton.setAttribute('aria-label','村長 吳家榮');
    const half=small?(compact?25:36):57;
    const labelX=clamp(chiefX,half+2,width-half-2);
    let labelY=chiefY-38*camera.zoom-(compact?12:16);
    const gap=compact?25:34;
    for(let i=0;i<6&&usedPins.some(t=>Math.abs(labelY-t.y)<gap&&Math.abs(t.x-labelX)<t.half+half);i++)labelY-=gap;
    chiefButton.style.left=labelX+'px';
    chiefButton.style.top=labelY+'px';
    chiefButton.style.zIndex=String(Math.round(chiefY+180));
  }
  function pins(){
    const used=[];
    const compact=width<620;
    buttons.forEach((btn,i)=>{
      const p=places[i];
      let [x,y]=project(p.x,p.y,heights[i]*Math.sqrt(1-projection**2));
      const name=compact&&i===0?'活動中心':p.name;
      if(btn.textContent!==name)btn.textContent=name;
      y-=compact?11:17;
      if(!compact && x<245 && y>0 && y<218) y=218;
      const half=name.length*(compact?5.5:7.5)+(compact?14:20);
      const outside=x<0||x>width||y<-18||y>height+24;
      btn.hidden=outside;
      if(outside)return;
      x=clamp(x,half+3,width-half-3);
      for(let turn=0;turn<8&&used.some(a=>Math.abs(a.x-x)<a.half+half&&Math.abs(a.y-y)<(compact?25:33));turn++)y-=compact?25:33;
      used.push({x,y,half});
      btn.style.left=x+'px';btn.style.top=y+'px';btn.style.zIndex=String(Math.round(y+120));
    });
    usedPins=used;
    updateChiefPin();
    dirty=true;
  }
  function refresh(){
    center.x=clamp(center.x,-120,1020);center.y=clamp(center.y,-110,830);
    byId('zoom-in').disabled=camera.zoom>=Math.max(5,base*5.8)-.001;
    byId('zoom-out').disabled=camera.zoom<=base*.8+.001;
    pins();
  }
  function zoom(next,x=width/2,y=height/2,anchor=fromScreen(x,y)){
    camera.zoom=clamp(next,base*.8,Math.max(5,base*5.8));
    const after=fromScreen(x,y);
    center.x+=anchor.x-after.x;center.y+=anchor.y-after.y;refresh();
  }
  function home(){
    Object.assign(center,{x:448,y:355});
    camera.angle=-.115;
    projection=width<620?.80:.635;
    camera.zoom=base;locked=false;refresh();
  }
  function resize(){
    width=map.clientWidth;height=map.clientHeight;
    const ratio=Math.min(2,devicePixelRatio,2304/Math.max(width,height));
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    model.renderer.setSize(w,h,false);
    canvas.width=w;canvas.height=h;
    Object.assign(cameraHome,{x:width/2,y:height/2});
    base=Math.min(width/1120,height/730);
    home();
  }
  function wheel(e){
    const b=canvas.getBoundingClientRect();
    zoom(camera.zoom*Math.exp(-clamp(e.deltaY,-140,140)*.002),e.clientX-b.left,e.clientY-b.top);
  }
  function begin(pan,blocked){
    const [a,b]=touches.values();
    const x=b?(a.x+b.x)/2:a.x,y=b?(a.y+b.y)/2:a.y;
    gesture={x,y,pan:pan||!!b,blocked:blocked||!!b,angle:camera.angle,projection,scale:camera.zoom,
      distance:b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):1,anchor:fromScreen(x,y)};
  }
  function tap(x,y){
    const hit=places.map((p,i)=>{
      const [px,py]=project(p.x,p.y,heights[i]*.4*Math.sqrt(1-projection**2));
      return {p,d:Math.hypot(x-px,y-py)};
    }).sort((a,b)=>a.d-b.d)[0];
    const near=hit.d<Math.max(17,36*camera.zoom);
    if(!active())return;
    const target=fromScreen(x,y);
    const item=hooks.objects(ctx,performance.now()).find(o=>{
      const [sx,sy]=project(o.x,o.y,10);
      return Math.hypot(x-sx,y-sy)<Math.max(12,14*camera.zoom);
    });
    if(!item && near && hit.d<Math.max(12,21*camera.zoom))return goTo(hit.p);
    if(!item && openResidentAt(x,y))return;
    if(!item&&near)return goTo(hit.p);
    const goal=item?{x:item.x,y:item.y}:nearestWalkable(target);
    if(goal&&canWalk(goal.x,goal.y)&&setDestination(goal)){
      keys.clear();selected=undefined;byId('status').textContent='';
    }else if(!item){
      byId('status').textContent='那裡是房子或水池，請沿著道路和空地走喔！';
    }
  }
  function pointer(e){
    const bounds=canvas.getBoundingClientRect();
    const a={x:e.clientX-bounds.left,y:e.clientY-bounds.top};
    if(e.type==='pointerdown'){
      if(e.button!==0||touches.size>=2)return;
      canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,a);
      begin(e.shiftKey,false);return;
    }
    if(!touches.has(e.pointerId)||!gesture)return;
    if(e.type!=='pointermove'){
      const click=!gesture.blocked&&e.type==='pointerup';
      touches.delete(e.pointerId);
      if(touches.size)begin(false,true);
      else{gesture=null;canvas.classList.remove('dragging');}
      if(click)tap(a.x,a.y);
      return;
    }
    touches.set(e.pointerId,a);
    const g=gesture,dx=a.x-g.x,dy=a.y-g.y;
    if(!g.blocked&&Math.hypot(dx,dy)<5)return;
    g.blocked=true;canvas.classList.add('dragging');
    if(touches.size===2){
      const [p,q]=touches.values();
      zoom(g.scale*Math.hypot(q.x-p.x,q.y-p.y)/g.distance,(p.x+q.x)/2,(p.y+q.y)/2,g.anchor);
    }else if(g.pan)zoom(g.scale,a.x,a.y,g.anchor);
    else{
      camera.angle=g.angle+dx*.006;
      projection=clamp(g.projection+dy*.002,.36,.96);
      refresh();
    }
  }
  function follow(){
    if(touches.size||!active())return;
    if(!destination&&!keys.size&&!crossing){locked=false;return;}
    const [x,y]=project(player.x,player.y);
    if(x<width*.16||x>width*.84||y<height*.2||y>height*.76)locked=true;
    if(!locked)return;
    const k=reducedMotion?1:.12;
    center.x+=(player.x-center.x)*k;
    center.y+=(player.y-center.y)*k;refresh();
  }
  document.body.classList.add('spatial');
  resize();
  render();
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(type,pointer);
  }
  canvas.addEventListener('wheel',e=>{e.preventDefault();wheel(e);},{passive:false});
  byId('zoom-in').onclick=()=>zoom(camera.zoom+.15);
  byId('zoom-out').onclick=()=>zoom(camera.zoom-.15);
  byId('reset-view').onclick=home;
  surface.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    lost=true;
    keys.clear();touches.clear();gesture=null;
    canvas.classList.remove('dragging');
    byId('map-error-info').textContent='正在恢復 3D 畫面。若畫面沒有恢復，請重新載入。';
    if(!errorDialog.open)errorDialog.showModal();
  });
  surface.addEventListener('webglcontextrestored',()=>{
    lost=false;
    model.light(dusk);dirty=true;
    render();errorDialog.close();
  });
  byId('light').onclick=()=>{
    dusk=!dusk;
    byId('light').textContent=dusk?'回到白天':'切換傍晚';
    model.light(dusk);dirty=true;
  };
  window.addEventListener('resize',resize);
  function focusPlayer(x,y){
    Object.assign(center,{x,y});
    locked=false;
    refresh();
  }
  return {render,follow,postcard,focusPlayer,updateChiefPin};
}
