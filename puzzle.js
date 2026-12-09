'use strict';

{
const landmarks = places.slice(0, -1);
const clues = [
  {question:'哪一項服務讓居民有機會在活動中心一起吃飯、聊聊近況？', choices:['廟會遶境','社區共餐','果園採收'], answer:1},
  {question:'杏林宮主祀哪兩位元帥？', choices:['康、趙元帥','李、王元帥','陳、林元帥'], answer:0},
  {question:'大村鄉的投開票所資料，把福林宮記在哪個位置？', choices:['茄苳路二段 138 號','茄苳路二段 153 號','茄苳路二段 241 號對面'], answer:2},
  {question:'劍門生態花果園的景致，和哪種果樹最有關？', choices:['荔枝','柑橘','芒果'], answer:1},
  {question:'在島上的故事裡，夫妻樹的兩株樹是怎麼站著的？', choices:['分立在兩座島上','各在木橋一端','並肩站在一起'], answer:2},
  {question:'想買日常用的雜貨，旅人可以去哪裡看看？', choices:['再發商店','劍門花果園','杏林宮'], answer:0},
  {question:'淑女祠除了供奉觀世音菩薩，還紀念哪一群人？', choices:['商店的老闆與店員','平交道事故中罹難的女學生','開闢果園的居民'], answer:1}
];
const puzzleKey = 'jiadong-memory-puzzle-v1';
const journal = byId('journal');
const board = byId('puzzle-board');
const tray = byId('puzzle-tray');
const feedback = byId('puzzle-feedback');
const clue = byId('memory-clue');
const pieces = new Set();
const placed = new Set();
let selectedPiece;
let illustration;

try {
  const savedPuzzle = JSON.parse(localStorage.getItem(puzzleKey));
  for(const index of savedPuzzle?.pieces ?? []){
    if(Number.isInteger(index) && clues[index]) pieces.add(index);
  }
  for(const index of savedPuzzle?.placed ?? []){
    if(pieces.has(index)) placed.add(index);
  }
} catch {}

function savePuzzle(){
  try {
    localStorage.setItem(puzzleKey, JSON.stringify({pieces:[...pieces], placed:[...placed]}));
  } catch {}
}

hooks.canCelebrate = () => placed.size === clues.length;

function updateJournalButton(){
  byId('journal-open').textContent = '旅人手札 '+pieces.size+'／'+clues.length;
  byId('cannon').hidden = !hooks.canCelebrate();
  byId('cannon').textContent = '前往迎賓慶典';
}
updateJournalButton();

hooks.clue = (place, host) => {
  const index = landmarks.indexOf(place);
  const entry = clues[index];
  host.append(clue);
  const options = byId('clue-options');
  const result = byId('clue-result');
  byId('clue-question').textContent = entry.question;
  options.replaceChildren();
  result.textContent = pieces.has(index) ? '已收錄這裡的拼圖片。' : '';
  if(pieces.has(index)) return;

  entry.choices.forEach((label, choice) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'btn ghost';
    option.textContent = label;
    option.onclick = () => {
      if(choice !== entry.answer){
        result.textContent = '再看看這個景點的介紹，找找線索。';
        return;
      }
      pieces.add(index);
      savePuzzle();
      updateJournalButton();
      result.textContent = pieces.size === clues.length
        ? '七片都找到了！回到地圖，打開旅人手札拼圖。'
        : '找到「'+place.name+'」的拼圖片！';
      result.tabIndex = -1;
      result.focus();
      options.replaceChildren();
    };
    options.append(option);
  });
};

function paintPiece(button, index){
  const columns = index < 3 ? 3 : 4;
  const column = index < 3 ? index : index - 3;
  button.style.backgroundImage = 'url("'+illustration+'")';
  button.style.backgroundSize = (columns * 100)+'% 200%';
  button.style.backgroundPosition = (column * 100 / (columns - 1))+'% '+(index < 3 ? 0 : 100)+'%';
}

function renderPuzzle(){
  board.replaceChildren();
  tray.replaceChildren();
  board.classList.toggle('complete', hooks.canCelebrate());
  byId('puzzle-ending').hidden = !hooks.canCelebrate();
  byId('puzzle-instructions').textContent = hooks.canCelebrate()
    ? '七片地方記憶，拼成一幅完整的迎賓圖。'
    : '先選一片拼圖，再選圖板上的位置。';

  clues.forEach((_, index) => {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'puzzle-slot';
    slot.style.gridColumn = 'span '+(index < 3 ? 4 : 3);
    slot.setAttribute('aria-label', placed.has(index) ? landmarks[index].name+'，已拼上' : '空格 '+(index+1));
    slot.disabled = placed.has(index) || selectedPiece === undefined;
    if(placed.has(index)) paintPiece(slot, index);
    else slot.textContent = index+1;
    slot.onclick = () => {
      if(selectedPiece !== index){
        feedback.textContent = '這片還沒對上，試試另一格。';
        return;
      }
      placed.add(index);
      selectedPiece = undefined;
      savePuzzle();
      updateJournalButton();
      renderPuzzle();
      feedback.textContent = hooks.canCelebrate() ? '完成！回到地圖就能前往迎賓慶典。' : '拼好了 '+placed.size+'／'+clues.length+' 片。';
      (tray.querySelector('button') || feedback).focus();
    };
    board.append(slot);
  });

  for(const index of [4, 1, 6, 0, 5, 2, 3]){
    if(!pieces.has(index) || placed.has(index)) continue;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'puzzle-tile';
    item.setAttribute('aria-label', landmarks[index].name+'拼圖片');
    item.setAttribute('aria-pressed', String(selectedPiece === index));
    item.title = landmarks[index].name;
    paintPiece(item, index);
    item.onclick = () => {
      selectedPiece = index;
      for(const button of tray.children) button.setAttribute('aria-pressed', String(button === item));
      for(const slot of board.children) slot.disabled = !slot.textContent;
      feedback.textContent = '已選擇「'+landmarks[index].name+'」，請選一格。';
      board.querySelector('button:not(:disabled)').focus();
    };
    tray.append(item);
  }
}

byId('journal-open').onclick = () => {
  if(!active() || crossing) return;
  keys.clear();
  if(!illustration){
    const originalCamera = {...camera};
    Object.assign(camera, {angle:-.12,zoom:1});
    drawWorld(0, true);
    illustration = canvas.toDataURL('image/png');
    Object.assign(camera, originalCamera);
  }
  selectedPiece = undefined;
  feedback.textContent = '已找到 '+pieces.size+'／'+clues.length+' 片。';
  renderPuzzle();
  journal.showModal();
};
}
