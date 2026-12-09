'use strict';

{
const card = document.getElementById('online-card');
const counter = document.getElementById('online-count');
const {url,key} = card.dataset;

if(url && key && location.protocol !== 'file:'){
  connectPresence().catch(() => display(null));
}else{
  card.title = '在線人數尚未連線';
}

function display(count){
  counter.textContent = count === null ? '—' : count + ' 人';
  card.classList.toggle('online-connected', count !== null);
  card.title = count === null ? '在線人數暫時無法取得' : '目前連線到茄苳島的人數';
}

async function connectPresence(){
  const {createClient} = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm');
  const client = createClient(url,key,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
  const visitor = getVisitorKey();
  const channel = client.channel('jiadong-island-online-v1',{config:{presence:{key:visitor}}});
  channel.on('presence',{event:'sync'},() => {
    const state = channel.presenceState();
    display(state[visitor]?.length ? Object.keys(state).length : null);
  }).subscribe(async status => {
    if(status === 'SUBSCRIBED'){
      try {
        if(await channel.track({online:true}) !== 'ok') display(null);
      } catch {
        display(null);
      }
    }else{
      display(null);
    }
  });
}

function getVisitorKey(){
  const name = 'jiadong-island-visitor-v1';
  const id = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  try {
    const existing = localStorage.getItem(name);
    if(existing) return existing;
    localStorage.setItem(name,id);
  } catch {}
  return id;
}
}
