import {
  PALETTES,
  FONT_SIZES,
  SCHEDULE_PRESETS,
  WEEKDAY_NAMES,
  MON_FIRST_LABELS,
  CRAM_SUB_SUBJECTS,
  SUBJECT_MENU,
  QUICK_NON_STUDY_CARDS,
  getSubjectById,
  getPaletteById,
  formatDateKey,
  parseDateKey,
  formatReadableDate,
  shiftDateKey,
  shiftMonthKey,
  shiftYearKey,
  getMondayOfWeek,
  getWeekDates,
  getMonthCalendarCells,
  daysBetween,
  getDefaultCoinsForDate,
  getOrInitDay,
  getDaySummary,
  resolveDateAutoSchedule,
  formatDisplayName,
  getActiveTodayExams,
  isExamArchived,
  generateInterleavedCombo,
  computeStreak,
  computePeriodReport,
  computeExamSubjectCoins,
  computeRewardBalance
} from './data.js';
import {
  preloadTaiwanHolidays,
  loadTaiwanHolidaysForYear,
  isHolidayYearLoaded,
  getLoadedHolidayYears
} from './holidays.js';
import { storage } from './storage.js';
import { FocusTimer, formatClock } from './timer.js';

/* ---------- App Runtime State ---------- */
let appState = storage.loadLocal();
let currentDateKey = formatDateKey();
let currentTab = 'today'; // 'today' | 'report' | 'exam' | 'settings'
let cloudUser = null;
let cloudAvailable = false;

// Report view state
let reportPeriod = 'week'; // 'week' | 'month' | 'year'
let reportAnchorKey = formatDateKey();

// Exam sub-tab state
let examFilter = 'active'; // 'active' | 'history'

// Calendar modal browsing state
let calMonthDateKey = formatDateKey();
let calPreviewDateKey = formatDateKey();

// Add Coin Sheet state
let sheetType = 'study';
let sheetCoins = 0.5;
let sheetSubjectId = 'math';
let sheetCramSub = '';
let sheetCountsExam = false;

// Active Focus Timer context
let activeTimerTaskId = null;
let activeTimerFinishedHalf = false;

const focusTimer = new FocusTimer({
  onTick: (remaining) => {
    const clockEl = document.getElementById('live-timer-clock');
    if (clockEl) clockEl.textContent = formatClock(remaining);
  },
  onFinish: () => {
    handleTimerFinished();
  }
});

/* ---------- Helpers ---------- */
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function saveAndRender() {
  storage.saveState(appState);
  applyTheme();
  renderAll();
}

let toastTimeout = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.add('hidden'), 2400);
}

function applyTheme() {
  const { mode, paletteId, fontSize } = appState.settings;
  const palette = getPaletteById(mode, paletteId);
  document.documentElement.dataset.font = fontSize || 'normal';
  document.body.dataset.mode = mode;
  document.body.dataset.palette = palette.id;
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', palette.bg);
}

function getTypeColorVar(type) {
  if (type === 'play') return 'var(--play)';
  if (type === 'rest') return 'var(--rest)';
  if (type === 'hole') return 'var(--hole)';
  return 'var(--study)';
}

function getTypeInkVar(type) {
  if (type === 'play') return 'var(--play-ink)';
  if (type === 'rest') return 'var(--rest-ink)';
  if (type === 'hole') return 'var(--hole-ink)';
  return 'var(--study-ink)';
}

function getTaskLabel(task) {
  if (task.type === 'play') return '🔵 盡情玩樂';
  if (task.type === 'rest') return '🟢 充電休息';
  if (task.type === 'hole') return '⚫ 黑洞時間';
  const sub = getSubjectById(task.subjectId);
  if (task.subjectId === 'cram_hw' && task.cramSub) {
    return `${sub.icon} ${sub.name}・${task.cramSub}`;
  }
  return `${sub.icon} ${sub.name}`;
}

/* ---------- Header & Bottom Nav ---------- */
function renderHeader() {
  const header = document.getElementById('app-header');
  const day = getOrInitDay(appState, currentDateKey);
  const { mode } = appState.settings;

  const displayName = formatDisplayName(appState.settings, cloudUser);
  const customNickname = String(appState.settings.nickname || '').trim();

  const userChip = cloudUser
    ? `<button data-action="go-settings" class="pill" title="${esc(cloudUser.displayName || cloudUser.email || '已登入')}">
         <span style="color:var(--rest)">●</span>
         <span class="user-name-truncate">${esc(displayName)}</span>
       </button>`
    : cloudAvailable
    ? `<button data-action="google-signin" class="pill" style="border-color:var(--study); color:var(--study)" title="使用 Google 帳號登入同步">
         <span>${customNickname ? esc(customNickname) : 'G 登入'}</span>
       </button>`
    : `<button data-action="go-settings" class="pill pill-subtle" title="登入與設定">
         <span class="user-name-truncate">${customNickname ? esc(customNickname) : '本機'}</span>
       </button>`;

  header.innerHTML = `
    <div class="header-row">
      <div class="row" style="gap:4px">
        ${
          currentTab === 'today'
            ? `
              <button data-action="shift-date" data-delta="-1" class="btn-icon" aria-label="前一天">‹</button>
              <button data-action="open-calendar-modal" class="pill" title="展開月曆計畫總覽">
                <span>📅 ${esc(formatReadableDate(currentDateKey))}</span>
                <span class="muted">▾</span>
              </button>
              <button data-action="shift-date" data-delta="1" class="btn-icon" aria-label="後一天">›</button>
            `
            : `
              <div class="row" style="gap:7px">
                <span style="font-size:1.25rem">🪙</span>
                <span class="font-bold text-base">金幣時間</span>
              </div>
            `
        }
      </div>
      <div class="row" style="gap:4px">
        ${
          currentTab === 'today'
            ? `
              <button data-action="toggle-chill" class="pill ${day.chillDay ? 'pill-subtle' : ''}"
                style="${day.chillDay ? 'border-color:var(--rest); color:var(--rest)' : ''}">
                <span>🌴${day.chillDay ? '放飛中' : '放飛'}</span>
              </button>
            `
            : ''
        }
        <button data-action="toggle-mode" class="btn-icon" aria-label="切換日夜護眼模式" title="切換日／夜護眼模式">
          ${mode === 'day' ? '🌙' : '☀️'}
        </button>
        ${userChip}
      </div>
    </div>
  `;
}

function renderNav() {
  const nav = document.getElementById('app-nav');
  const showExam = appState.settings.showExamTab !== false;
  if (!showExam && currentTab === 'exam') currentTab = 'today';

  const items = [
    { id: 'today', icon: '🪙', label: '今日' },
    { id: 'report', icon: '📊', label: '戰報' },
    ...(showExam ? [{ id: 'exam', icon: '🎯', label: '考試' }] : []),
    { id: 'settings', icon: '⚙️', label: '設定' }
  ];

  nav.style.gridTemplateColumns = `repeat(${items.length}, 1fr)`;
  nav.innerHTML = items
    .map(
      (item) => `
      <button data-action="switch-tab" data-tab="${item.id}" class="nav-item ${currentTab === item.id ? 'active' : ''}">
        <span class="nav-icon">${item.icon}</span>
        <span>${item.label}</span>
      </button>
    `
    )
    .join('');
}

/* ---------- Tab 1: Today ---------- */
function renderWeekStrip() {
  const todayKey = formatDateKey();
  const monday = getMondayOfWeek(currentDateKey);
  const weekKeys = getWeekDates(monday);

  return `
    <section class="week-strip" aria-label="本週計畫總覽">
      ${weekKeys
        .map((key, idx) => {
          const dt = parseDateKey(key);
          const sum = getDaySummary(appState, key);
          const selected = key === currentDateKey;
          const isToday = key === todayKey;

          let indicator = '';
          if (sum.examsOnDay.length > 0) {
            indicator += '<span title="考試日">🎯</span>';
          } else if (sum.holiday && sum.holiday.isNationalHoliday && sum.plannedStudy === 0) {
            indicator += `<span style="color:var(--rest); font-weight:700" title="${esc(sum.holiday.name)}">${esc(sum.holiday.shortName.slice(0, 2))}</span>`;
          } else if (sum.isChill && sum.plannedStudy === 0) {
            indicator += '<span title="放飛日">🌴</span>';
          } else {
            if (sum.plannedStudy > 0) {
              indicator += `<span class="dot" style="background:var(--study); opacity:${sum.doneStudy >= sum.plannedStudy ? 1 : 0.45}" title="學習 ${sum.doneStudy}/${sum.plannedStudy} 枚"></span>`;
            }
            if (sum.plannedPlay > 0) {
              indicator += `<span class="dot" style="background:var(--play)" title="玩樂 ${sum.plannedPlay} 枚"></span>`;
            }
            if (!indicator && sum.vacation) {
              indicator += `<span title="${esc(sum.vacation.name)}">🏖️</span>`;
            }
          }

          return `
            <button data-action="select-date" data-key="${key}" class="week-cell ${selected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}">
              <span class="week-cell-wd">${MON_FIRST_LABELS[idx]}</span>
              <span class="week-cell-num" style="${isToday ? 'color:var(--study)' : ''}">${dt.getDate()}</span>
              <span class="week-dots">${indicator}</span>
            </button>
          `;
        })
        .join('')}
    </section>
  `;
}

function renderTodayExamBanner() {
  const todayKey = formatDateKey();
  const activeExams = getActiveTodayExams(appState, todayKey);
  if (!activeExams.length) return '';

  const ex = activeExams[0];
  const left = daysBetween(todayKey, ex.date);
  const coinCounts = computeExamSubjectCoins(appState, ex);
  const totalDone = (ex.subjects || []).reduce((acc, s) => acc + (coinCounts[s.subjectId] || 0), 0);
  const totalTarget = (ex.subjects || []).reduce((acc, s) => acc + (Number(s.target) || 0), 0);
  const extraCount = activeExams.length > 1 ? ` (+${activeExams.length - 1})` : '';

  const leftText = ex.hideDays
    ? '備戰中'
    : left === 0
    ? '就是今天！'
    : `倒數 ${left} 天`;

  return `
    <button data-action="switch-tab" data-tab="exam" class="exam-today-banner" title="點此查看或隱藏考試雷達">
      <div class="row-wrap" style="gap:6px; min-width:0">
        <span class="font-bold text-sm" style="color:var(--study)">🎯 ${esc(ex.name)}${extraCount}</span>
        <span class="tag">${leftText}</span>
      </div>
      <div class="row" style="gap:6px; flex-shrink:0">
        <span class="text-xs font-bold muted">${+totalDone.toFixed(1)}/${totalTarget} 枚</span>
        <span class="muted">›</span>
      </div>
    </button>
  `;
}

