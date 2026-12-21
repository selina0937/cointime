/**
 * 金幣時間 CoinTime — 核心資料模型、護眼色票、分科任務菜單與演算法
 */

export const PALETTES = {
  day: [
    { id: 'warm-paper', name: '暖紙米', tag: '護眼預設', bg: '#F6F3EC', dot: '#D4921E', desc: '像高級筆記紙的柔和米白，白天讀書不刺眼' },
    { id: 'mist-blue', name: '靜謐霧藍', tag: '清爽科技', bg: '#EFF3F7', dot: '#2F76BA', desc: '乾淨理性的低飽和霧藍，俐落耐看' },
    { id: 'sage-green', name: '鼠尾草綠', tag: '植物舒緩', bg: '#EEF3EE', dot: '#2E855F', desc: '經典護眼綠調，減緩視覺疲勞' },
    { id: 'soft-sand', name: '微薰奶茶', tag: '溫潤大地', bg: '#F4EFEA', dot: '#C8891E', desc: '安定沉穩的暖沙色，降低考前焦慮' }
  ],
  night: [
    { id: 'deep-navy', name: '深海夜幕', tag: '夜間預設', bg: '#141B24', dot: '#E5AE44', desc: '沉靜冷調深藍，像現代儀表板帥氣護眼' },
    { id: 'warm-charcoal', name: '星夜深炭', tag: '柔和深灰', bg: '#1A1B1E', dot: '#E5AE44', desc: '避免純黑光暈，最平衡經典的深色模式' },
    { id: 'night-pine', name: '夜森墨綠', tag: '極致護眼', bg: '#151D1A', dot: '#54BA8F', desc: '暗森林綠底色，大幅減少夜間藍光刺激' },
    { id: 'espresso-dark', name: '暖咖夜讀', tag: '濾藍光暖暗', bg: '#1D1917', dot: '#E5AC48', desc: '極暖深咖色，睡前檢視戰報不影響入睡' }
  ]
};

export const SCHEDULE_PRESETS = {
  school: {
    id: 'school',
    label: '🏫 上學日常',
    desc: '依週課表自動扣除上課與補習',
    // 0=日, 1=一 ... 6=六
    byWeekday: [12, 5, 6, 5, 6, 7, 10]
  },
  weekend: {
    id: 'weekend',
    label: '🗓️ 假日／連假',
    desc: '無學校上課，自由金幣較充裕',
    defaultCoins: 14
  },
  vacation: {
    id: 'vacation',
    label: '🏖️ 寒暑假模式',
    desc: '寒暑假專屬作息配額',
    defaultCoins: 16
  },
  exam_half: {
    id: 'exam_half',
    label: '📝 段考半天',
    desc: '中午提早放學，下午多出自由金幣',
    defaultCoins: 10
  }
};

export const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

export const CRAM_SUB_SUBJECTS = ['數學', '自然', '英文', '國文', '綜合'];

