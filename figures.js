'use strict';

// One sun for the houses, the leaves and the little painted 3D clay figures.
function villageSun(dusk){
  return dusk
    ? {direction:[520,285,205], sun:0xffa362, strength:2.55, sky:0xd6c8ec, bounce:0xf2b392, fill:1.58}
    : {direction:[-350,640,205], sun:0xfff2d8, strength:1.83, sky:0xfff9ed, bounce:0xffdebe, fill:2.05};
}

// Keep the expensive village still when only the villagers move. Models are
// projected at the same world anchors as the map. Each shape is batched across the crowd.
function createFigures(renderer,backdrop,worldView){
  const T=window.THREE, surface=renderer.domElement;
  const scene=new T.Scene(), view=new T.OrthographicCamera(0,1,0,-1,.1,20000);
  // Put the cached village back, including the depth of each roof, branch and fence.
  const paper=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{villageImage:{value:backdrop.texture},villageDepth:{value:backdrop.depthTexture}},
    vertexShader:`varying vec2 point;
      void main(){point=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`varying vec2 point;
      uniform sampler2D villageImage;
      uniform sampler2D villageDepth;
      void main(){
        gl_FragColor=texture2D(villageImage,point);
        #include <colorspace_fragment>
        ${backdrop.depthTexture?'gl_FragDepth=texture2D(villageDepth,point).x;':''}
      }`
  }));
  paper.frustumCulled=false;paper.renderOrder=-10;
  scene.add(paper);
  const key=new T.DirectionalLight(), fill=new T.HemisphereLight();
  scene.add(key,fill);
  const material=new T.MeshLambertMaterial();
  const outline=new T.MeshBasicMaterial({color:'#503329',side:T.BackSide});
  const matrix=new T.Matrix4(), basis=new T.Matrix4(), local=new T.Object3D();
  const dir=new T.Vector3(), up=new T.Vector3(0,1,0), tint=new T.Color();
  const stack=[];
  let level=0, pitch=0, dusk=false, shadowX=0, shadowY=0, slope=0;
  const viewOffset=new T.Vector3();
  const boxGeo=new T.BoxGeometry(2,2,2,4,4,4);
  const positions=boxGeo.attributes.position;
  for(let i=0;i<positions.count;i++){
    const v=new T.Vector3().fromBufferAttribute(positions,i);
    const core=v.clone().clampScalar(-.73,.73);
    v.sub(core).normalize().multiplyScalar(.27).add(core);
    positions.setXYZ(i,v.x*.5,v.y*.5,v.z*.5);
  }
  boxGeo.computeVertexNormals();
  const shapes={
    oval:new T.SphereGeometry(1,14,10), small:new T.SphereGeometry(1,9,6),
    box:boxGeo, tube:new T.CylinderGeometry(1,1,1,12),
    flare:new T.CylinderGeometry(.72,1,1,16),
    ear:new T.ConeGeometry(1,1,10), limb:new T.CylinderGeometry(1,1,1,8)
  };
  const mask=document.createElement('canvas');mask.width=mask.height=96;
  const pen=mask.getContext('2d'), falloff=pen.createRadialGradient(48,48,0,48,48,48);
  for(const [r,a] of [[0,1],[.44,.83],[.72,.46],[1,0]])falloff.addColorStop(r,'rgba(255,255,255,'+a+')');
  pen.fillStyle=falloff;pen.fillRect(0,0,96,96);
  const umbra=new T.MeshBasicMaterial({map:new T.CanvasTexture(mask),transparent:true,opacity:.35,depthWrite:false});
  shapes.shade=new T.PlaneGeometry(2,2);
  const batches=new Map(), faces=[], facePaint=new Map();
  const head=new T.SphereGeometry(1,28,18);
  const vertex=head.attributes.position;
  for(let i=0;i<vertex.count;i++){
    const x=vertex.getX(i),y=vertex.getY(i),z=vertex.getZ(i);
    const cheeks=1-.072*y;
    vertex.setXYZ(i,x*cheeks,y,z);
    head.attributes.uv.setXY(i,z>=-.001?(x+1)/2:0,z>=-.001?(y+1)/2:0);
  }
  head.computeVertexNormals();
  shapes.head=head;
  let faceIndex=0;
  function instance(type,color,ink=false){
    const id=ink?type+'Outline':type;
    let mesh=batches.get(id);
    if(!mesh || mesh.count===mesh.instanceMatrix.count){
      const count=mesh?.count||0;
      const next=new T.InstancedMesh(shapes[type],ink?outline:type==='shade'?umbra:material,
        count?count*2:type==='small'?2048:512);
      next.frustumCulled=false;
      next.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if(mesh){
        next.instanceMatrix.array.set(mesh.instanceMatrix.array);
        if(mesh.instanceColor){
          next.setColorAt(0,tint);next.instanceColor.array.set(mesh.instanceColor.array);
        }
        scene.remove(mesh);mesh.dispose();
      }
      next.count=count;mesh=next;scene.add(mesh);batches.set(id,mesh);
    }
    mesh.setMatrixAt(mesh.count,matrix);
    if(!ink)mesh.setColorAt(mesh.count,tint.set(color));
    mesh.count++;
  }
  function group(x,y,z,rx,ry,rz,size,draw){
    const previous=stack[level++] ??= new T.Matrix4();
    previous.copy(basis);
    local.position.set(x,y,z);local.rotation.set(rx,ry,rz);
    local.scale.setScalar(size);local.updateMatrix();
    basis.multiply(local.matrix);
    draw();
    basis.copy(previous);level--;
  }
  function part(type,x,y,z,w,h,d,color,edge=0){
    local.position.set(x,y,z);local.rotation.set(0,0,0);
    local.scale.set(w,h,d);local.updateMatrix();
    matrix.multiplyMatrices(basis,local.matrix);instance(type,color);
    if(edge){
      local.scale.set(w+edge,h+edge,d+edge);local.updateMatrix();
      matrix.multiplyMatrices(basis,local.matrix);instance(type,color,true);
    }
  }
  function ball(x,y,z,w,h,d,c,e){part(w>5?'oval':'small',x,y,z,w,h,d,c,e);}
  function box(x,y,z,w,h,d,c,e){part('box',x,y,z,w,h,d,c,e);}
  function tube(x,y,z,r,h,c,e){part('tube',x,y,z,r,h,r,c,e);}
  function rod(a,b,r,c){
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=dir.length();
    if(length<.001)return;
    local.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    local.quaternion.setFromUnitVectors(up,dir.normalize());
    local.scale.set(r,length,r);local.updateMatrix();
    matrix.multiplyMatrices(basis,local.matrix);instance('limb',c);
  }
  function ring(x,y,z,r,thickness,c){
    const ratio=Math.round(thickness/r*50)/50,id='ring'+ratio;
    if(!shapes[id])shapes[id]=new T.TorusGeometry(1,ratio,7,22);
    part(id,x,y,z,r,r,r,c);
  }
  function face(a,w,h,d){
    const id=[a.species,a.furColor,a.eyes,a.eyesColor,a.face,a.body,a.chief].join('/');
    let paint=facePaint.get(id);
    if(!paint){
      const map=new T.CanvasTexture(paintFace(a));
      map.colorSpace=T.SRGBColorSpace;
      paint=new T.MeshLambertMaterial({map});
      facePaint.set(id,paint);
    }
    paint.userData.used=true;
    let mesh=faces[faceIndex++];
    if(!mesh){
      mesh=new T.Mesh(head,paint);mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;
      scene.add(mesh);faces.push(mesh);
    }
    mesh.visible=true;mesh.material=paint;
    mesh.matrix.copy(basis).scale(dir.set(w,h,d));mesh.matrixWorldNeedsUpdate=true;
    matrix.copy(basis).scale(dir.set(w+.48,h+.48,d+.48));
    instance('head',null,true);
  }
  const kit={group,part,ball,box,rod,tube,ring,face};
  function start(width,height,angle,tilt,evening){
    faceIndex=0;basis.identity();
    for(const mesh of batches.values())mesh.count=0;
    for(const paint of facePaint.values())paint.userData.used=false;
    view.right=width;view.bottom=-height;
    pitch=.08+.48*tilt;dusk=evening;
    const sun=villageSun(dusk),[x,y,z]=sun.direction;
    const u=x*Math.cos(angle)-z*Math.sin(angle),v=z*Math.cos(angle)+x*Math.sin(angle);
    key.position.set(u,y*Math.cos(pitch)-v*Math.sin(pitch),v*Math.cos(pitch)+y*Math.sin(pitch));
    key.color.set(sun.sun);key.intensity=sun.strength;
    fill.color.set(sun.sky);fill.groundColor.set(sun.bounce);fill.intensity=sun.fill;
    shadowX=-u/y;shadowY=tilt*v/y;
    umbra.opacity=dusk?.36:.28;
  }
  function finish(){
    for(let i=faceIndex;i<faces.length;i++)faces[i].visible=false;
    for(const mesh of batches.values()){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    if(facePaint.size>96)for(const [id,paint] of facePaint){
      if(!paint.userData.used){
        paint.map.dispose();paint.dispose();facePaint.delete(id);
        if(facePaint.size<=72)break;
      }
    }
    view.updateProjectionMatrix();
    renderer.render(scene,view);
  }
  function figure(x,y,s,a,facing,step,ride,traveller=false,bikeColor){
    const truck=ride==='truck', animal=a?.species && a.species!=='human';
    const height=ride?46:animal?33:55;
    if(x< -55*s||x>view.right+55*s||y< -24*s||y> -view.bottom+88*s)return;
    const radius=ride?(truck?30:21):animal?17:14;
    const shadow=dusk?'#493547':'#68472e';
    const groundZ=(y+view.bottom/2)*slope;
    group(x,-y,groundZ+s,0,0,0,s,()=>{
      basis.elements[6]=-s*slope;
      part('shade',0,0,0,radius,radius*.36,1,shadow);
      if(ride){
        for(const side of [-1,1])part('shade',side*(truck?16:13.25),-side*1.6*facing,0,truck?10:6,3.5,1,shadow);
      }else{
        for(const side of [-1,1])part('shade',side*(animal?7:4.5),-.45,0,animal?8:6.5,2.8,1,shadow);
      }
      const dx=shadowX*height*.34,dy=shadowY*height*.34;
      group(dx,dy,0,0,0,Math.atan2(dy,dx),1,()=>{
        part('shade',0,0,0,Math.hypot(dx,dy)+radius,radius*.60,1,shadow);
      });
    });
    const z=groundZ+(traveller?520*camera.zoom:s*7);
    group(x,-y,z,pitch,0,0,s,()=>{
      if(ride){
        group(0,0,0,0,facing>0?-.33:Math.PI+.33,0,1,()=>{
          drawVillageRide(kit,ride,step,bikeColor);
          if(!truck){
            if(animal) group(-2,15.5,0,0,Math.PI/2,0,.64,()=>drawPet(kit,a,step*.6,pitch,facing));
            else group(-3,8,0,0,Math.PI/2,0,.72,()=>drawPerson(kit,a,step,pitch,ride,facing));
          }
        });
      }else if(animal){
        group(0,0,0,0,.98*facing,0,1,()=>drawPet(kit,a,step,pitch,facing));
      }else{
        group(0,0,0,0,.38*facing,0,1,()=>drawPerson(kit,a,step,pitch,null,facing));
      }
    });
  }
  function portrait(c,a,ride,bikeColor){
    const w=c.canvas.width,h=c.canvas.height;
    const truck=ride==='truck', animal=a?.species && a.species!=='human';
    const size=truck
      ? Math.min(w/76,h/56)
      : ride
        ? Math.min(w/68,h/68)
        : Math.min(w/(animal?64:54),h/(animal?(a.species==='rabbit'?69:56):(a?.hair==='丸子頭'?84:74)));
    const r=Math.min(1,surface.width/w,surface.height/h);
    renderer.setViewport(0,0,Math.round(w*r),Math.round(h*r));
    paper.visible=false;slope=0;
    view.position.z=500;view.near=.1;view.far=1000;
    start(w,h,0,.32,false);
    figure(w*.5,h*(truck?.82:.90),size,a,1,0,ride,false,bikeColor);finish();
    c.clearRect(0,0,w,h);
    c.drawImage(surface,0,surface.height-Math.round(h*r),Math.round(w*r),Math.round(h*r),0,0,w,h);
    renderer.setViewport(0,0,surface.width,surface.height);
  }
  function begin(){
    paper.visible=true;
    slope=Math.sqrt(1-projection**2)/projection;
    view.position.z=viewOffset.copy(worldView.position).sub(dir.set(center.x,0,center.y)).length()*camera.zoom;
    view.near=worldView.near*camera.zoom;
    view.far=worldView.far*camera.zoom;
    start(map.clientWidth,map.clientHeight,camera.angle,projection,byId('map').classList.contains('dusk'));
  }
  return {begin,finish,figure,portrait};
}
