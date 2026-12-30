/**
 * CoinTime v4.2《星穹覺醒錄》Season 1 原創收藏引擎
 * 包含：
 * 1. 6 大原創核心主角 × 4 階稀有度（N / R / SR / SSR）＝ 24 張完整規格＋6 張書桌陪讀規格（圖片解耦，放圖即上線）
 * 2. 雙軌金幣存摺淨值總帳公式（每日存摺上限 14 枚、防開關洗幣欠幣抵扣、未來鎖定、3 天補登護欄、專注計時認證加碼、硬核自律模式）
 * 3. 盲盒召喚（15 枚／10 抽 SR 保底／25 抽 SSR 保底／重複升星退 6 枚）＋ 直購商店
 * 4. 三段式彈性重置（僅重置今日／僅重置收藏館／清空試玩紀錄且保護加密樹洞）
 * 5. 全稀有度解鎖皆可用：iPhone 鎖屏桌布（9:19.5）＆ 300 DPI 實體閃卡／7-11 ibon 4×6 兩張合印 Canvas 匯出
 * 6. 3D 全息傾斜閃卡互動 ＋ 60fps Canvas 角色粒子特效（含 SSR 常駐動態呼吸光流）
 */

import { formatDateKey, daysBetween } from './data.js';

export const PASSBOOK_DAILY_CAP = 14;
export const SPORT_DAILY_PASSBOOK_CAP = 4;
export const BLIND_BOX_COST = 15;
export const DUPLICATE_REFUND = 6;
export const PITY_SR_LIMIT = 10;
export const PITY_SSR_LIMIT = 25;
export const BACKDATE_MAX_DAYS = 3;

export const RARITY_META = {
  N: {
    id: 'N',
    label: 'N 日常便裝',
    short: 'N',
    icon: '⚪',
    directCost: 15,
    weight: 45,
    borderColor: '#94A3B8',
    glowColor: 'rgba(148, 163, 184, 0.32)',
    badgeBg: 'linear-gradient(135deg, #475569, #94A3B8)'
  },
  R: {
    id: 'R',
    label: 'R 戰術特務',
    short: 'R',
    icon: '🔵',
    directCost: 30,
    weight: 32,
    borderColor: '#38BDF8',
    glowColor: 'rgba(56, 189, 248, 0.42)',
    badgeBg: 'linear-gradient(135deg, #0284C7, #38BDF8)'
  },
  SR: {
    id: 'SR',
    label: 'SR 覺醒領域',
    short: 'SR',
    icon: '🟣',
    directCost: 60,
    weight: 18,
    borderColor: '#A855F7',
    glowColor: 'rgba(168, 85, 247, 0.55)',
    badgeBg: 'linear-gradient(135deg, #7E22CE, #C084FC)'
  },
  SSR: {
    id: 'SSR',
    label: 'SSR 神話覺醒',
    short: 'SSR',
    icon: '🌟',
    directCost: 140,
    weight: 5,
    borderColor: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.68)',
    badgeBg: 'linear-gradient(135deg, #D97706, #FDE047)'
  }
};

export const SEASON1_HEROES = [
  {
    id: 'kuro',
    no: '01',
    name: '夜影 KURO',
    title: '暗影忍劍系・酷帥少年',
    icon: '⚔️',
    accent: '#A855F7',
    accent2: '#22D3EE',
    bgGrad: 'linear-gradient(145deg, #121024 0%, #1F1638 55%, #0D1E2D 100%)',
    studyImg: './assets/cards/study_01.webp',
    studyReady: true,
    studyDesc: '戴著耳機在暗藍檯燈前低頭專心解數學',
    clapQuote: '漂亮！這波專注直接影（贏）麻了！'
  },
  {
    id: 'nova',
    no: '02',
    name: '星璃 NOVA',
    title: '韓團賽博・高冷精緻女神',
    icon: '❄️',
    accent: '#38BDF8',
    accent2: '#E879F9',
    bgGrad: 'linear-gradient(145deg, #101A2C 0%, #1C2744 55%, #2B1A3B 100%)',
    studyImg: './assets/cards/study_02.webp',
    studyReady: true,
    studyDesc: '銀髮隨性綁起，在星光桌燈前寫精美筆記',
    clapQuote: '太神啦，這節奏根本璃（離）譜厲害！'
  },
  {
    id: 'akane',
    no: '03',
    name: '緋月 AKANE',
    title: '赤月靈界・高冷和風女劍豪',
    icon: '🦊',
    accent: '#F43F5E',
    accent2: '#FDBA74',
    bgGrad: 'linear-gradient(145deg, #1F1116 0%, #341620 55%, #1A1418 100%)',
    studyImg: './assets/cards/study_03.webp',
    studyReady: true,
    studyDesc: '端正坐姿在和風木桌前翻閱課本配熱麥茶',
    clapQuote: '心無旁鶩，這回合進度直接起緋（飛）！'
  },
  {
    id: 'soga',
    no: '04',
    name: '蒼牙 SOGA',
    title: '和風靈獸・精雕神獸進化',
    icon: '🐺',
    accent: '#60A5FA',
    accent2: '#F59E0B',
    bgGrad: 'linear-gradient(145deg, #121B2B 0%, #1C2B42 55%, #272118 100%)',
    studyImg: './assets/cards/study_04.webp',
    studyReady: true,
    studyDesc: '帥氣柴犬趴在書桌邊、嘴裡咬著鉛筆盯練習卷',
    clapQuote: '汪！給你拍拍手，全場最柴（才）華就是你！'
  },
  {
    id: 'zero',
    no: '05',
    name: '零號 ZERO',
    title: '星際原力・1/100 合金機甲',
    icon: '🤖',
    accent: '#3B82F6',
    accent2: '#EC4899',
    bgGrad: 'linear-gradient(145deg, #0D1628 0%, #172544 55%, #2D1533 100%)',
    studyImg: './assets/cards/study_05.webp',
    studyReady: false,
    studyDesc: '桌上精雕機甲投射柔和藍色倒數全息光幕陪讀',
    clapQuote: '任務完美達標，粗心失誤率歸零！'
  },
  {
    id: 'capycroc',
    no: '06',
    name: '豚霸＆鱷王',
    title: '1/7 寫實沙雕雙霸・水豚×鎧甲鱷魚',
    icon: '🍊',
    accent: '#F59E0B',
    accent2: '#10B981',
    bgGrad: 'linear-gradient(145deg, #1F1912 0%, #2C2214 55%, #12261F 100%)',
    studyImg: './assets/cards/study_06.webp',
    studyReady: false,
    studyDesc: '水豚頭頂橘子看課本，小鱷魚戴眼鏡翻講義',
    clapQuote: '啪啪啪！穩穩寫完，大橘（吉）大利！'
  }
];

