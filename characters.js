'use strict';

// Features are painted on the curved front of the 3D clay head, in a 100×100 square.
function paintFace(a){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=256;
  const c=sheet.getContext('2d');c.scale(2.56,2.56);
  const sp=a.species||'human';
  const pet=sp!=='human';
  const cat=sp==='cat', dog=sp==='dog', rabbit=sp==='rabbit',
    monkey=sp==='monkey', capybara=sp==='capybara', duck=sp==='duck',
    squirrel=sp==='squirrel', pig=sp==='pig', frog=sp==='frog';
  const base=pet?a.furColor||defaultFurColor:'#ffcea0';
  const cocoa='#462b25', milk='#fff1d6', eyes=pet?cocoa:a.eyesColor||cocoa;
  const oval=(x,y,w,h,color)=>ellipse(c,x,y,w,h,color);
  const curve=(x,y,cx,cy,u,v,w,color)=>{
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(cx,cy,u,v);
    c.lineCap='round';c.lineWidth=w;c.strokeStyle=color;c.stroke();
  };
  c.fillStyle=base;c.fillRect(0,0,100,100);

  if(monkey){
    oval(36,49,21,21,milk);
    oval(64,49,21,21,milk);
    oval(50,69,32,22,milk);
  }else if(capybara){
    oval(50,64,25,18,'#7c563c');
    oval(50,76,22,10,'#6e4a33');
  }else if(frog){
    oval(50,74,36,22,'#e5f5b3');
  }else if(duck){
    oval(50,64,28,20,'#fff8e666');
  }else if(pig){
    oval(50,68,26,18,'#f7c5ca88');
  }else if(squirrel){
    oval(50,73,31,20,milk);
    oval(50,58,14,15,milk);
  }else if(pet){
    oval(50,76,30,20,milk);
    oval(50,61,12,18,milk);
    if(cat){
      for(const s of [-1,1]){
        curve(50+s*20,8,50+s*18,20,50+s*14,26,6,'#6137244a');
        for(const y of [49,58])curve(50+s*49,y-2,50+s*46,y,50+s*40,y+1,3.7,'#633c2e68');
      }
      oval(50,17,4,13,'#5e362652');
    }else if(dog){
      oval(69,42,17,19,'#44241026');
      oval(31,35,6,3,milk);oval(69,35,6,3,milk);
    }
  }else{
    const shade=c.createLinearGradient(0,13,0,49);
    shade.addColorStop(0,'#ab4d2873');shade.addColorStop(1,'#d8582d00');
    c.fillStyle=shade;c.fillRect(0,0,100,49);
    for(const s of [-1,1])curve(50+s*14,44,50+s*19,41,50+s*23,44,1.9,'#693e2dde');
  }

  const bright=a.eyes==='亮晶晶',almond=a.eyes==='杏眼',ey=pet?50:55;
  const width=almond?6.2:bright?6:4.7,height=almond?4.6:bright?8:6.35;
  for(const side of [-1,1]){
    const x=50+side*(capybara?21:19);
    const bx=50+side*30,by=ey+(frog?10:12);
    const blush=c.createRadialGradient(bx,by,0,bx,by,11);
    blush.addColorStop(0,pet?'#f5836da1':'#f56c55be');blush.addColorStop(1,'#f8816300');
    oval(bx,by,12,8,blush);
    for(let i=-1;i<=1;i++)curve(bx+3*i,by-1,bx+3*i-.5,by,bx+3*i-1,by+1,1,'#ffead978');
    if(frog) continue; // Frog has perched 3D clay eyes on top of head!
    if(capybara){
      curve(x-8,ey,x,ey+1.5,x+8,ey,3.5,cocoa);
      continue;
    }
    oval(x,ey,width+.85,height+.75,'#492721');
    oval(x,ey,width,height,eyes);
    if(a.body==='女生'&&!pet)curve(x+side*2,ey-4,x+side*6,ey-4,x+side*(width+2),ey-6,1.8,cocoa);
    oval(x-1.4,ey-2.45,bright?2.55:1.5,bright?2.55:1.5,'#fffdf5');
    if(bright)oval(x+2.1,ey+2.4,1.25,1.25,milk);
  }
  if(a.chief){
    for(const s of [-1,1]){
      c.beginPath();roundedPath(c,50+s*19-14.4,44,28.8,21.8,6);
      c.fillStyle='#77abbb1c';c.fill();c.strokeStyle='#403f46';c.lineWidth=2.5;c.stroke();
      stroke(c,[[50+s*33,50],[50+s*47,49]],2.4,'#403f46');
    }
    curve(45,51,50,49,55,51,2.5,'#403f46');
  }
  if(duck){
    // Duck's bill is 3D geometry in front; paint only subtle smile line underneath
    curve(42,74,50,78,58,74,2,cocoa);
    return sheet;
  }
  if(pig){
    // Pig's snout is 3D geometry; paint happy smile below it
    curve(43,78,50,83,57,78,2.2,cocoa);
    return sheet;
  }
  if(frog){
    if(a.face==='開心'){
      oval(50,65,11,7,'#b94c52');
      oval(50,67.5,7.5,3.5,'#fb9483');
    }else{
      curve(31,61,50,74,69,61,2.8,cocoa);
    }
    return sheet;
  }
  if(capybara){
    oval(43,62,2.6,1.8,cocoa);oval(57,62,2.6,1.8,cocoa);
    curve(42,72,50,75,58,72,2.2,cocoa);
    return sheet;
  }
  if(pet){
    oval(50,62,dog?5.8:4,dog?4:2.9,dog||monkey||squirrel?cocoa:'#ae5b50');
    oval(49,61,1.6,.72,'#fff3d877');
    if(cat)for(const s of [-1,1])for(const i of [-1,1]){
      curve(50+s*27,69+i*3,50+s*32,69+i*3.5,50+s*39,69+i*5,1.25,'#593125be');
    }
  }else{
    oval(50,64,2.1,1.45,'#db8155');
    oval(49.6,63.2,1.4,.8,'#ffe0a9');
  }
  if(a.face==='開心'){
    oval(50,72,6.65,5.6,'#702e26');
    oval(50,74.2,4.5,2.7,'#fb9483');
  }else if(a.face==='淡定'){
    curve(46,71,50,70.5,54,71,2.35,cocoa);
  }else if(pet){
    for(const s of [-1,1])curve(50,68,50+s*5,74,50+s*9,68,2.25,cocoa);
  }else curve(43.5,70,50,78.5,56.5,70,2.45,'#773629');
  return sheet;
}

