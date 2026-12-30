/**
 * 金幣時間 CoinTime v3 — 隱藏 Level Up 進化、3 種段位路線、盲盒限定護眼配色與行動成就徽章
 * 核心理念：只獎勵「當下的專注與平衡過程」，絕不扣等懲罰、不綁死考試分數！
 */

// 漸進式升級曲線（前期超好升：3 枚就能升 Lv.2，第一天就有成就感！）
export const LEVEL_THRESHOLDS = [0, 3, 6, 10, 15, 22, 30, 40, 52, 66, 85, 110];

export const RANK_TRACKS = {
  slayer: {
    id: 'slayer',
    label: '⚔️ 呼吸階級線',
    desc: '癸 → 壬 → … → 甲 → 柱（鬼滅階級靈感）',
    titles: ['癸・見習', '壬・初陣', '辛・鍛鍊', '庚・專注', '己・疾風', '戊・破勢', '丁・澄心', '丙・精進', '乙・無雙', '甲・巔峰', '柱・初傳', '柱・極意']
  },
  arena: {
    id: 'arena',
    label: '🏆 競技段位線',
    desc: '青銅 → 白銀 → 黃金 → 鑽石 → 傳說',
    titles: ['青銅 III', '白銀 II', '黃金 I', '鉑金 IV', '鑽石 III', '鑽石 I', '星耀 III', '星耀 I', '戰場傳說', '璀璨傳說', '絕世傳說', '永恆傳說']
  },
  master: {
    id: 'master',
    label: '🎱 專注大師線',
    desc: '見習 → 破題者 → 控場者 → 清檯大師',
    titles: ['專注見習', '破題新手', '節奏探索', '穩定控場', '精準連線', '解謎好手', '進階控球', '一桿清檯', '領域大師', '時間建築師', '自律宗師', '時間掌控者']
  },
  hunter: {
    id: 'hunter',
    label: '⚡ 暗影獵人線',
    desc: 'E 級覺醒 → S 級獵人 → 👑 暗影君王（我獨自升級靈感）',
    titles: ['E 級覺醒', 'D 級獵人', 'C 級突擊', 'B 級菁英', 'A 級王牌', 'S 級初階', 'S 級獵人', '國家權力級', '暗影先鋒', '暗影騎士', '暗影元帥', '👑 暗影君王']
  }
};

export const COIN_TIERS = [
  { minLevel: 1, name: '青銅金幣', icon: '🥉' },
  { minLevel: 3, name: '白銀金幣', icon: '🥈' },
  { minLevel: 5, name: '鎏金金幣', icon: '🪙' },
  { minLevel: 7, name: '翡翠星幣', icon: '❇️' },
  { minLevel: 9, name: '鑽石星幣', icon: '💎' },
  { minLevel: 11, name: '黑金傳說幣', icon: '👑' }
];

// 升等盲盒解鎖的 5 款限定護眼主題配色（低飽和不傷眼！）
export const HIDDEN_PALETTES = [
  {
    id: 'starlight-dream',
    mode: 'day',
    unlockLevel: 2,
    name: '寧靜星夢',
    tag: 'Lv.2 限定解鎖',
    mysteryTitle: '神秘日間星夢配色',
    bg: '#EFF2F8',
    dot: '#7C8FD6',
    desc: '低飽和寧靜藍搭配微光玫瑰點綴，清新又有歸屬感的日間限定色'
  },
  {
    id: 'winter-aurora',
    mode: 'night',
    unlockLevel: 3,
    name: '極光冷銀夜',
    tag: 'Lv.3 限定解鎖',
    mysteryTitle: '神秘冷銀極光夜色',
    bg: '#121822',
    dot: '#7DD3FC',
    desc: '冰川暗藍與冷銀微光交織的賽博護眼暗色，俐落超帥'
  },
  {
    id: 'water-breath',
    mode: 'night',
    unlockLevel: 4,
    name: '水之靜謐',
    tag: 'Lv.4 限定解鎖',
    mysteryTitle: '神秘深海呼吸配色',
    bg: '#101D26',
    dot: '#4CC9F0',
    desc: '如深海平靜水流般的護眼深青藍，讓煩躁的大腦瞬間降溫'
  },
  {
    id: 'flame-breath',
    mode: 'night',
    unlockLevel: 5,
    name: '炎之意志',
    tag: 'Lv.5 限定解鎖',
    mysteryTitle: '神秘暖炭烈焰配色',
    bg: '#1E1615',
    dot: '#F59E0B',
    desc: '沉穩炭底搭配熾暖琥珀金，燃燒專注力又不刺眼'
  },
  {
    id: 'mist-breath',
    mode: 'day',
    unlockLevel: 6,
    name: '霞之晨霧',
    tag: 'Lv.6 限定解鎖',
    mysteryTitle: '神秘晨霧銀青配色',
    bg: '#ECF2F2',
    dot: '#3B9B96',
    desc: '清晨薄霧般的淡青銀灰，極致清爽安靜'
  }
];