export const SEASON1_CARDS = [
  // 01. 夜影 KURO
  {
    id: 's1_01_n',
    heroId: 'kuro',
    rarity: 'N',
    name: '街頭連帽・夜影',
    styleLabel: '1/7 精品手辦',
    quote: '「別吵，這題三分鐘就能夜（業）績達標。」',
    fxType: 'spark',
    fxColors: ['#C084FC', '#E2E8F0'],
    image: './assets/cards/s1_01_n.webp',
    ready: false
  },
  {
    id: 's1_01_r',
    heroId: 'kuro',
    rarity: 'R',
    name: '雙匕特務・夜影',
    styleLabel: '1/7 精品手辦',
    quote: '「這題太難？沒關係，暗影（按硬）給它解下去。」',
    fxType: 'slash',
    fxColors: ['#38BDF8', '#A855F7'],
    image: './assets/cards/s1_01_r.webp',
    ready: false
  },
  {
    id: 's1_01_sr',
    heroId: 'kuro',
    rarity: 'SR',
    name: '暗影雙刃・夜影',
    styleLabel: '1/7 豪華雕像',
    quote: '「別再滑手機，專心一輪就能影（贏）過昨天的自己。」',
    fxType: 'slash',
    fxColors: ['#A855F7', '#22D3EE', '#F0ABFC'],
    image: './assets/cards/s1_01_sr.webp',
    ready: false
  },
  {
    id: 's1_01_ssr',
    heroId: 'kuro',
    rarity: 'SSR',
    name: '星影君王・霓虹光劍',
    styleLabel: 'AAA 電影大立繪',
    quote: '「雜訊歸零——今夜你就是全場最穩的大影（贏）家。」',
    fxType: 'lightning',
    fxColors: ['#22D3EE', '#A855F7', '#FDE047'],
    image: './assets/cards/s1_01_ssr.webp',
    ready: true
  },

  // 02. 星璃 NOVA
  {
    id: 's1_02_n',
    heroId: 'nova',
    rarity: 'N',
    name: '練舞室・星璃',
    styleLabel: '1/7 精品手辦',
    quote: '「寫完這一輪，心情就會超星（興）奮喔。」',
    fxType: 'spark',
    fxColors: ['#BAE6FD', '#F8FAFC'],
    image: './assets/cards/s1_02_n.webp',
    ready: false
  },
  {
    id: 's1_02_r',
    heroId: 'nova',
    rarity: 'R',
    name: '暗夜街拍・星璃',
    styleLabel: '1/7 精品手辦',
    quote: '「別怕公式背不起來，多練一次就有星（新）希望。」',
    fxType: 'aurora',
    fxColors: ['#38BDF8', '#C084FC'],
    image: './assets/cards/s1_02_r.webp',
    ready: false
  },
  {
    id: 's1_02_sr',
    heroId: 'nova',
    rarity: 'SR',
    name: '極光舞台女王・星璃',
    styleLabel: '1/7 豪華手辦',
    quote: '「一出手就是璃（離）譜表現，按自己的步調穩穩閃耀！」',
    fxType: 'aurora',
    fxColors: ['#7DD3FC', '#E879F9', '#FFFFFF'],
    image: './assets/cards/s1_02_sr.webp',
    ready: true
  },
  {
    id: 's1_02_ssr',
    heroId: 'nova',
    rarity: 'SSR',
    name: '星穹巡演・極光女神',
    styleLabel: 'AAA 電影大立繪',
    quote: '「全場安靜！把這 30 分鐘唱成最閃亮的星（新）紀錄！」',
    fxType: 'aurora',
    fxColors: ['#38BDF8', '#F472B6', '#FDE047'],
    image: './assets/cards/s1_02_ssr.webp',
    ready: true
  },

  // 03. 緋月 AKANE
  {
    id: 's1_03_n',
    heroId: 'akane',
    rarity: 'N',
    name: '劍道部・緋月',
    styleLabel: '1/7 精品手辦',
    quote: '「現在偷懶，關鍵時刻可就要緋（灰）頭土臉囉。」',
    fxType: 'petal',
    fxColors: ['#FDA4AF', '#FECDD3'],
    image: './assets/cards/s1_03_n.webp',
    ready: false
  },
  {
    id: 's1_03_r',
    heroId: 'akane',
    rarity: 'R',
    name: '居合羽織・緋月',
    styleLabel: '1/7 精品手辦',
    quote: '「卡關別逃，看我一劍幫你月（越）練越俐落！」',
    fxType: 'slash',
    fxColors: ['#FB7185', '#FDE047'],
    image: './assets/cards/s1_03_r.webp',
    ready: false
  },
  {
    id: 's1_03_sr',
    heroId: 'akane',
    rarity: 'SR',
    name: '骨狐緋焰・緋月',
    styleLabel: '1/7 豪華雕像',
    quote: '「一刀斬斷拖延症，進度直接起緋（飛）！」',
    fxType: 'petal',
    fxColors: ['#F43F5E', '#FB923C', '#FEF08A'],
    image: './assets/cards/s1_03_sr.webp',
    ready: true
  },
  {
    id: 's1_03_ssr',
    heroId: 'akane',
    rarity: 'SSR',
    name: '月蝕劍聖・紅蓮天舞',
    styleLabel: 'AAA 電影大立繪',
    quote: '「赤月升空，所有卡關的難題一劍緋（灰）飛煙滅！」',
    fxType: 'petal',
    fxColors: ['#E11D48', '#F59E0B', '#FDE047'],
    image: './assets/cards/s1_03_ssr.webp',
    ready: false
  },

  // 04. 蒼牙 SOGA
  {
    id: 's1_04_n',
    heroId: 'soga',
    rarity: 'N',
    name: '秘笈武士柴・蒼牙',
    styleLabel: '精雕寫實雕像',
    quote: '「這題我也汪（忘）記怎麼算…快翻課本一起找！」',
    fxType: 'spark',
    fxColors: ['#FBBF24', '#93C5FD'],
    image: './assets/cards/s1_04_n.webp',
    ready: false
  },
  {
    id: 's1_04_r',
    heroId: 'soga',
    rarity: 'R',
    name: '黑銀甲冑浪人・蒼牙',
    styleLabel: '精雕寫實雕像',
    quote: '「別當鹹魚，今天跟我一起狗（Go）起來！」',
    fxType: 'aurora',
    fxColors: ['#60A5FA', '#F59E0B', '#E2E8F0'],
    image: './assets/cards/s1_04_r.webp',
    ready: true
  },
  {
    id: 's1_04_sr',
    heroId: 'soga',
    rarity: 'SR',
    name: '霜銀月狼・蒼牙',
    styleLabel: '1/7 威武神獸雕像',
    quote: '「寫完這回合，你就是全場最柴（才）華洋溢的！」',
    fxType: 'slash',
    fxColors: ['#93C5FD', '#E0F2FE', '#FBBF24'],
    image: './assets/cards/s1_04_sr.webp',
    ready: false
  },
  {
    id: 's1_04_ssr',
    heroId: 'soga',
    rarity: 'SSR',
    name: '星夜九尾・蒼穹靈尊',
    styleLabel: 'AAA 電影大立繪',
    quote: '「九尾全開，這波專注運勢旺（汪）到誰都擋不住！」',
    fxType: 'lightning',
    fxColors: ['#38BDF8', '#FDE047', '#C084FC'],
    image: './assets/cards/s1_04_ssr.webp',
    ready: true
  },

  // 05. 零號 ZERO
  {
    id: 's1_05_n',
    heroId: 'zero',
    rarity: 'N',
    name: '輕裝偵察型・零號',
    styleLabel: '1/100 合金機甲',
    quote: '「系統開機：再專心 10 分鐘，粗心錯題全部歸零！」',
    fxType: 'spark',
    fxColors: ['#60A5FA', '#E2E8F0'],
    image: './assets/cards/s1_05_n.webp',
    ready: false
  },
  {
    id: 's1_05_r',
    heroId: 'zero',
    rarity: 'R',
    name: '重裝軌砲型・零號',
    styleLabel: '1/100 合金機甲',
    quote: '「彈道鎖定完畢，今天表現絕對是全場最甲（佳）！」',
    fxType: 'slash',
    fxColors: ['#3B82F6', '#38BDF8'],
    image: './assets/cards/s1_05_r.webp',
    ready: false
  },
  {
    id: 's1_05_sr',
    heroId: 'zero',
    rarity: 'SR',
    name: '天穹仲裁型・零號',
    styleLabel: '1/100 豪華合金機甲',
    quote: '「啟動超頻模式，管它關卡多硬，照樣不會機（GG）！」',
    fxType: 'lightning',
    fxColors: ['#3B82F6', '#EC4899', '#A855F7'],
    image: './assets/cards/s1_05_sr.webp',
    ready: true
  },
  {
    id: 's1_05_ssr',
    heroId: 'zero',
    rarity: 'SSR',
    name: '星穹神機・半人馬覺醒',
    styleLabel: 'AAA 電影大立繪',
    quote: '「極限解除！管它壓軸題多硬，今天照樣零失誤通關！」',
    fxType: 'lightning',
    fxColors: ['#60A5FA', '#F472B6', '#FDE047'],
    image: './assets/cards/s1_05_ssr.webp',
    ready: true
  },

  // 06. 豚霸＆鱷王 CAPY & CROC
  {
    id: 's1_06_n',
    heroId: 'capycroc',
    rarity: 'N',
    name: '佛系泡湯組・豚霸＆鱷王',
    styleLabel: '1/7 寫實雕像',
    quote: '「急什麼？先深呼吸，反正我豚（純）粹來陪你念書的。」',
    fxType: 'spark',
    fxColors: ['#FBBF24', '#34D399'],
    image: './assets/cards/s1_06_n.webp',
    ready: false
  },
  {
    id: 's1_06_r',
    heroId: 'capycroc',
    rarity: 'R',
    name: '墨鏡黑衣特務・豚霸＆鱷王',
    styleLabel: '1/7 寫實雕像',
    quote: '「鱷王：『寫完這回我就讓你鱷（餓）了去吃宵夜！』」',
    fxType: 'spark',
    fxColors: ['#FDE047', '#10B981'],
    image: './assets/cards/s1_06_r.webp',
    ready: false
  },
  {
    id: 's1_06_sr',
    heroId: 'capycroc',
    rarity: 'SR',
    name: '鱷甲超人・水豚御駕',
    styleLabel: '1/7 博物館級雕像',
    quote: '「別怕難關，遇強則鱷（惡），直接把盲點咬碎！」',
    fxType: 'shockwave',
    fxColors: ['#F59E0B', '#EF4444', '#FDE047'],
    image: './assets/cards/s1_06_sr.webp',
    ready: true
  },
  {
    id: 's1_06_ssr',
    heroId: 'capycroc',
    rarity: 'SSR',
    name: '星穹雙霸・一爪彈流星',
    styleLabel: 'AAA 電影大立繪',
    quote: '「遇事別焦慮，頭頂橘子顧好，就能大橘（吉）大利！」',
    fxType: 'shockwave',
    fxColors: ['#F59E0B', '#10B981', '#FDE047'],
    image: './assets/cards/s1_06_ssr.webp',
    ready: true
  }
];

