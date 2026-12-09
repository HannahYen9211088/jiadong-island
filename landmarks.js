'use strict';

const landmarkPreviews = {
  '劍門': ['orchard-gate', '藤蔓、粉紅花朵和木牌裝飾的劍門生態花果園入口', 1536, 1024],
  '杏林宮': ['xinglin-temple', '居民在掛滿紅燈籠的杏林宮廟埕參拜', 1448, 1086],
  '再發商店': ['shop-front', '掛著木招牌與綠色遮雨棚的再發商店門口', 1536, 1024]
};

function landmarkImage(file, alt, width, height){
  return {src:'img/'+file+'.jpg', alt, width, height};
}

const landmarkStories = {
  '茄苳社區活動中心': {
    address: '彰化縣大村鄉茄苳村茄苳路二段 141 巷 31 號，鄰近往劍門的路口。',
    sections: [
      ['村民們的第二個家', '活動中心是居民共餐、聊天和舉辦活動的地方，也是「青春洄游」青年駐村與長輩共學的場域。'],
      ['把作品留在街角', '長輩與青年一起做的彩繪和手工藝，就佈置在活動中心與周邊生活空間，讓平常走過的街角也能看見大家的作品。']
    ]
  },
  '杏林宮': {
    address: '彰化縣大村鄉茄苳村茄苳路二段 153 號。',
    sections: [
      ['頭前厝與後壁厝', '茄苳村舊稱「茄苳林」。清代有來自福建漳州的吳姓先民在此開墾，地方聚落以杏林宮為界，東側稱「頭前厝」，西側稱「後壁厝」。'],
      ['從茅屋到庄頭廟', '地方有咸豐年間搭建茅屋、同治六年（1867 年）改建磚廟的說法，也有資料將建廟記在光緒三年（1877 年）。廟埕至今仍是居民相聚與舉行宗教慶典的地方。'],
      ['康、趙二大元帥', '杏林宮主祀康、趙二大元帥。相傳松柏坑受天宮的玄天上帝派二位元帥到這裡守護地方。']
    ],
    links: [['杏林宮建廟記載', 'https://blog.udn.com/liu580220/5885779']]
  },
  '福林宮': {
    address: '彰化縣大村鄉茄苳村茄苳路二段 241 號。',
    sections: [
      ['土地公與土地婆', '福林宮主祀福德正神，和杏林宮同為地方信仰中心，由地方管理委員會與志工維護。廟旁有小公園與休憩區，居民常來散步納涼。'],
      ['地主捐地拓寬廟埕', '據地方故事，早期福林宮緊鄰馬路，廟地不到 100 坪。改建時，周邊地主感念土地公庇佑而捐地，廟地後來擴大到逾 1,000 坪。'],
      ['六百元發財金', '地方流傳，一位北部建商向土地公借了 600 元發財金，事業有成後捐贈 200 萬元還願。這段故事至今仍為居民津津樂道。']
    ]
  },
  '劍門': {
    address: '彰化縣大村鄉茄苳村茄苳路二段 143 巷 72 號。',
    sections: [
      ['從 1923 年開始的果園', '劍門生態花果園的柑橘種植傳承四代。1960 年代中部柑橘受黃龍病影響，許多果園改種葡萄，這裡仍保留多樣的柑橘品種。'],
      ['果樹底下也有生態', '園區約 1.5 公頃，以草生方式管理果園，保留鳥類、蝴蝶和青蛙的棲地。柳丁、椪柑、帝王柑、砂糖橘、金桔、金棗等十多種果樹都能在這裡找到。'],
      ['採果與食農體驗', '柑橘採果多在 11 月至隔年 2 月。果園也有預約制食農導覽、柳丁加工科學 DIY 和手作金桔果醬，採果與課程以果園當季安排為準。']
    ],
    links: [['農業部食農教育資訊', 'https://fae.moa.gov.tw/theme_data.php?id=335&theme=field']]
  },
  '夫妻樹': {
    illustrations: [['twin-trees-garden', '兩棵茄苳老樹並立在庭園裡，旁邊有涼亭和水池', 1448, 1086]],
    address: '福林宮前庭園，彰化縣大村鄉茄苳村茄苳路二段 241 號。',
    sections: [
      ['從校園到廟前', '兩株並肩而立的百年老茄苳樹，原本長在大村國小。校方規劃興建圖書館時，需要為老樹另找地方。'],
      ['兩棵樹一起搬家', '相傳土地公託夢，說這兩株樹是夫妻，得成雙成對移植。廟方與校方促成兩株老樹一起移到福林宮前。它們挺過多次颱風，也成了呼應「茄苳村」地名的地方地標。']
    ]
  },
  '再發商店': {
    illustrations: [['shop-counter', '柑仔店櫃檯上的算盤與裝在袋子裡的雞蛋', 1199, 1312]],
    address: '彰化縣大村鄉茄苳村茄苳路二段 138 號。',
    sections: [
      ['庄內的柑仔店', '再發商店創立於 1981 年。超商還不普及時，鄉親會來買食品飲料、日常百貨、菸酒和五金雜貨，也會在店裡聊聊近況。'],
      ['熟悉的街口', '商店在杏林宮斜對面不遠處，靠近通往活動中心的 141 巷和劍門的 143 巷。四十多年來，它見證了庄內日常生活的變化。']
    ]
  },
  '淑女祠': {
    address: '彰化縣大村鄉茄苳村茄苳路二段 303 號。',
    sections: [
      ['慈悲寺淑女祠', '這裡也稱十六仙姑廟。1976 年 4 月 21 日，一輛載有師生的客運在大村過溝平交道與火車相撞，41 人罹難，其中有 16 位大村國中女學生。事故也引起社會對平交道安全的重視。'],
      ['留給家屬與地方的追思空間', '事故後地方建祠追思，2003 年改建後更名為慈悲寺。寺內主祀觀世音菩薩，兩側安奉十六位仙姑。清明至 4 月 21 日例祭期間，家屬、校友與信眾會前來追思祈福。'],
      ['參觀前先確認', '提供的參觀資料為週二至週日 09:00–17:00，團體導覽、用餐與部分週末時段需先預約。出發前可致電 04-852-8196 確認。']
    ],
    links: [['慈悲寺淑女祠介紹', 'https://www.17baibai.com.tw/temple/index/689']]
  }
};

function renderLandmarkStory(place, target){
  const story = landmarkStories[place.name];
  target.replaceChildren();
  if(!story){
    target.textContent = place.info;
    return;
  }
  for(const [file, alt, width, height] of story.illustrations ?? []){
    const frame = document.createElement('figure');
    frame.className = 'story-art';
    const illustration = document.createElement('img');
    Object.assign(illustration, landmarkImage(file, alt, width, height), {loading:'lazy'});
    frame.append(illustration);
    target.append(frame);
  }
  const address = document.createElement('p');
  address.className = 'landmark-address';
  address.textContent = story.address;
  target.append(address);
  for(const [heading, text] of story.sections){
    const title = document.createElement('h3');
    title.textContent = heading;
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    target.append(title, paragraph);
  }
  for(const [label, href] of story.links ?? []){
    const link = document.createElement('a');
    Object.assign(link, {textContent:label, href, target:'_blank', rel:'noopener'});
    target.append(link);
  }
}