export function computeLevelProgress(totalStudyCoins, rankTrackId = 'slayer') {
  const earned = Math.max(0, Number(totalStudyCoins) || 0);
  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (earned >= LEVEL_THRESHOLDS[i]) level = i + 1;
  }
  // 超過 12 級後每 25 枚續升 1 級
  const lastThreshold = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
  if (earned >= lastThreshold) {
    level = LEVEL_THRESHOLDS.length + Math.floor((earned - lastThreshold) / 25);
  }

  const currentBase =
    level <= LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[level - 1]
      : lastThreshold + (level - LEVEL_THRESHOLDS.length) * 25;
  const nextThreshold =
    level < LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[level]
      : currentBase + 25;

  const span = Math.max(1, nextThreshold - currentBase);
  const inLevel = +(earned - currentBase).toFixed(1);
  const progressPct = Math.min(100, Math.max(0, Math.round((inLevel / span) * 100)));
  const coinsToNext = Math.max(0, +(nextThreshold - earned).toFixed(1));

  const track = RANK_TRACKS[rankTrackId] || RANK_TRACKS.slayer;
  const baseTitle = track.titles[Math.min(track.titles.length - 1, level - 1)];
  // 超過 12 階後開啟無限覺醒星等（★1, ★2...），一路讀到高中大學永不封頂！
  const prestigeStars = Math.max(0, level - track.titles.length);
  const rankTitle = prestigeStars > 0 ? `${baseTitle} ★${prestigeStars}` : baseTitle;

  let coinTier = COIN_TIERS[0];
  COIN_TIERS.forEach((t) => {
    if (level >= t.minLevel) coinTier = t;
  });

  return {
    level,
    earned: +earned.toFixed(1),
    currentBase,
    nextThreshold,
    inLevel,
    span,
    progressPct,
    coinsToNext,
    rankTitle,
    coinTier
  };
}

export function getUnlockedHiddenPalettes(level, mode) {
  return HIDDEN_PALETTES.filter((p) => p.mode === mode && level >= p.unlockLevel);
}

export function computeAchievements(state) {
  let hasIcebreaker = false;
  let hasWarmup = false;
  let hasBalancedDay = false;
  let hasBlackHoleHonest = false;
  let hasClearTable = false;
  let hasChillDay = false;
  let hasSportDone = false;
  const completedSubjects = new Set();

  Object.values(state.days || {}).forEach((day) => {
    if (!day) return;
    if (day.chillDay) hasChillDay = true;
    const tasks = Array.isArray(day.tasks) ? day.tasks : [];
    let dayStudyDone = false;
    let dayPlayDone = false;
    let doneCount = 0;

    tasks.forEach((t) => {
      if (t.type === 'hole') hasBlackHoleHonest = true;
      if (!t.done) return;
      doneCount++;
      if (t.type === 'study') {
        dayStudyDone = true;
        if (Number(t.coins) === 0.5) hasWarmup = true;
        if (String(t.title || '').includes('講義解封印')) hasIcebreaker = true;
        if (['math', 'science', 'english', 'chinese', 'social'].includes(t.subjectId)) {
          completedSubjects.add(t.subjectId);
        }
      } else if (t.type === 'play') {
        dayPlayDone = true;
      } else if (t.type === 'sport') {
        hasSportDone = true;
      }
    });

    if (dayStudyDone && dayPlayDone) hasBalancedDay = true;
    if (tasks.length >= 2 && doneCount === tasks.length) hasClearTable = true;
  });

  const hasMoodEntry = Object.keys(state.moodVault?.entries || {}).length > 0;

  return [
    { id: 'icebreaker', icon: '🔓', name: '講義破冰者', desc: '完成一次「講義解封印」任務', unlocked: hasIcebreaker },
    { id: 'warmup', icon: '⚡', name: '15分啟動王', desc: '用 0.5 枚暖身打破拖延阻力', unlocked: hasWarmup },
    { id: 'balance', icon: '⚖️', name: '勞逸平衡大師', desc: '同一天完成學習＋盡情玩樂金幣', unlocked: hasBalancedDay },
    { id: 'clear', icon: '🎱', name: '精準清檯', desc: '單日排定 2 項以上任務並 100% 達成', unlocked: hasClearTable },
    { id: 'chill', icon: '🛡️', name: '放飛充電高手', desc: '善用放飛日盾牌安心休息', unlocked: hasChillDay },
    { id: 'honest', icon: '🌀', name: '直面黑洞者', desc: '誠實記錄過 1 次黑洞時間不逃避', unlocked: hasBlackHoleHonest },
    { id: 'all5', icon: '🎯', name: '五科全壘打', desc: '累積完成過國英數自社全部 5 科', unlocked: completedSubjects.size >= 5 },
    { id: 'sport', icon: '🏀', name: '體能滿格王', desc: '完成過 1 次 🏃 運動金幣，身心同步充電', unlocked: hasSportDone },
    { id: 'vault', icon: '🔒', name: '樹洞守護者', desc: '在加密樹洞寫下第一篇心情', unlocked: hasMoodEntry }
  ];
}

export function pickRandomCheerQuote(settings) {
  const quotes = (settings?.cheerQuotes || []).map((q) => String(q || '').trim()).filter(Boolean);
  if (!quotes.length) return '';
  return quotes[Math.floor(Math.random() * quotes.length)];
}