export function createDefaultCollection() {
  return {
    owned: {},
    equippedCardId: null,
    pullCount: 0,
    pitySr: 0,
    pitySsr: 0,
    spentCoins: 0,
    refundCoins: 0,
    ledger: []
  };
}

export function ensureCollection(state) {
  if (!state.collection || typeof state.collection !== 'object') {
    state.collection = createDefaultCollection();
  }
  if (!state.collection.owned || typeof state.collection.owned !== 'object') {
    state.collection.owned = {};
  }
  if (!Array.isArray(state.collection.ledger)) {
    state.collection.ledger = [];
  }
  return state.collection;
}

export function getHeroById(heroId) {
  return SEASON1_HEROES.find((h) => h.id === heroId) || SEASON1_HEROES[0];
}

export function getCardById(cardId) {
  return SEASON1_CARDS.find((c) => c.id === cardId) || null;
}

export function getDirectCost(card) {
  return RARITY_META[card?.rarity]?.directCost || 15;
}

export function getEquippedCompanion(state) {
  const col = ensureCollection(state);
  if (!col.equippedCardId) return null;
  const card = getCardById(col.equippedCardId);
  if (!card || !col.owned[card.id]) return null;
  const hero = getHeroById(card.heroId);
  return { card, hero, owned: col.owned[card.id] };
}

/**
 * v4.3 寶可夢《胡地 ex》級 TCG 收藏閃卡規格產生器（全通用成長／專注招式，不限年級與考試類型）
 */
const HERO_TCG_MOVES = {
  kuro: {
    elem: '⚔️',
    m1: { name: '暗影鎖定', desc: '雜訊歸零，一秒進入 15 分鐘無阻力專注領域。' },
    m2: { name: '影（贏）家斬擊', desc: '不跟別人比，今天穩穩贏過昨天的自己。' }
  },
  nova: {
    elem: '❄️',
    m1: { name: '極光節奏', desc: '開啟專屬舞台氛圍，讓煩躁與分心自動靜音。' },
    m2: { name: '璃（離）譜表現', desc: '按自己的步調穩步推進，實力自然離譜亮眼！' }
  },
  akane: {
    elem: '🦊',
    m1: { name: '居合斬拖延', desc: '一刀切斷猶豫與拖延，立刻展開今天第一回合。' },
    m2: { name: '紅蓮起緋（飛）', desc: '把卡關的盲點一次清場，進度直接起飛！' }
  },
  soga: {
    elem: '🐺',
    m1: { name: '柴（才）華衝鋒', desc: '別當鹹魚！跟著靈獸夥伴一起狗（Go）起來。' },
    m2: { name: '九尾旺（汪）氣全開', desc: '專注與好運雙重加乘，突破難關銳不可擋！' }
  },
  zero: {
    elem: '⚡',
    m1: { name: '彈道鎖定', desc: '精準掃描今日核心重點，粗心失誤率歸零！' },
    m2: { name: '天穹超頻決戰矛', desc: '極限解除！管它關卡多硬，照樣不會機（GG）！' }
  },
  capycroc: {
    elem: '🍊',
    m1: { name: '情緒穩定術', desc: '遇強則鱷（惡），面對硬仗先深呼吸穩住節奏。' },
    m2: { name: '一爪彈流星', desc: '頭頂橘子顧好，大橘（吉）大利彈飛所有黑洞！' }
  }
};

