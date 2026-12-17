'use strict';

// 以秒數計算彈道，低幀率時也能跟上炮聲與齊放的節奏。
function createCannonFireworks(canvas, scene){
  const viewport = canvas.parentElement;
  let ctx;
  const box = scene.parentElement;
  const tau = Math.PI * 2;
  const gold = '#ffb13b', rose = '#ff437c', mint = '#22efcf';
  const violet = '#b084ff', blue = '#42adff', lemon = '#ffea87';
  // 發射時間、炮口、爆點（畫面比例）、半徑、外圈、內圈、造型
  const score = [
    [0,    1, .34, .24, .205, rose, gold, 'peony'],
    [.24,  2, .69, .28, .186, mint, blue, 'ring'],
    [.87,  0, .19, .39, .148, blue, lemon, 'peony'],
    [1.04, 2, .81, .40, .157, violet, rose, 'peony'],
    [1.37, 1, .49, .19, .180, gold, rose, 'ring'],
    [2.02, 0, .26, .31, .205, mint, gold, 'peony'],
    [2.15, 2, .74, .29, .208, rose, lemon, 'peony'],
    [2.39, 1, .50, .32, .298, gold, violet, 'willow']
  ];
  const flight = .57, duration = 5.35;
  const mouths = [[.29,.28],[.54,.22],[.76,.275]];
  const clamp = v => Math.max(0, Math.min(1,v));
  const glows = new Map();
  const sky = document.createElement('canvas');
  let frame, width, height, scale, villageY, simpleSky;
  let lightweight, sparse;
  let soundtrack;

  function stopSound(){
    if(!soundtrack) return;
    soundtrack.stop();
    soundtrack.disconnect();
    soundtrack = null;
  }

  // 聲音和畫面共用發射表，每一發都在 start + flight 秒炸開。
  // 把整場混成單一立體聲音軌，避免畫面掉幀時多發音效擠在同一幀。
  function playSound(audio, shells){
    if(!audio || document.hidden) return;
    const rate = 24000;
    const buffer = audio.createBuffer(2, Math.ceil(duration*rate), rate);
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    const noise = () => Math.random()*2-1;
    for(const {start,x,r,willow} of shells){
      const launchAt = Math.round(start*rate);
      const burstAt = Math.round((start+flight)*rate);
      const gainL = Math.sqrt(1-x), gainR = Math.sqrt(x);
      const strength = .65+r*1.6;
      let phase = 0, rumble = 0;
      // 升空時氣流聲漸強，哨音隨高度上揚。
      for(let i=launchAt;i<burstAt;i++){
        const u = (i-launchAt)/(burstAt-launchAt);
        phase += tau*(480+280*x+680*u*u+12*Math.sin(36*u))/rate;
        const sample = (.042*Math.sin(phase)+.032*noise())*Math.sin(Math.PI*u);
        left[i] += sample*gainL;
        right[i] += sample*gainR;
      }
      // 短促的爆裂聲後留下低沉的尾響，大朵煙火音高較低。
      phase = 0;
      for(let j=0;j<rate*.85;j++){
        const t = j/rate, n = noise();
        rumble += .075*(n-rumble);
        phase += tau*(54+112*Math.exp(-23*t))/strength/rate;
        const sample = strength*(.46*n*Math.exp(-52*t)
          + .30*Math.sin(phase)*Math.exp(-14*t) + .56*rumble*Math.exp(-6*t));
        left[burstAt+j] += sample*gainL;
        right[burstAt+j] += sample*gainR;
      }
      // 金色垂柳散落得較久，碎響跟著火星往兩側散開。
      const count = willow ? 74 : 12;
      for(let k=0;k<count;k++){
        const u = (k+Math.random())/count;
        const at = burstAt+Math.round((.12+u*(willow ? 1.68 : .78))*rate);
        const pan = clamp(x+noise()*r);
        const volume = (.09+.16*Math.random())*(1-.7*u);
        for(let j=0;j<rate*.04;j++){
          const sample = volume*noise()*Math.exp(-135*j/rate);
          left[at+j] += sample*(1-pan);
          right[at+j] += sample*pan;
        }
      }
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.start();
    soundtrack = source;
  }

  // 一般模式共用預繪光暈。記憶體不足時只用主畫布畫亮點。
  function glow(x,y,r,color,opacity){
    if(opacity <= 0 || r <= 0) return;
    ctx.globalAlpha = clamp(opacity);
    if(lightweight){
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x,y,Math.min(3,r*.32),0,tau);
      ctx.fill();
      return;
    }
    if(!glows.has(color)){
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 64;
      const g = sprite.getContext('2d');
      if(!g) throw Error('無法建立煙火光暈');
      const light = g.createRadialGradient(32,32,0,32,32,32);
      light.addColorStop(0,'#fffde7');
      light.addColorStop(.13,color);
      light.addColorStop(.36,color+'55');
      light.addColorStop(1,color+'00');
      g.fillStyle = light;
      g.fillRect(0,0,64,64);
      glows.set(color,sprite);
    }
    ctx.drawImage(glows.get(color),x-r,y-r,2*r,2*r);
  }

  function resize(w,h){
    width = w;
    height = h;
    scale = Math.min(width,height);
    const dpr = Math.min(devicePixelRatio || 1, 2, 1920/Math.max(width,height)) * (lightweight ? .5 : 1);
    // 先釋放舊的直向畫面，避免轉向途中短暫配置兩張長邊大小的正方形畫布。
    sky.width = canvas.width = 0;
    canvas.height = Math.round(height*dpr);
    canvas.width = Math.round(width*dpr);
    ctx = canvas.getContext('2d');
    if(!ctx || ctx.isContextLost?.()) throw Error('無法建立煙火畫布');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.lineCap = 'round';
    // 在直向手機上把村落抬高，留出下方點火紀錄和按鈕的位置。
    const recordTop = box.querySelector('.cannon-record').getBoundingClientRect().top;
    const skyHeight = Math.min(height,Math.max(height*.78,recordTop/.84));
    villageY = skyHeight*.72;
    if(lightweight){
      simpleSky = ctx.createLinearGradient(0,0,0,skyHeight);
      for(const [stop,color] of [[0,'#060927'],[.45,'#172559'],[.68,'#62467e'],[.75,'#0b1530']]){
        simpleSky.addColorStop(stop,color);
      }
      return;
    }
    // 遠山與聚落只在開始或轉動螢幕時重畫。
    sky.height = canvas.height;
    sky.width = canvas.width;
    const bg = sky.getContext('2d');
    if(!bg || bg.isContextLost?.()) throw Error('無法建立煙火背景');
    bg.scale(dpr,dpr);
    const gradient = bg.createLinearGradient(0,0,0,skyHeight);
    for(const [stop,color] of [[0,'#060927'],[.39,'#172559'],[.63,'#62467e'],[.76,'#ea8e79'],[1,'#1c2642']]){
      gradient.addColorStop(stop,color);
    }
    bg.fillStyle = gradient;
    bg.fillRect(0,0,width,height);
    for(let i=0;i<180;i++){
      bg.fillStyle = i%4 ? '#e3f4ff75' : '#fff3cd';
      bg.beginPath();
      bg.arc(Math.random()*width,Math.random()*skyHeight*.66,.3+Math.random()*.8,0,tau);
      bg.fill();
    }
    for(const [level,color] of [[.665,'#423763'],[.713,'#222749'],[.78,'#0b1530']]){
      bg.fillStyle = color;
      bg.beginPath();
      bg.moveTo(0,height);
      for(let i=0;i<=160;i++){
        const y = level + .031*Math.sin(i*.077+level*38) + .01*Math.sin(i*.26+level*72);
        bg.lineTo(width*i/160, skyHeight*y);
      }
      bg.lineTo(width,height);
      bg.fill();
      if(level === .713){
        for(let i=0;i<48;i++){
          const x = Math.random()*width, y = skyHeight*(.735+Math.random()*.044);
          const size = 4+Math.random()*9;
          bg.fillStyle = '#151d3b';
          bg.fillRect(x-size,y-size,2*size,height-y+size);
          bg.beginPath();
          bg.moveTo(x-size*1.3,y-size);
          bg.lineTo(x,y-size*1.8);
          bg.lineTo(x+size*1.3,y-size);
          bg.fill();
          bg.fillStyle = '#ffd284';
          bg.fillRect(x-size*.55,y-size*.65,2.5,3);
          bg.fillRect(x+size*.2,y-size*.65,2,3);
        }
      }
    }
  }

  function makeShell([start,mouth,x,y,r,outer,inner,shape]){
    const ring = shape === 'ring', willow = shape === 'willow';
    const count = willow ? 164 : 108;
    const rim = Math.floor(count*.65);
    const sparks = Array.from({length:count},(_,i)=>{
      const core = i >= rim;
      const turn = core ? (i-rim)/(count-rim) : i/rim;
      const angle = tau*turn + (ring ? 0 : Math.random()*.045);
      const speed = core ? .24+Math.random()*.34 : ring ? 1 : .62+Math.random()*.4;
      return {
        dx: Math.cos(angle)*speed, dy: Math.sin(angle)*speed,
        color: core ? inner : i%6 === 0 && !ring ? lemon : outer,
        life: (willow ? 1.88 : 1.30)*(.73+Math.random()*.27),
        phase: Math.random()*tau, size: .7+Math.random()*.7
      };
    });
    return {start,mouth,x,y,r,outer,sparks,willow};
  }

  function launch(shell,t,rect){
    const [mx,my] = mouths[shell.mouth];
    // 開場從插圖炮口飛出，夜幕降下後改從村落升空。
    const x0 = rect.left + mx*rect.width;
    const y0 = shell.start < .46 ? rect.top + my*rect.height : villageY;
    const x1 = shell.x*width, y1 = shell.y*height;
    const u = t/flight;
    glow(x0,y0,scale*.115,gold,1-u*3);
    for(let i=0;i<23;i++){
      const p = u-i*.021;
      if(p<0 || p>1) continue;
      const fade = 1-i/23;
      const x = x0+(x1-x0)*p;
      const y = y0+(y1-y0)*p - scale*.34*p*(1-p);
      glow(x,y,i===0 ? 13 : 5*fade+1,gold,fade);
      if(i%2) glow(x+Math.sin(i*35)*i*.35,y+i*.46,2.5,lemon,fade);
    }
  }

  function burst(shell,age,gentle){
    // 柔和模式讓每一朵煙火原地淡入淡出，保留八發的配色和音效節奏。
    const lifetime = shell.willow ? 1.85 : 1.3;
    const opacity = gentle ? clamp(age/.3)*clamp((lifetime-age)/.65) : 1;
    if(opacity<=0) return;
    const t = gentle ? .44 : age;
    const x = shell.x*width, y = shell.y*height;
    const radius = shell.r*Math.min(width*1.22,height);
    const fall = radius*(shell.willow ? .32 : .25);
    const gravity = fall*t*t;
    const spread = radius*(1-Math.exp(-3.4*t));
    glow(x,y,radius*1.55,shell.outer,opacity*.32*Math.exp(-2*t));
    glow(x,y,radius*.48,lemon,1-4*t);
    const step = sparse ? 2 : 1;
    for(let i=0;i<shell.sparks.length;i+=step){
      const s = shell.sparks[i];
      if(t>=s.life) continue;
      const fade = opacity*clamp((s.life-t)*2.45);
      const twinkle = .76+.24*Math.cos(s.phase+21*t);
      const px = x+s.dx*spread, py = y+s.dy*spread+gravity;
      const tail = Math.max(0,t-(shell.willow ? .46 : .27)*s.size);
      const trail = radius*(1-Math.exp(-3.4*tail));
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size*Math.max(.9,scale/680);
      ctx.globalAlpha = .85*fade*twinkle;
      ctx.beginPath();
      ctx.moveTo(x+s.dx*trail,y+s.dy*trail+fall*tail*tail);
      ctx.quadraticCurveTo(px,y+s.dy*spread+fall*tail*tail,px,py);
      ctx.stroke();
      glow(px,py,s.size*Math.max(5,scale*.011),s.color,fade*twinkle);
      if(!sparse && t>.23 && s.phase<3.8){
        const dust = trail*.78 + spread*.22;
        glow(x+s.dx*dust,y+s.dy*dust+fall*tail*tail+6*s.size,4,lemon,fade*(1.4-twinkle));
      }
    }
  }

  function stop(){
    cancelAnimationFrame(frame);
    stopSound();
    box.classList.remove('showing-fireworks');
    canvas.hidden = true;
    canvas.width = canvas.height = 0;
    sky.width = sky.height = 0;
    simpleSky = null;
    width = height = 0;
  }

  // 轉向時沿用上一次的有效尺寸。配置或繪製失敗時，從同一秒改用單張小畫布。
  function updateCanvas(render,t){
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if(!(w && h) && !(width && height)) return false;
    try{
      if(w && h && (w!==width || h!==height)) resize(w,h);
      else if(ctx.isContextLost?.()) throw Error('煙火畫布已中斷');
      render?.(t);
      return true;
    }catch(error){
      if(!lightweight){
        lightweight = sparse = true;
        glows.clear();
        try{
          resize(width,height);
          render?.(t);
          return true;
        }catch(retryError){
          error = retryError;
        }
      }
      console.warn('煙火畫面無法使用',error);
      return false;
    }
  }

  function prepare(){
    lightweight = sparse = false;
    if(updateCanvas()) return true;
    stop();
    return false;
  }

  function play(audio,mode,done){
    const gentle = mode==='gentle';
    canvas.hidden = false;
    const shells = score.map(makeShell);
    try { playSound(audio,shells); } catch(error){ console.warn('煙火音效無法播放',error); }
    const start = performance.now();
    let last = start, slowFrames = 0;
    function render(t){
      const rect = scene.getBoundingClientRect();
      const dusk = clamp(t/.46);
      box.classList.toggle('showing-fireworks', t<duration-.24);
      canvas.style.opacity = clamp((duration-t)/.55);
      ctx.clearRect(0,0,width,height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = dusk;
      if(lightweight){
        ctx.fillStyle = simpleSky;
        ctx.fillRect(0,0,width,height);
      }else ctx.drawImage(sky,0,0,width,height);
      ctx.globalCompositeOperation = 'lighter';
      for(const shell of shells){
        const age = t-shell.start;
        if(age<0) continue;
        if(!gentle && age<flight*1.5) launch(shell,age,rect);
        if(age>=flight && age<flight+1.9) burst(shell,age-flight,gentle);
      }
    }
    function draw(now){
      const t = Math.max(0,(now-start)/1000);
      // 連續掉幀才減少每朵的火星，八發的數量和音效時間維持不變。
      slowFrames = now-last>50 ? slowFrames+1 : 0;
      if(slowFrames>=4) sparse = true;
      last = now;
      if(t<duration && updateCanvas(render,t)){
        frame = requestAnimationFrame(draw);
        return;
      }
      stop();
      done(t>=duration);
    }
    draw(start);
  }
  return {prepare,play,stop,stopSound};
}