export const SUBJECT_MENU = [
  {
    id: 'cram_hw',
    name: '補習班作業',
    icon: '🏫',
    category: 'cram',
    defaultCountsExam: false,
    cards: [
      { title: '專心寫完補習班作業一階段', coins: 1, note: '寫完照樣領學習金幣、解鎖玩樂！' },
      { title: '先解決最卡的 2–3 題課外進階題', coins: 0.5, note: '15 分鐘暖身，別卡太久' },
      { title: '整理補習班講義重點與標記疑問', coins: 0.5, note: '先標出不會的，下次上課抓重點' }
    ]
  },
  {
    id: 'school_hw',
    name: '學校作業',
    icon: '📝',
    category: 'school_hw',
    defaultCountsExam: false,
    cards: [
      { title: '速戰速決寫完今天學校作業', coins: 1, note: '先把基本盤收掉最輕鬆' },
      { title: '訂正發回來的學校小考考卷', coins: 0.5, note: '只看錯題，快速補洞' },
      { title: '預習或完成聯絡簿背誦小任務', coins: 0.5, note: '15 分鐘搞定零碎功課' }
    ]
  },
  {
    id: 'math',
    name: '數學',
    icon: '📐',
    category: 'self_study',
    defaultCountsExam: true,
    cards: [
      { title: '📖 講義解封印：翻開只寫 3 題', coins: 0.5, note: '打破積灰塵講義魔咒，寫完就算成功！' },
      { title: '蓋住答案重算之前錯的 3 題', coins: 0.5, note: '看懂詳解不等於真的會算' },
      { title: '精做 6–8 題核心／歷屆會考題', coins: 1, note: '不看答案先硬想 2 分鐘' },
      { title: '速覽本單元公式與經典例題', coins: 0.5, note: '抓清觀念再動手' }
    ]
  },
  {
    id: 'science',
    name: '自然',
    icon: '🧪',
    category: 'self_study',
    defaultCountsExam: true,
    cards: [
      { title: '🔍 寫 5–6 題實驗圖表素養題', coins: 1, note: '動筆圈出變因與 X/Y 軸單位' },
      { title: '🩹 逆向補洞：只翻課本看懂錯題', coins: 0.5, note: '已經會的觀念直接跳過省時間' },
      { title: '📖 講義解封印：看 1 頁觀念＋寫 3 題', coins: 0.5, note: '15 分鐘無痛啟動' },
      { title: '白紙畫出本章核心原理／公式圖', coins: 0.5, note: '檢驗自己是不是真的懂了' }
    ]
  },
  {
    id: 'english',
    name: '英文',
    icon: '🔤',
    category: 'self_study',
    defaultCountsExam: true,
    cards: [
      { title: '🔍 寫 2 篇閱讀測驗／克漏字', coins: 1, note: '先看題目再回文章抓關鍵字' },
      { title: '練 1 回會考英聽題組', coins: 0.5, note: '剛好 15 分鐘半枚金幣！' },
      { title: '速掃 15 個常錯單字與核心文法', coins: 0.5, note: '零碎時間投資報酬率最高' }
    ]
  },
  {
    id: 'chinese',
    name: '國文',
    icon: '📜',
    category: 'self_study',
    defaultCountsExam: true,
    cards: [
      { title: '🔍 寫 2 篇文言／白話長文題組', coins: 1, note: '動筆圈出主詞、轉折詞與主旨' },
      { title: '形音義、成語或文言常考字詞速覽', coins: 0.5, note: '15 分鐘輕鬆維持語感' },
      { title: '看 1 篇範文抓 2 個可借用的例子', coins: 0.5, note: '無痛累積作文素材' }
    ]
  },
  {
    id: 'social',
    name: '社會',
    icon: '🌏',
    category: 'self_study',
    defaultCountsExam: true,
    cards: [
      { title: '畫一條歷史事件因果時間軸', coins: 0.5, note: '抓大時代脈絡，不死背瑣碎年代' },
      { title: '對照地圖／氣候圖做 8 題素養題', coins: 1, note: '練圖表推論力' },
      { title: '🩹 釐清 3 個常混淆的公民觀念', coins: 0.5, note: '把易錯陷阱一次解決' }
    ]
  }
];

export const QUICK_NON_STUDY_CARDS = {
  play: [
    { title: '打手遊／電動放鬆', coins: 1, note: '合法玩樂，完全零罪惡感' },
    { title: '看 YouTube / 動漫 / 追劇', coins: 1, note: '排進金幣裡就是正當享受' },
    { title: '滑一下短影音／社群（設好停損）', coins: 0.5, note: '15 分鐘到就收心' }
  ],
  rest: [
    { title: '洗澡、伸展、聽音樂放空', coins: 0.5, note: '讓大腦真正切換休息' },
    { title: '出門運動／打球／散步', coins: 1, note: '流汗最能重啟專注力' },
    { title: '小睡充電 20 分鐘', coins: 0.5, note: '精神不好硬撐反而效率低' }
  ],
  hole: [
    { title: '不小心滑手機滑掉的時間', coins: 0.5, note: '誠實記錄不責備，用來幫自己覺察' },
    { title: '發呆拖延沒開始做事', coins: 0.5, note: '下次試試先點 15 分鐘暖身卡' }
  ]
};

export function getSubjectById(id) {
  return SUBJECT_MENU.find((s) => s.id === id) || SUBJECT_MENU[2];
}

export function getPaletteById(mode, id) {
  const list = PALETTES[mode] || PALETTES.night;
  return list.find((p) => p.id === id) || list[0];
}