export function getCardTcgSpec(card) {
  const idx = Math.max(0, SEASON1_CARDS.findIndex((c) => c.id === card?.id));
  const hero = getHeroById(card?.heroId);
  const hm = HERO_TCG_MOVES[hero.id] || HERO_TCG_MOVES.kuro;
  const r = card?.rarity || 'N';
  const stageMap = { N: '基礎 N', R: '1階特務 R', SR: '2階領域 SR', SSR: '★神話覺醒 SSR' };
  const fpMap = { N: 130, R: 200, SR: 270, SSR: 340 };
  const dmg1Map = { N: '40', R: '60', SR: '80+', SSR: '100+' };
  const dmg2Map = { N: '80', R: '130', SR: '190', SSR: '260' };
  const cost2Map = {
    N: `${hm.elem} ✦`,
    R: `${hm.elem} ${hm.elem}`,
    SR: `${hm.elem} ${hm.elem} ✦`,
    SSR: `${hm.elem} ${hm.elem} ${hm.elem}`
  };
  return {
    cardNo: `${String(idx + 1).padStart(3, '0')}/${String(SEASON1_CARDS.length).padStart(3, '0')}`,
    stageLabel: stageMap[r] || '基礎 N',
    isEx: r === 'SR' || r === 'SSR',
    fp: (fpMap[r] || 130) + ((idx % 3) * 10),
    elem: hm.elem,
    moves: [
      { cost: hm.elem, name: hm.m1.name, power: dmg1Map[r] || '40', desc: hm.m1.desc },
      { cost: cost2Map[r] || hm.elem, name: hm.m2.name, power: dmg2Map[r] || '80', desc: hm.m2.desc }
    ],
    weakness: '拖延 ×2',
    resistance: '黑洞 -30',
    bonusTag: '陪讀 ⚡+1'
  };
}

/**
 * 防作弊日期護欄：
 * - 未來日期：可提前排計畫，但不可提前打勾領金幣
 * - 過去日期：學習與運動任務補登僅限近 3 天內（取消誤觸永遠允許）
 */
export function checkTaskCompletionAllowed(dateKey, taskType = 'study', todayKey = formatDateKey()) {
  if (dateKey > todayKey) {
    return {
      allowed: false,
      reason: 'future',
      msg: '📅 未來日期可以先排計畫，等那天到了才能打卡領金幣喔！'
    };
  }
  if (taskType === 'study' || taskType === 'sport') {
    const diff = daysBetween(dateKey, todayKey);
    if (diff > BACKDATE_MAX_DAYS) {
      return {
        allowed: false,
        reason: 'too_old',
        msg: `🛡️ 補登學習／運動金幣僅限近 ${BACKDATE_MAX_DAYS} 天內喔！`
      };
    }
  }
  return { allowed: true, reason: 'ok', msg: '' };
}

/**
 * 雙軌金幣存摺「單一淨值總帳引擎」：
 * - lifetimeStudyCoins：生涯累計學習金幣（永不扣除、不受每日上限影響，不混入運動金幣）
 * - totalPassbookIncome：每日學習（依硬核模式＋專注認證加碼）＋ 每日運動（子上限 4 枚/天）合算，且單日總入帳上限 14 枚/天！
 * - rawBalance = totalPassbookIncome + refundCoins - spentCoins
 */
export function computePassbookState(state, todayKey = formatDateKey()) {
  const col = ensureCollection(state);
  const hardcore = Boolean(state?.settings?.hardcoreTimerMode);

  let lifetimeStudyCoins = 0;
  let lifetimeSportCoins = 0;
  let totalPassbookIncome = 0;
  let todayPassbookEarned = 0;
  let todaySportPassbook = 0;
  let todayCertifiedCount = 0;
  let totalCertifiedCount = 0;

  Object.entries(state?.days || {}).forEach(([dayKey, day]) => {
    if (!day || !Array.isArray(day.tasks)) return;
    let dayStudyPassbook = 0;
    let daySportRaw = 0;

    day.tasks.forEach((t) => {
      if (!t.done) return;
      const c = Number(t.coins) || 0;
      if (t.type === 'study') {
        lifetimeStudyCoins = +(lifetimeStudyCoins + c).toFixed(1);
        const isCertified = Boolean(t.timerCertified);
        if (isCertified) {
          totalCertifiedCount++;
          if (dayKey === todayKey) todayCertifiedCount++;
        }
        if (hardcore && !isCertified) return;
        const bonus = isCertified ? +(Number(t.certifiedBonus) || c).toFixed(1) : 0;
        dayStudyPassbook = +(dayStudyPassbook + c + bonus).toFixed(1);
      } else if (t.type === 'sport') {
        lifetimeSportCoins = +(lifetimeSportCoins + c).toFixed(1);
        // 運動金幣不受硬核計時器限制，但單日換存摺上限嚴格鎖定 4 枚（＝2 小時）
        daySportRaw = +(daySportRaw + c).toFixed(1);
      }
    });

    const daySportCapped = Math.min(SPORT_DAILY_PASSBOOK_CAP, daySportRaw);
    const cappedDay = Math.min(PASSBOOK_DAILY_CAP, +(dayStudyPassbook + daySportCapped).toFixed(1));
    totalPassbookIncome = +(totalPassbookIncome + cappedDay).toFixed(1);
    if (dayKey === todayKey) {
      todayPassbookEarned = +cappedDay.toFixed(1);
      todaySportPassbook = +daySportCapped.toFixed(1);
    }
  });

  const spentCoins = Number(col.spentCoins) || 0;
  const refundCoins = Number(col.refundCoins) || 0;
  const rawBalance = +(totalPassbookIncome + refundCoins - spentCoins).toFixed(1);
  const available = Math.max(0, rawBalance);
  const debt = rawBalance < 0 ? +Math.abs(rawBalance).toFixed(1) : 0;

  const readyCards = SEASON1_CARDS.filter((c) => c.ready);
  const ownedIds = Object.keys(col.owned || {});

  return {
    lifetimeStudyCoins,
    lifetimeSportCoins,
    totalPassbookIncome,
    todayPassbookEarned,
    todaySportPassbook,
    todayCapRemaining: Math.max(0, +(PASSBOOK_DAILY_CAP - todayPassbookEarned).toFixed(1)),
    todayCertifiedCount,
    totalCertifiedCount,
    spentCoins,
    refundCoins,
    rawBalance,
    available,
    debt,
    ownedCount: ownedIds.length,
    totalCards: SEASON1_CARDS.length,
    readyCount: readyCards.length,
    pitySrLeft: Math.max(1, PITY_SR_LIMIT - (Number(col.pitySr) || 0)),
    pitySsrLeft: Math.max(1, PITY_SSR_LIMIT - (Number(col.pitySsr) || 0))
  };
}