function drawPerson(kit,a,step,pitch,ride,facing){
  const {group,part,ball,box,rod,face}=kit;
  const shirt=a.shirtColor||'#d56b45', trousers=a.pantsColor||'#406779';
  const hair=a.hairColor||'#493024', shoe=a.shoeColor||'#633f32';
  const skin='#ffcca0', cream='#ffebba', chief=a.chief;
  const skirt=a.pants==='裙子',shorts=a.pants==='短褲';
  const long=a.hair==='長髮', bob=a.hair==='鮑伯頭', bun=a.hair==='丸子頭';
  const bobbing=ride?0:Math.abs(step)*.58;
  const spec=chief?'#758059':a.shirt==='背心'?skin:shirt;
  // Hips, knees and shoes. A seated rider reaches the pedals and the handles.
  for(const side of [-1,1]){
    const swing=side*step, x=side*4.75;
    const ankle=ride?[side*5.6,4+(ride==='bike'?swing*2.78:0),ride==='bike'?3.8:8.4]
      :[x,3+Math.max(0,swing)*1.8,swing*2.95];
    const knee=[x,ride?12:9,ride?10:swing*1.32+1.15];
    const tint=skirt||shorts?skin:trousers;
    rod([x,16+bobbing,0],knee,3.72,skirt?skin:trousers);
    if(shorts&&!ride)ball(x,11+bobbing,1,4.16,3.8,4.1,trousers,.31);
    ball(...knee,3.6,3.3,3.6,tint);
    rod(knee,ankle,3.27,tint);
    group(...ankle,0,side*.09,0,1,()=>{
      const boots=a.shoe==='短靴',sneakers=a.shoe==='球鞋';
      if(boots)box(0,2.5,0,7.8,7.2,8,shoe,.5);
      else if(shorts||skirt)ball(0,2,0,3.55,2,3.55,cream);
      ball(0,0,1.55,4.42,3.15,5.67,shoe,.23);
      ball(0,-1.62,1.75,4.64,1.66,5.95,sneakers?cream:'#57382e',.28);
      if(sneakers)for(let i=0;i<2;i++)rod([-2,2.3-i*.66,4+i*.87],[2,2.3-i*.66,4+i*.87],.48,cream);
    });
  }
  group(0,bobbing,0,0,0,0,1,()=>{
    ball(0,15.2,0,9,5,6.4,trousers);
    if(skirt)group(0,13,0,0,0,0,1,()=>{
      part('flare',0,0,0,12,9,9,trousers,.42);
      part('flare',0,-3.7,0,12.15,1.2,9.25,cream);
    });
    for(const side of [-1,1]){
      const reach=ride?[side*8.35,23.5,17.6]:[side*12.45,17,-side*step*3.3+1.8];
      const origin=[side*8,26,0];
      const elbow=ride?[side*11.2,21,9]:[side*11.55,21.2,-side*step*1.32+.4];
      rod(origin,elbow,3.58,spec);
      ball(...origin,3.55,3.55,3.55,spec);
      ball(...elbow,3.62,2.9,3.62,spec,.22);
      rod(elbow,reach,2.64,skin);
      ball(...reach,3.25,3.4,3.42,skin,.34);
    }
    // Knit top with an inset collar.
    part('flare',0,22,0,10.35,13.3,7.88,shirt,.52);
    ball(0,27.2,0,8.55,4.3,6.47,shirt);
    ball(0,28.9,1.8,5.4,2.65,5.15,cream);
    if(a.shirt==='條紋衫'&&!chief){
      for(let i=0;i<3;i++)part('tube',0,18.2+i*3.65,0,10.07-.79*i,1.54,7.75-.63*i,cream);
    }else if(chief){
      box(0,22,6.97,7.2,12,2.6,'#7b8153');
      box(0,21,8.38,.6,9,.8,'#d9c58e');
      for(const k of [-1,1])box(6*k,22,5.86,1.35,5,1.2,'#efc157');
    }else{
      for(const y of [21.5,24.4])ball(0,y,6.95-(y-21.5)*.16,.74,.74,.74,cream);
      if(a.shirt==='背心')part('tube',0,16.7,0,10.3,1.3,7.95,cream);
    }
    // The face turns a little towards the reader without turning the feet.
    group(0,42,ride?1.7:0,-pitch*.66,ride?-facing*.68:-facing*.12,step*.018,1,()=>{
      const w=a.body==='女生'?16.35:15.9;
      if(long||bob){
        ball(0,-4,-10,17.42,long?20:15,8.1,hair,.42);
        for(const side of [-1,1]){
          ball(side*14.9,-5,-2.35,4.33,long?15.2:10.65,7.8,hair,.36);
          if(long)ball(side*13,-13,-6.1,4.9,12.4,7.1,hair,.39);
        }
      }
      for(const side of [-1,1]){
        ball(w*side,-1,0,3.08,4.32,3.24,skin,.35);
        ball((w+.86)*side,-1.45,2.3,1.43,2.24,1,'#e68e71');
      }
      face(a,w,14.85,14.15);
      // A swept fringe, two temple locks and a rounded crown.
      ball(0,4.84,-2.1,w+1.68,13.1,15.75,hair,.44);
      for(const s of [-1,1]){
        group(s*14.35,4.75,4.45,0,0,s*.28,1,()=>{
          ball(0,0,0,2.85,7.47,5.59,hair,.27);
        });
      }
      group(-5.34,10.3,8.74,0,0,.34,1,()=>ball(0,0,0,11.7,5.65,5.79,hair,.25));
      group(9.52,9.5,7.8,0,0,-.67,1,()=>ball(0,0,0,8.44,5.43,5.31,hair,.28));
      group(-2.5,12,5.3,0,0,.31,1,()=>ball(0,0,0,11.8,5.31,7.83,hair));
      if(bun){
        ball(-4,16.5,-3.1,7.8,3,7.2,'#bc5034',.43);
        ball(-4.5,20.34,-4.5,8.45,7.15,8.45,hair,.46);
        for(let k=0;k<5;k++)ball(-10+2.05*Math.cos(k*1.257),16+2.05*Math.sin(k*1.257),3.5,1.54,1.54,1.24,'#fff1c7');
        ball(-10,16,4.5,1.52,1.52,1.24,'#eb9320');
      }
    });
  });
}