function renderToday(main) {
  const day = getOrInitDay(appState, currentDateKey);
  const autoInfo = resolveDateAutoSchedule(appState, currentDateKey);
  const { style, unlockRule, unlockRatio } = appState.settings;
  const { streak } = computeStreak(appState);

  const dayContextBadges = [];
  if (autoInfo.holiday && autoInfo.holiday.isNationalHoliday) {
    dayContextBadges.push(`<span class="tag" style="color:var(--rest)">🇹🇼 ${esc(autoInfo.holiday.name)}</span>`);
  } else if (autoInfo.holiday && autoInfo.holiday.isMakeupWork) {
    dayContextBadges.push(`<span class="tag muted">🇹🇼 ${esc(autoInfo.holiday.name)}</span>`);
  }
  if (autoInfo.vacation) {
    dayContextBadges.push(`<span class="tag" style="color:var(--play)">🏖️ ${esc(autoInfo.vacation.name)}</span>`);
  }
  const dayContextHtml = dayContextBadges.length
    ? `<div class="row-wrap" style="gap:6px; margin-bottom:6px">${dayContextBadges.join('')}</div>`
    : '';

  const cloudInviteHtml =
    cloudAvailable && !cloudUser
      ? `
        <section class="card card-compact row" style="border-color:color-mix(in srgb, var(--play) 45%, var(--border))">
          <div style="min-width:0">
            <div class="text-sm font-bold">☁️ 登入 Google 帳號開啟跨裝置同步</div>
            <div class="text-xs muted">手機、平板、電腦資料自動同步，共用電腦也不混在一起</div>
          </div>
          <button data-action="google-signin" class="btn btn-primary text-xs" style="padding:8px 12px">G 登入</button>
        </section>
      `
      : '';

  const weekStripHtml = renderWeekStrip();
  const examBannerHtml = renderTodayExamBanner();

  if (day.chillDay) {
    const chillReasonText =
      autoInfo.holiday && autoInfo.holiday.isNationalHoliday
        ? `🇹🇼 今天是 ${esc(autoInfo.holiday.name)}（已套用國定假日放飛）`
        : '上課跟補習都辛苦了！這段寶貴時間完全屬於你自己。';
    main.innerHTML = `
      ${cloudInviteHtml}
      ${weekStripHtml}
      <section class="card chill-hero">
        <div style="font-size:3.2rem; line-height:1">🌴</div>
        <h1 class="text-xl font-bold" style="margin:0">今天是合法放飛日！</h1>
        <p class="text-sm muted" style="margin:0; max-width:360px">
          ${chillReasonText}<br />
          今天不排學習金幣、不計算黑洞，想看影片、打手遊或放空就痛快享受吧！
        </p>
        <div class="chill-badge">
          🛡️ 連勝保護盾運作中${streak > 0 ? `（${streak} 天紀錄安全保留）` : ''}
        </div>
        <div class="row-wrap" style="justify-content:center; margin-top:8px">
          <button data-action="toggle-chill" class="btn btn-outline text-sm">切換回一般金幣日</button>
          <button data-action="open-add-sheet" data-bonus="1" class="btn btn-subtle text-sm">＋ 臨時投 0.5 枚暖身</button>
        </div>
      </section>
    `;
    return;
  }

  const studyDone = day.tasks
    .filter((t) => t.type === 'study' && t.done)
    .reduce((sum, t) => sum + (Number(t.coins) || 0), 0);
  const playDone = day.tasks
    .filter((t) => t.type === 'play' && t.done)
    .reduce((sum, t) => sum + (Number(t.coins) || 0), 0);
  const usedCoins = day.tasks.reduce((sum, t) => sum + (Number(t.coins) || 0), 0);
  const remaining = Math.max(0, +(day.freeCoins - usedCoins).toFixed(1));
  const presetMeta = SCHEDULE_PRESETS[day.preset] || SCHEDULE_PRESETS.school;

  const ratio = Number(unlockRatio) || 2;
  const unlockedPlayCoins = Math.floor(studyDone / ratio);
  const needForNextPlay = +(ratio - (studyDone % ratio)).toFixed(1);

  const maxVisualCoins = Math.min(18, Math.max(1, Math.ceil(day.freeCoins)));
  const tokenHtmlParts = [];
  let slotCount = 0;

  day.tasks.forEach((t) => {
    const count = Math.max(1, Math.round(Number(t.coins) || 1));
    for (let i = 0; i < count && slotCount < maxVisualCoins; i++, slotCount++) {
      const symbol = t.done ? '✓' : t.coins === 0.5 ? '½' : '1';
      tokenHtmlParts.push(
        `<span class="coin-token type-${t.type} ${t.done ? 'done' : ''}" title="${esc(t.title)}">${symbol}</span>`
      );
    }
  });
  while (slotCount < maxVisualCoins) {
    tokenHtmlParts.push('<span class="coin-token empty">·</span>');
    slotCount++;
  }

  let gameBanner = '';
  if (style === 'game') {
    const { totalEarned, available } = computeRewardBalance(appState);
    const level = Math.floor(totalEarned / 10) + 1;
    const titles = ['時間見習生', '專注旅人', '效率獵手', '金幣煉金師', '自律大師', '時間掌控者'];
    const title = titles[Math.min(titles.length - 1, level - 1)];
    gameBanner = `
      <section class="card card-compact row">
        <div class="row-wrap" style="gap:8px">
          <span class="font-bold text-sm" style="color:var(--study)">🔥 連勝 ${streak} 天</span>
          <span class="muted text-xs">•</span>
          <span class="text-sm font-semibold">Lv.${level} ${title}</span>
        </div>
        <button data-action="switch-tab" data-tab="report" class="tag" style="color:var(--study)">
          🎁 存摺 ${available} 枚
        </button>
      </section>
    `;
  }

  const tasksHtml = day.tasks.length
    ? day.tasks
        .map((t) => {
          const colorVar = getTypeColorVar(t.type);
          const inkVar = getTypeInkVar(t.type);
          const isPlayLocked =
            unlockRule && t.type === 'play' && !t.done && playDone >= unlockedPlayCoins;
          const coinText =
            t.coins === 0.5 ? '0.5 枚・15分' : `${t.coins} 枚・${Math.round(t.coins * 30)}分`;

          return `
            <article class="task-card ${t.done ? 'is-done' : ''}" style="border-color:${t.done ? colorVar : 'var(--border)'}">
              <div class="row" style="align-items:flex-start">
                <div style="min-width:0; flex:1">
                  <div class="row-wrap" style="gap:6px">
                    <span class="text-sm font-bold" style="color:${colorVar}">${esc(getTaskLabel(t))}</span>
                    <span class="tag">${coinText}</span>
                    ${t.subjectId === 'cram_hw' && !t.countsExam ? '<span class="tag muted">課外不混段考</span>' : ''}
                  </div>
                  <div class="task-title text-base font-semibold" style="margin-top:6px; word-break:break-word">
                    ${esc(t.title)}
                  </div>
                </div>
                <button data-action="toggle-task" data-id="${esc(t.id)}" class="task-check" aria-label="切換完成狀態"
                  style="border-color:${colorVar}; background:${t.done ? colorVar : 'transparent'}; color:${t.done ? inkVar : colorVar}">
                  ${t.done ? '✓' : ''}
                </button>
              </div>
              <div class="task-footer">
                ${
                  t.done
                    ? `
                      <span class="muted text-xs">已完成入袋 ✨</span>
                      <button data-action="delete-task" data-id="${esc(t.id)}" class="text-xs muted">刪除</button>
                    `
                    : isPlayLocked
                    ? `
                      <span class="muted text-xs">🔒 再完成 ${needForNextPlay} 枚學習即無罪惡感解鎖</span>
                      <div class="row" style="gap:10px">
                        <button data-action="toggle-task" data-id="${esc(t.id)}" class="text-xs font-semibold" style="color:var(--play)">先玩這枚</button>
                        <button data-action="delete-task" data-id="${esc(t.id)}" class="text-xs muted">刪除</button>
                      </div>
                    `
                    : `
                      <button data-action="start-timer" data-id="${esc(t.id)}" class="font-bold text-sm" style="color:${colorVar}">
                        ▶ 開啟專注倒數
                      </button>
                      <div class="row" style="gap:12px">
                        <button data-action="toggle-task" data-id="${esc(t.id)}" class="text-xs muted">沒帶手機？直接打卡 ✓</button>
                        <button data-action="delete-task" data-id="${esc(t.id)}" class="text-xs muted">✕</button>
                      </div>
                    `
                }
              </div>
            </article>
          `;
        })
        .join('')
    : `
      <div class="empty-box stack" style="align-items:center">
        <div class="font-semibold" style="color:var(--text)">這天還沒排金幣，不用想太複雜！</div>
        <div class="text-sm">點下方「＋ 投入金幣」挑一張 15 分鐘暖身卡，或直接點「🎲 幫我隨機排一組」。</div>
        <div class="row-wrap" style="justify-content:center; margin-top:4px">
          <button data-action="open-add-sheet" class="btn btn-primary text-sm">＋ 投入第一枚金幣</button>
          <button data-action="shuffle-combo" class="btn btn-subtle text-sm">🎲 幫我隨機排一組</button>
        </div>
      </div>
    `;

  main.innerHTML = `
    ${cloudInviteHtml}
    ${weekStripHtml}
    ${examBannerHtml}
    ${gameBanner}

    <!-- Free Coin Wallet -->
    <section class="card stack" style="gap:14px">
      <div class="row">
        <div>
          ${dayContextHtml}
          <button data-action="cycle-preset" class="pill pill-subtle" style="margin-bottom:6px">
            <span>${presetMeta.label}</span>
            <span class="muted">▾</span>
          </button>
          <div class="row-wrap" style="align-items:baseline; gap:6px">
            <span class="text-2xl font-bold" style="color:var(--study)">${day.freeCoins}</span>
            <span class="text-base font-bold">枚自由金幣</span>
            <span class="text-xs muted">（約 ${(day.freeCoins * 0.5).toFixed(1).replace(/\.0$/, '')} 小時）</span>
          </div>
        </div>
        <div class="row" style="gap:6px">
          <button data-action="adjust-coins" data-delta="-1" class="btn-icon" aria-label="減少一枚金幣">−</button>
          <button data-action="adjust-coins" data-delta="1" class="btn-icon" aria-label="增加一枚金幣">＋</button>
        </div>
      </div>

      <div class="coin-grid">${tokenHtmlParts.join('')}</div>

      <div class="row-wrap" style="justify-content:space-between; padding-top:10px; border-top:1px solid var(--border)">
        <span class="text-xs muted">
          未分配：<strong style="color:var(--text)">${remaining} 枚</strong>
          ${studyDone > 0 ? ` • 已賺學習 <strong style="color:var(--study)">${studyDone}</strong> 枚` : ''}
        </span>
        <button data-action="shuffle-combo" class="text-sm font-bold" style="color:var(--play)">
          🎲 防疲乏交錯洗牌
        </button>
      </div>
    </section>

    <!-- Bucket Header -->
    <div class="row" style="padding:0 2px">
      <div>
        <div class="text-base font-bold">當日金幣桶</div>
        <div class="text-xs muted">不綁定幾點幾分，花在對的地方就好</div>
      </div>
      <button data-action="open-add-sheet" class="btn btn-primary" style="padding:9px 15px; border-radius:999px">
        ＋ 投入金幣
      </button>
    </div>

    <!-- Task Cards -->
    <section class="stack">${tasksHtml}</section>
  `;
}

/* ---------- Modal: Month Calendar Plan Overview ---------- */
function openCalendarModal() {
  calMonthDateKey = currentDateKey;
  calPreviewDateKey = currentDateKey;
  renderCalendarModal();
  document.getElementById('modal-root').classList.remove('hidden');
}