function pushLedgerEntry(col, { date, delta, type, note }) {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  col.ledger.unshift({
    id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: date || formatDateKey(now),
    time: `${hh}:${mm}`,
    delta: +Number(delta).toFixed(1),
    type,
    note
  });
  if (col.ledger.length > 80) col.ledger.length = 80;
}

function buildNextSerial(col) {
  const num = Object.keys(col.owned || {}).length + 1;
  return `S1-${String(num).padStart(3, '0')}`;
}

/**
 * 盲盒召喚（15 枚／自動鎖定已就位實圖卡池，絕不抽出尚未畫好的空白卡！）
 */
export function performBlindBoxPull(state, todayKey = formatDateKey()) {
  const col = ensureCollection(state);
  const pb = computePassbookState(state, todayKey);
  if (pb.available < BLIND_BOX_COST) {
    return {
      ok: false,
      reason: 'insufficient',
      msg: pb.debt > 0
        ? `存摺尚有待補回 ${pb.debt} 枚，先專心累積再來召喚吧！`
        : `存摺金幣不足（還差 ${+(BLIND_BOX_COST - pb.available).toFixed(1)} 枚）`
    };
  }

  const readyPool = SEASON1_CARDS.filter((c) => c.ready);
  if (!readyPool.length) {
    return { ok: false, reason: 'empty_pool', msg: '目前尚無可召喚卡片' };
  }

  const nextPitySr = (Number(col.pitySr) || 0) + 1;
  const nextPitySsr = (Number(col.pitySsr) || 0) + 1;

  const byRarity = (r) => readyPool.filter((c) => c.rarity === r);
  const ssrReady = byRarity('SSR');
  const srPlusReady = readyPool.filter((c) => c.rarity === 'SR' || c.rarity === 'SSR');

  let chosenCard = null;
  let pityTriggered = '';

  if (nextPitySsr >= PITY_SSR_LIMIT && ssrReady.length) {
    chosenCard = ssrReady[Math.floor(Math.random() * ssrReady.length)];
    pityTriggered = 'SSR 保底觸發！';
  } else if (nextPitySr >= PITY_SR_LIMIT && srPlusReady.length) {
    chosenCard = srPlusReady[Math.floor(Math.random() * srPlusReady.length)];
    pityTriggered = 'SR+ 保底觸發！';
  } else {
    // 依已就位卡池的稀有度權重加權隨機抽卡（偏好尚未擁有的新卡微幅加權 1.35x）
    const weighted = readyPool.map((c) => {
      const baseW = RARITY_META[c.rarity]?.weight || 10;
      const isNew = !col.owned[c.id];
      return { card: c, w: isNew ? baseW * 1.35 : baseW };
    });
    const sumW = weighted.reduce((acc, x) => acc + x.w, 0);
    let r = Math.random() * sumW;
    chosenCard = weighted[weighted.length - 1].card;
    for (const item of weighted) {
      r -= item.w;
      if (r <= 0) {
        chosenCard = item.card;
        break;
      }
    }
  }

  col.pullCount = (Number(col.pullCount) || 0) + 1;
  col.spentCoins = +((Number(col.spentCoins) || 0) + BLIND_BOX_COST).toFixed(1);

  if (chosenCard.rarity === 'SSR') {
    col.pitySsr = 0;
    col.pitySr = 0;
  } else if (chosenCard.rarity === 'SR') {
    col.pitySr = 0;
    col.pitySsr = nextPitySsr;
  } else {
    col.pitySr = nextPitySr;
    col.pitySsr = nextPitySsr;
  }

  const existing = col.owned[chosenCard.id];
  let isDuplicate = false;
  let starredUp = false;

  if (existing) {
    isDuplicate = true;
    existing.count = (existing.count || 1) + 1;
    if ((existing.stars || 1) < 3) {
      existing.stars = (existing.stars || 1) + 1;
      starredUp = true;
    }
    col.refundCoins = +((Number(col.refundCoins) || 0) + DUPLICATE_REFUND).toFixed(1);
    pushLedgerEntry(col, {
      date: todayKey,
      delta: -BLIND_BOX_COST,
      type: 'pull',
      note: `盲盒召喚：${RARITY_META[chosenCard.rarity].short} ${chosenCard.name}（重複升星）`
    });
    pushLedgerEntry(col, {
      date: todayKey,
      delta: DUPLICATE_REFUND,
      type: 'refund',
      note: `重複碎片退幣（${chosenCard.name} ★${existing.stars}）`
    });
  } else {
    const serial = buildNextSerial(col);
    col.owned[chosenCard.id] = {
      count: 1,
      stars: 1,
      firstUnlockedAt: todayKey,
      serial
    };
    if (!col.equippedCardId) {
      col.equippedCardId = chosenCard.id;
    }
    pushLedgerEntry(col, {
      date: todayKey,
      delta: -BLIND_BOX_COST,
      type: 'pull',
      note: `盲盒召喚：新解鎖 ${RARITY_META[chosenCard.rarity].short} ${chosenCard.name}`
    });
  }

  return {
    ok: true,
    card: chosenCard,
    hero: getHeroById(chosenCard.heroId),
    owned: col.owned[chosenCard.id],
    isDuplicate,
    starredUp,
    pityTriggered
  };
}

/**
 * 展示櫃直購兌換（不想賭運氣也能存錢直買！）
 */
export function performDirectCardBuy(state, cardId, todayKey = formatDateKey()) {
  const col = ensureCollection(state);
  const card = getCardById(cardId);
  if (!card) return { ok: false, msg: '找不到這張卡片' };
  if (!card.ready) return { ok: false, msg: '這尊高階模型尚在精雕製作中，敬請期待！' };
  if (col.owned[card.id]) return { ok: false, msg: '你已經擁有這張收藏卡囉！' };

  const cost = getDirectCost(card);
  const pb = computePassbookState(state, todayKey);
  if (pb.available < cost) {
    return {
      ok: false,
      msg: `存摺金幣不足（需要 ${cost} 枚，還差 ${+(cost - pb.available).toFixed(1)} 枚）`
    };
  }

  col.spentCoins = +((Number(col.spentCoins) || 0) + cost).toFixed(1);
  const serial = buildNextSerial(col);
  col.owned[card.id] = {
    count: 1,
    stars: 1,
    firstUnlockedAt: todayKey,
    serial
  };
  if (!col.equippedCardId) {
    col.equippedCardId = card.id;
  }
  pushLedgerEntry(col, {
    date: todayKey,
    delta: -cost,
    type: 'buy',
    note: `直購解鎖：${RARITY_META[card.rarity].short} ${card.name}`
  });

  return { ok: true, card, hero: getHeroById(card.heroId), owned: col.owned[card.id] };
}

