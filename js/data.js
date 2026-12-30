/**
 * 金幣時間 CoinTime v2 — 核心資料模型、護眼色票、分科任務菜單與週／月／年統計演算法
 */

import { getTaiwanHoliday } from './holidays.js';
import { HIDDEN_PALETTES } from './gamify.js';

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

export const FONT_SIZES = [
  { id: 'normal', label: '標準', desc: '清晰好讀（16px）' },
  { id: 'large', label: '舒適大字', desc: '閱讀更省力（18px）' },
  { id: 'xlarge', label: '超大護眼', desc: '遠看也清楚（20px）' }
];

export const SCHEDULE_PRESETS = {
  school: {
    id: 'school',
    label: '🏫 上學日常',
    desc: '依週課表自動扣除上課與補習',
    byWeekday: [12, 5, 6, 5, 6, 7, 10] // 0=日, 1=一 ... 6=六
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
export const MON_FIRST_LABELS = ['一', '二', '三', '四', '五', '六', '日'];
export const CRAM_SUB_SUBJECTS = ['數學', '自然', '英文', '國文', '綜合'];

export const SUBJECT_ICON_CHOICES = ['📐', '🧪', '⚗️', '🧫', '🔤', '📜', '🌏', '🗺️', '🏛️', '💻', '✍️', '🎵', '📚', '🎯', '🧠'];

export const DEFAULT_STUDY_SUBJECTS = [
  { id: 'math', name: '數學', icon: '📐' },
  { id: 'science', name: '自然', icon: '🧪' },
  { id: 'english', name: '英文', icon: '🔤' },
  { id: 'chinese', name: '國文', icon: '📜' },
  { id: 'social', name: '社會', icon: '🌏' }
];

export const GENERIC_SUBJECT_CARDS = [
  { title: '📖 講義／課本破冰：看 1 節＋寫 3 題', coins: 0.5, note: '15 分鐘無痛啟動，打破空白阻力！' },
  { title: '🩹 逆向補洞：只針對錯題與不熟處複習', coins: 0.5, note: '已會的跳過，效率最大化' },
  { title: '🎯 專心練習／複習 30 分鐘', coins: 1, note: '完整 1 枚學習金幣推進進度' }
];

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
  sport: [
    { title: '🏀 打籃球／戶外球類運動', coins: 1, note: '流汗放空大腦，回來念書專注力加倍！' },
    { title: '🏃 慢跑／快走／騎腳踏車', coins: 1, note: '30 分鐘有氧，幫身體與情緒充電' },
    { title: '💪 居家核心／伏地挺身／跳繩 15 分鐘', coins: 0.5, note: '不出門也能瞬間趕走想睡感' },
    { title: '🧘 伸展拉筋／舒緩肩頸護眼操', coins: 0.5, note: '念書空檔鬆開緊繃肩頸與雙眼' }
  ],
  play: [
    { title: '打手遊／電動放鬆', coins: 1, note: '合法玩樂，完全零罪惡感' },
    { title: '看 YouTube / 動漫 / 追劇', coins: 1, note: '排進金幣裡就是正當享受' },
    { title: '滑一下短影音／社群（設好停損）', coins: 0.5, note: '15 分鐘到就收心' }
  ],
  rest: [
    { title: '洗澡、伸展、聽音樂放空', coins: 0.5, note: '讓大腦真正切換休息' },
    { title: '喝水、散步、離開書桌放空', coins: 0.5, note: '讓視線離開螢幕與課本' },
    { title: '小睡充電 20 分鐘', coins: 0.5, note: '精神不好硬撐反而效率低' }
  ],
  hole: [
    { title: '不小心滑手機滑掉的時間', coins: 0.5, note: '誠實記錄不責備，用來幫自己覺察' },
    { title: '發呆拖延沒開始做事', coins: 0.5, note: '下次試試先點 15 分鐘暖身卡' }
  ]
};

export function getSubjectById(id, state = null) {
  // 先查固定作業類
  if (id === 'cram_hw' || id === 'school_hw') {
    return SUBJECT_MENU.find((s) => s.id === id);
  }
  const customList = Array.isArray(state?.settings?.customSubjects) && state.settings.customSubjects.length
    ? state.settings.customSubjects
    : null;
  const builtin = SUBJECT_MENU.find((s) => s.id === id);
  if (customList) {
    const match = customList.find((c) => c.id === id);
    if (match) {
      return {
        id: match.id,
        name: match.name,
        icon: match.icon || '📚',
        category: 'self_study',
        defaultCountsExam: true,
        cards: builtin ? builtin.cards : GENERIC_SUBJECT_CARDS
      };
    }
  }
  if (builtin) return builtin;
  return {
    id: id || 'other',
    name: '自訂科目',
    icon: '📚',
    category: 'self_study',
    defaultCountsExam: true,
    cards: GENERIC_SUBJECT_CARDS
  };
}

export function getStudySubjects(state) {
  const list =
    Array.isArray(state?.settings?.customSubjects) && state.settings.customSubjects.length
      ? state.settings.customSubjects
      : DEFAULT_STUDY_SUBJECTS;
  return list.map((item) => {
    const builtin = SUBJECT_MENU.find((s) => s.id === item.id);
    return {
      id: item.id,
      name: item.name,
      icon: item.icon || '📚',
      category: 'self_study',
      defaultCountsExam: true,
      cards: builtin ? builtin.cards : GENERIC_SUBJECT_CARDS
    };
  });
}

export function getHomeworkSubjects() {
  return SUBJECT_MENU.filter((s) => s.id === 'cram_hw' || s.id === 'school_hw');
}

export function getCramSubSubjects(state) {
  const names = getStudySubjects(state).map((s) => s.name);
  const unique = Array.from(new Set([...names, '綜合']));
  return unique;
}

export function getPaletteById(mode, id) {
  const hiddenMatch = HIDDEN_PALETTES.find((p) => p.id === id);
  if (hiddenMatch) return hiddenMatch;
  const list = PALETTES[mode] || PALETTES.night;
  return list.find((p) => p.id === id) || list[0];
}

/* ---------- Date Utilities ---------- */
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

export function shiftMonthKey(key, deltaMonths) {
  const dt = parseDateKey(key);
  const next = new Date(dt.getFullYear(), dt.getMonth() + deltaMonths, 1);
  return formatDateKey(next);
}

export function shiftYearKey(key, deltaYears) {
  const dt = parseDateKey(key);
  const next = new Date(dt.getFullYear() + deltaYears, dt.getMonth(), 1);
  return formatDateKey(next);
}

export function getMondayOfWeek(key) {
  const dt = parseDateKey(key);
  const wd = dt.getDay(); // 0=Sun, 1=Mon...
  const diff = wd === 0 ? -6 : 1 - wd;
  return shiftDateKey(key, diff);
}

export function getWeekDates(mondayKey) {
  return Array.from({ length: 7 }, (_, i) => shiftDateKey(mondayKey, i));
}

export function getMonthCalendarCells(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstWd = firstDay.getDay(); // 0=Sun -> index 6 in Mon-first
  const leadingBlanks = firstWd === 0 ? 6 : firstWd - 1;

  const cells = [];
  for (let i = 0; i < leadingBlanks; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(formatDateKey(new Date(year, monthIndex, d)));
  }
  return cells;
}

export function formatReadableDate(key) {
  const today = formatDateKey();
  const dt = parseDateKey(key);
  const shortDate = `${dt.getMonth() + 1}/${dt.getDate()}`;
  const wk = WEEKDAY_NAMES[dt.getDay()];
  if (key === today) return `今天 ${shortDate}(${wk})`;
  if (key === shiftDateKey(today, -1)) return `昨天 ${shortDate}(${wk})`;
  if (key === shiftDateKey(today, 1)) return `明天 ${shortDate}(${wk})`;
  return `${dt.getFullYear() !== parseDateKey(today).getFullYear() ? dt.getFullYear() + '/' : ''}${shortDate}(${wk})`;
}

export function daysBetween(fromKey, toKey) {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function formatDisplayName(settings, cloudUser) {
  const custom = String(settings?.nickname || '').trim();
  if (custom) return custom;
  const raw = String(cloudUser?.displayName || '').trim();
  if (!raw) return '已同步';
  // 若為英文全名（含空白，如 Selina Lai），優先顯示 First Name
  if (raw.includes(' ')) {
    const first = raw.split(/\s+/)[0];
    if (first) return first.slice(0, 14);
  }
  return raw.slice(0, 12);
}

/* ---------- Default State ---------- */
export function createDefaultState() {
  const todayKey = formatDateKey();
  const midtermDate = shiftDateKey(todayKey, 14);
  return {
    version: 3,
    updatedAt: Date.now(),
    settings: {
      mode: 'night',
      paletteId: 'deep-navy',
      fontSize: 'normal', // 'normal' (16px) | 'large' (18px) | 'xlarge' (20px)
      nickname: '',
      style: 'minimal', // 'minimal' | 'game'
      rankTrack: 'slayer', // 'slayer' | 'arena' | 'master' | 'hunter'
      hardcoreTimerMode: false, // 🛡️ 選配硬核自律模式：僅承認專注計時完成的任務發放存摺金幣
      keepScreenAwake: true, // 💡 專注倒數時保持螢幕常亮（Screen Wake Lock）
      weeklyTargets: {}, // 🗓️ 週計畫選填各科目標金幣 { [subjectId]: number }
      cheerQuotes: ['燃燒心靈吧！撐過這 15 分鐘就超帥！'],
      unlockRule: false,
      unlockRatio: 2,
      showExamTab: true,
      holidayAsChill: false,
      activePreset: 'school',
      wakeHour: 7,
      sleepHour: 23,
      weekdayCoins: [12, 5, 6, 5, 6, 7, 10],
      vacationCoins: 14,
      customSubjects: DEFAULT_STUDY_SUBJECTS.map((s) => ({ ...s })),
      vacationRanges: [
        { id: 'vac-winter-2027', name: '2027 寒假', start: '2027-01-21', end: '2027-02-10' },
        { id: 'vac-summer-2027', name: '2027 暑假', start: '2027-07-01', end: '2027-08-29' }
      ],
      fixedChillDays: [6]
    },
    days: {},
    exams: [
      {
        id: 'exam-sample-midterm',
        name: '下次段考（範例・可修改或隱藏）',
        type: '段考',
        date: midtermDate,
        prepWeeks: 3,
        scopeNote: '',
        hideDays: false,
        collapsed: false,
        archived: false,
        reflection: '',
        createdAt: todayKey,
        subjects: [
          { subjectId: 'math', target: 6, note: '' },
          { subjectId: 'science', target: 6, note: '' },
          { subjectId: 'english', target: 4, note: '' },
          { subjectId: 'chinese', target: 4, note: '' },
          { subjectId: 'social', target: 4, note: '' }
        ]
      }
    ],
    rewards: [
      { id: 'rew-1', title: '無罪惡感狂玩 1 小時／看一部電影', cost: 8, redeemed: 0 },
      { id: 'rew-2', title: '犒賞自己一杯喜歡的手搖飲／點心', cost: 12, redeemed: 0 }
    ],
    spentRewardCoins: 0,
    moodVault: {
      enabled: false,
      hint: '',
      entries: {},
      archivedBooks: []
    },
    collection: {
      owned: {},
      equippedCardId: null,
      pullCount: 0,
      pitySr: 0,
      pitySsr: 0,
      spentCoins: 0,
      refundCoins: 0,
      ledger: []
    }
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

export function getVacationRangeForDate(state, dateKey) {
  const ranges = state.settings?.vacationRanges || [];
  return ranges.find((r) => r && r.start && r.end && dateKey >= r.start && dateKey <= r.end) || null;
}

/**
 * 依優先順序自動判定某日的課表劇本、自由金幣與是否放飛日：
 * 1. 固定放飛日（如週六）
 * 2. 行政院國定假日／補假（依 holidayAsChill 開關決定放飛或假日金幣）
 * 3. 寒暑假／長假起迄區間
 * 4. 一般上學週課表
 */
export function resolveDateAutoSchedule(state, dateKey) {
  const wd = parseDateKey(dateKey).getDay();
  const holiday = getTaiwanHoliday(dateKey);
  const vacation = getVacationRangeForDate(state, dateKey);
  const isFixedChill = (state.settings.fixedChillDays || []).includes(wd);

  if (isFixedChill) {
    return {
      preset: vacation ? 'vacation' : 'school',
      freeCoins: getDefaultCoinsForDate(state, dateKey, vacation ? 'vacation' : 'school'),
      chillDay: true,
      reason: 'fixed_chill',
      holiday,
      vacation
    };
  }

  if (holiday && holiday.isNationalHoliday) {
    const asChill = Boolean(state.settings.holidayAsChill);
    return {
      preset: 'weekend',
      freeCoins: SCHEDULE_PRESETS.weekend.defaultCoins,
      chillDay: asChill,
      reason: asChill ? 'holiday_chill' : 'holiday',
      holiday,
      vacation
    };
  }

  if (vacation) {
    return {
      preset: 'vacation',
      freeCoins: state.settings.vacationCoins || 14,
      chillDay: false,
      reason: 'vacation',
      holiday,
      vacation
    };
  }

  const preset = state.settings.activePreset || 'school';
  return {
    preset,
    freeCoins: getDefaultCoinsForDate(state, dateKey, preset),
    chillDay: false,
    reason: 'weekday',
    holiday,
    vacation
  };
}

export function getOrInitDay(state, dateKey) {
  const auto = resolveDateAutoSchedule(state, dateKey);
  if (!state.days[dateKey]) {
    state.days[dateKey] = {
      preset: auto.preset,
      freeCoins: auto.freeCoins,
      chillDay: auto.chillDay,
      manualOverride: false,
      tasks: []
    };
  } else if (!state.days[dateKey].manualOverride) {
    // 尚未手動改過該日時，即時響應寒暑假區間、國定假日載入與放飛設定
    state.days[dateKey].preset = auto.preset;
    state.days[dateKey].freeCoins = auto.freeCoins;
    state.days[dateKey].chillDay = auto.chillDay;
  }
  return state.days[dateKey];
}

/**
 * 唯讀摘要（不建立空物件），供「本週 7 天快選條」與「月曆總覽」呈現每天已排／已完成金幣、國定假日與寒暑假
 */
export function getDaySummary(state, dateKey) {
  const day = state.days?.[dateKey];
  const auto = resolveDateAutoSchedule(state, dateKey);
  const isChill = day && day.manualOverride ? Boolean(day.chillDay) : auto.chillDay;
  let plannedStudy = 0;
  let doneStudy = 0;
  let plannedSport = 0;
  let doneSport = 0;
  let plannedPlay = 0;
  let donePlay = 0;
  let plannedAll = 0;
  let doneAll = 0;

  if (day && Array.isArray(day.tasks)) {
    day.tasks.forEach((t) => {
      const c = Number(t.coins) || 0;
      plannedAll = +(plannedAll + c).toFixed(1);
      if (t.done) doneAll = +(doneAll + c).toFixed(1);
      if (t.type === 'study') {
        plannedStudy = +(plannedStudy + c).toFixed(1);
        if (t.done) doneStudy = +(doneStudy + c).toFixed(1);
      } else if (t.type === 'sport') {
        plannedSport = +(plannedSport + c).toFixed(1);
        if (t.done) doneSport = +(doneSport + c).toFixed(1);
      } else if (t.type === 'play') {
        plannedPlay = +(plannedPlay + c).toFixed(1);
        if (t.done) donePlay = +(donePlay + c).toFixed(1);
      }
    });
  }

  const examsOnDay = (state.exams || []).filter((ex) => ex.date === dateKey && !ex.archived);
  return {
    isChill,
    holiday: auto.holiday,
    vacation: auto.vacation,
    plannedStudy,
    doneStudy,
    plannedSport,
    doneSport,
    plannedPlay,
    donePlay,
    plannedAll,
    doneAll,
    taskCount: day?.tasks?.length || 0,
    examsOnDay
  };
}

/**
 * 取得今日首頁應顯示的「備戰中且未隱藏」考試列表
 */
export function getActiveTodayExams(state, todayKey = formatDateKey()) {
  if (state.settings.showExamTab === false) return [];
  return (state.exams || []).filter((ex) => {
    if (ex.archived || ex.collapsed) return false;
    const left = daysBetween(todayKey, ex.date);
    return left >= 0 && left <= (ex.prepWeeks || 2) * 7;
  });
}

export function isExamArchived(exam, todayKey = formatDateKey()) {
  if (exam.archived) return true;
  return daysBetween(todayKey, exam.date) < 0;
}

/**
 * 找出過去 1~3 天標記「🌀 卡關」以及 6~8 天前（7 天艾賓浩斯記憶曲線）需要回顧的學習任務
 */
export function findRecentStuckTasks(state, currentDateKey = formatDateKey(), lookbackDays = 3) {
  const results = [];
  const checkOffsets = [];
  for (let d = 1; d <= lookbackDays; d++) checkOffsets.push({ offset: d, reviewType: 'recent' });
  // 艾賓浩斯 7 天記憶曲線節點（6~8 天前標記卡關、尚未點「已複習」者）
  for (let d = 6; d <= 8; d++) checkOffsets.push({ offset: d, reviewType: 'week' });

  checkOffsets.forEach(({ offset, reviewType }) => {
    const key = shiftDateKey(currentDateKey, -offset);
    const day = state?.days?.[key];
    if (!day || !Array.isArray(day.tasks)) return;
    day.tasks.forEach((t) => {
      if (t.type !== 'study' || !t.done || t.quality !== 'stuck') return;
      if (reviewType === 'recent' && t.stuckDismissed) return;
      if (reviewType === 'week' && t.weekReviewDismissed) return;
      const sub = getSubjectById(t.subjectId, state);
      results.push({
        dateKey: key,
        taskId: t.id,
        subjectId: t.subjectId,
        subjectIcon: sub.icon,
        subjectName: t.subjectNameSnapshot && sub.id === 'other' ? t.subjectNameSnapshot : sub.name,
        title: t.title,
        reviewType
      });
    });
  });
  return results.slice(0, 4);
}

/**
 * v4.0 智慧「✨ 幫我安排今天」：
 * 自動綜合考量 1) 近期考試最落後的科目、2) 過去 7 天較冷落的科目、
 * 3) 昨天標記「🌀 卡關」的補洞項目，並自動文理交替＋穿插玩樂充電金幣。
 */
export function generateSmartDayPlan(state, dateKey = formatDateKey(), totalFreeCoins = 8, includeCram = true) {
  const userSubjects = getStudySubjects(state);
  const allIds = userSubjects.map((s) => s.id);
  const isAnalytical = (s) => ['math', 'science'].includes(s.id) || /數|理|化|生|地科|物|程式/.test(s.name);

  // 1. 掃描未來 21 天內進行中考試的科目缺口
  const examDeficits = {};
  let urgentExamName = '';
  const activeExams = (state?.exams || [])
    .filter((ex) => !isExamArchived(ex, dateKey) && !ex.collapsed)
    .map((ex) => ({ ex, daysLeft: daysBetween(dateKey, ex.date) }))
    .filter((x) => x.daysLeft >= 0 && x.daysLeft <= 21)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  if (activeExams.length > 0) {
    const nearest = activeExams[0].ex;
    urgentExamName = nearest.name;
    const doneCoins = computeExamSubjectCoins(state, nearest);
    (nearest.subjects || []).forEach((s) => {
      const gap = Math.max(0, (Number(s.target) || 0) - (doneCoins[s.subjectId] || 0));
      if (gap > 0) examDeficits[s.subjectId] = gap;
    });
  }

  // 2. 掃描過去 7 天各科投入量，找出較少碰的科目
  const recentCoins = {};
  allIds.forEach((id) => {
    recentCoins[id] = 0;
  });
  for (let d = 1; d <= 7; d++) {
    const day = state?.days?.[shiftDateKey(dateKey, -d)];
    (day?.tasks || []).forEach((t) => {
      if (t.type === 'study' && t.done && recentCoins[t.subjectId] !== undefined) {
        recentCoins[t.subjectId] += Number(t.coins) || 0;
      }
    });
  }

  // 3. 排序優先清單：先考前缺口大 → 再近 7 天投入少 → 略加隨機變化
  const ranked = [...userSubjects].sort((a, b) => {
    const gapDiff = (examDeficits[b.id] || 0) - (examDeficits[a.id] || 0);
    if (Math.abs(gapDiff) >= 0.5) return gapDiff;
    const recentDiff = (recentCoins[a.id] || 0) - (recentCoins[b.id] || 0);
    if (Math.abs(recentDiff) >= 0.5) return recentDiff;
    return Math.random() - 0.5;
  });

  const analyticalQueue = ranked.filter(isAnalytical);
  const verbalQueue = ranked.filter((s) => !isAnalytical(s));
  const pickCard = (subId, preferWarmup = false) => {
    const sub = getSubjectById(subId, state);
    const pool = preferWarmup ? sub.cards.filter((c) => c.coins <= 0.5) : sub.cards;
    const src = pool.length ? pool : sub.cards;
    const card = src[Math.floor(Math.random() * src.length)];
    return { sub, card };
  };

  const targetStudyCount = totalFreeCoins >= 10 ? 5 : totalFreeCoins >= 7 ? 4 : 3;
  const tasks = [];
  const pickedNames = [];
  let used = 0;

  // 若昨天有標記「🌀 卡關」，優先排一張 0.5 枚 15 分鐘無痛補洞
  const stuckList = findRecentStuckTasks(state, dateKey, 2);
  let hasStuckReview = false;
  if (stuckList.length > 0 && used + 0.5 <= totalFreeCoins - 1) {
    const stItem = stuckList[0];
    tasks.push({
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'study',
      subjectId: stItem.subjectId,
      subjectNameSnapshot: stItem.subjectName,
      cramSub: '',
      title: `🩹 回頭補洞：${stItem.title.replace(/^🩹 回頭補洞：/, '')}`.slice(0, 56),
      coins: 0.5,
      done: false,
      countsExam: stItem.subjectId !== 'cram_hw'
    });
    used += 0.5;
    hasStuckReview = true;
  }

  // 可選加入 1 張補習班作業（避免佔滿）
  if (includeCram && totalFreeCoins >= 5 && Math.random() > 0.45) {
    const { sub, card } = pickCard('cram_hw');
    const cramChoices = getCramSubSubjects(state).filter((n) => n !== '綜合');
    tasks.push({
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'study',
      subjectId: sub.id,
      subjectNameSnapshot: sub.name,
      cramSub: cramChoices.length ? cramChoices[Math.floor(Math.random() * cramChoices.length)] : '綜合',
      title: card.title,
      coins: card.coins,
      done: false,
      countsExam: false
    });
    used += card.coins;
  }

  let aIdx = 0;
  let vIdx = 0;
  let turnAnalytical =
    analyticalQueue.length > 0 &&
    (examDeficits[analyticalQueue[0]?.id] || 0) >= (examDeficits[verbalQueue[0]?.id] || 0);
  let studySteps = tasks.length;

  while (studySteps < targetStudyCount && used < totalFreeCoins - 1.5) {
    let chosen = null;
    if (turnAnalytical && analyticalQueue.length) {
      chosen = analyticalQueue[aIdx % analyticalQueue.length];
      aIdx++;
    } else if (!turnAnalytical && verbalQueue.length) {
      chosen = verbalQueue[vIdx % verbalQueue.length];
      vIdx++;
    } else {
      chosen = ranked[(aIdx + vIdx) % ranked.length];
      aIdx++;
    }
    const preferWarmup = studySteps === 0;
    const { sub, card } = pickCard(chosen.id, preferWarmup);
    tasks.push({
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'study',
      subjectId: sub.id,
      subjectNameSnapshot: sub.name,
      cramSub: '',
      title: card.title,
      coins: card.coins,
      done: false,
      countsExam: true
    });
    if (!pickedNames.includes(sub.name)) pickedNames.push(sub.name);
    used += card.coins;
    studySteps++;
    turnAnalytical = !turnAnalytical;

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

  const reasonParts = [];
  if (urgentExamName && Object.keys(examDeficits).length) {
    reasonParts.push(`優先補強「${urgentExamName}」落後科（${pickedNames.slice(0, 2).join('、')}）`);
  } else if (pickedNames.length) {
    reasonParts.push(`文理交替安排（${pickedNames.slice(0, 3).join('、')}）`);
  }
  if (hasStuckReview) reasonParts.push('加入 15 分鐘卡關補洞');
  reasonParts.push('穿插玩樂充電');

  return {
    tasks,
    summaryReason: reasonParts.join('＋')
  };
}

/**
 * 假日／週末「文理交替＋穿插玩樂」防疲乏套餐洗牌產生器（保留相容介面）
 */
export function generateInterleavedCombo(totalFreeCoins = 8, includeCram = true, state = null) {
  return generateSmartDayPlan(state, formatDateKey(), totalFreeCoins, includeCram).tasks;
}

/**
 * 計算連勝天數（放飛日自動套保護盾，不中斷紀錄！）
 */
export function computeStreak(state, todayKey = formatDateKey()) {
  let streak = 0;
  let shielded = 0;
  for (let i = 0; i < 90; i++) {
    const key = shiftDateKey(todayKey, -i);
    const day = state.days[key];
    const auto = resolveDateAutoSchedule(state, key);
    const isChill = day && day.manualOverride ? Boolean(day.chillDay) : auto.chillDay;
    const hasCompletedStudy = day ? day.tasks.some((t) => t.type === 'study' && t.done) : false;

    if (hasCompletedStudy) {
      streak++;
    } else if (isChill) {
      shielded++;
    } else {
      if (i === 0) continue;
      break;
    }
  }
  return { streak, shielded };
}

/**
 * 週／月／年三視角戰報統計引擎
 */
export function computePeriodReport(state, period = 'week', anchorDateKey = formatDateKey()) {
  const anchorDt = parseDateKey(anchorDateKey);
  const year = anchorDt.getFullYear();
  const monthIdx = anchorDt.getMonth();

  let rangeKeys = [];
  let titleLabel = '';
  let chartBuckets = []; // { label, study, play, chill, key }
  let monthCells = [];

  if (period === 'week') {
    const monday = getMondayOfWeek(anchorDateKey);
    rangeKeys = getWeekDates(monday);
    const sun = rangeKeys[6];
    const mDt = parseDateKey(monday);
    const sDt = parseDateKey(sun);
    titleLabel = `${mDt.getMonth() + 1}/${mDt.getDate()}（一）– ${sDt.getMonth() + 1}/${sDt.getDate()}（日）`;
  } else if (period === 'month') {
    titleLabel = `${year} 年 ${monthIdx + 1} 月`;
    monthCells = getMonthCalendarCells(year, monthIdx);
    rangeKeys = monthCells.filter(Boolean);
  } else {
    titleLabel = `${year} 年全年回顧`;
    for (let m = 0; m < 12; m++) {
      const daysInM = new Date(year, m + 1, 0).getDate();
      for (let d = 1; d <= daysInM; d++) {
        rangeKeys.push(formatDateKey(new Date(year, m, d)));
      }
    }
  }

  const totals = { study: 0, sport: 0, play: 0, rest: 0, hole: 0 };
  const studyBreakdown = { cram: 0, school_hw: 0, self_study: 0 };
  const cramSubBreakdown = {};
  const selfSubjectBreakdown = {};
  const currentSubjectCoinsById = {};
  const stuckBySubjectId = {};
  let warmupDone = 0;
  let chillDaysCount = 0;
  let activeStudyDays = 0;
  let qualityClearCount = 0;
  let qualityStuckCount = 0;
  const plannedUndoneBySub = {};

  const yearMonthBuckets = Array.from({ length: 12 }, (_, m) => ({
    label: `${m + 1}月`,
    study: 0,
    sport: 0,
    play: 0,
    rest: 0,
    hole: 0,
    chill: false
  }));

  const dayMapForMonth = {};

  rangeKeys.forEach((key) => {
    const day = state.days?.[key];
    const dt = parseDateKey(key);
    let dayStudy = 0;
    let daySport = 0;
    let dayPlay = 0;
    let dayRest = 0;
    let dayHole = 0;

    const wd = dt.getDay();
    const isChill = day ? Boolean(day.chillDay) : (state.settings.fixedChillDays || []).includes(wd);
    if (day?.chillDay) chillDaysCount++;

    if (day && Array.isArray(day.tasks)) {
      day.tasks.forEach((t) => {
        if (!t.done && t.type === 'study' && t.subjectId && !['cram_hw', 'school_hw'].includes(t.subjectId)) {
          plannedUndoneBySub[t.subjectId] = (plannedUndoneBySub[t.subjectId] || 0) + 1;
        }
        if (!t.done && t.type !== 'hole') return;
        const c = Number(t.coins) || 0;
        if (totals[t.type] !== undefined) totals[t.type] = +(totals[t.type] + c).toFixed(1);
        if (t.type === 'study') {
          dayStudy = +(dayStudy + c).toFixed(1);
          if (c === 0.5) warmupDone++;
          if (t.quality === 'clear') qualityClearCount++;
          else if (t.quality === 'stuck') {
            qualityStuckCount++;
            if (t.subjectId && !['cram_hw', 'school_hw'].includes(t.subjectId)) {
              stuckBySubjectId[t.subjectId] = (stuckBySubjectId[t.subjectId] || 0) + 1;
            }
          }
          if (t.subjectId === 'cram_hw') {
            studyBreakdown.cram = +(studyBreakdown.cram + c).toFixed(1);
            const subLabel = t.cramSub || '未分類';
            cramSubBreakdown[subLabel] = +((cramSubBreakdown[subLabel] || 0) + c).toFixed(1);
          } else if (t.subjectId === 'school_hw') {
            studyBreakdown.school_hw = +(studyBreakdown.school_hw + c).toFixed(1);
          } else {
            studyBreakdown.self_study = +(studyBreakdown.self_study + c).toFixed(1);
            const sub = getSubjectById(t.subjectId, state);
            const displaySubName = t.subjectNameSnapshot && sub.id === 'other' ? t.subjectNameSnapshot : sub.name;
            selfSubjectBreakdown[displaySubName] = +((selfSubjectBreakdown[displaySubName] || 0) + c).toFixed(1);
            if (t.subjectId) {
              currentSubjectCoinsById[t.subjectId] = +((currentSubjectCoinsById[t.subjectId] || 0) + c).toFixed(1);
            }
          }
        } else if (t.type === 'sport') {
          daySport = +(daySport + c).toFixed(1);
        } else if (t.type === 'play') {
          dayPlay = +(dayPlay + c).toFixed(1);
        } else if (t.type === 'rest') {
          dayRest = +(dayRest + c).toFixed(1);
        } else if (t.type === 'hole') {
          dayHole = +(dayHole + c).toFixed(1);
        }
      });
    }

    if (dayStudy > 0) activeStudyDays++;

    if (period === 'week') {
      const focusDenom = dayStudy + dayHole;
      chartBuckets.push({
        key,
        label: WEEKDAY_NAMES[wd],
        study: dayStudy,
        sport: daySport,
        play: dayPlay,
        rest: dayRest,
        hole: dayHole,
        chill: isChill,
        focusRate: focusDenom > 0 ? Math.round((dayStudy / focusDenom) * 100) : null
      });
    } else if (period === 'month') {
      dayMapForMonth[key] = { study: dayStudy, sport: daySport, play: dayPlay, rest: dayRest, hole: dayHole, chill: isChill };
    } else {
      const m = dt.getMonth();
      yearMonthBuckets[m].study = +(yearMonthBuckets[m].study + dayStudy).toFixed(1);
      yearMonthBuckets[m].sport = +(yearMonthBuckets[m].sport + daySport).toFixed(1);
      yearMonthBuckets[m].play = +(yearMonthBuckets[m].play + dayPlay).toFixed(1);
      yearMonthBuckets[m].rest = +(yearMonthBuckets[m].rest + dayRest).toFixed(1);
      yearMonthBuckets[m].hole = +(yearMonthBuckets[m].hole + dayHole).toFixed(1);
    }
  });

  if (period === 'year') {
    chartBuckets = yearMonthBuckets.map((b) => {
      const focusDenom = b.study + b.hole;
      return {
        ...b,
        focusRate: focusDenom > 0 ? Math.round((b.study / focusDenom) * 100) : null
      };
    });
  }

  const grandTotal = +(totals.study + totals.sport + totals.play + totals.rest + totals.hole).toFixed(1);
  const periodWord = period === 'week' ? '這週' : period === 'month' ? '這個月' : '這一年';

  // v4.1 統計上一期總學習金幣＆各科投入（供雷達圖「本期實線 vs 上期虛線」＋趨勢比對）
  let prevStudy = 0;
  const prevSubjectCoinsById = {};
  const collectPrevKey = (pk) => {
    const pDay = state.days?.[pk];
    (pDay?.tasks || []).forEach((t) => {
      if (t.type === 'study' && t.done) {
        const c = Number(t.coins) || 0;
        prevStudy = +(prevStudy + c).toFixed(1);
        if (t.subjectId && !['cram_hw', 'school_hw'].includes(t.subjectId)) {
          prevSubjectCoinsById[t.subjectId] = +((prevSubjectCoinsById[t.subjectId] || 0) + c).toFixed(1);
        }
      }
    });
  };
  if (period === 'week') {
    const prevMonday = shiftDateKey(getMondayOfWeek(anchorDateKey), -7);
    for (let i = 0; i < 7; i++) collectPrevKey(shiftDateKey(prevMonday, i));
  } else if (period === 'month') {
    const prevM = parseDateKey(shiftMonthKey(anchorDateKey, -1));
    getMonthCalendarCells(prevM.getFullYear(), prevM.getMonth()).filter(Boolean).forEach(collectPrevKey);
  } else {
    const prevY = year - 1;
    for (let m = 0; m < 12; m++) {
      const daysInM = new Date(prevY, m + 1, 0).getDate();
      for (let d = 1; d <= daysInM; d++) collectPrevKey(formatDateKey(new Date(prevY, m, d)));
    }
  }

  // 雷達圖資料序列（自動同步使用者自訂科目）
  const userStudySubjects = getStudySubjects(state);
  const radarSubjects = userStudySubjects.map((sub) => ({
    id: sub.id,
    name: sub.name,
    icon: sub.icon,
    current: currentSubjectCoinsById[sub.id] || 0,
    prev: prevSubjectCoinsById[sub.id] || 0
  }));

  const overallFocusDenom = totals.study + totals.hole;
  const avgFocusRate = overallFocusDenom > 0 ? Math.round((totals.study / overallFocusDenom) * 100) : null;

  const coachTips = [];
  if (grandTotal === 0) {
    coachTips.push(`${periodWord}還沒有完成紀錄！試著在今日點「✨ 幫我安排今天」或排 1 張 0.5 枚（15 分鐘）暖身任務，再配 1 枚玩樂金幣最無痛。`);
  } else {
    if (totals.study > 0 && totals.play > 0) {
      coachTips.push(`${periodWord}你拿下了 ${totals.study} 枚學習金幣（共 ${activeStudyDays} 天有推進${avgFocusRate !== null ? `・專注淨效率 ${avgFocusRate}%` : ''}），同時享受了 ${totals.play} 枚玩樂金幣，勞逸平衡做得很好！`);
    } else if (totals.study > 0) {
      coachTips.push(`${periodWord}累積了 ${totals.study} 枚學習金幣${avgFocusRate !== null ? `（專注淨效率 ${avgFocusRate}%）` : ''}！別忘了幫自己排幾枚 🔵 玩樂金幣，適當放鬆大腦吸收更快喔。`);
    } else {
      coachTips.push(`${periodWord}主要在休息與玩樂充電，準備開工時從 0.5 枚暖身卡開始最順手！`);
    }

    if ((period === 'week' || period === 'month') && prevStudy > 0 && totals.study > 0) {
      const diffPct = Math.round(((totals.study - prevStudy) / prevStudy) * 100);
      const prevWord = period === 'week' ? '上週' : '上個月';
      if (diffPct >= 15) {
        coachTips.push(`📈 學習投入比${prevWord}提升了 ${diffPct}%（${prevStudy} → ${totals.study} 枚），節奏越抓越穩！`);
      } else if (diffPct <= -25) {
        coachTips.push(`🌿 學習投入比${prevWord}少了約 ${Math.abs(diffPct)}%，這期比較忙或累的話很正常，改用 15 分鐘暖身卡維持手感就很棒。`);
      }
    }

    // 學霸診斷 1：偏科／逃避弱科雷達分析
    if (studyBreakdown.self_study >= 2 && radarSubjects.length >= 3) {
      const sortedRadar = [...radarSubjects].sort((a, b) => b.current - a.current);
      const topSub = sortedRadar[0];
      const zeroSubs = sortedRadar.filter((s) => s.current === 0);
      const topShare = topSub.current / Math.max(0.5, studyBreakdown.self_study);
      if (topShare >= 0.45 && zeroSubs.length > 0) {
        const missNames = zeroSubs.slice(0, 2).map((s) => `${s.icon}${s.name}`).join('、');
        coachTips.push(`🕸️ 學霸偏科雷達：「${topSub.icon}${topSub.name}」佔了自主時間的 ${Math.round(topShare * 100)}%，而 ${missNames} 本期還是 0 枚——建議下週穿插 15 分鐘破冰卡，把雷達圖凹陷的角補起來！`);
      }
    }

    // 學霸診斷 2：高卡關率 → 費曼學習法（觀念 vs 刷題）
    const heavyStuck = Object.entries(stuckBySubjectId).sort((a, b) => b[1] - a[1])[0];
    if (heavyStuck && heavyStuck[1] >= 2) {
      const stSub = getSubjectById(heavyStuck[0], state);
      coachTips.push(`🧠 費曼診斷：「${stSub.icon}${stSub.name}」本期標記了 ${heavyStuck[1]} 次「🌀 卡關」——頂大學霸心法建議先暫停狂刷題，改用 15 分鐘「闔書自己講一遍」找出觀念漏洞，效率會比硬刷快 3 倍！`);
    }

    const stalledEntry = Object.entries(plannedUndoneBySub).find(([, cnt]) => cnt >= 3);
    if (stalledEntry) {
      const stalledSub = getSubjectById(stalledEntry[0], state);
      coachTips.push(`🧩 「${stalledSub.icon} ${stalledSub.name}」近期有 ${stalledEntry[1]} 張未完成，建議下次先換成 0.5 枚（15 分鐘）最輕的破冰卡降低起手難度。`);
    }

    const todayKey = formatDateKey();
    const soonExam = (state.exams || [])
      .filter((ex) => !isExamArchived(ex, todayKey) && !ex.collapsed)
      .map((ex) => ({ ex, dLeft: daysBetween(todayKey, ex.date) }))
      .filter((x) => x.dLeft >= 0 && x.dLeft <= 14)
      .sort((a, b) => a.dLeft - b.dLeft)[0];

    if (soonExam) {
      const doneMap = computeExamSubjectCoins(state, soonExam.ex);
      const lagging = (soonExam.ex.subjects || [])
        .map((s) => ({
          id: s.subjectId,
          gap: Math.max(0, (Number(s.target) || 0) - (doneMap[s.subjectId] || 0))
        }))
        .filter((s) => s.gap > 0)
        .sort((a, b) => b.gap - a.gap)[0];
      if (lagging) {
        const lSub = getSubjectById(lagging.id, state);
        coachTips.push(`🎯 「${soonExam.ex.name}」倒數 ${soonExam.dLeft} 天，「${lSub.icon} ${lSub.name}」還差 ${lagging.gap} 枚，接下來可優先排進每日計畫。`);
      }
    }

    if (totals.sport >= 2) {
      coachTips.push(`🏃 ${periodWord}安排了 ${totals.sport} 枚運動金幣！身體動起來，大腦記憶與抗壓力都會明顯變強！`);
    } else if (period === 'week' && totals.sport === 0 && totals.study >= 3) {
      coachTips.push(`🏃 這週還沒排「運動金幣」喔——試著穿插 0.5～1 枚打球、慢跑或伸展，動一動回來念書效率更高！`);
    }

    if (warmupDone >= 2) {
      coachTips.push(`🔥 靠「15 分鐘暖身」成功啟動了 ${warmupDone} 次，打破拖延超讚！`);
    }
    if (qualityStuckCount > 0 && !(heavyStuck && heavyStuck[1] >= 2)) {
      coachTips.push(`🩹 本期你誠實標記了 ${qualityStuckCount} 次「🌀 卡關」，系統會在隔天與 7 天後悄悄提醒你補洞複習！`);
    }
    if (studyBreakdown.cram > studyBreakdown.self_study && studyBreakdown.cram >= 2) {
      coachTips.push(`🏫 補習作業佔比高於自主輸出（${studyBreakdown.cram} vs ${studyBreakdown.self_study} 枚）——學霸提醒：聽課趕作業只是輸入，考前一定要留時間給自己動手訂正與整理！`);
    } else if (totals.hole >= 2) {
      coachTips.push(`⚫ 誠實記下了 ${totals.hole} 枚黑洞時間非常棒——看見它就是贏過它的一半！`);
    }
  }

  const insight = coachTips.join(' ');

  return {
    period,
    titleLabel,
    totals,
    grandTotal,
    studyBreakdown,
    cramSubBreakdown,
    selfSubjectBreakdown,
    radarSubjects,
    avgFocusRate,
    warmupDone,
    chillDaysCount,
    activeStudyDays,
    qualityClearCount,
    qualityStuckCount,
    prevStudy,
    coachTips,
    chartBuckets,
    monthCells,
    dayMapForMonth,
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

/**
 * v4.3.1 講義／大範圍倒推小幫手計算器（自動 mask 放飛日＋即時動態重算）：
 * - 逐日掃描 todayKey ～ 考前一天，自動扣除固定放飛日、國定假日放飛與手動放飛日
 * - 剩餘 >= 7 天顯示「每週建議枚數」；剩餘 < 7 天（最後衝刺期）自動切換為「平均每個可讀日幾枚」
 */
export function computeScopeWeeklySuggestion({
  state = null,
  remainingAmount,
  unit = '回',
  rate = 1,
  examDateKey,
  todayKey = formatDateKey()
}) {
  const rem = Math.max(0, Number(remainingAmount) || 0);
  const r = Math.max(0.1, Number(rate) || 1);
  const rawDaysLeft = Math.max(0, daysBetween(todayKey, examDateKey || shiftDateKey(todayKey, 14)));
  const daysLeft = Math.max(1, rawDaysLeft);

  let chillDaysMasked = 0;
  let studyDaysLeft = 0;
  let totalFreeCoinsInWindow = 0;

  if (state && rawDaysLeft > 0) {
    for (let i = 0; i < rawDaysLeft; i++) {
      const k = shiftDateKey(todayKey, i);
      const dayObj = state.days?.[k];
      const auto = resolveDateAutoSchedule(state, k);
      const isChill = dayObj && dayObj.manualOverride ? Boolean(dayObj.chillDay) : auto.chillDay;
      if (isChill) {
        chillDaysMasked++;
      } else {
        studyDaysLeft++;
        const fc = dayObj && dayObj.manualOverride ? Number(dayObj.freeCoins) || 0 : auto.freeCoins;
        totalFreeCoinsInWindow = +(totalFreeCoinsInWindow + fc).toFixed(1);
      }
    }
  } else {
    studyDaysLeft = daysLeft;
  }

  const effectiveStudyDays = Math.max(1, studyDaysLeft);
  const totalCoinsNeeded = +(unit === '頁' ? rem / r : rem * r).toFixed(1);
  const isFinalSprint = daysLeft < 7;
  const weeksLeft = +(daysLeft / 7).toFixed(1);

  const perStudyDayCoins = Math.max(0.5, Math.ceil((totalCoinsNeeded / effectiveStudyDays) * 2) / 2);
  const perStudyDayAmount = +(rem / effectiveStudyDays).toFixed(1);

  const weeklyCoinsRaw = isFinalSprint ? totalCoinsNeeded : totalCoinsNeeded / Math.max(1, weeksLeft);
  const weeklyCoins = Math.max(0.5, Math.ceil(weeklyCoinsRaw * 2) / 2);
  const weeklyAmount = isFinalSprint ? rem : +(rem / Math.max(1, weeksLeft)).toFixed(1);

  const isTight = Boolean(state && totalFreeCoinsInWindow > 0 && totalCoinsNeeded > totalFreeCoinsInWindow * 0.7);
  const chillNote = chillDaysMasked > 0 ? `已扣 ${chillDaysMasked} 天放飛→實剩 ${studyDaysLeft} 可讀日` : `實剩 ${studyDaysLeft} 可讀日`;
  const summaryLine = isFinalSprint
    ? `剩 ${daysLeft} 天（${chillNote}）：還需 ${totalCoinsNeeded} 枚，平均 ${perStudyDayCoins} 枚／可讀日（約 ${perStudyDayAmount} ${unit}/日）`
    : `剩 ${daysLeft} 天（約 ${weeksLeft} 週・${chillNote}）：建議每週 ${weeklyCoins} 枚（約 ${weeklyAmount} ${unit}/週）`;

  return {
    daysLeft,
    studyDaysLeft,
    chillDaysMasked,
    weeksLeft,
    isFinalSprint,
    totalCoinsNeeded,
    totalFreeCoinsInWindow,
    isTight,
    weeklyAmount,
    weeklyCoins,
    perStudyDayCoins,
    perStudyDayAmount,
    summaryLine
  };
}

/**
 * v4.3 週計畫總覽板統計引擎：
 * 俯瞰整週（一～日）每天剩餘容量、各科已排／已完成金幣、本週目標與現實容量健檢。
 */
export function computeWeekPlanOverview(state, mondayKey, todayKey = formatDateKey()) {
  const weekKeys = getWeekDates(mondayKey);
  const userSubjects = getStudySubjects(state);
  const manualTargets = state?.settings?.weeklyTargets || {};

  // 從進行中考試自動彙整有設定倒推週目標的科目（若已設 scopeRemaining 則即時動態重算，即時響應放飛日變動！）
  const examSuggestedTargets = {};
  (state?.exams || []).forEach((ex) => {
    if (isExamArchived(ex, todayKey) || ex.collapsed) return;
    (ex.subjects || []).forEach((s) => {
      let wCoins = 0;
      if (Number(s.scopeRemaining) > 0) {
        wCoins = computeScopeWeeklySuggestion({
          state,
          remainingAmount: s.scopeRemaining,
          unit: s.scopeUnit || '回',
          rate: s.scopeRate || 1,
          examDateKey: ex.date,
          todayKey
        }).weeklyCoins;
      } else if (Number(s.weeklyTarget) > 0) {
        wCoins = Number(s.weeklyTarget);
      }
      if (wCoins > 0) {
        examSuggestedTargets[s.subjectId] = +((examSuggestedTargets[s.subjectId] || 0) + wCoins).toFixed(1);
      }
    });
  });

  const plannedBySubject = {};
  const doneBySubject = {};
  userSubjects.forEach((s) => {
    plannedBySubject[s.id] = 0;
    doneBySubject[s.id] = 0;
  });

  let totalWeekFreeCoins = 0;
  let totalWeekPlannedCoins = 0;
  let totalWeekStudyPlanned = 0;
  let totalWeekSportPlanned = 0;
  let totalWeekPlayPlanned = 0;

  const days = weekKeys.map((key, idx) => {
    const auto = resolveDateAutoSchedule(state, key);
    const dayObj = state?.days?.[key];
    const isChill = dayObj && dayObj.manualOverride ? Boolean(dayObj.chillDay) : auto.chillDay;
    const freeCoins = isChill ? 0 : dayObj && dayObj.manualOverride ? Number(dayObj.freeCoins) || 0 : auto.freeCoins;
    const tasks = Array.isArray(dayObj?.tasks) ? dayObj.tasks : [];
    const usedCoins = +tasks.reduce((acc, t) => acc + (Number(t.coins) || 0), 0).toFixed(1);

    totalWeekFreeCoins = +(totalWeekFreeCoins + freeCoins).toFixed(1);
    totalWeekPlannedCoins = +(totalWeekPlannedCoins + usedCoins).toFixed(1);

    tasks.forEach((t) => {
      const c = Number(t.coins) || 0;
      if (t.type === 'study') {
        totalWeekStudyPlanned = +(totalWeekStudyPlanned + c).toFixed(1);
        if (t.subjectId && plannedBySubject[t.subjectId] !== undefined) {
          plannedBySubject[t.subjectId] = +(plannedBySubject[t.subjectId] + c).toFixed(1);
          if (t.done) doneBySubject[t.subjectId] = +(doneBySubject[t.subjectId] + c).toFixed(1);
        }
      } else if (t.type === 'sport') {
        totalWeekSportPlanned = +(totalWeekSportPlanned + c).toFixed(1);
      } else if (t.type === 'play') {
        totalWeekPlayPlanned = +(totalWeekPlayPlanned + c).toFixed(1);
      }
    });

    return {
      key,
      weekdayLabel: MON_FIRST_LABELS[idx],
      isToday: key === todayKey,
      isPast: key < todayKey,
      isChill,
      holiday: auto.holiday,
      vacation: auto.vacation,
      freeCoins,
      usedCoins,
      remainingCoins: Math.max(0, +(freeCoins - usedCoins).toFixed(1)),
      tasks
    };
  });

  const subjectRows = userSubjects.map((sub) => {
    const target = Number(manualTargets[sub.id]) || Number(examSuggestedTargets[sub.id]) || 0;
    const planned = plannedBySubject[sub.id] || 0;
    const done = doneBySubject[sub.id] || 0;
    return {
      id: sub.id,
      name: sub.name,
      icon: sub.icon,
      planned,
      done,
      target,
      deficit: Math.max(0, +(target - planned).toFixed(1))
    };
  });

  const totalTargetDemand = +subjectRows.reduce((acc, r) => acc + r.target, 0).toFixed(1);
  const isOverloaded = totalTargetDemand > 0 && totalTargetDemand > totalWeekFreeCoins;

  return {
    mondayKey,
    weekKeys,
    days,
    subjectRows,
    totalWeekFreeCoins,
    totalWeekPlannedCoins,
    totalWeekStudyPlanned,
    totalWeekSportPlanned,
    totalWeekPlayPlanned,
    totalTargetDemand,
    isOverloaded
  };
}

/**
 * v4.3 一鍵「✨ 幫我排這週剩下幾天」：
 * 僅針對該週 >= todayKey 且非放飛日、尚有空檔的日子，優先填入各科缺口＋文理交替＋運動／玩樂充電。
 */
export function generateRemainingWeekPlan(state, mondayKey, todayKey = formatDateKey()) {
  const overview = computeWeekPlanOverview(state, mondayKey, todayKey);
  const fillableDays = overview.days.filter((d) => !d.isPast && !d.isChill && d.remainingCoins >= 1);
  if (!fillableDays.length) {
    return { addedCount: 0, msg: '這週剩餘的可排日期都已排滿或皆為放飛日囉！' };
  }

  // 建立待排優先佇列：先塞有目標缺口的科目，再補本週還沒排到的科目
  const deficitQueue = [];
  overview.subjectRows
    .filter((r) => r.deficit > 0)
    .sort((a, b) => b.deficit - a.deficit)
    .forEach((r) => {
      let left = r.deficit;
      while (left >= 0.5) {
        const chunk = left >= 1 ? 1 : 0.5;
        deficitQueue.push({ subjectId: r.id, coins: chunk });
        left = +(left - chunk).toFixed(1);
      }
    });

  // 若沒設任何週目標，幫每個尚未排到的科目各補 1 枚文理交替
  if (!deficitQueue.length) {
    overview.subjectRows
      .filter((r) => r.planned === 0)
      .forEach((r) => deficitQueue.push({ subjectId: r.id, coins: 1 }));
  }

  let addedCount = 0;
  let sportAdded = overview.totalWeekSportPlanned >= 2;
  let qIdx = 0;

  fillableDays.forEach((dInfo) => {
    const dayObj = getOrInitDay(state, dInfo.key);
    let rem = dInfo.remainingCoins;
    // 每天最多自動幫塞 2~3 張卡片，保留彈性不塞爆！
    let dayAdded = 0;

    while (rem >= 1 && dayAdded < 2 && qIdx < deficitQueue.length) {
      const next = deficitQueue[qIdx++];
      const sub = getSubjectById(next.subjectId, state);
      const card = sub.cards.find((c) => c.coins === next.coins) || sub.cards[0];
      dayObj.tasks.push({
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'study',
        subjectId: sub.id,
        subjectNameSnapshot: sub.name,
        cramSub: '',
        title: card.title,
        coins: next.coins,
        done: false,
        countsExam: true
      });
      rem = +(rem - next.coins).toFixed(1);
      dayAdded++;
      addedCount++;
    }

    // 若本週還缺運動，挑一個有空檔的剩餘日穿插 1 枚運動
    if (!sportAdded && rem >= 1) {
      dayObj.tasks.push({
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'sport',
        subjectId: '',
        cramSub: '',
        title: '🏀 打籃球／慢跑運動充電',
        coins: 1,
        done: false,
        countsExam: false
      });
      rem = +(rem - 1).toFixed(1);
      sportAdded = true;
      addedCount++;
    }
  });

  return {
    addedCount,
    msg: addedCount > 0
      ? `✨ 已為這週剩餘空檔自動安排 ${addedCount} 張任務卡（含缺口補強與運動），隨時可微調或挪日子！`
      : '這週各科都已經排得很均衡囉！'
  };
}

/**
 * v4.3 產生標準 RFC-5545 行事曆提醒檔（.ics），支援 iPhone / Android 原生鬧鐘提醒並附回連網址！
 */
export function buildCalendarIcsContent({
  title = '🪙 金幣時間開工提醒',
  dateKey = formatDateKey(),
  timeHHMM = '19:30',
  durationMinutes = 30,
  description = '打開 CoinTime 陪讀夥伴，開始今天的專注金幣吧！',
  url = 'https://selina0937.github.io/cointime/'
}) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = String(timeHHMM || '19:30').split(':').map(Number);
  const startDt = new Date(y, (m || 1) - 1, d || 1, hh || 19, mm || 30, 0);
  const endDt = new Date(startDt.getTime() + Math.max(15, Number(durationMinutes) || 30) * 60000);

  const fmtLocal = (dt) =>
    `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}T${String(dt.getHours()).padStart(2, '0')}${String(dt.getMinutes()).padStart(2, '0')}00`;
  const escIcs = (str) => String(str || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const uid = `cointime-${dateKey}-${Date.now()}@cointime.local`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CoinTime//Study Planner v4.3//ZH',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${fmtLocal(new Date())}`,
    `DTSTART:${fmtLocal(startDt)}`,
    `DTEND:${fmtLocal(endDt)}`,
    `SUMMARY:${escIcs(title)}`,
    `DESCRIPTION:${escIcs(description + '\n\n點此開啟金幣時間：' + url)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escIcs('再 10 分鐘準備開工：' + title)}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escIcs('時間到！打開 CoinTime 領取金幣：' + title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ];
  return lines.join('\r\n');
}