export function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftDateKey(key, deltaDays) {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

export function formatReadableDate(key) {
  const today = formatDateKey();
  const dt = parseDateKey(key);
  const shortDate = `${dt.getMonth() + 1}/${dt.getDate()}`;
  const wk = WEEKDAY_NAMES[dt.getDay()];
  if (key === today) return `今天 ${shortDate}(${wk})`;
  if (key === shiftDateKey(today, -1)) return `昨天 ${shortDate}(${wk})`;
  if (key === shiftDateKey(today, 1)) return `明天 ${shortDate}(${wk})`;
  return `${shortDate} (${wk})`;
}

export function daysBetween(fromKey, toKey) {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function createDefaultState() {
  const todayKey = formatDateKey();
  const midtermDate = shiftDateKey(todayKey, 14);
  return {
    version: 1,
    updatedAt: Date.now(),
    settings: {
      mode: 'night',
      paletteId: 'deep-navy',
      style: 'minimal', // 'minimal' | 'game'
      unlockRule: false, // false: 自由支配, true: 完成學習解鎖玩樂
      unlockRatio: 2, // 每完成 N 枚學習解鎖 1 枚玩樂
      showExamTab: true,
      activePreset: 'school',
      wakeHour: 7,
      sleepHour: 23,
      weekdayCoins: [12, 5, 6, 5, 6, 7, 10], // 日一二三四五六
      vacationCoins: 14,
      fixedChillDays: [6] // 預設週六為放飛日盾牌
    },
    days: {},
    exams: [
      {
        id: 'exam-sample-midterm',
        name: '下次段考（範例・可修改或隱藏）',
        type: '段考',
        date: midtermDate,
        prepWeeks: 3,
        hideDays: false,
        collapsed: false,
        createdAt: todayKey,
        subjects: [
          { subjectId: 'math', target: 6, unitCount: 0, units: [] },
          { subjectId: 'science', target: 6, unitCount: 8, units: [0, 0, 0, 0, 0, 0, 0, 0] },
          { subjectId: 'english', target: 4, unitCount: 0, units: [] },
          { subjectId: 'chinese', target: 4, unitCount: 0, units: [] },
          { subjectId: 'social', target: 4, unitCount: 0, units: [] }
        ]
      }
    ],
    rewards: [
      { id: 'rew-1', title: '無罪惡感狂玩 1 小時／看一部電影', cost: 8, redeemed: 0 },
      { id: 'rew-2', title: '犒賞自己一杯喜歡的手搖飲／點心', cost: 12, redeemed: 0 }
    ],
    spentRewardCoins: 0
  };
}

export function getDefaultCoinsForDate(state, dateKey, presetOverride) {
  const preset = presetOverride || state.settings.activePreset || 'school';
  if (preset === 'vacation') return state.settings.vacationCoins || 14;
  if (preset === 'weekend') return SCHEDULE_PRESETS.weekend.defaultCoins;
  if (preset === 'exam_half') return SCHEDULE_PRESETS.exam_half.defaultCoins;
  const wd = parseDateKey(dateKey).getDay();
  const arr = state.settings.weekdayCoins || SCHEDULE_PRESETS.school.byWeekday;
  return arr[wd] ?? 6;
}

export function getOrInitDay(state, dateKey) {
  if (!state.days[dateKey]) {
    const wd = parseDateKey(dateKey).getDay();
    const isFixedChill = (state.settings.fixedChillDays || []).includes(wd);
    const preset = state.settings.activePreset || 'school';
    state.days[dateKey] = {
      preset,
      freeCoins: getDefaultCoinsForDate(state, dateKey, preset),
      chillDay: isFixedChill,
      tasks: []
    };
  }
  return state.days[dateKey];
}

/**
 * 假日／週末「文理交替＋穿插玩樂」防疲乏套餐洗牌產生器
 */
export function generateInterleavedCombo(totalFreeCoins = 8, includeCram = true) {
  const analytical = ['math', 'science'];
  const verbal = ['english', 'chinese', 'social'];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const pickCard = (subId) => {
    const sub = getSubjectById(subId);
    const card = sub.cards[Math.floor(Math.random() * sub.cards.length)];
    return { sub, card };
  };

  const targetStudyCount = totalFreeCoins >= 10 ? 5 : totalFreeCoins >= 7 ? 4 : 3;
  const tasks = [];
  let used = 0;

  // 若包含補習班作業，先放一張在開頭清掉壓力
  if (includeCram && Math.random() > 0.35) {
    const { sub, card } = pickCard('cram_hw');
    tasks.push({
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'study',
      subjectId: sub.id,
      cramSub: pick(['數學', '自然']),
      title: card.title,
      coins: card.coins,
      done: false,
      countsExam: false
    });
    used += card.coins;
  }

  let turnAnalytical = true;
  let studySteps = tasks.length;

  while (studySteps < targetStudyCount && used < totalFreeCoins - 1.5) {
    const subId = turnAnalytical ? pick(analytical) : pick(verbal);
    const { sub, card } = pickCard(subId);
    tasks.push({
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'study',
      subjectId: sub.id,
      cramSub: '',
      title: card.title,
      coins: card.coins,
      done: false,
      countsExam: true
    });
    used += card.coins;
    studySteps++;
    turnAnalytical = !turnAnalytical;

    // 每 2 段學習穿插 1 段玩樂或休息，避免大腦疲乏
    if (studySteps % 2 === 0 && used + 1 <= totalFreeCoins) {
      const isPlay = studySteps === 2 || Math.random() > 0.4;
      tasks.push({
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: isPlay ? 'play' : 'rest',
        subjectId: '',
        cramSub: '',
        title: isPlay ? '盡情玩樂（打手遊／看影片充電）' : '離開書桌伸展、吃點心休息',
        coins: 1,
        done: false,
        countsExam: false
      });
      used += 1;
    }
  }

  // 結尾留一枚收尾玩樂金幣
  if (used + 1 <= totalFreeCoins) {
    tasks.push({
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'play',
      subjectId: '',
      cramSub: '',
      title: '收工自由時間（無罪惡感玩樂）',
      coins: Math.min(1, +(totalFreeCoins - used).toFixed(1)),
      done: false,
      countsExam: false
    });
  }

  return tasks;
}

/**
 * 計算連勝天數（放飛日自動套保護盾，不中斷紀錄！）
 */
export function computeStreak(state, todayKey = formatDateKey()) {
  let streak = 0;
  let shielded = 0;
  for (let i = 0; i < 60; i++) {
    const key = shiftDateKey(todayKey, -i);
    const day = state.days[key];
    const wd = parseDateKey(key).getDay();
    const isChill = day ? day.chillDay : (state.settings.fixedChillDays || []).includes(wd);

    const hasCompletedStudy = day
      ? day.tasks.some((t) => t.type === 'study' && t.done)
      : false;

    if (hasCompletedStudy) {
      streak++;
    } else if (isChill) {
      // 放飛日保護盾：不中斷連勝，但如果連續都是未開始的空白日就不算
      shielded++;
    } else {
      // 今天還沒完成不立刻歸零，往昨天繼續算
      if (i === 0) continue;
      break;
    }
  }
  return { streak, shielded };
}

/**
 * 計算近 7 天戰報資料（友善自我覺察）
 */
export function computeWeeklyReport(state, endDateKey = formatDateKey()) {
  const totals = { study: 0, play: 0, rest: 0, hole: 0 };
  const studyBreakdown = { cram: 0, school_hw: 0, self_study: 0 };
  const cramSubBreakdown = {};
  const selfSubjectBreakdown = {};
  let warmupDone = 0;
  let chillDaysCount = 0;
  const dailyTrend = [];

  for (let i = 6; i >= 0; i--) {
    const key = shiftDateKey(endDateKey, -i);
    const day = state.days[key];
    const dt = parseDateKey(key);
    let dayStudy = 0;
    let dayPlay = 0;

    if (day?.chillDay) chillDaysCount++;

    if (day && Array.isArray(day.tasks)) {
      day.tasks.forEach((t) => {
        if (!t.done && t.type !== 'hole') return;
        const c = Number(t.coins) || 0;
        if (totals[t.type] !== undefined) totals[t.type] = +(totals[t.type] + c).toFixed(1);
        if (t.type === 'study') {
          dayStudy = +(dayStudy + c).toFixed(1);
          if (c === 0.5) warmupDone++;
          if (t.subjectId === 'cram_hw') {
            studyBreakdown.cram = +(studyBreakdown.cram + c).toFixed(1);
            const subLabel = t.cramSub || '未分類';
            cramSubBreakdown[subLabel] = +((cramSubBreakdown[subLabel] || 0) + c).toFixed(1);
          } else if (t.subjectId === 'school_hw') {
            studyBreakdown.school_hw = +(studyBreakdown.school_hw + c).toFixed(1);
          } else {
            studyBreakdown.self_study = +(studyBreakdown.self_study + c).toFixed(1);
            const sub = getSubjectById(t.subjectId);
            selfSubjectBreakdown[sub.name] = +((selfSubjectBreakdown[sub.name] || 0) + c).toFixed(1);
          }
        }
        if (t.type === 'play') dayPlay = +(dayPlay + c).toFixed(1);
      });
    }

    dailyTrend.push({
      key,
      label: WEEKDAY_NAMES[dt.getDay()],
      study: dayStudy,
      play: dayPlay,
      chill: Boolean(day?.chillDay)
    });
  }

  const grandTotal = +(totals.study + totals.play + totals.rest + totals.hole).toFixed(1);

  // 生成溫和、非說教的自我覺察小語
  let insight = '剛開始記錄！先試著每天投入 1 枚學習金幣（或 15 分鐘暖身），再安心排 1 枚玩樂金幣，體驗看看掌控時間的感覺。';
  if (grandTotal > 0) {
    const parts = [];
    if (totals.study > 0 && totals.play > 0) {
      parts.push(`這週你拿下了 ${totals.study} 枚學習金幣，同時也痛快享受了 ${totals.play} 枚玩樂金幣，勞逸平衡做得不錯！`);
    } else if (totals.study > 0) {
      parts.push(`這週累積了 ${totals.study} 枚學習金幣！記得也可以幫自己排幾枚 🔵 盡情玩樂金幣，適當放鬆效率會更高喔。`);
    } else {
      parts.push(`這週大多在休息與玩樂充電，想開工的時候點一顆 0.5 枚（15 分鐘）暖身任務最無痛！`);
    }

    if (warmupDone >= 2) {
      parts.push(`靠「15 分鐘暖身」成功啟動了 ${warmupDone} 次，克服拖延超厲害！`);
    }
    if (studyBreakdown.cram > studyBreakdown.self_study && studyBreakdown.cram >= 2) {
      parts.push(`補習班作業佔了比較多金幣，如果快段考了，記得幫學校科目留一點點空位喔。`);
    } else if (totals.hole >= 2) {
      parts.push(`誠實記錄了 ${totals.hole} 枚黑洞時間非常棒——看見它就是贏過它的一半！`);
    }
    insight = parts.join(' ');
  }

  return {
    totals,
    grandTotal,
    studyBreakdown,
    cramSubBreakdown,
    selfSubjectBreakdown,
    warmupDone,
    chillDaysCount,
    dailyTrend,
    insight
  };
}

/**
 * 統計某次考試期間內，各科已累積的「有效複習金幣」
 */
export function computeExamSubjectCoins(state, exam) {
  const counts = {};
  const prepDays = (exam.prepWeeks || 2) * 7;
  const startKey = shiftDateKey(exam.date, -prepDays);
  const effectiveStart = exam.createdAt && exam.createdAt < startKey ? startKey : (exam.createdAt || startKey);

  Object.entries(state.days || {}).forEach(([dayKey, day]) => {
    if (dayKey < effectiveStart || dayKey > exam.date) return;
    (day.tasks || []).forEach((t) => {
      if (t.type !== 'study' || !t.done) return;
      if (t.countsExam === false) return;
      const sid = t.subjectId;
      if (!sid) return;
      counts[sid] = +((counts[sid] || 0) + (Number(t.coins) || 0)).toFixed(1);
    });
  });

  return counts;
}

/**
 * 計算遊戲模式累積可用學習金幣（扣除已兌換獎勵）
 */
export function computeRewardBalance(state) {
  let totalEarned = 0;
  Object.values(state.days || {}).forEach((day) => {
    (day.tasks || []).forEach((t) => {
      if (t.type === 'study' && t.done) {
        totalEarned += Number(t.coins) || 0;
      }
    });
  });
  const spent = Number(state.spentRewardCoins) || 0;
  return {
    totalEarned: +totalEarned.toFixed(1),
    available: Math.max(0, +(totalEarned - spent).toFixed(1))
  };
}