/**
 * 三段式彈性重置：
 * - 'today'：僅清空今日任務（保留歷史、課表、科目、考試、樹洞、已收集卡片；淨值公式自動防白嫖）
 * - 'collection'：僅重置金幣存摺與星穹收藏館（保留學習歷史與設定）
 * - 'demo_all'：清空所有日期試玩紀錄＋收藏館（保留帳號設定、自訂科目、考試，並獨立保護加密樹洞不刪）
 */
export function resetUserData(state, mode, todayKey = formatDateKey()) {
  const col = ensureCollection(state);
  if (mode === 'today') {
    if (state.days?.[todayKey]) {
      state.days[todayKey].tasks = [];
    }
    pushLedgerEntry(col, {
      date: todayKey,
      delta: 0,
      type: 'reset',
      note: `重置今日（${todayKey}）任務紀錄`
    });
    return { ok: true, msg: '☀️ 已清空今天（今日）的任務與金幣，昨天以前紀錄全部完整保留！' };
  }
  if (mode === 'collection') {
    state.collection = createDefaultCollection();
    return { ok: true, msg: '🎁 已重置金幣存摺與星穹收藏館，學習紀錄與課表完整保留！' };
  }
  if (mode === 'demo_all') {
    state.days = {};
    state.collection = createDefaultCollection();
    state.spentRewardCoins = 0;
    return { ok: true, msg: '🧹 已清空所有試玩紀錄重新起跑（自訂科目、課表與加密樹洞均安全保留）！' };
  }
  return { ok: false, msg: '未知重置模式' };
}

/* ---------- Image Helper & High-Res Canvas Exporters (All Unlocked Rarities!) ---------- */

function loadImageCrossOrigin(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawImageCover(ctx, img, x, y, w, h) {
  const ir = img.width / img.height;
  const br = w / h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (ir > br) {
    sw = img.height * br;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / br;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

async function deliverCanvasPng(canvas, filename) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.96));
  if (!blob) throw new Error('無法產生圖片檔');

  // 嚴格比照 iOS 安全單檔分享規範：只傳 { files: [file] }，絕不附帶 text/title！
  if (typeof File !== 'undefined' && navigator.share && navigator.canShare) {
    const file = new File([blob], filename, { type: 'image/png' });
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return { shared: true };
      }
    } catch (err) {
      if (err?.name === 'AbortError') return { cancelled: true };
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { downloaded: true };
}

/**
 * 📱 匯出 iPhone 鎖屏桌布（1170 × 2532，9:19.5，全稀有度已解鎖皆支援！）
 */
export async function exportCardWallpaper(card, ownedInfo, { commemorative = true } = {}) {
  const hero = getHeroById(card.heroId);
  const rMeta = RARITY_META[card.rarity] || RARITY_META.N;
  const img = await loadImageCrossOrigin(card.image);

  const W = 1170;
  const H = 2532;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Deep atmospheric background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#090D16');
  bg.addColorStop(0.5, '#121A2E');
  bg.addColorStop(1, '#080B12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle hero accent aura glow
  const glow = ctx.createRadialGradient(W / 2, H * 0.52, 80, W / 2, H * 0.52, 720);
  glow.addColorStop(0, rMeta.glowColor);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Starfield specks
  ctx.save();
  for (let i = 0; i < 95; i++) {
    const sx = (i * 197.3) % W;
    const sy = (i * 313.7) % H;
    const sr = (i % 3) + 1;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + (i % 5) * 0.08})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Framed collector card cleanly positioned below iOS lockscreen clock
  const cardW = 920;
  const cardH = 1226;
  const cardX = (W - cardW) / 2;
  const cardY = 660;

  ctx.save();
  ctx.shadowColor = rMeta.glowColor;
  ctx.shadowBlur = 46;
  drawRoundedRectPath(ctx, cardX - 6, cardY - 6, cardW + 12, cardH + 12, 46);
  ctx.fillStyle = rMeta.borderColor;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.clip();
  drawImageCover(ctx, img, cardX, cardY, cardW, cardH);

  // Bottom vignette inside card
  const vig = ctx.createLinearGradient(0, cardY + cardH - 320, 0, cardY + cardH);
  vig.addColorStop(0, 'rgba(9,13,22,0)');
  vig.addColorStop(1, 'rgba(9,13,22,0.88)');
  ctx.fillStyle = vig;
  ctx.fillRect(cardX, cardY + cardH - 320, cardW, 320);

  if (commemorative) {
    // Rarity pill
    ctx.fillStyle = rMeta.borderColor;
    drawRoundedRectPath(ctx, cardX + 38, cardY + 38, 175, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#0B101B';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${rMeta.short} · ${'★'.repeat(ownedInfo?.stars || 1)}`, cardX + 38 + 87, cardY + 80);

    // Title & quote
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 52px system-ui, -apple-system, sans-serif';
    ctx.fillText(card.name, cardX + 42, cardY + cardH - 120);

    ctx.fillStyle = 'rgba(226,232,240,0.88)';
    ctx.font = '600 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(card.quote.slice(0, 26), cardX + 42, cardY + cardH - 58);
  }
  ctx.restore();

  if (commemorative) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(226,232,240,0.75)';
    ctx.font = '600 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `COINTIME 星穹覺醒錄 · ${hero.name} · ${ownedInfo?.serial || 'S1-001'}`,
      W / 2,
      cardY + cardH + 92
    );
    ctx.fillStyle = 'rgba(148,163,184,0.68)';
    ctx.font = '500 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(`解鎖於 ${ownedInfo?.firstUnlockedAt || formatDateKey()}`, W / 2, cardY + cardH + 142);
  }

  const suffix = commemorative ? 'signed' : 'clean';
  return deliverCanvasPng(canvas, `cointime-wallpaper-${card.id}-${suffix}.png`);
}

function drawFourPointStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPrintableSingleCard(ctx, img, card, ownedInfo, x, y, w, h) {
  const rMeta = RARITY_META[card.rarity] || RARITY_META.N;
  const hero = getHeroById(card.heroId);
  const tcg = getCardTcgSpec(card);

  ctx.save();
  // Metallic silver-holo TCG outer border (inspired by Pokémon ex / RR / SAR full-art cards!)
  drawRoundedRectPath(ctx, x, y, w, h, 30);
  const frameGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  frameGrad.addColorStop(0, rMeta.borderColor);
  frameGrad.addColorStop(0.32, '#F8FAFC');
  frameGrad.addColorStop(0.68, hero.accent2 || rMeta.borderColor);
  frameGrad.addColorStop(1, rMeta.borderColor);
  ctx.fillStyle = frameGrad;
  ctx.fill();

  const pad = Math.round(w * 0.036);
  const ix = x + pad;
  const iy = y + pad;
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  drawRoundedRectPath(ctx, ix, iy, iw, ih, 20);
  ctx.clip();
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(ix, iy, iw, ih);

  // Full-Art background artwork
  drawImageCover(ctx, img, ix, iy, iw, ih);

  // Subtle top header bar gradient + frosted metallic top strip
  const topGrad = ctx.createLinearGradient(0, iy, 0, iy + 98);
  topGrad.addColorStop(0, 'rgba(11, 17, 32, 0.88)');
  topGrad.addColorStop(0.72, 'rgba(11, 17, 32, 0.52)');
  topGrad.addColorStop(1, 'rgba(11, 17, 32, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(ix, iy, iw, 98);

  // Diagonal holo star sparkles across full art (signature Pokémon RR/ex foil vibe!)
  ctx.save();
  const starCount = card.rarity === 'SSR' ? 38 : card.rarity === 'SR' ? 28 : 16;
  for (let i = 0; i < starCount; i++) {
    const sx = ix + ((i * 173 + 47) % (iw - 30)) + 15;
    const sy = iy + ((i * 229 + 83) % (ih - 80)) + 40;
    const sr = i % 4 === 0 ? 11 : i % 3 === 0 ? 7 : 4;
    const alpha = card.rarity === 'SSR' ? 0.58 : 0.42;
    drawFourPointStar(ctx, sx, sy, sr, `rgba(255, 255, 255, ${alpha})`);
  }
  ctx.restore();

  // Top-left silver evolution/tier pill
  ctx.save();
  const stageGrad = ctx.createLinearGradient(ix + 14, iy + 14, ix + 150, iy + 50);
  stageGrad.addColorStop(0, '#F1F5F9');
  stageGrad.addColorStop(1, '#94A3B8');
  drawRoundedRectPath(ctx, ix + 14, iy + 14, 134, 34, 17);
  ctx.fillStyle = stageGrad;
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(tcg.stageLabel, ix + 14 + 67, iy + 37);
  ctx.restore();

  // Card Name + Metallic EX badge
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 31px system-ui, -apple-system, sans-serif';
  const shortTitle = card.name.split('・')[0];
  ctx.fillText(shortTitle, ix + 158, iy + 43);
  if (tcg.isEx) {
    const titleW = ctx.measureText(shortTitle).width;
    ctx.fillStyle = rMeta.borderColor;
    ctx.font = 'italic 900 30px system-ui, -apple-system, sans-serif';
    ctx.fillText('EX', ix + 166 + titleW, iy + 43);
  }

  // Top-right Focus Power (FP) + Element Orb
  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('FP', ix + iw - 122, iy + 42);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(tcg.fp), ix + iw - 58, iy + 44);

  // Glowing element circle
  ctx.beginPath();
  ctx.arc(ix + iw - 30, iy + 32, 20, 0, Math.PI * 2);
  ctx.fillStyle = rMeta.borderColor;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '22px system-ui, -apple-system, sans-serif';
  ctx.fillText(tcg.elem, ix + iw - 30, iy + 40);

  // Lower Frosted Glass Dual-Move TCG Panel (mirrors Pokémon ex lower half!)
  const panelH = Math.round(ih * 0.37);
  const py = iy + ih - panelH;
  const panelGrad = ctx.createLinearGradient(0, py - 45, 0, iy + ih);
  panelGrad.addColorStop(0, 'rgba(11, 17, 32, 0)');
  panelGrad.addColorStop(0.16, 'rgba(15, 23, 42, 0.78)');
  panelGrad.addColorStop(0.7, 'rgba(15, 23, 42, 0.90)');
  panelGrad.addColorStop(1, 'rgba(9, 13, 22, 0.97)');
  ctx.fillStyle = panelGrad;
  ctx.fillRect(ix, py - 45, iw, panelH + 45);

  // Silver horizontal divider accent
  const divGrad = ctx.createLinearGradient(ix + 20, py + 6, ix + iw - 20, py + 6);
  divGrad.addColorStop(0, 'rgba(255,255,255,0)');
  divGrad.addColorStop(0.25, rMeta.borderColor);
  divGrad.addColorStop(0.75, '#F8FAFC');
  divGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(ix + 20, py + 4, iw - 40, 3);

  // Render the 2 signature moves
  tcg.moves.forEach((mv, mIdx) => {
    const my = py + 50 + mIdx * 104;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '24px system-ui, -apple-system, sans-serif';
    ctx.fillText(mv.cost, ix + 24, my);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(mv.name, ix + 132, my);

    ctx.textAlign = 'right';
    ctx.fillStyle = rMeta.borderColor;
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(mv.power, ix + iw - 24, my);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.90)';
    ctx.font = '500 19px system-ui, -apple-system, sans-serif';
    const d1 = mv.desc.slice(0, 26);
    const d2 = mv.desc.slice(26, 52);
    ctx.fillText(d1, ix + 24, my + 32);
    if (d2) ctx.fillText(d2, ix + 24, my + 56);
  });

  // Weakness / Resistance / Bonus metallic strip
  const stripY = iy + ih - 94;
  drawRoundedRectPath(ctx, ix + 16, stripY, iw - 32, 30, 15);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.fillText(`弱點 ${tcg.weakness}   ｜   抗性 ${tcg.resistance}`, ix + 30, stripY + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = rMeta.borderColor;
  ctx.fillText(tcg.bonusTag, ix + iw - 30, stripY + 20);

  // Bottom collector rule box + card number (classic Pokémon ex footer!)
  const footY = iy + ih - 52;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.fillText(`S1  ${tcg.cardNo}  ${rMeta.short} ${'★'.repeat(ownedInfo?.stars || 1)}`, ix + 18, footY + 14);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
  ctx.font = '500 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Illus. CoinTime Studio · ARK`, ix + 18, footY + 34);

  // Silver EX Rule Pill on bottom-right
  drawRoundedRectPath(ctx, ix + iw - 314, footY - 4, 298, 42, 12);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.14)';
  ctx.fill();
  ctx.strokeStyle = rMeta.borderColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `★ 星穹收藏 · ${ownedInfo?.serial || 'S1-001'} · ${ownedInfo?.firstUnlockedAt || formatDateKey()}`,
    ix + iw - 165,
    footY + 22
  );

  ctx.restore();
}