function drawPet(kit,a,step,pitch,facing){
  const {group,part,ball,rod,face}=kit;
  const sp=a.species||'cat';
  const cat=sp==='cat', dog=sp==='dog', rabbit=sp==='rabbit',
    monkey=sp==='monkey', capybara=sp==='capybara', duck=sp==='duck',
    squirrel=sp==='squirrel', pig=sp==='pig', frog=sp==='frog';
  const coat=a.furColor||defaultFurColor, cream='#fff1d6', pink='#eb9684';
  const accent=dog?new THREE.Color(coat).lerp(new THREE.Color('#482c28'),.42):null;
  const bob=frog?Math.abs(step)*2.8:Math.abs(step)*.47;

  if(duck){
    for(const side of [-1,1]){
      const swing=side*step;
      rod([side*4.5,8,0],[side*4.8,2.5+Math.max(0,swing)*1.2,swing*2],1.9,'#f4972e');
      ball(side*4.8,2.2+Math.max(0,swing)*1.2,swing*2+2.4,4.2,1.7,5.2,'#ffaa3b',.3);
    }
    group(0,bob,0,0,0,0,1,()=>{
      ball(0,13.5,-2,11.5,10.2,14.5,coat,.48);
      ball(0,11.5,4.2,8.8,7.8,9.4,cream);
      for(const s of [-1,1])ball(s*11.2,14.5,-2.5,3.4,6.4,9.2,coat,.34);
      group(0,17,-16,-.45,0,0,1,()=>part('ear',0,0,0,5.2,9.5,5.2,coat,.4));
      group(0,27.5,7.5,-pitch*.74,-facing*.63,step*.022,1,()=>{
        face(a,13.4,12.6,12.4);
        // Cute orange 3D clay bill
        ball(0,-2.6,13.8,6.8,3.6,6.8,'#ffaa38',.36);
        ball(0,13.2,0,2.6,3.4,2.6,coat,.2);
      });
    });
    return;
  }

  if(frog){
    for(const side of [-1,1]){
      ball(side*9.5,3.2+bob*.3,3.5,5.4,2.6,6.2,coat,.34);
      ball(side*10.5,5.5+bob*.3,-6.5,5.8,4.6,6.5,coat,.34);
    }
    group(0,bob,0,0,0,0,1,()=>{
      ball(0,12.5,-2,12.8,9.8,13.8,coat,.48);
      ball(0,11.2,4.5,9.5,7.4,9.2,'#e5f5b3');
      group(0,23.5,5.5,-pitch*.7,-facing*.58,step*.02,1,()=>{
        face(a,14.8,11.4,13.2);
        // Big 3D clay frog eyes perched on top
        for(const s of [-1,1]){
          ball(s*8.2,11.6,4.2,5.6,5.6,5.4,coat,.38);
          ball(s*8.4,11.8,7.8,3.7,3.7,2.4,'#fffef5');
          ball(s*8.4,11.8,9.6,2.1,2.2,1.2,'#462b25');
        }
      });
    });
    return;
  }

  // Four-legged clay animals (cat, dog, rabbit, monkey, capybara, squirrel, pig)
  const footColor=capybara?'#6e4d37':pig?'#8c5850':cream;
  for(const side of [-1,1])for(const end of [-1,1]){
    const swing=side*end*step, x=5.5*side, z=end*(capybara?9:8)-3;
    const y=3.7+Math.max(0,swing)*1.14;
    rod([x,11,z],[x,y,z+swing*1.8],3.16,coat);
    ball(x,y,z+swing*1.8+.6,3.64,3.81,rabbit?5.37:4.2,footColor,.38);
  }
  group(0,bob,0,0,0,0,1,()=>{
    const bodyW=capybara?12.4:pig?11.8:10.41;
    const bodyL=capybara?18.2:pig?16.2:15.81;
    ball(0,13,-3.6,bodyW,capybara?10.8:9.84,bodyL,coat,.48);
    if(!pig&&!capybara)ball(0,11,3.45,8.51,8.41,10.7,cream);

    // Tail by species
    if(rabbit){
      ball(0,15,-18.86,5.6,5.6,5.6,cream,.36);
    }else if(monkey){
      const tail=[[0,14,-16],[step,18,-23],[2*step,28,-27],[2.5*step,34,-21],[2*step,29,-17]];
      tail.slice(1).forEach((to,i)=>{
        rod(tail[i],to,2.45,coat);ball(...to,2.55,2.55,2.55,coat,.14);
      });
    }else if(squirrel){
      // Fluffy big curled 3D squirrel tail
      ball(0,20,-18,8.5,11.5,9.2,coat,.46);
      ball(0,29,-16,7.4,8.6,8.2,coat,.42);
      ball(0,22,-13,5.2,8.5,5.8,cream);
    }else if(pig){
      const tail=[[0,15,-18],[2,17,-22],[-1,20,-21]];
      tail.slice(1).forEach((to,i)=>rod(tail[i],to,1.75,coat));
    }else if(!capybara){
      const tail=[[0,14,-16],[step,17,-21],[2*step,cat?25:21,-23.7],[3*step,cat?30:24,-22]];
      tail.slice(1).forEach((to,i)=>{
        const color=i===2?cream:coat;
        rod(tail[i],to,3.05,color);ball(...to,3.12,3.12,3.12,color,.12);
      });
    }

    // Collar + bell for classic pets (cat, dog, rabbit)
    if(cat||dog||rabbit){
      ball(0,18.5,9,10.43,4.26,10.36,'#b6412e',.28);
      ball(0,14.3,18,2.35,2.42,2.33,'#ffbf3e',.28);
    }

    group(0,capybara?25:27,capybara?11:9,-pitch*.74,-facing*.63,step*.022,1,()=>{
      face(a,capybara?13.6:14.74,capybara?11.8:13.54,capybara?15.2:13.36);
      if(capybara){
        for(const s of [-1,1])ball(s*9.5,9.5,-2,3.2,3.6,2.8,coat,.32);
        // Signature 3D clay Jiadong orange balanced on top of capybara's head!
        ball(0,15.6,1.2,5.4,4.8,5.4,'#f58f24',.38);
        ball(2.2,20.2,1.2,2.4,1.2,1.6,'#66a844',.16);
      }else if(monkey){
        for(const s of [-1,1]){
          ball(s*15.2,1,0,5.2,5.6,3.4,coat,.4);
          ball(s*15.2,1,1.9,3.1,3.4,1.8,pink);
        }
        ball(0,14.4,2,3.4,2.8,3.4,coat,.24);
      }else if(squirrel){
        for(const s of [-1,1]){
          ball(s*8.2,12.8,-.5,4.2,6.2,3.8,coat,.38);
          ball(s*8.2,12.8,1.5,2.1,3.5,2,pink);
        }
      }else if(pig){
        for(const s of [-1,1])group(9.5*s,10.8,2,0,0,-.45*s,1,()=>part('ear',0,0,0,5.6,9.8,4.6,coat,.46));
        // 3D oval piggy snout
        ball(0,-2.8,13.6,6.4,4.6,3.8,'#f5a8b0',.34);
        ball(-2.1,-2.6,17.1,1.1,1.6,.6,'#462b25');
        ball(2.1,-2.6,17.1,1.1,1.6,.6,'#462b25');
      }else{
        for(const s of [-1,1]){
          if(cat)group(9.2*s,12,1.1,0,0,-.31*s,1,()=>{
            part('ear',0,0,0,7.3,14.6,5.76,coat,.59);
            part('ear',0,.37,2.48,4.18,9.8,3.62,pink);
          });
          if(dog)group(13*s,2,1.8,.07,0,s*.31,1,()=>{
            ball(0,0,0,4.74,10.27,6.43,accent,.44);
            ball(1*s,-3.05,2.4,3.97,6.63,4.21,accent);
          });
          if(rabbit)group(6.72*s,16.82,-.38,.05,0,-s*.24,1,()=>{
            ball(0,0,0,4.87,13.43,4.6,coat,.46);
            ball(0,.37,2.34,2.48,9.42,2.66,pink);
          });
        }
      }
    });
  });
}