function renderCalendarModal() {
  const root = document.getElementById('modal-root');
  const todayKey = formatDateKey();
  const dt = parseDateKey(calMonthDateKey);
  const year = dt.getFullYear();
  const monthIdx = dt.getMonth();
  // 僅在尚未快取該年份時才非同步載入並重繪一次（避免已快取年份重複重繪）
  if (!isHolidayYearLoaded(year)) {
    loadTaiwanHolidaysForYear(year).then((loaded) => {
      if (loaded && !document.getElementById('modal-root')?.classList.contains('hidden')) {
        renderCalendarModal();
      }
    });
  }
  const cells = getMonthCalendarCells(year, monthIdx);

  const previewDay = appState.days?.[calPreviewDateKey];
  const previewSum = getDaySummary(appState, calPreviewDateKey);
  const previewBadges = [];
  if (previewSum.holiday && previewSum.holiday.isNationalHoliday) {
    previewBadges.push(`<span class="tag" style="color:var(--rest)">🇹🇼 ${esc(previewSum.holiday.name)}</span>`);
  }
  if (previewSum.vacation) {
    previewBadges.push(`<span class="tag" style="color:var(--play)">🏖️ ${esc(previewSum.vacation.name)}</span>`);
  }

  const previewTasksHtml =
    previewDay && previewDay.tasks && previewDay.tasks.length > 0
      ? previewDay.tasks
          .map(
            (t) => `
          <div class="row text-sm" style="padding:6px 10px; border-radius:10px; background:var(--bg); border:1px solid var(--border)">
            <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">
              ${t.done ? '✅' : '○'} ${esc(getTaskLabel(t))}：${esc(t.title)}
            </span>
            <span class="tag">${t.coins} 枚</span>
          </div>
        `
          )
          .join('')
      : previewSum.isChill
      ? `<div class="text-sm muted" style="padding:6px 2px">🌴 這天設為放飛日，好好放鬆充電！</div>`
      : `<div class="text-sm muted" style="padding:6px 2px">這天還沒有排定金幣任務，點下方按鈕可直接前往安排。</div>`;

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">📅 計畫月曆總覽</div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      <!-- Month Nav -->
      <div class="row">
        <button data-action="cal-shift-month" data-delta="-1" class="btn-icon" aria-label="上個月">‹</button>
        <div class="text-base font-bold">${year} 年 ${monthIdx + 1} 月</div>
        <div class="row" style="gap:6px">
          <button data-action="cal-go-today" class="pill pill-subtle">回今天</button>
          <button data-action="cal-shift-month" data-delta="1" class="btn-icon" aria-label="下個月">›</button>
        </div>
      </div>

      <!-- Calendar Grid -->
      <div class="cal-grid">
        ${MON_FIRST_LABELS.map((l) => `<div class="cal-head">${l}</div>`).join('')}
        ${cells
          .map((key) => {
            if (!key) return '<div class="cal-day empty"></div>';
            const dNum = parseDateKey(key).getDate();
            const sum = getDaySummary(appState, key);
            const isSel = key === calPreviewDateKey;
            const isTd = key === todayKey;

            let metaHtml = '';
            if (sum.examsOnDay.length > 0) {
              metaHtml = `<span class="cal-day-meta" style="color:var(--study)">🎯考</span>`;
            } else if (sum.plannedAll > 0) {
              metaHtml = `<span class="cal-day-meta" style="color:${sum.doneAll >= sum.plannedAll ? 'var(--rest)' : 'var(--study)'}">${sum.doneAll}/${sum.plannedAll}</span>`;
            } else if (sum.holiday && sum.holiday.isNationalHoliday) {
              metaHtml = `<span class="cal-day-meta" style="color:var(--rest)">${esc(sum.holiday.shortName)}</span>`;
            } else if (sum.isChill) {
              metaHtml = `<span class="cal-day-meta">🌴</span>`;
            } else if (sum.vacation) {
              metaHtml = `<span class="cal-day-meta" style="color:var(--play)">🏖️</span>`;
            }

            return `
              <button data-action="cal-pick-day" data-key="${key}" class="cal-day ${isSel ? 'selected' : ''} ${isTd ? 'today' : ''}">
                <span class="cal-day-num">${dNum}</span>
                ${metaHtml || '<span class="cal-day-meta">&nbsp;</span>'}
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="text-xs muted row-wrap" style="gap:10px">
        <span>數字＝已完成／已排金幣</span>
        <span>🇹🇼 國定假日</span>
        <span>🏖️ 寒暑假</span>
        <span>🌴 放飛日</span>
        <span>🎯 考試日</span>
      </div>

      <!-- Selected Day Preview -->
      <div class="stack" style="gap:8px; padding-top:10px; border-top:1px solid var(--border)">
        <div class="row">
          <div class="text-sm font-bold">${esc(formatReadableDate(calPreviewDateKey))} 的安排</div>
          <button data-action="cal-jump-day" data-key="${calPreviewDateKey}" class="btn btn-primary text-xs" style="padding:7px 12px">
            前往這一天安排 ›
          </button>
        </div>
        ${previewBadges.length ? `<div class="row-wrap" style="gap:6px">${previewBadges.join('')}</div>` : ''}
        <div class="stack" style="gap:6px; max-height:160px; overflow-y:auto">
          ${previewTasksHtml}
        </div>
      </div>
    </div>
  `;
}

/* ---------- Tab 2: Weekly / Monthly / Yearly Report ---------- */
function renderReport(main) {
  const report = computePeriodReport(appState, reportPeriod, reportAnchorKey);
  const { totals, grandTotal, studyBreakdown, cramSubBreakdown, selfSubjectBreakdown } = report;
  const pct = (val) => (grandTotal > 0 ? Math.max(4, Math.round((val / grandTotal) * 100)) : 0);

  const cramSubsText = Object.entries(cramSubBreakdown)
    .map(([k, v]) => `${k} ${v} 枚`)
    .join(' / ');
  const selfSubsText = Object.entries(selfSubjectBreakdown)
    .map(([k, v]) => `${k} ${v} 枚`)
    .join(' / ');

  const totalStudyFlow = Math.max(
    0.1,
    studyBreakdown.cram + studyBreakdown.school_hw + studyBreakdown.self_study
  );

  // Period-specific visualization card
  let visualCardHtml = '';
  if (reportPeriod === 'week') {
    const maxDayCoins = Math.max(4, ...report.chartBuckets.map((d) => d.study + d.play));
    visualCardHtml = `
      <section class="card stack">
        <div class="row">
          <span class="text-base font-bold">本週節奏走勢（一～日）</span>
          <span class="text-xs muted">🟡學習 🔵玩樂 🌴放飛</span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(7, 1fr); gap:8px; align-items:end; height:122px; padding-top:12px">
          ${report.chartBuckets
            .map((d) => {
              const sH = Math.round((d.study / maxDayCoins) * 76);
              const pH = Math.round((d.play / maxDayCoins) * 76);
              return `
                <button data-action="jump-date-from-report" data-key="${d.key}" class="stack" style="align-items:center; gap:6px" title="點此查看這一天">
                  <div style="height:80px; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; gap:2px; width:100%">
                    ${
                      d.chill && d.study === 0
                        ? '<span style="font-size:1.1rem">🌴</span>'
                        : `
                          ${pH > 0 ? `<div style="width:18px; height:${Math.max(5, pH)}px; background:var(--play); border-radius:6px"></div>` : ''}
                          ${sH > 0 ? `<div style="width:18px; height:${Math.max(5, sH)}px; background:var(--study); border-radius:6px"></div>` : ''}
                          ${sH === 0 && pH === 0 ? `<div style="width:18px; height:5px; background:var(--subtle); border-radius:6px"></div>` : ''}
                        `
                    }
                  </div>
                  <span class="text-xs font-semibold muted">${d.label}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  } else if (reportPeriod === 'month') {
    visualCardHtml = `
      <section class="card stack">
        <div class="row">
          <span class="text-base font-bold">整月熱力月曆（點擊可跳轉該日）</span>
          <span class="text-xs muted">色越深＝學習越多</span>
        </div>
        <div class="cal-grid">
          ${MON_FIRST_LABELS.map((l) => `<div class="cal-head">${l}</div>`).join('')}
          ${report.monthCells
            .map((key) => {
              if (!key) return '<div class="cal-day empty"></div>';
              const dNum = parseDateKey(key).getDate();
              const info = report.dayMapForHeat[key] || { study: 0, play: 0, chill: false };
              const level = info.study >= 4 ? 3 : info.study >= 2 ? 2 : info.study > 0 ? 1 : 0;
              return `
                <button data-action="jump-date-from-report" data-key="${key}" class="cal-day heat-${level}" style="min-height:46px">
                  <span class="cal-day-num">${dNum}</span>
                  <span class="cal-day-meta">${info.study > 0 ? `${info.study}枚` : info.chill ? '🌴' : ''}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  } else {
    const maxMonthCoins = Math.max(8, ...report.chartBuckets.map((m) => m.study + m.play));
    visualCardHtml = `
      <section class="card stack">
        <div class="row">
          <span class="text-base font-bold">全年 12 個月累積走勢</span>
          <span class="text-xs muted">🟡學習 🔵玩樂</span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(12, 1fr); gap:4px; align-items:end; height:128px; padding-top:12px">
          ${report.chartBuckets
            .map((m, idx) => {
              const sH = Math.round((m.study / maxMonthCoins) * 82);
              const pH = Math.round((m.play / maxMonthCoins) * 82);
              return `
                <div class="stack" style="align-items:center; gap:5px" title="${idx + 1}月：學習 ${m.study} 枚 / 玩樂 ${m.play} 枚">
                  <div style="height:86px; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; gap:2px; width:100%">
                    ${pH > 0 ? `<div style="width:100%; max-width:16px; height:${Math.max(4, pH)}px; background:var(--play); border-radius:4px"></div>` : ''}
                    ${sH > 0 ? `<div style="width:100%; max-width:16px; height:${Math.max(4, sH)}px; background:var(--study); border-radius:4px"></div>` : ''}
                    ${sH === 0 && pH === 0 ? `<div style="width:100%; max-width:16px; height:4px; background:var(--subtle); border-radius:4px"></div>` : ''}
                  </div>
                  <span class="muted" style="font-size:0.7rem">${idx + 1}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  }

  // Game Mode Wishlist Shop
  let rewardShopHtml = '';
  if (appState.settings.style === 'game') {
    const { available } = computeRewardBalance(appState);
    rewardShopHtml = `
      <section class="card stack">
        <div class="row">
          <div>
            <div class="text-base font-bold">🎁 個人心願獎勵商店（遊戲模式）</div>
            <div class="text-xs muted">累積學習金幣，幫自己兌換無罪惡感獎勵</div>
          </div>
          <span class="tag" style="color:var(--study)">可用 ${available} 枚</span>
        </div>
        <div class="stack" style="gap:8px">
          ${appState.rewards
            .map((r) => {
              const canRedeem = available >= r.cost;
              return `
                <div class="menu-card" style="cursor:default">
                  <div style="min-width:0">
                    <div class="text-sm font-bold">${esc(r.title)}</div>
                    <div class="text-xs muted">需要 ${r.cost} 枚學習金幣 ${r.redeemed > 0 ? `• 已兌換 ${r.redeemed} 次` : ''}</div>
                  </div>
                  <div class="row" style="gap:6px">
                    <button data-action="redeem-reward" data-id="${esc(r.id)}" class="btn ${canRedeem ? 'btn-primary' : 'btn-subtle'}" style="padding:7px 12px; font-size:0.82rem" ${canRedeem ? '' : 'disabled'}>
                      ${canRedeem ? '兌換' : `差 ${+(r.cost - available).toFixed(1)} 枚`}
                    </button>
                    <button data-action="delete-reward" data-id="${esc(r.id)}" class="text-xs muted" style="padding:4px">✕</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
        <button data-action="open-add-reward" class="btn btn-outline text-sm">＋ 自訂一個新獎勵</button>
      </section>
    `;
  }

  main.innerHTML = `
    <div class="setting-row" style="padding:0 2px">
      <div>
        <h1 class="text-lg font-bold" style="margin:0">金幣歷史戰報</h1>
        <div class="text-xs muted">支援週／月／年往回翻閱・只有你自己看得到</div>
      </div>
      <div class="segmented">
        <button data-action="report-set-period" data-period="week" class="${reportPeriod === 'week' ? 'active' : ''}">週</button>
        <button data-action="report-set-period" data-period="month" class="${reportPeriod === 'month' ? 'active' : ''}">月</button>
        <button data-action="report-set-period" data-period="year" class="${reportPeriod === 'year' ? 'active' : ''}">年</button>
      </div>
    </div>

    <!-- Period Navigator -->
    <section class="card card-compact row">
      <button data-action="report-shift" data-delta="-1" class="btn-icon" aria-label="上一期">‹</button>
      <div class="stack" style="align-items:center; gap:2px; text-align:center">
        <div class="text-sm font-bold">${esc(report.titleLabel)}</div>
        <div class="text-xs muted">本期共記錄 ${grandTotal} 枚金幣</div>
      </div>
      <div class="row" style="gap:5px">
        <button data-action="report-reset-now" class="pill pill-subtle" style="padding:5px 9px">本期</button>
        <button data-action="report-shift" data-delta="1" class="btn-icon" aria-label="下一期">›</button>
      </div>
    </section>

    <!-- Coach Card -->
    <section class="card stack" style="gap:8px">
      <div class="text-sm font-bold" style="color:var(--study)">✨ 給自己的觀察回饋</div>
      <p class="text-sm" style="margin:0; line-height:1.65">${esc(report.insight)}</p>
    </section>

    <!-- Work-Life Balance -->
    <section class="card stack">
      <div class="setting-row" style="gap:4px">
        <span class="text-base font-bold">勞逸平衡比例</span>
        <span class="text-xs muted">玩得痛快、黑洞變少就是高手</span>
      </div>
      <div class="bar-track" style="height:14px">
        ${totals.study > 0 ? `<div class="bar-fill" style="width:${pct(totals.study)}%; background:var(--study)"></div>` : ''}
        ${totals.play > 0 ? `<div class="bar-fill" style="width:${pct(totals.play)}%; background:var(--play)"></div>` : ''}
        ${totals.rest > 0 ? `<div class="bar-fill" style="width:${pct(totals.rest)}%; background:var(--rest)"></div>` : ''}
        ${totals.hole > 0 ? `<div class="bar-fill" style="width:${pct(totals.hole)}%; background:var(--hole)"></div>` : ''}
      </div>
      <div class="palette-grid">
        <div class="card-compact" style="background:var(--subtle)">
          <div class="text-xs muted">🟡 學習金幣</div>
          <div class="text-lg font-bold" style="color:var(--study)">${totals.study} 枚</div>
        </div>
        <div class="card-compact" style="background:var(--subtle)">
          <div class="text-xs muted">🔵 盡情玩樂</div>
          <div class="text-lg font-bold" style="color:var(--play)">${totals.play} 枚</div>
        </div>
        <div class="card-compact" style="background:var(--subtle)">
          <div class="text-xs muted">🟢 充電休息</div>
          <div class="text-lg font-bold" style="color:var(--rest)">${totals.rest} 枚</div>
        </div>
        <div class="card-compact" style="background:var(--subtle)">
          <div class="text-xs muted">⚫ 黑洞時間</div>
          <div class="text-lg font-bold" style="color:var(--hole)">${totals.hole} 枚</div>
        </div>
      </div>
    </section>

    ${visualCardHtml}

    <!-- Study Flow Breakdown -->
    <section class="card stack">
      <div class="text-base font-bold">學習金幣流向（看見時間都去哪了）</div>
      ${[
        {
          label: '🏫 補習班作業',
          sub: cramSubsText || '本期無分科紀錄',
          val: studyBreakdown.cram,
          color: 'var(--play)'
        },
        {
          label: '📝 學校日常作業',
          sub: '保底日常作業與訂正',
          val: studyBreakdown.school_hw,
          color: 'var(--rest)'
        },
        {
          label: '🎯 自主複習／講義解封印',
          sub: selfSubsText || '本期無自修紀錄',
          val: studyBreakdown.self_study,
          color: 'var(--study)'
        }
      ]
        .map(
          (row) => `
          <div class="stack" style="gap:4px">
            <div class="row text-sm">
              <span class="font-semibold">${row.label}</span>
              <span class="font-bold">${row.val} 枚</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${Math.round((row.val / totalStudyFlow) * 100)}%; background:${row.color}"></div>
            </div>
            <div class="text-xs muted">${esc(row.sub)}</div>
          </div>
        `
        )
        .join('')}
    </section>

    ${rewardShopHtml}
  `;
}

/* ---------- Tab 3: Exam Radar (Active + History Archive) ---------- */
function renderExam(main) {
  const todayKey = formatDateKey();
  const activeList = appState.exams.filter((ex) => !isExamArchived(ex, todayKey));
  const historyList = appState.exams.filter((ex) => isExamArchived(ex, todayKey));
  const targetList = examFilter === 'active' ? activeList : historyList;

  const examsHtml = targetList.length
    ? targetList
        .map((ex) => {
          const daysLeft = daysBetween(todayKey, ex.date);
          const inPrepWindow = daysLeft >= 0 && daysLeft <= (ex.prepWeeks || 2) * 7;
          const coinCounts = computeExamSubjectCoins(appState, ex);
          const archived = isExamArchived(ex, todayKey);

          const countdownBadge = archived
            ? `<span class="tag muted">已歸檔／考完</span>`
            : ex.hideDays
            ? `<span class="tag muted">已隱藏倒數（同步首頁）</span>`
            : daysLeft === 0
            ? `<span class="tag" style="color:var(--study)">就是今天！加油</span>`
            : `<span class="tag" style="color:${inPrepWindow ? 'var(--study)' : 'var(--muted)'}">倒數 ${daysLeft} 天</span>`;

          return `
            <article class="card stack">
              <div class="row" style="align-items:flex-start">
                <div style="min-width:0">
                  <div class="row-wrap" style="gap:6px">
                    <span class="tag">${esc(ex.type || '考試')}</span>
                    <span class="text-base font-bold">${esc(ex.name)}</span>
                  </div>
                  <div class="row-wrap" style="margin-top:6px; gap:6px">
                    ${countdownBadge}
                    <span class="text-xs muted">日期 ${esc(ex.date)} • 考前 ${ex.prepWeeks || 2} 週</span>
                  </div>
                </div>
                ${
                  !archived
                    ? `
                      <div class="row" style="gap:6px; flex-shrink:0">
                        <button data-action="exam-toggle-days" data-id="${esc(ex.id)}" class="pill pill-subtle">
                          ${ex.hideDays ? '👁️ 顯天數' : '🙈 藏天數'}
                        </button>
                        <button data-action="exam-toggle-collapse" data-id="${esc(ex.id)}" class="pill pill-subtle">
                          ${ex.collapsed ? '展開' : '收起'}
                        </button>
                      </div>
                    `
                    : ''
                }
              </div>

              ${
                !archived && ex.collapsed
                  ? `<div class="text-sm muted">🕶️ 已收起眼不見為淨，並同步從「今日」首頁隱藏；想看時隨時點「展開」。</div>`
                  : `
                    <div class="stack" style="gap:10px; padding-top:4px">
                      ${(ex.subjects || [])
                        .map((s, sIdx) => {
                          const meta = getSubjectById(s.subjectId);
                          const done = coinCounts[s.subjectId] || 0;
                          const target = Math.max(1, Number(s.target) || 4);
                          const pct = Math.min(100, Math.round((done / target) * 100));
                          const units = Array.isArray(s.units) ? s.units : [];
                          return `
                            <div class="stack" style="gap:5px">
                              <div class="row text-sm">
                                <span class="font-semibold">${meta.icon} ${meta.name}</span>
                                <div class="row" style="gap:8px">
                                  <span class="font-bold" style="color:${done === 0 ? 'var(--muted)' : 'var(--study)'}">${done} / ${target} 枚</span>
                                  ${
                                    !archived
                                      ? `<button data-action="open-unit-config" data-exam="${esc(ex.id)}" data-sidx="${sIdx}" class="text-xs muted" style="text-decoration:underline">
                                           ${units.length > 0 ? `單元格(${units.length})` : '＋單元格'}
                                         </button>`
                                      : ''
                                  }
                                </div>
                              </div>
                              <div class="bar-track">
                                <div class="bar-fill" style="width:${pct}%; background:var(--study)"></div>
                              </div>
                              ${
                                units.length > 0
                                  ? `
                                    <div class="unit-grid" style="margin-top:4px">
                                      ${units
                                        .map(
                                          (uState, uIdx) => `
                                          <button data-action="cycle-unit" data-exam="${esc(ex.id)}" data-sidx="${sIdx}" data-uidx="${uIdx}"
                                            class="unit-tile state-${uState}" title="點擊切換：未讀 → 懂了 → 考前再看">
                                            ${uIdx + 1}
                                          </button>
                                        `
                                        )
                                        .join('')}
                                    </div>
                                  `
                                  : ''
                              }
                            </div>
                          `;
                        })
                        .join('')}
                    </div>

                    ${
                      archived
                        ? `
                          <div class="stack" style="gap:6px; padding-top:10px; border-top:1px solid var(--border)">
                            <div class="row">
                              <span class="text-sm font-bold">📝 考後簡短檢討（選填・給下次的自己）</span>
                              <button data-action="open-reflection-modal" data-id="${esc(ex.id)}" class="pill pill-subtle">
                                ${ex.reflection ? '編輯檢討' : '＋ 寫一句檢討'}
                              </button>
                            </div>
                            ${
                              ex.reflection
                                ? `<div class="text-sm" style="padding:10px 12px; border-radius:12px; background:var(--bg); border:1px solid var(--border)">${esc(ex.reflection)}</div>`
                                : `<div class="text-xs muted">還沒寫檢討，考完隨時可以記一句心得（例如哪科太晚開始）。</div>`
                            }
                          </div>
                        `
                        : ''
                    }

                    <div class="row-wrap" style="justify-content:space-between; padding-top:10px; border-top:1px solid var(--border)">
                      <span class="text-xs muted">單元格：灰＝未讀 / 綠＝懂了 / 黃＝再看</span>
                      <div class="row" style="gap:12px">
                        ${
                          !archived
                            ? `<button data-action="exam-archive" data-id="${esc(ex.id)}" class="text-xs font-semibold" style="color:var(--play)">移至歷史紀錄</button>`
                            : daysLeft >= 0
                            ? `<button data-action="exam-unarchive" data-id="${esc(ex.id)}" class="text-xs font-semibold" style="color:var(--play)">還原至進行中</button>`
                            : ''
                        }
                        <button data-action="delete-exam" data-id="${esc(ex.id)}" class="text-xs muted">刪除</button>
                      </div>
                    </div>
                  `
              }
            </article>
          `;
        })
        .join('')
    : `
      <div class="empty-box stack" style="align-items:center">
        <div>${examFilter === 'active' ? '目前沒有進行中的考試，平時輕鬆累積金幣就好！' : '目前還沒有歷史考試紀錄。考完的段考或模擬考會自動收錄在這裡！'}</div>
        ${examFilter === 'active' ? '<button data-action="open-add-exam" class="btn btn-primary text-sm">＋ 新增段考／模擬考／會考</button>' : ''}
      </div>
    `;

  main.innerHTML = `
    <div class="row" style="padding:0 2px">
      <div>
        <h1 class="text-lg font-bold" style="margin:0">考試雷達</h1>
        <div class="text-xs muted">收起或隱藏倒數會同步套用到「今日」首頁</div>
      </div>
      <button data-action="open-add-exam" class="btn btn-primary" style="padding:8px 13px; border-radius:999px; font-size:0.85rem">
        ＋ 新增考試
      </button>
    </div>

    <div class="segmented" style="width:100%">
      <button data-action="exam-set-filter" data-filter="active" class="${examFilter === 'active' ? 'active' : ''}">🎯 進行中 (${activeList.length})</button>
      <button data-action="exam-set-filter" data-filter="history" class="${examFilter === 'history' ? 'active' : ''}">📜 過往歷史 (${historyList.length})</button>
    </div>

    <section class="stack">${examsHtml}</section>
  `;
}

/* ---------- Tab 4: Settings ---------- */
function renderSettings(main) {
  const s = appState.settings;
  const palettes = PALETTES[s.mode] || PALETTES.night;
  const healthySleepHours =
    s.sleepHour > s.wakeHour ? 24 - (s.sleepHour - s.wakeHour) : s.wakeHour - s.sleepHour;
  const totalDayCoins = Math.max(20, (24 - healthySleepHours) * 2);

  const cloudCardHtml = cloudUser
    ? `
      <div class="setting-row">
        <div class="setting-copy">
          <div class="text-base font-bold">☁️ ${esc(cloudUser.displayName || 'Google 帳號已連線')}</div>
          <div class="text-xs muted">${esc(cloudUser.email || '')} • 跨手機／電腦即時同步中</div>
        </div>
        <button data-action="google-signout" class="btn btn-outline text-xs" style="padding:8px 13px">切換帳號／登出</button>
      </div>
    `
    : cloudAvailable
    ? `
      <div class="setting-row">
        <div class="setting-copy">
          <div class="text-base font-bold">☁️ Google 帳號一鍵同步</div>
          <div class="text-xs muted">每位孩子登入自己的 Google 帳號，資料完全獨立且跨裝置同步</div>
        </div>
        <button data-action="google-signin" class="btn btn-primary text-sm" style="padding:9px 14px">G Google 登入</button>
      </div>
    `
    : `
      <div class="stack" style="gap:6px">
        <div class="row">
          <div class="text-base font-bold">📱 本機模式運作中（資料存於本裝置）</div>
          <span class="tag" style="color:var(--rest)">免登入可用</span>
        </div>
        <div class="text-xs muted" style="line-height:1.6">
          將 Firebase <code>coinme</code> 專案的 6 行設定貼進 <code>js/config.js</code> 後，這裡會自動切換成「Google 帳號一鍵登入同步」按鈕！
        </div>
      </div>
    `;

  main.innerHTML = `
    <div style="padding:0 2px">
      <h1 class="text-lg font-bold" style="margin:0">個人外觀與模組設定</h1>
      <div class="text-xs muted">全部由你自己決定要開哪些功能，關閉就完全隱形</div>
    </div>

    <!-- Account & Sync -->
    <section class="card stack" style="gap:12px">
      ${cloudCardHtml}
      <div class="divider"></div>
      <form id="nickname-form" class="setting-row" style="gap:8px">
        <div class="setting-copy">
          <div class="text-sm font-bold">🏷️ 頂部顯示暱稱（選填）</div>
          <div class="text-xs muted">留空會自動顯示 Google 名字（如 ${esc(cloudUser?.displayName ? formatDisplayName({ nickname: '' }, cloudUser) : 'Selina')}）</div>
        </div>
        <div class="row" style="gap:6px; flex:1 1 170px">
          <input id="nickname-input" class="input" type="text" maxlength="20" placeholder="例：Selina / 小明" value="${esc(s.nickname || '')}" style="padding:7px 10px" />
          <button type="submit" class="btn btn-subtle text-xs" style="padding:8px 12px">儲存</button>
        </div>
      </form>
    </section>

    <!-- Font Size & Eye-care Theme -->
    <section class="card stack" style="gap:14px">
      <div class="setting-row">
        <div class="setting-copy">
          <div class="text-base font-bold">🔠 護眼字體大小</div>
          <div class="text-xs muted">覺得字太小可以隨時放大，所有選項與標題同步變清晰</div>
        </div>
        <div class="segmented">
          ${FONT_SIZES.map(
            (f) => `
            <button data-action="set-font-size" data-size="${f.id}" class="${(s.fontSize || 'normal') === f.id ? 'active' : ''}">${f.label}</button>
          `
          ).join('')}
        </div>
      </div>

      <div class="divider"></div>

      <div class="setting-row">
        <div class="setting-copy">
          <div class="text-base font-bold">🎨 日／夜護眼模式與背景色</div>
          <div class="text-xs muted">無純白刺眼與無純黑光暈，挑最順眼的顏色</div>
        </div>
        <div class="segmented">
          <button data-action="set-mode" data-mode="day" class="${s.mode === 'day' ? 'active' : ''}">☀️ 日間</button>
          <button data-action="set-mode" data-mode="night" class="${s.mode === 'night' ? 'active' : ''}">🌙 夜間</button>
        </div>
      </div>

      <div class="palette-grid">
        ${palettes
          .map(
            (p) => `
            <button data-action="set-palette" data-palette="${p.id}" class="palette-card ${s.paletteId === p.id ? 'active' : ''}">
              <span class="palette-swatch" style="background:${p.bg}">
                <span class="palette-dot" style="background:${p.dot}"></span>
              </span>
              <div style="min-width:0">
                <div class="text-sm font-bold">${p.name}</div>
                <div class="text-xs muted">${p.tag}</div>
              </div>
            </button>
          `
          )
          .join('')}
      </div>
    </section>

    <!-- Style & Play Rule -->
    <section class="card stack" style="gap:14px">
      <div class="text-base font-bold">✨ 風格與玩樂規則</div>
      <div class="setting-row">
        <div class="setting-copy">
          <div class="text-sm font-bold">介面風格</div>
          <div class="text-xs muted">極簡無干擾，或開啟連勝＋獎勵商店</div>
        </div>
        <div class="segmented">
          <button data-action="set-style" data-style="minimal" class="${s.style === 'minimal' ? 'active' : ''}">✨ 極簡</button>
          <button data-action="set-style" data-style="game" class="${s.style === 'game' ? 'active' : ''}">🎮 遊戲</button>
        </div>
      </div>
      <div class="divider"></div>
      <div class="row">
        <div style="min-width:0">
          <div class="text-sm font-bold">玩樂金幣：完成學習解鎖制</div>
          <div class="text-xs muted">關閉＝完全自由支配；開啟＝完成學習解鎖玩樂</div>
        </div>
        <button data-action="toggle-setting" data-key="unlockRule" class="switch ${s.unlockRule ? 'on' : ''}" aria-label="切換解鎖制">
          <span class="switch-knob"></span>
        </button>
      </div>
      ${
        s.unlockRule
          ? `
            <div class="setting-row">
              <span class="text-xs muted">解鎖門檻：每完成幾枚學習，解鎖 1 枚玩樂？</span>
              <div class="segmented">
                ${[1, 2, 3]
                  .map(
                    (n) =>
                      `<button data-action="set-unlock-ratio" data-val="${n}" class="${Number(s.unlockRatio) === n ? 'active' : ''}">${n} 枚</button>`
                  )
                  .join('')}
              </div>
            </div>
          `
          : ''
      }
      <div class="divider"></div>
      <div class="row">
        <div style="min-width:0">
          <div class="text-sm font-bold">顯示「🎯 考試雷達」分頁與首頁提醒</div>
          <div class="text-xs muted">平時不想看到考試壓力可直接整個關閉</div>
        </div>
        <button data-action="toggle-setting" data-key="showExamTab" class="switch ${s.showExamTab !== false ? 'on' : ''}" aria-label="切換考試分頁">
          <span class="switch-knob"></span>
        </button>
      </div>
    </section>

    <!-- 3-Layer Schedule & Fixed Chill Days -->
    <section class="card stack" style="gap:12px">
      <div>
        <div class="text-base font-bold">📅 三層課表與固定放飛日</div>
        <div class="text-xs muted">開學設一次，平日自動帶出自由金幣（個人總金幣池約 ${totalDayCoins} 枚）</div>
      </div>

      <div class="stack" style="gap:6px">
        <div class="text-sm font-semibold">🌴 固定放飛日（不排任務＋自動套連勝盾牌）</div>
        <div style="display:grid; grid-template-columns:repeat(7, 1fr); gap:6px">
          ${WEEKDAY_NAMES.map((name, idx) => {
            const active = (s.fixedChillDays || []).includes(idx);
            return `
              <button data-action="toggle-fixed-chill" data-day="${idx}"
                class="unit-tile ${active ? 'state-1' : ''}" style="height:38px">
                ${name}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="stack" style="gap:6px; margin-top:4px">
        <div class="text-sm font-semibold">🏫 上學日常：週日～週六預設自由金幣數</div>
        <div style="display:grid; grid-template-columns:repeat(7, 1fr); gap:6px">
          ${WEEKDAY_NAMES.map((name, idx) => {
            const val = (s.weekdayCoins || [])[idx] ?? 6;
            return `
              <div class="stack" style="gap:4px; align-items:center">
                <span class="text-xs muted">${name}</span>
                <input type="number" min="1" max="24" value="${val}"
                  data-action="weekday-coin-input" data-day="${idx}"
                  class="input" style="padding:7px 4px; text-align:center" />
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="row" style="margin-top:4px">
        <span class="text-sm font-semibold">🏖️ 寒暑假模式預設自由金幣</span>
        <input type="number" min="2" max="24" value="${s.vacationCoins || 14}"
          data-action="vacation-coin-input"
          class="input" style="width:82px; padding:7px 8px; text-align:center" />
      </div>

      <div class="divider"></div>

      <!-- Taiwan DGPA National Holidays -->
      <div class="row">
        <div style="min-width:0">
          <div class="text-sm font-bold">🇹🇼 國定假日／補假預設為放飛日</div>
          <div class="text-xs muted">
            已自動同步行政院人事行政總處行事曆（${getLoadedHolidayYears().length ? getLoadedHolidayYears().join('、') + ' 年' : '內建 2026–2027 年'}）• 關閉＝自動給假日金幣；開啟＝自動變放飛日
          </div>
        </div>
        <button data-action="toggle-setting" data-key="holidayAsChill" class="switch ${s.holidayAsChill ? 'on' : ''}" aria-label="切換國定假日預設放飛">
          <span class="switch-knob"></span>
        </button>
      </div>

      <div class="divider"></div>

      <!-- Vacation Date Ranges -->
      <div class="stack" style="gap:8px">
        <div class="row">
          <div>
            <div class="text-sm font-bold">📆 寒暑假／長假區間（自動切換課表）</div>
            <div class="text-xs muted">區間內自動套用寒暑假金幣，開學後自動切回上學日常</div>
          </div>
          <button data-action="open-add-vacation" class="pill pill-subtle">＋ 新增區間</button>
        </div>
        ${
          (s.vacationRanges || []).length
            ? (s.vacationRanges || [])
                .map(
                  (r) => `
                <div class="menu-card" style="cursor:default; padding:10px 12px">
                  <div style="min-width:0">
                    <div class="text-sm font-bold">🏖️ ${esc(r.name)}</div>
                    <div class="text-xs muted">${esc(r.start)} ～ ${esc(r.end)}</div>
                  </div>
                  <button data-action="delete-vacation" data-id="${esc(r.id)}" class="text-xs muted" style="padding:4px 6px">刪除</button>
                </div>
              `
                )
                .join('')
            : `<div class="text-xs muted">尚未設定寒暑假區間，點右上角「＋ 新增區間」即可加入。</div>`
        }
      </div>
    </section>

    <!-- Backup -->
    <section class="card setting-row">
      <div class="setting-copy">
        <div class="text-base font-bold">💾 資料備份</div>
        <div class="text-xs muted">可隨時匯出或還原個人金幣紀錄</div>
      </div>
      <div class="row" style="gap:8px">
        <button data-action="export-json" class="btn btn-subtle text-sm" style="padding:8px 13px">匯出</button>
        <label class="btn btn-outline text-sm" style="padding:8px 13px; cursor:pointer">
          匯入
          <input type="file" id="import-file-input" accept="application/json" class="hidden" />
        </label>
      </div>
    </section>
  `;

  const nickForm = document.getElementById('nickname-form');
  if (nickForm) {
    nickForm.onsubmit = (e) => {
      e.preventDefault();
      const val = document.getElementById('nickname-input')?.value.trim() || '';
      appState.settings.nickname = val.slice(0, 20);
      saveAndRender();
      showToast(val ? `🏷️ 已將顯示名稱設為「${val}」` : '🏷️ 已恢復使用 Google 名字');
    };
  }

  const fileInput = document.getElementById('import-file-input');
  if (fileInput) {
    fileInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          appState = storage.mergeWithDefault(parsed);
          saveAndRender();
          showToast('✅ 已成功還原備份資料！');
        } catch {
          showToast('檔案格式不正確，無法匯入');
        }
      };
      reader.readAsText(file);
    };
  }
}

/* ---------- Modal: Add Coin / Subject Task Menu ---------- */
function openAddSheet({ bonusHalf = false } = {}) {
  if (bonusHalf) {
    const day = getOrInitDay(appState, currentDateKey);
    day.chillDay = false;
    sheetType = 'study';
    sheetCoins = 0.5;
  }
  renderAddSheet();
  document.getElementById('modal-root').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-root').classList.add('hidden');
}

function renderAddSheet() {
  const root = document.getElementById('modal-root');
  const currentSubject = getSubjectById(sheetSubjectId);
  if (sheetType === 'study' && sheetSubjectId !== 'cram_hw') {
    sheetCountsExam = currentSubject.defaultCountsExam;
  }

  let bodyHtml = '';
  if (sheetType === 'study') {
    bodyHtml = `
      <div class="h-scroll">
        ${SUBJECT_MENU.map(
          (sub) => `
          <button data-action="sheet-select-subject" data-id="${sub.id}" class="pill"
            style="border-color:${sub.id === sheetSubjectId ? 'var(--study)' : 'var(--border)'}; background:${sub.id === sheetSubjectId ? 'var(--subtle)' : 'var(--bg)'}">
            ${sub.icon} ${sub.name}
          </button>
        `
        ).join('')}
      </div>

      ${
        sheetSubjectId === 'cram_hw'
          ? `
            <div class="stack" style="gap:8px; padding:11px 13px; border-radius:14px; background:var(--bg); border:1px solid var(--border)">
              <div class="text-xs muted">可選填補習科目（不選也能 1 秒直接記）：</div>
              <div class="row-wrap" style="gap:6px">
                ${CRAM_SUB_SUBJECTS.map(
                  (cs) => `
                  <button data-action="sheet-select-cram-sub" data-sub="${cs}" class="pill"
                    style="padding:5px 11px; border-color:${sheetCramSub === cs ? 'var(--study)' : 'var(--border)'}; background:${sheetCramSub === cs ? 'var(--subtle)' : 'transparent'}">
                    ${cs}
                  </button>
                `
                ).join('')}
              </div>
              <label class="row" style="justify-content:flex-start; gap:8px; font-size:0.84rem; cursor:pointer">
                <input type="checkbox" id="cram-counts-exam-chk" ${sheetCountsExam ? 'checked' : ''} />
                <span class="muted">這份作業也算進學校段考進度（課外超前班預設不勾）</span>
              </label>
            </div>
          `
          : ''
      }

      <div class="stack" style="gap:8px">
        <div class="text-xs font-semibold muted">免動腦任務卡（點一下立即加入）</div>
        ${currentSubject.cards
          .map(
            (card, idx) => `
            <button data-action="add-preset-card" data-idx="${idx}" class="menu-card">
              <div>
                <div class="text-sm font-bold">${esc(card.title)}</div>
                <div class="text-xs muted" style="margin-top:2px">${esc(card.note)}</div>
              </div>
              <span class="tag" style="color:var(--study); flex-shrink:0">${card.coins === 0.5 ? '15分' : '30分'}</span>
            </button>
          `
          )
          .join('')}
      </div>
    `;
  } else {
    const cards = QUICK_NON_STUDY_CARDS[sheetType] || [];
    const colorVar = getTypeColorVar(sheetType);
    bodyHtml = `
      <div class="stack" style="gap:8px">
        <div class="text-xs font-semibold muted">快速選一張</div>
        ${cards
          .map(
            (card, idx) => `
            <button data-action="add-nonstudy-card" data-idx="${idx}" class="menu-card">
              <div>
                <div class="text-sm font-bold">${esc(card.title)}</div>
                <div class="text-xs muted" style="margin-top:2px">${esc(card.note)}</div>
              </div>
              <span class="tag" style="color:${colorVar}; flex-shrink:0">${card.coins === 0.5 ? '15分' : '30分'}</span>
            </button>
          `
          )
          .join('')}
      </div>
    `;
  }

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">投入一枚金幣</div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      <div class="segmented" style="width:100%">
        <button data-action="sheet-set-type" data-type="study" class="${sheetType === 'study' ? 'active' : ''}">🟡 學習</button>
        <button data-action="sheet-set-type" data-type="play" class="${sheetType === 'play' ? 'active' : ''}">🔵 玩樂</button>
        <button data-action="sheet-set-type" data-type="rest" class="${sheetType === 'rest' ? 'active' : ''}">🟢 休息</button>
        <button data-action="sheet-set-type" data-type="hole" class="${sheetType === 'hole' ? 'active' : ''}">⚫ 黑洞</button>
      </div>

      <div class="setting-row">
        <span class="text-xs muted">自訂任務長度</span>
        <div class="segmented">
          <button data-action="sheet-set-coins" data-coins="0.5" class="${sheetCoins === 0.5 ? 'active' : ''}">0.5 枚 (15分暖身)</button>
          <button data-action="sheet-set-coins" data-coins="1" class="${sheetCoins === 1 ? 'active' : ''}">1 枚 (30分)</button>
        </div>
      </div>

      ${bodyHtml}

      <form id="custom-task-form" class="row" style="padding-top:8px; border-top:1px solid var(--border)">
        <input id="custom-task-input" class="input" type="text" placeholder="或自己輸入任務（例：背 L3 單字 15 個）..." maxlength="60" />
        <button type="submit" class="btn btn-primary">加入</button>
      </form>
    </div>
  `;

  const chk = document.getElementById('cram-counts-exam-chk');
  if (chk) chk.onchange = () => (sheetCountsExam = chk.checked);

  const form = document.getElementById('custom-task-form');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      const title = document.getElementById('custom-task-input')?.value.trim();
      if (!title) return;
      addTaskToCurrentDay({
        type: sheetType,
        subjectId: sheetType === 'study' ? sheetSubjectId : '',
        cramSub: sheetType === 'study' && sheetSubjectId === 'cram_hw' ? sheetCramSub : '',
        title,
        coins: sheetCoins,
        countsExam: sheetType === 'study' ? sheetCountsExam : false
      });
    };
  }
}

function addTaskToCurrentDay({ type, subjectId, cramSub, title, coins, countsExam }) {
  const day = getOrInitDay(appState, currentDateKey);
  day.chillDay = false;
  day.tasks.push({
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    subjectId: subjectId || '',
    cramSub: cramSub || '',
    title,
    coins: Number(coins) || 0.5,
    done: type === 'hole',
    countsExam: Boolean(countsExam)
  });
  closeModal();
  saveAndRender();
  showToast(type === 'hole' ? '⚫ 已誠實記錄黑洞時間，沒關係休息一下！' : `✨ 已排入 ${coins} 枚金幣！`);
}

/* ---------- Modals: Exam / Unit Grid / Reflection / Reward ---------- */
function openAddExamModal() {
  const root = document.getElementById('modal-root');
  const defaultDate = shiftDateKey(formatDateKey(), 14);
  root.innerHTML = `
    <form id="add-exam-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">新增考試進度條</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">考試名稱</label>
        <input id="exam-name-input" class="input" type="text" placeholder="例：第三次段考、第二次模擬考、會考" required maxlength="30" />
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px">
        <div class="stack" style="gap:6px">
          <label class="text-sm font-semibold">類型</label>
          <select id="exam-type-input" class="input">
            <option value="段考">段考</option>
            <option value="模擬考">模擬考</option>
            <option value="會考">會考</option>
          </select>
        </div>
        <div class="stack" style="gap:6px">
          <label class="text-sm font-semibold">考前幾週啟動</label>
          <input id="exam-weeks-input" class="input" type="number" min="1" max="40" value="2" />
        </div>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">考試日期</label>
        <input id="exam-date-input" class="input" type="date" value="${defaultDate}" required />
      </div>
      <div class="stack" style="gap:6px">
        <div class="text-sm font-semibold">各科目標金幣數（之後可隨時調整）</div>
        <div style="display:grid; grid-template-columns:repeat(5, 1fr); gap:6px">
          ${[
            { id: 'math', name: '數學', def: 6 },
            { id: 'science', name: '自然', def: 6 },
            { id: 'english', name: '英文', def: 4 },
            { id: 'chinese', name: '國文', def: 4 },
            { id: 'social', name: '社會', def: 4 }
          ]
            .map(
              (sub) => `
              <div class="stack" style="gap:4px; align-items:center">
                <span class="text-xs muted">${sub.name}</span>
                <input type="number" min="0" max="60" value="${sub.def}" data-exam-sub="${sub.id}" class="input" style="padding:7px 4px; text-align:center" />
              </div>
            `
            )
            .join('')}
        </div>
      </div>
      <button type="submit" class="btn btn-primary">建立考試雷達</button>
    </form>
  `;
  root.classList.remove('hidden');

  document.getElementById('add-exam-form').onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('exam-name-input').value.trim();
    const type = document.getElementById('exam-type-input').value;
    const date = document.getElementById('exam-date-input').value;
    const prepWeeks = Math.max(1, Number(document.getElementById('exam-weeks-input').value) || 2);
    if (!name || !date) return;

    const subjects = [];
    root.querySelectorAll('[data-exam-sub]').forEach((inp) => {
      const target = Number(inp.value) || 0;
      if (target > 0) {
        subjects.push({ subjectId: inp.dataset.examSub, target, unitCount: 0, units: [] });
      }
    });

    appState.exams.unshift({
      id: `exam-${Date.now()}`,
      name,
      type,
      date,
      prepWeeks,
      hideDays: false,
      collapsed: false,
      archived: false,
      reflection: '',
      createdAt: formatDateKey(),
      subjects: subjects.length ? subjects : [{ subjectId: 'math', target: 6, unitCount: 0, units: [] }]
    });
    examFilter = 'active';
    closeModal();
    saveAndRender();
    showToast(`🎯 已新增「${name}」！`);
  };
}

function openReflectionModal(examId) {
  const ex = appState.exams.find((e) => e.id === examId);
  if (!ex) return;
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <form id="reflection-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">📝 ${esc(ex.name)} — 考後檢討</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm muted">寫一兩句給下次的自己（只有你自己看得到，不寫也沒關係）：</label>
        <textarea id="reflection-input" class="input" rows="4" maxlength="300" placeholder="例：這次數學有提前寫錯題很穩，但社會太晚開始，下次考前兩週先排 2 枚！">${esc(ex.reflection || '')}</textarea>
      </div>
      <button type="submit" class="btn btn-primary">儲存檢討心得</button>
    </form>
  `;
  root.classList.remove('hidden');

  document.getElementById('reflection-form').onsubmit = (e) => {
    e.preventDefault();
    ex.reflection = document.getElementById('reflection-input').value.trim();
    closeModal();
    saveAndRender();
    showToast('📝 已儲存考後檢討！');
  };
}

function openUnitConfigModal(examId, sIdx) {
  const ex = appState.exams.find((e) => e.id === examId);
  if (!ex || !ex.subjects[sIdx]) return;
  const subObj = ex.subjects[sIdx];
  const meta = getSubjectById(subObj.subjectId);

  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <form id="unit-config-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">${meta.icon} ${meta.name} — 目標與單元小方格</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">考前目標金幣數</label>
        <input id="unit-target-input" class="input" type="number" min="1" max="80" value="${subObj.target || 4}" />
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">講義／範圍共有幾個單元？（設 0 則隱藏小方格）</label>
        <input id="unit-count-input" class="input" type="number" min="0" max="40" value="${(subObj.units || []).length}" />
        <div class="text-xs muted">不用打章節名字！輸入單元數（例：12）就會產生 12 格小方塊，過完一單元點亮一格。</div>
      </div>
      <button type="submit" class="btn btn-primary">儲存設定</button>
    </form>
  `;
  root.classList.remove('hidden');

  document.getElementById('unit-config-form').onsubmit = (e) => {
    e.preventDefault();
    const newTarget = Math.max(1, Number(document.getElementById('unit-target-input').value) || 4);
    const newCount = Math.max(0, Math.min(40, Number(document.getElementById('unit-count-input').value) || 0));
    const oldUnits = Array.isArray(subObj.units) ? subObj.units : [];
    const nextUnits = Array.from({ length: newCount }, (_, i) => oldUnits[i] || 0);
    subObj.target = newTarget;
    subObj.unitCount = newCount;
    subObj.units = nextUnits;
    closeModal();
    saveAndRender();
    showToast('已更新科目目標與單元小方格');
  };
}

function openAddVacationModal() {
  const root = document.getElementById('modal-root');
  const todayKey = formatDateKey();
  const nextWeekKey = shiftDateKey(todayKey, 14);
  root.innerHTML = `
    <form id="add-vacation-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🏖️ 新增寒暑假／長假區間</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">假期名稱</label>
        <input id="vac-name-input" class="input" type="text" placeholder="例：2027 寒假 / 2027 暑假 / 校外教學週" required maxlength="24" />
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px">
        <div class="stack" style="gap:6px">
          <label class="text-sm font-semibold">開始日期</label>
          <input id="vac-start-input" class="input" type="date" value="${todayKey}" required />
        </div>
        <div class="stack" style="gap:6px">
          <label class="text-sm font-semibold">結束日期</label>
          <input id="vac-end-input" class="input" type="date" value="${nextWeekKey}" required />
        </div>
      </div>
      <div class="text-xs muted">設定後，這段期間內會自動套用「寒暑假預設金幣」，結束隔天自動切回「上學日常」。</div>
      <button type="submit" class="btn btn-primary">儲存假期區間</button>
    </form>
  `;
  root.classList.remove('hidden');

  document.getElementById('add-vacation-form').onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('vac-name-input').value.trim();
    const start = document.getElementById('vac-start-input').value;
    const end = document.getElementById('vac-end-input').value;
    if (!name || !start || !end) return;
    if (end < start) {
      showToast('結束日期不能早於開始日期喔！');
      return;
    }
    if (!Array.isArray(appState.settings.vacationRanges)) {
      appState.settings.vacationRanges = [];
    }
    appState.settings.vacationRanges.push({
      id: `vac-${Date.now()}`,
      name,
      start,
      end
    });
    appState.settings.vacationRanges.sort((a, b) => a.start.localeCompare(b.start));
    closeModal();
    saveAndRender();
    showToast(`🏖️ 已加入「${name}」區間！`);
  };
}

function openAddRewardModal() {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <form id="add-reward-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🎁 新增個人心願獎勵</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">想獎勵自己什麼？</label>
        <input id="rew-title-input" class="input" type="text" placeholder="例：週末爽玩 2 小時 / 買漫畫 / 喝珍奶" required maxlength="40" />
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">需要累積幾枚學習金幣？</label>
        <input id="rew-cost-input" class="input" type="number" min="1" max="100" value="5" required />
      </div>
      <button type="submit" class="btn btn-primary">加入心願商店</button>
    </form>
  `;
  root.classList.remove('hidden');

  document.getElementById('add-reward-form').onsubmit = (e) => {
    e.preventDefault();
    const title = document.getElementById('rew-title-input').value.trim();
    const cost = Math.max(1, Number(document.getElementById('rew-cost-input').value) || 5);
    if (!title) return;
    appState.rewards.push({ id: `rew-${Date.now()}`, title, cost, redeemed: 0 });
    closeModal();
    saveAndRender();
    showToast('🎁 已加入心願商店！');
  };
}

/* ---------- Focus Timer Overlay ---------- */
function startFocusForTask(taskId) {
  const day = getOrInitDay(appState, currentDateKey);
  const task = day.tasks.find((t) => t.id === taskId);
  if (!task) return;

  activeTimerTaskId = taskId;
  activeTimerFinishedHalf = false;
  const durationSec = Math.round((Number(task.coins) || 0.5) * 30 * 60);
  focusTimer.start(durationSec);
  renderTimerOverlay();
  document.getElementById('timer-root').classList.remove('hidden');
}

function handleTimerFinished() {
  const day = getOrInitDay(appState, currentDateKey);
  const task = day.tasks.find((t) => t.id === activeTimerTaskId);
  if (!task) {
    closeTimerOverlay();
    return;
  }

  if (task.type === 'study' && task.coins === 0.5 && !activeTimerFinishedHalf) {
    activeTimerFinishedHalf = true;
    renderTimerOverlay();
    return;
  }

  task.done = true;
  closeTimerOverlay();
  saveAndRender();
  showToast(`🎉 鑄幣完成！+${task.coins} 枚金幣已入袋！`);
}

function closeTimerOverlay() {
  focusTimer.stop();
  activeTimerTaskId = null;
  activeTimerFinishedHalf = false;
  document.getElementById('timer-root').classList.add('hidden');
}

function renderTimerOverlay() {
  const root = document.getElementById('timer-root');
  const day = getOrInitDay(appState, currentDateKey);
  const task = day.tasks.find((t) => t.id === activeTimerTaskId);
  if (!task) return;

  const colorVar = getTypeColorVar(task.type);

  if (activeTimerFinishedHalf) {
    root.innerHTML = `
      <div class="row" style="width:100%; max-width:440px">
        <span class="pill pill-subtle">🔥 15 分鐘暖身達標！</span>
      </div>
      <div class="stack" style="align-items:center; gap:14px; max-width:380px">
        <div style="font-size:3.6rem">🪙</div>
        <h2 class="text-xl font-bold" style="margin:0">撐過前 15 分鐘最難的門檻了！</h2>
        <p class="text-sm muted" style="margin:0">
          現在已經順利進入狀態，要順手再拼 15 分鐘湊滿「1 枚完整金幣」，還是先收下 0.5 枚休息一下？
        </p>
      </div>
      <div class="stack" style="width:100%; max-width:380px">
        <button data-action="timer-extend-full" class="btn btn-primary" style="padding:14px">
          🔥 順手再拼 15 分鐘（升級成 1 枚金幣）
        </button>
        <button data-action="timer-complete-now" class="btn btn-subtle" style="padding:12px">
          ✓ 先收下 0.5 枚金幣，休息一下！
        </button>
      </div>
    `;
    return;
  }

  root.innerHTML = `
    <div class="row" style="width:100%; max-width:440px">
      <span class="pill pill-subtle">專注鑄幣中・把手機安心放桌上</span>
      <button data-action="timer-close" class="pill pill-subtle">返回</button>
    </div>

    <div class="stack" style="align-items:center; gap:18px; max-width:390px">
      <div class="timer-ring" style="border-color:${colorVar}">
        <span class="text-xs font-bold" style="color:${colorVar}">${esc(getTaskLabel(task))}</span>
        <div id="live-timer-clock" class="timer-clock">${formatClock(focusTimer.remainingSeconds)}</div>
        <span class="text-xs muted">${task.coins === 0.5 ? '0.5 枚暖身金幣' : `${task.coins} 枚完整金幣`}</span>
      </div>
      <div>
        <div class="text-base font-bold">${esc(task.title)}</div>
        <div class="text-xs muted" style="margin-top:4px">專心做完這一段，就能無罪惡感享受下一枚玩樂金幣！</div>
      </div>
    </div>

    <div class="stack" style="width:100%; max-width:390px">
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px">
        <button data-action="timer-toggle-pause" class="btn btn-subtle" style="padding:12px">
          ${focusTimer.running ? '⏸ 暫停一下' : '▶ 繼續倒數'}
        </button>
        <button data-action="timer-complete-now" class="btn btn-primary" style="padding:12px">
          ✓ 提早完成入袋
        </button>
      </div>
      <button data-action="timer-to-hole" class="btn btn-outline text-xs muted" style="padding:10px">
        不小心分心滑手機了（誠實轉為 ⚫ 黑洞時間）
      </button>
    </div>
  `;
}

/* ---------- Master Render & Event Delegation ---------- */
function renderAll() {
  renderHeader();
  renderNav();
  const main = document.getElementById('app-main');
  if (currentTab === 'today') renderToday(main);
  else if (currentTab === 'report') renderReport(main);
  else if (currentTab === 'exam') renderExam(main);
  else renderSettings(main);
}

document.addEventListener('click', async (e) => {
  const modalRoot = document.getElementById('modal-root');
  if (e.target === modalRoot) {
    closeModal();
    return;
  }

  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;

  switch (action) {
    case 'switch-tab':
      currentTab = btn.dataset.tab;
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;

    case 'go-settings':
      currentTab = 'settings';
      renderAll();
      break;

    case 'shift-date':
      currentDateKey = shiftDateKey(currentDateKey, Number(btn.dataset.delta) || 0);
      renderAll();
      break;

    case 'select-date':
      currentDateKey = btn.dataset.key;
      renderAll();
      break;

    case 'open-calendar-modal':
      openCalendarModal();
      break;

    case 'cal-shift-month':
      calMonthDateKey = shiftMonthKey(calMonthDateKey, Number(btn.dataset.delta) || 0);
      renderCalendarModal();
      break;

    case 'cal-go-today':
      calMonthDateKey = formatDateKey();
      calPreviewDateKey = formatDateKey();
      renderCalendarModal();
      break;

    case 'cal-pick-day':
      calPreviewDateKey = btn.dataset.key;
      renderCalendarModal();
      break;

    case 'cal-jump-day':
      currentDateKey = btn.dataset.key;
      closeModal();
      renderAll();
      break;

    case 'report-set-period':
      reportPeriod = btn.dataset.period;
      renderAll();
      break;

    case 'report-shift': {
      const d = Number(btn.dataset.delta) || 0;
      if (reportPeriod === 'week') reportAnchorKey = shiftDateKey(reportAnchorKey, d * 7);
      else if (reportPeriod === 'month') reportAnchorKey = shiftMonthKey(reportAnchorKey, d);
      else reportAnchorKey = shiftYearKey(reportAnchorKey, d);
      renderAll();
      break;
    }

    case 'report-reset-now':
      reportAnchorKey = formatDateKey();
      renderAll();
      break;

    case 'jump-date-from-report':
      currentDateKey = btn.dataset.key;
      currentTab = 'today';
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;

    case 'toggle-mode': {
      const nextMode = appState.settings.mode === 'day' ? 'night' : 'day';
      appState.settings.mode = nextMode;
      appState.settings.paletteId = PALETTES[nextMode][0].id;
      saveAndRender();
      break;
    }

    case 'set-mode': {
      const nextMode = btn.dataset.mode;
      appState.settings.mode = nextMode;
      appState.settings.paletteId = PALETTES[nextMode][0].id;
      saveAndRender();
      break;
    }

    case 'set-palette':
      appState.settings.paletteId = btn.dataset.palette;
      saveAndRender();
      break;

    case 'set-font-size':
      appState.settings.fontSize = btn.dataset.size;
      saveAndRender();
      showToast(
        btn.dataset.size === 'xlarge'
          ? '🔠 已切換為超大護眼字體'
          : btn.dataset.size === 'large'
          ? '🔠 已切換為舒適大字體'
          : '🔠 已切換為標準清晰字體'
      );
      break;

    case 'set-style':
      appState.settings.style = btn.dataset.style;
      saveAndRender();
      showToast(btn.dataset.style === 'game' ? '🎮 已切換為遊戲闖關風格！' : '✨ 已切換為極簡清爽風格');
      break;

    case 'set-unlock-ratio':
      appState.settings.unlockRatio = Number(btn.dataset.val) || 2;
      saveAndRender();
      break;

    case 'toggle-setting': {
      const key = btn.dataset.key;
      appState.settings[key] = !appState.settings[key];
      saveAndRender();
      break;
    }

    case 'toggle-chill': {
      const day = getOrInitDay(appState, currentDateKey);
      day.chillDay = !day.chillDay;
      day.manualOverride = true;
      saveAndRender();
      showToast(day.chillDay ? '🌴 已開啟放飛日盾牌，安心放鬆！' : '🪙 已切換回一般金幣日');
      break;
    }

    case 'cycle-preset': {
      const day = getOrInitDay(appState, currentDateKey);
      const keys = Object.keys(SCHEDULE_PRESETS);
      const nextPreset = keys[(keys.indexOf(day.preset) + 1) % keys.length];
      day.preset = nextPreset;
      day.freeCoins = getDefaultCoinsForDate(appState, currentDateKey, nextPreset);
      day.manualOverride = true;
      appState.settings.activePreset = nextPreset;
      saveAndRender();
      showToast(`已切換為 ${SCHEDULE_PRESETS[nextPreset].label}（預設 ${day.freeCoins} 枚）`);
      break;
    }

    case 'adjust-coins': {
      const day = getOrInitDay(appState, currentDateKey);
      const delta = Number(btn.dataset.delta) || 0;
      day.freeCoins = Math.max(1, Math.min(24, day.freeCoins + delta));
      day.manualOverride = true;
      saveAndRender();
      break;
    }

    case 'shuffle-combo': {
      const day = getOrInitDay(appState, currentDateKey);
      const hasUndone = day.tasks.some((t) => !t.done);
      if (hasUndone && !confirm('這會用一組全新的「文理交錯＋玩樂套餐」取代目前未完成的任務卡片（已完成的會保留），確定嗎？')) {
        return;
      }
      const keptDone = day.tasks.filter((t) => t.done);
      const usedDone = keptDone.reduce((s, t) => s + (Number(t.coins) || 0), 0);
      const leftForCombo = Math.max(4, day.freeCoins - usedDone);
      day.tasks = [...keptDone, ...generateInterleavedCombo(leftForCombo, true)];
      saveAndRender();
      showToast('🎲 已幫你排好一組「文理交替＋穿插玩樂」套餐！');
      break;
    }

    case 'open-add-sheet':
      openAddSheet({ bonusHalf: btn.dataset.bonus === '1' });
      break;

    case 'close-modal':
      closeModal();
      break;

    case 'sheet-set-type':
      sheetType = btn.dataset.type;
      renderAddSheet();
      break;

    case 'sheet-set-coins':
      sheetCoins = Number(btn.dataset.coins) || 0.5;
      renderAddSheet();
      break;

    case 'sheet-select-subject': {
      sheetSubjectId = btn.dataset.id;
      const sub = getSubjectById(sheetSubjectId);
      sheetCountsExam = sub.defaultCountsExam;
      renderAddSheet();
      break;
    }

    case 'sheet-select-cram-sub':
      sheetCramSub = sheetCramSub === btn.dataset.sub ? '' : btn.dataset.sub;
      renderAddSheet();
      break;

    case 'add-preset-card': {
      const sub = getSubjectById(sheetSubjectId);
      const card = sub.cards[Number(btn.dataset.idx)];
      if (!card) return;
      addTaskToCurrentDay({
        type: 'study',
        subjectId: sub.id,
        cramSub: sub.id === 'cram_hw' ? sheetCramSub : '',
        title: card.title,
        coins: card.coins,
        countsExam: sub.id === 'cram_hw' ? sheetCountsExam : sub.defaultCountsExam
      });
      break;
    }

    case 'add-nonstudy-card': {
      const card = (QUICK_NON_STUDY_CARDS[sheetType] || [])[Number(btn.dataset.idx)];
      if (!card) return;
      addTaskToCurrentDay({
        type: sheetType,
        subjectId: '',
        cramSub: '',
        title: card.title,
        coins: card.coins,
        countsExam: false
      });
      break;
    }

    case 'toggle-task': {
      const day = getOrInitDay(appState, currentDateKey);
      const task = day.tasks.find((t) => t.id === btn.dataset.id);
      if (!task) return;
      task.done = !task.done;
      saveAndRender();
      showToast(task.done ? `✨ +${task.coins} 枚金幣入袋！` : '已取消勾選');
      break;
    }

    case 'delete-task': {
      const day = getOrInitDay(appState, currentDateKey);
      day.tasks = day.tasks.filter((t) => t.id !== btn.dataset.id);
      saveAndRender();
      break;
    }

    case 'start-timer':
      startFocusForTask(btn.dataset.id);
      break;

    case 'timer-close':
      closeTimerOverlay();
      break;

    case 'timer-toggle-pause':
      if (focusTimer.running) focusTimer.pause();
      else focusTimer.resume();
      renderTimerOverlay();
      break;

    case 'timer-extend-full': {
      const day = getOrInitDay(appState, currentDateKey);
      const task = day.tasks.find((t) => t.id === activeTimerTaskId);
      if (task) {
        task.coins = 1;
        storage.saveState(appState);
      }
      activeTimerFinishedHalf = false;
      focusTimer.extend(15 * 60);
      renderTimerOverlay();
      showToast('🔥 加碼成功！再專注 15 分鐘拿滿 1 枚金幣！');
      break;
    }

    case 'timer-complete-now': {
      const day = getOrInitDay(appState, currentDateKey);
      const task = day.tasks.find((t) => t.id === activeTimerTaskId);
      if (task) task.done = true;
      closeTimerOverlay();
      saveAndRender();
      showToast('🎉 金幣入袋！幹得好！');
      break;
    }

    case 'timer-to-hole': {
      const day = getOrInitDay(appState, currentDateKey);
      const task = day.tasks.find((t) => t.id === activeTimerTaskId);
      if (task) {
        task.type = 'hole';
        task.done = true;
        task.countsExam = false;
      }
      closeTimerOverlay();
      saveAndRender();
      showToast('⚫ 已誠實記錄為黑洞時間，深呼吸一下再出發');
      break;
    }

    case 'exam-set-filter':
      examFilter = btn.dataset.filter;
      renderAll();
      break;

    case 'open-add-exam':
      openAddExamModal();
      break;

    case 'exam-toggle-days': {
      const ex = appState.exams.find((x) => x.id === btn.dataset.id);
      if (!ex) return;
      ex.hideDays = !ex.hideDays;
      saveAndRender();
      showToast(ex.hideDays ? '🙈 已同步在今日首頁隱藏倒數天數' : '👁️ 已恢復顯示倒數天數');
      break;
    }

    case 'exam-toggle-collapse': {
      const ex = appState.exams.find((x) => x.id === btn.dataset.id);
      if (!ex) return;
      ex.collapsed = !ex.collapsed;
      saveAndRender();
      showToast(ex.collapsed ? '🕶️ 已收起，並同步從今日首頁隱藏' : '已展開考試進度');
      break;
    }

    case 'exam-archive': {
      const ex = appState.exams.find((x) => x.id === btn.dataset.id);
      if (!ex) return;
      ex.archived = true;
      saveAndRender();
      showToast('📜 已移至「過往歷史」，可寫一句考後檢討！');
      break;
    }

    case 'exam-unarchive': {
      const ex = appState.exams.find((x) => x.id === btn.dataset.id);
      if (!ex) return;
      ex.archived = false;
      saveAndRender();
      showToast('已還原至進行中');
      break;
    }

    case 'open-reflection-modal':
      openReflectionModal(btn.dataset.id);
      break;

    case 'open-unit-config':
      openUnitConfigModal(btn.dataset.exam, Number(btn.dataset.sidx));
      break;

    case 'cycle-unit': {
      const ex = appState.exams.find((x) => x.id === btn.dataset.exam);
      const sub = ex?.subjects?.[Number(btn.dataset.sidx)];
      if (!sub || !Array.isArray(sub.units)) return;
      const uIdx = Number(btn.dataset.uidx);
      sub.units[uIdx] = ((sub.units[uIdx] || 0) + 1) % 3;
      saveAndRender();
      break;
    }

    case 'delete-exam':
      if (!confirm('確定要刪除這個考試進度條嗎？')) return;
      appState.exams = appState.exams.filter((x) => x.id !== btn.dataset.id);
      saveAndRender();
      break;

    case 'open-add-vacation':
      openAddVacationModal();
      break;

    case 'delete-vacation':
      appState.settings.vacationRanges = (appState.settings.vacationRanges || []).filter(
        (r) => r.id !== btn.dataset.id
      );
      saveAndRender();
      showToast('已刪除該假期區間');
      break;

    case 'open-add-reward':
      openAddRewardModal();
      break;

    case 'redeem-reward': {
      const rew = appState.rewards.find((r) => r.id === btn.dataset.id);
      const { available } = computeRewardBalance(appState);
      if (!rew || available < rew.cost) return;
      appState.spentRewardCoins = +((appState.spentRewardCoins || 0) + rew.cost).toFixed(1);
      rew.redeemed = (rew.redeemed || 0) + 1;
      saveAndRender();
      showToast(`🎉 已兌換「${rew.title}」！好好享受吧！`);
      break;
    }

    case 'delete-reward':
      appState.rewards = appState.rewards.filter((r) => r.id !== btn.dataset.id);
      saveAndRender();
      break;

    case 'toggle-fixed-chill': {
      const dIdx = Number(btn.dataset.day);
      const list = new Set(appState.settings.fixedChillDays || []);
      if (list.has(dIdx)) list.delete(dIdx);
      else list.add(dIdx);
      appState.settings.fixedChillDays = Array.from(list).sort();
      saveAndRender();
      break;
    }

    case 'export-json':
      storage.exportJSON(appState);
      showToast('💾 已下載 JSON 備份檔');
      break;

    case 'google-signin': {
      const res = await storage.signInWithGoogle();
      if (!res.ok) {
        showToast(res.reason === 'not_configured' ? '尚未填入 coinme Firebase 設定' : res.reason);
      } else {
        showToast('✅ Google 帳號已連線，雲端同步中！');
      }
      break;
    }

    case 'google-signout':
      await storage.signOut();
      appState = storage.loadLocal(null);
      applyTheme();
      renderAll();
      showToast('已登出並切換回獨立訪客畫面');
      break;
  }
});

document.addEventListener('change', (e) => {
  const target = e.target;
  if (target.dataset.action === 'weekday-coin-input') {
    const idx = Number(target.dataset.day);
    const val = Math.max(1, Math.min(24, Number(target.value) || 6));
    if (!Array.isArray(appState.settings.weekdayCoins)) {
      appState.settings.weekdayCoins = [...SCHEDULE_PRESETS.school.byWeekday];
    }
    appState.settings.weekdayCoins[idx] = val;
    storage.saveState(appState);
    showToast(`已更新週${WEEKDAY_NAMES[idx]}預設自由金幣為 ${val} 枚`);
  } else if (target.dataset.action === 'vacation-coin-input') {
    appState.settings.vacationCoins = Math.max(2, Math.min(24, Number(target.value) || 14));
    storage.saveState(appState);
    showToast(`已更新寒暑假預設自由金幣為 ${appState.settings.vacationCoins} 枚`);
  }
});

/* ---------- Bootstrap ---------- */
async function bootstrap() {
  applyTheme();
  renderAll();

  // 自動抓取並快取今年與明年的台灣行政院國定假日與補假
  preloadTaiwanHolidays(new Date().getFullYear(), () => {
    renderAll();
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  cloudAvailable = await storage.initCloud({
    onAuthChange: (user) => {
      cloudUser = user;
      if (user) {
        appState = storage.loadLocal(user.uid);
        applyTheme();
      }
      renderAll();
    },
    onRemoteState: (remoteState) => {
      if ((remoteState.updatedAt || 0) >= (appState.updatedAt || 0)) {
        appState = remoteState;
        applyTheme();
        renderAll();
      }
    }
  });
  renderAll();
}

bootstrap();