/**
 * 🃏 匯出 300 DPI 實體閃卡列印檔（支援單卡 63×88mm 與 7-11 ibon 4×6 兩張合印！）
 */
export async function exportPrintableCard(card, ownedInfo, { twoUp4x6 = false } = {}) {
  const img = await loadImageCrossOrigin(card.image);

  if (!twoUp4x6) {
    // Standard TCG 63×88mm @ 300 DPI = 744 × 1039 px
    const canvas = document.createElement('canvas');
    canvas.width = 744;
    canvas.height = 1039;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawPrintableSingleCard(ctx, img, card, ownedInfo, 0, 0, 744, 1039);
    return deliverCanvasPng(canvas, `cointime-card-${card.id}-63x88mm.png`);
  }

  // 4×6 inch landscape photo sheet @ 300 DPI = 1800 × 1200 px (fits TWO 744×1039 cards cleanly!)
  const canvas = document.createElement('canvas');
  canvas.width = 1800;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 1800, 1200);

  const cardW = 744;
  const cardH = 1039;
  const gap = 80;
  const startX = Math.round((1800 - (cardW * 2 + gap)) / 2);
  const startY = Math.round((1200 - cardH) / 2);

  // Subtle crop guides for clean cutting
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(startX - 4, startY - 4, cardW + 8, cardH + 8);
  ctx.strokeRect(startX + cardW + gap - 4, startY - 4, cardW + 8, cardH + 8);
  ctx.setLineDash([]);

  drawPrintableSingleCard(ctx, img, card, ownedInfo, startX, startY, cardW, cardH);
  drawPrintableSingleCard(ctx, img, card, ownedInfo, startX + cardW + gap, startY, cardW, cardH);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'CoinTime 星穹覺醒錄 · 4×6 相片紙雙卡列印版（7-11 ibon / 全家列印，沿虛線裁切即為標準 63×88mm 閃卡）',
    900,
    1176
  );

  return deliverCanvasPng(canvas, `cointime-ibon-4x6-${card.id}.png`);
}

/* ---------- 3D Holographic Tilt & 60fps Canvas Particle Engine ---------- */

let activeHoloCleanup = null;

export function unmountHoloCardViewer() {
  if (typeof activeHoloCleanup === 'function') {
    activeHoloCleanup();
    activeHoloCleanup = null;
  }
}

export function mountHoloCardViewer(stageEl, card) {
  unmountHoloCardViewer();
  if (!stageEl || !card) return;

  const cardEl = stageEl.querySelector('.holo-card');
  const glareEl = stageEl.querySelector('.holo-glare');
  const fxCanvas = stageEl.querySelector('.holo-fx-canvas');
  const quoteEl = stageEl.querySelector('.holo-quote-bubble');
  if (!cardEl || !fxCanvas) return;

  const ctx = fxCanvas.getContext('2d');
  const particles = [];
  const isSSR = card.rarity === 'SSR';
  const colors = card.fxColors || ['#F59E0B', '#38BDF8'];
  let rafId = null;
  let destroyed = false;
  let quoteTimer = null;

  const resizeCanvas = () => {
    const rect = stageEl.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    fxCanvas.width = Math.max(1, Math.round(rect.width * dpr));
    fxCanvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeCanvas();

  const spawnBurst = (cx, cy, count = 26) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.8;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.6,
        size: 2.2 + Math.random() * 4.5,
        life: 1,
        decay: 0.018 + Math.random() * 0.018,
        color: colors[i % colors.length],
        shape: card.fxType === 'petal' ? 'petal' : card.fxType === 'slash' ? 'streak' : 'orb'
      });
    }
  };

  let ambientTick = 0;
  const loop = () => {
    if (destroyed) return;
    const rect = stageEl.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    // SSR 永遠活著的呼吸浮游粒子（不觸碰也會自動漂浮！）
    if (isSSR) {
      ambientTick++;
      if (ambientTick % 6 === 0 && particles.length < 48) {
        particles.push({
          x: Math.random() * rect.width,
          y: rect.height + 6,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -(0.8 + Math.random() * 1.4),
          size: 1.8 + Math.random() * 3.0,
          life: 1,
          decay: 0.009 + Math.random() * 0.008,
          color: colors[Math.floor(Math.random() * colors.length)],
          shape: 'orb'
        });
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      const r = Math.max(0.2, p.size * Math.max(0, p.life));
      if (p.shape === 'streak') {
        ctx.lineWidth = Math.max(1, r * 0.6);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 3.2, p.y - p.vy * 3.2);
        ctx.stroke();
      } else if (p.shape === 'petal') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 6);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.4, r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  const applyTilt = (clientX, clientY) => {
    const rect = cardEl.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    const rotY = (px - 0.5) * 24;
    const rotX = (0.5 - py) * 24;
    cardEl.style.transform = `perspective(900px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) scale3d(1.02,1.02,1.02)`;
    if (glareEl) {
      glareEl.style.background = `radial-gradient(circle at ${(px * 100).toFixed(0)}% ${(py * 100).toFixed(0)}%, rgba(255,255,255,0.42), rgba(255,255,255,0) 62%)`;
      glareEl.style.opacity = '1';
    }
  };

  const resetTilt = () => {
    cardEl.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)';
    if (glareEl) glareEl.style.opacity = isSSR ? '0.35' : '0';
  };

  const onPointerMove = (e) => applyTilt(e.clientX, e.clientY);
  const onPointerLeave = () => resetTilt();
  const onPointerDown = (e) => {
    applyTilt(e.clientX, e.clientY);
    const rect = stageEl.getBoundingClientRect();
    spawnBurst(e.clientX - rect.left, e.clientY - rect.top, isSSR ? 36 : 24);
    if (quoteEl) {
      quoteEl.classList.add('show');
      clearTimeout(quoteTimer);
      quoteTimer = setTimeout(() => quoteEl.classList.remove('show'), 2800);
    }
  };

  cardEl.addEventListener('pointermove', onPointerMove);
  cardEl.addEventListener('pointerleave', onPointerLeave);
  cardEl.addEventListener('pointerup', onPointerLeave);
  cardEl.addEventListener('pointerdown', onPointerDown);

  // Initial celebratory entrance spark for SR / SSR
  if (card.rarity === 'SR' || card.rarity === 'SSR') {
    const r = stageEl.getBoundingClientRect();
    spawnBurst(r.width / 2, r.height / 2, isSSR ? 32 : 18);
  }

  activeHoloCleanup = () => {
    destroyed = true;
    cancelAnimationFrame(rafId);
    clearTimeout(quoteTimer);
    cardEl.removeEventListener('pointermove', onPointerMove);
    cardEl.removeEventListener('pointerleave', onPointerLeave);
    cardEl.removeEventListener('pointerup', onPointerLeave);
    cardEl.removeEventListener('pointerdown', onPointerDown);
  };
}
