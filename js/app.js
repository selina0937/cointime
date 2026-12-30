import {
  PALETTES,
  FONT_SIZES,
  SCHEDULE_PRESETS,
  WEEKDAY_NAMES,
  MON_FIRST_LABELS,
  SUBJECT_ICON_CHOICES,
  DEFAULT_STUDY_SUBJECTS,
  QUICK_NON_STUDY_CARDS,
  getSubjectById,
  getStudySubjects,
  getHomeworkSubjects,
  getCramSubSubjects,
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
  findRecentStuckTasks,
  generateSmartDayPlan,
  generateInterleavedCombo,
  computeStreak,
  computePeriodReport,
  computeExamSubjectCoins,
  computeRewardBalance,
  computeScopeWeeklySuggestion,
  computeWeekPlanOverview,
  generateRemainingWeekPlan,
  buildCalendarIcsContent
} from './data.js';
import {
  APP_VERSION,
  APP_RELEASE_DATE,
  FEEDBACK_FORM_URL,
  COPYRIGHT_TEXT,
  RELEASE_NOTES
} from './config.js';
import {
  preloadTaiwanHolidays,
  loadTaiwanHolidaysForYear,
  isHolidayYearLoaded,
  getLoadedHolidayYears,
  getCalendarDayTag
} from './holidays.js';
import {
  RANK_TRACKS,
  HIDDEN_PALETTES,
  computeLevelProgress,
  getUnlockedHiddenPalettes,
  computeAchievements,
  pickRandomCheerQuote
} from './gamify.js';
import { moodVault, MOOD_OPTIONS, getMoodMeta } from './vault.js';
import {
  PASSBOOK_DAILY_CAP,
  SPORT_DAILY_PASSBOOK_CAP,
  BLIND_BOX_COST,
  DUPLICATE_REFUND,
  PITY_SR_LIMIT,
  PITY_SSR_LIMIT,
  RARITY_META,
  SEASON1_HEROES,
  SEASON1_CARDS,
  ensureCollection,
  getHeroById,
  getCardById,
  getDirectCost,
  getCardTcgSpec,
  getEquippedCompanion,
  checkTaskCompletionAllowed,
  computePassbookState,
  performBlindBoxPull,
  performDirectCardBuy,
  resetUserData,
  exportCardWallpaper,
  exportPrintableCard,
  mountHoloCardViewer,
  unmountHoloCardViewer
} from './cards.js';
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
let activeTimerCelebration = null;

// v4.2 Quick Year/Month Picker state
const ymPickerOpen = { cal: false, report: false, vault: false };
const ymPickerYear = {
  cal: new Date().getFullYear(),
  report: new Date().getFullYear(),
  vault: new Date().getFullYear()
};

// v4.2 Astral Collection Gallery & Reset state
let collectionTab = 'gacha'; // 'gacha' | 'gallery' | 'ledger'
let collectionInspectCardId = null;
let collectionLastPull = null;
let collectionCardViewMode = 'art'; // 'art' | 'tcg'
let pendingResetMode = null;

// v4.3 Week Planner Board state
let weekPlannerMondayKey = getMondayOfWeek(formatDateKey());
let weekQuickSlotSubId = null;
let weekMoveTaskCtx = null; // { fromDateKey, taskId }

function renderYearMonthPickerHtml(scope, activeYear, activeMonthIdx) {
  if (!ymPickerOpen[scope]) return '';
  const viewYear = ymPickerYear[scope] || activeYear;
  return `
    <div class="ym-picker-panel">
      <div class="row">
        <button data-action="ym-shift-year" data-scope="${scope}" data-delta="-1" class="btn-icon" aria-label="前一年">‹</button>
        <span class="text-sm font-bold">${viewYear} 年（快選月份）</span>
        <button data-action="ym-shift-year" data-scope="${scope}" data-delta="1" class="btn-icon" aria-label="下一年">›</button>
      </div>
      <div class="ym-month-grid">
        ${Array.from({ length: 12 }, (_, m) => {
          const isCur = viewYear === activeYear && m === activeMonthIdx;
          return `<button data-action="ym-pick-month" data-scope="${scope}" data-year="${viewYear}" data-month="${m}" class="ym-month-btn ${isCur ? 'active' : ''}">${m + 1} 月</button>`;
        }).join('')}
      </div>
    </div>
  `;
}

// Mood Vault UI state
let vaultActiveTab = 'write'; // 'write' | 'month' | 'year' | 'backup'
let vaultWriteDateKey = formatDateKey();
let vaultSelectedMood = 'calm';
let vaultMonthKey = formatDateKey();
let vaultPreviewDateKey = formatDateKey();
let vaultYear = new Date().getFullYear();
let vaultRandomPickKey = null;
let vaultPendingMoodAfterUnlock = null;
let vaultBioSupported = false;

// 6-Digit Mobile PIN Pad State (avoids <input type="password"> so iOS never triggers Autofill/Strong Password!)
const PIN_LEN = 6;
let pinPad = {
  active: false,
  mode: 'unlock', // 'setup' | 'unlock' | 'recover' | 'change'
  step: 'enter', // 'enter' | 'confirm' | 'hint'
  buffer: '',
  firstPin: '',
  showHint: false,
  busy: false,
  pendingRecoveryMaster: null
};

function clearPinPadState() {
  pinPad.active = false;
  pinPad.buffer = '';
  pinPad.firstPin = '';
  pinPad.busy = false;
  if (pinPad.pendingRecoveryMaster) {
    pinPad.pendingRecoveryMaster.fill(0);
    pinPad.pendingRecoveryMaster = null;
  }
}

function renderPinPadMarkup() {
  const dots = Array.from({ length: PIN_LEN }, (_, i) =>
    `<span class="pin-dot ${i < pinPad.buffer.length ? 'filled' : ''}"></span>`
  ).join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '清除', '0', '⌫'];
  return `
    <div id="pin-dots-box" class="pin-dots" aria-label="已輸入 ${pinPad.buffer.length} / ${PIN_LEN} 碼">${dots}</div>
    <div class="pin-pad">
      ${keys
        .map((k) => {
          const isUtil = k === '清除' || k === '⌫';
          const act = k === '清除' ? 'pin-clear' : k === '⌫' ? 'pin-back' : 'pin-digit';
          return `<button type="button" data-action="${act}" data-digit="${k}" class="pin-key ${isUtil ? 'pin-key-util' : ''}">${k}</button>`;
        })
        .join('')}
    </div>
  `;
}

function updatePinDotsInPlace() {
  const box = document.getElementById('pin-dots-box');
  if (!box) return false;
  box.setAttribute('aria-label', `已輸入 ${pinPad.buffer.length} / ${PIN_LEN} 碼`);
  const dots = box.querySelectorAll('.pin-dot');
  dots.forEach((dot, i) => {
    dot.classList.toggle('filled', i < pinPad.buffer.length);
  });
  return true;
}

function shakePinDots() {
  const box = document.getElementById('pin-dots-box');
  if (!box) return;
  box.classList.remove('shake');
  void box.offsetWidth;
  box.classList.add('shake');
}

// 電腦實體鍵盤直接支援輸入 0-9 / Backspace（僅在數字鍵盤開啟且未聚焦輸入框時生效）
document.addEventListener('keydown', (e) => {
  if (!pinPad.active || pinPad.busy) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (e.key >= '0' && e.key <= '9') {
    e.preventDefault();
    handlePinDigitInput(e.key);
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    if (pinPad.buffer.length > 0) {
      pinPad.buffer = pinPad.buffer.slice(0, -1);
      if (!updatePinDotsInPlace()) rerenderActivePinScreen();
    }
  }
});

moodVault.setOnLock(() => {
  const modalRoot = document.getElementById('modal-root');
  if (modalRoot && modalRoot.dataset.modalKind === 'vault') {
    closeModal();
    showToast('🔒 心情樹洞已自動上鎖');
  }
});

// 切換分頁或螢幕隱藏超過 60 秒時自動上鎖心情樹洞
let hiddenAtTs = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAtTs = Date.now();
  } else if (hiddenAtTs && Date.now() - hiddenAtTs > 60000 && moodVault.isUnlocked()) {
    moodVault.lock();
  }
});

const focusTimer = new FocusTimer({
  onTick: (remaining, total) => {
    const clockEl = document.getElementById('live-timer-clock');
    if (clockEl) clockEl.textContent = formatClock(remaining);
    const progEl = document.getElementById('live-timer-progress');
    if (progEl && total > 0) {
      const pct = Math.min(100, Math.max(0, Math.round(((total - remaining) / total) * 100)));
      progEl.style.width = `${pct}%`;
    }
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
  if (type === 'sport') return 'var(--sport)';
  if (type === 'play') return 'var(--play)';
  if (type === 'rest') return 'var(--rest)';
  if (type === 'hole') return 'var(--hole)';
  return 'var(--study)';
}

function getTypeInkVar(type) {
  if (type === 'sport') return 'var(--sport-ink)';
  if (type === 'play') return 'var(--play-ink)';
  if (type === 'rest') return 'var(--rest-ink)';
  if (type === 'hole') return 'var(--hole-ink)';
  return 'var(--study-ink)';
}

function getTaskLabel(task) {
  if (task.type === 'sport') return '🏃 運動充電';
  if (task.type === 'play') return '🔵 盡情玩樂';
  if (task.type === 'rest') return '🟢 充電休息';
  if (task.type === 'hole') return '⚫ 黑洞時間';
  const sub = getSubjectById(task.subjectId, appState);
  const subName = sub.id === 'other' && task.subjectNameSnapshot ? task.subjectNameSnapshot : sub.name;
  if (task.subjectId === 'cram_hw' && task.cramSub) {
    return `${sub.icon} ${subName}・${task.cramSub}`;
  }
  return `${sub.icon} ${subName}`;
}

function isVaultConfigured(vault) {
  return Boolean(vault && vault.enabled && vault.wrappedKeyByPin && vault.wrappedKeyByPin.ct);
}

function getAccountScope() {
  return cloudUser?.uid || 'guest';
}

function handleStudyCompletionFeedback(prevTotalEarned, dayObj) {
  const { totalEarned } = computeRewardBalance(appState);
  const track = appState.settings.rankTrack || 'slayer';
  const before = computeLevelProgress(prevTotalEarned, track);
  const after = computeLevelProgress(totalEarned, track);

  const doneCount = (dayObj?.tasks || []).filter((t) => t.done).length;
  const cheer = appState.settings.style === 'game' ? pickRandomCheerQuote(appState.settings) : '';

  if (after.level > before.level) {
    const newlyUnlocked = HIDDEN_PALETTES.find((p) => p.unlockLevel === after.level);
    if (newlyUnlocked) {
      showToast(`🎉 升級 Lv.${after.level} ${after.rankTitle}！解鎖隱藏配色「${newlyUnlocked.name}」！`);
    } else {
      showToast(`🎉 升級 Lv.${after.level} ${after.rankTitle}！${cheer ? ' ' + cheer : ''}`);
    }
    return;
  }

  if (appState.settings.style === 'game' && doneCount >= 2) {
    showToast(`🏀 ${doneCount}x Combo！${cheer || '手感火熱，繼續保持！'}`);
    return;
  }

  if (cheer) {
    showToast(`✨ 金幣入袋！${cheer}`);
  } else {
    showToast('✨ 金幣入袋！幹得好！');
  }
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
    <div class="week-strip-wrap">
      <div class="row" style="padding:0 2px">
        <span class="text-xs font-semibold muted">本週快選</span>
        <div class="row" style="gap:6px">
          <button data-action="open-ics-modal" class="pill pill-subtle" style="padding:4px 9px; font-size:0.74rem" title="加到手機行事曆準時提醒">🔔 提醒</button>
          <button data-action="open-week-planner" class="pill pill-subtle" style="padding:4px 10px; font-size:0.74rem; color:var(--study); border-color:color-mix(in srgb, var(--study) 45%, var(--border))">🗓️ 週計畫</button>
        </div>
      </div>
      <section class="week-strip" aria-label="本週計畫總覽">
        ${weekKeys
          .map((key, idx) => {
            const dt = parseDateKey(key);
            const sum = getDaySummary(appState, key);
            const dayTag = getCalendarDayTag(key);
            const selected = key === currentDateKey;
            const isToday = key === todayKey;

            let indicator = '';
            if (sum.examsOnDay.length > 0) {
              indicator += '<span title="考試日">🎯</span>';
            } else if (dayTag.isNationalHoliday && sum.plannedStudy === 0 && sum.plannedSport === 0) {
              indicator += `<span style="color:var(--holiday); font-weight:700" title="${esc(dayTag.fullName)}">${esc(dayTag.shortLabel.slice(0, 2))}</span>`;
            } else if (dayTag.isMakeupWork && sum.plannedStudy === 0 && sum.plannedSport === 0) {
              indicator += `<span class="muted" style="font-weight:700" title="${esc(dayTag.fullName)}">補</span>`;
            } else if (sum.isChill && sum.plannedStudy === 0 && sum.plannedSport === 0) {
              indicator += '<span title="放飛日">🌴</span>';
            } else {
              if (sum.plannedStudy > 0) {
                indicator += `<span class="dot" style="background:var(--study); opacity:${sum.doneStudy >= sum.plannedStudy ? 1 : 0.45}" title="學習 ${sum.doneStudy}/${sum.plannedStudy} 枚"></span>`;
              }
              if (sum.plannedSport > 0) {
                indicator += `<span class="dot" style="background:var(--sport)" title="運動 ${sum.plannedSport} 枚"></span>`;
              }
              if (sum.plannedPlay > 0) {
                indicator += `<span class="dot" style="background:var(--play)" title="玩樂 ${sum.plannedPlay} 枚"></span>`;
              }
              if (!indicator && sum.vacation) {
                indicator += `<span title="${esc(sum.vacation.name)}">🏖️</span>`;
              }
            }

            return `
              <button data-action="select-date" data-key="${key}" class="week-cell ${selected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''} ${dayTag.isRedDay ? 'is-holiday' : ''}" title="${esc(dayTag.fullName || key)}">
                <span class="week-cell-wd">${MON_FIRST_LABELS[idx]}</span>
                <span class="week-cell-num" style="${isToday ? 'color:var(--study)' : ''}">${dt.getDate()}</span>
                <span class="week-dots">${indicator}</span>
              </button>
            `;
          })
          .join('')}
      </section>
    </div>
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
    const pb = computePassbookState(appState);
    const totalEarned = pb.lifetimeStudyCoins;
    const prog = computeLevelProgress(totalEarned, appState.settings.rankTrack || 'slayer');
    const comp = getEquippedCompanion(appState);
    const compAvatarHtml = comp
      ? `<button data-action="open-collection-inspect" data-id="${esc(comp.card.id)}" class="companion-mini-avatar ${comp.card.rarity === 'SSR' ? 'is-ssr' : ''}" title="陪讀夥伴：${esc(comp.card.name)}（點我看 3D 閃卡）">
           <img src="${esc(comp.card.image)}" alt="${esc(comp.card.name)}" />
         </button>`
      : `<button data-action="open-collection" data-tab="gacha" class="companion-mini-avatar is-empty" title="開啟星穹收藏館召喚第一位夥伴">
           <span style="font-size:1.35rem; line-height:1">🎁</span>
           <span style="font-size:0.56rem; font-weight:800; letter-spacing:0.02em">待召喚</span>
         </button>`;
    gameBanner = `
      <section class="card card-compact stack" style="gap:8px">
        <div class="row" style="gap:8px">
          <div class="row" style="gap:8px; min-width:0; flex:1">
            ${compAvatarHtml}
            <div class="row-wrap" style="gap:5px; min-width:0">
              <span class="font-bold text-sm" style="color:var(--study)">${prog.coinTier.icon} Lv.${prog.level} ${esc(prog.rankTitle)}</span>
              <span class="tag" style="color:var(--study)">🔥 ${streak}天</span>
              ${appState.settings.hardcoreTimerMode ? '<span class="tag" style="color:var(--rest)">🛡️ 硬核自律者</span>' : ''}
            </div>
          </div>
          <div class="row" style="gap:5px; flex-shrink:0">
            <button data-action="open-collection" data-tab="gacha" class="passbook-pill" title="開啟星穹收藏館與金幣存摺">
              <span>💰 存摺 ${pb.available}</span>
              <span>🎁</span>
            </button>
          </div>
        </div>
        <div class="stack" style="gap:4px">
          <div class="xp-bar"><div class="xp-bar-fill" style="width:${prog.progressPct}%"></div></div>
          <div class="row text-xs muted">
            <span>🏆 累計 ${prog.earned} 枚・收藏 ${pb.ownedCount}/${pb.totalCards}</span>
            <div class="row" style="gap:8px; flex-shrink:0">
              <button data-action="open-gamify-modal" class="text-xs font-semibold" style="color:var(--muted); white-space:nowrap">🏅 成就</button>
              <span style="white-space:nowrap">再賺 <strong style="color:var(--text)">${prog.coinsToNext}</strong> 升 Lv.${prog.level + 1}</span>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  const vaultEnabled = isVaultConfigured(appState.moodVault);
  const hasTodayMoodEncrypted = Boolean(appState.moodVault?.entries?.[currentDateKey]);
  const moodEntryCardHtml = `
    <section class="card card-compact stack" style="gap:10px; margin-top:4px">
      <div class="row">
        <div>
          <div class="text-sm font-bold">🔒 今日心情樹洞</div>
          <div class="text-xs muted">
            ${
              hasTodayMoodEncrypted
                ? '今天已留下一篇加密心情（已上鎖・外人看不見）'
                : vaultEnabled
                ? '念書苦悶或想吐槽？點表情寫一句（AES-256 加密上鎖）'
                : '專屬於你的加密秘密樹洞・連後台都看不懂，未來是珍貴回憶'
            }
          </div>
        </div>
        <button data-action="open-vault" data-tab="month" class="pill pill-subtle">
          ${vaultEnabled ? '🗝️ 打開樹洞' : '✨ 建立樹洞'}
        </button>
      </div>
      <div class="mood-pill-row">
        ${MOOD_OPTIONS.map(
          (m) => `
          <button data-action="quick-mood-tap" data-mood="${m.id}" class="mood-btn" title="記錄今天心情：${m.label}">
            <span class="mood-emoji">${m.icon}</span>
            <span>${m.label}</span>
          </button>
        `
        ).join('')}
      </div>
    </section>
  `;

  const studyTasks = day.tasks.filter((t) => t.type === 'study');
  const allStudyDoneToday = studyTasks.length > 0 && studyTasks.every((t) => t.done);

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
                    ${t.timerCertified ? '<span class="tag" style="color:var(--rest)">⚡ 專注認證</span>' : ''}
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
                      <div class="row-wrap" style="gap:6px">
                        <span class="muted text-xs">已完成入袋 ✨</span>
                        ${
                          t.type === 'study'
                            ? `
                              <button data-action="set-task-quality" data-id="${esc(t.id)}" data-q="clear"
                                class="quality-pill ${t.quality === 'clear' ? 'active-clear' : ''}" title="選填：覺得這段有看懂">
                                💡 通了
                              </button>
                              <button data-action="set-task-quality" data-id="${esc(t.id)}" data-q="stuck"
                                class="quality-pill ${t.quality === 'stuck' ? 'active-stuck' : ''}" title="選填：隔天悄悄提醒回頭補洞">
                                🌀 卡關
                              </button>
                            `
                            : ''
                        }
                      </div>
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
        <div class="text-sm">點下方「＋ 投入金幣」挑一張 15 分鐘暖身卡，或讓系統幫你智慧配好今天。</div>
        <div class="row-wrap" style="justify-content:center; margin-top:4px">
          <button data-action="open-add-sheet" class="btn btn-primary text-sm">＋ 投入第一枚金幣</button>
          <button data-action="shuffle-combo" class="btn btn-subtle text-sm">✨ 幫我安排今天</button>
        </div>
      </div>
    `;

  main.innerHTML = `
    ${cloudInviteHtml}
    ${weekStripHtml}
    ${style === 'minimal' ? '' : examBannerHtml}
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

      ${
        allStudyDoneToday
          ? `<div class="text-xs font-semibold" style="color:var(--rest); padding:6px 10px; border-radius:10px; background:var(--bg); border:1px solid var(--border)">🎉 今日學習任務都達標了！放心去享受你的 🔵 玩樂或休息時光吧！</div>`
          : ''
      }

      <div class="row-wrap" style="justify-content:space-between; padding-top:10px; border-top:1px solid var(--border)">
        <span class="text-xs muted">
          未分配：<strong style="color:var(--text)">${remaining} 枚</strong>
          ${studyDone > 0 ? ` • 已賺學習 <strong style="color:var(--study)">${studyDone}</strong> 枚` : ''}
        </span>
        <button data-action="shuffle-combo" class="text-sm font-bold" style="color:var(--play)">
          ✨ 幫我安排今天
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

    <!-- Encrypted Mood Vault Quick Entry (Hidden in Minimal Mode to keep Today distraction-free!) -->
    ${style === 'minimal' ? '' : moodEntryCardHtml}
  `;
}

/* ---------- Modal: Month Calendar Plan Overview ---------- */
function openCalendarModal() {
  calMonthDateKey = currentDateKey;
  calPreviewDateKey = currentDateKey;
  renderCalendarModal();
  showModal({ top: false });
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
        <button data-action="ym-toggle" data-scope="cal" class="ym-trigger-btn ${ymPickerOpen.cal ? 'open' : ''}">
          <span>${year} 年 ${monthIdx + 1} 月</span>
          <span class="text-xs muted">▾</span>
        </button>
        <div class="row" style="gap:6px">
          <button data-action="cal-go-today" class="pill pill-subtle">回今天</button>
          <button data-action="cal-shift-month" data-delta="1" class="btn-icon" aria-label="下個月">›</button>
        </div>
      </div>
      ${renderYearMonthPickerHtml('cal', year, monthIdx)}

      <!-- Calendar Grid -->
      <div class="cal-grid">
        ${MON_FIRST_LABELS.map((l, i) => `<div class="cal-head ${i >= 5 ? 'is-weekend' : ''}">${l}</div>`).join('')}
        ${cells
          .map((key) => {
            if (!key) return '<div class="cal-day empty"></div>';
            const dNum = parseDateKey(key).getDate();
            const sum = getDaySummary(appState, key);
            const dayTag = getCalendarDayTag(key);
            const isSel = key === calPreviewDateKey;
            const isTd = key === todayKey;

            let metaHtml = '';
            if (sum.examsOnDay.length > 0) {
              metaHtml = `<span class="cal-day-meta" style="color:var(--study)">🎯考</span>`;
            } else if (sum.plannedAll > 0) {
              metaHtml = `<span class="cal-day-meta" style="color:${sum.doneAll >= sum.plannedAll ? 'var(--rest)' : 'var(--study)'}">${sum.doneAll}/${sum.plannedAll}</span>`;
            } else if (dayTag.isNationalHoliday) {
              metaHtml = `<span class="cal-day-meta" style="color:var(--holiday)">${esc(dayTag.shortLabel)}</span>`;
            } else if (dayTag.isMakeupWork) {
              metaHtml = `<span class="cal-day-meta muted">補</span>`;
            } else if (sum.isChill) {
              metaHtml = `<span class="cal-day-meta">🌴</span>`;
            } else if (sum.vacation) {
              metaHtml = `<span class="cal-day-meta" style="color:var(--play)">🏖️</span>`;
            }

            const showCornerDot = dayTag.isNationalHoliday && (sum.examsOnDay.length > 0 || sum.plannedAll > 0);
            return `
              <button data-action="cal-pick-day" data-key="${key}" title="${esc(dayTag.fullName || key)}"
                class="cal-day ${isSel ? 'selected' : ''} ${isTd ? 'today' : ''} ${dayTag.isRedDay ? 'is-holiday' : ''}">
                ${showCornerDot ? '<span class="cal-holiday-dot" aria-hidden="true"></span>' : ''}
                <span class="cal-day-num">${dNum}</span>
                ${metaHtml || '<span class="cal-day-meta">&nbsp;</span>'}
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="text-xs muted row-wrap" style="gap:10px">
        <span><strong style="color:var(--holiday)">紅字</strong>＝週末／國定假日</span>
        <span>數字＝完成／已排</span>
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

  // Helper: SVG Focus Efficiency Line Overlay (bars + focus rate % combo chart)
  const buildFocusLineOverlay = (buckets, heightPx = 86) => {
    const n = buckets.length;
    if (!n) return '';
    const W = 320;
    const pts = [];
    buckets.forEach((b, i) => {
      if (b.focusRate === null || b.focusRate === undefined) return;
      const x = +(((i + 0.5) / n) * W).toFixed(1);
      const y = +(10 + (1 - Math.max(0, Math.min(100, b.focusRate)) / 100) * (heightPx - 20)).toFixed(1);
      pts.push({ x, y, rate: b.focusRate });
    });
    if (!pts.length) return '';
    const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
    return `
      <svg class="combo-line-svg" viewBox="0 0 ${W} ${heightPx}" preserveAspectRatio="none" aria-label="專注淨效率折線">
        ${pts.length >= 2 ? `<polyline points="${poly}" fill="none" stroke="var(--rest)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />` : ''}
        ${pts
          .map(
            (p) => `
          <circle cx="${p.x}" cy="${p.y}" r="3.4" fill="var(--card)" stroke="var(--rest)" stroke-width="2" vector-effect="non-scaling-stroke" />
        `
          )
          .join('')}
      </svg>
    `;
  };

  // Helper: SVG Multi-Subject Radar Chart (Current Solid vs Previous Dashed)
  const buildSubjectRadarHtml = (radarSubjects) => {
    const totalSelf = radarSubjects.reduce((s, x) => s + x.current, 0);
    const hasPrev = radarSubjects.some((x) => x.prev > 0);
    const prevWord = reportPeriod === 'week' ? '上週' : reportPeriod === 'month' ? '上月' : '去年';

    if (radarSubjects.length < 3) {
      const maxBar = Math.max(2, ...radarSubjects.map((s) => Math.max(s.current, s.prev)));
      return `
        <section class="card stack" style="gap:10px">
          <div class="row">
            <span class="text-base font-bold">🕸️ 各科投入傾向分析</span>
            <span class="text-xs muted">自訂達 3 科以上自動展開雷達圖</span>
          </div>
          ${radarSubjects
            .map(
              (s) => `
            <div class="stack" style="gap:4px">
              <div class="row text-sm"><span>${s.icon} ${esc(s.name)}</span><span class="font-bold">${s.current} 枚（${prevWord} ${s.prev}）</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.round((s.current / maxBar) * 100)}%; background:var(--study)"></div></div>
            </div>
          `
            )
            .join('')}
        </section>
      `;
    }

    const cx = 140;
    const cy = 114;
    const R = 68;
    const n = radarSubjects.length;
    const maxVal = Math.max(2, ...radarSubjects.flatMap((s) => [s.current, s.prev]));

    const ptAt = (idx, ratio) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
      return {
        x: +(cx + R * ratio * Math.cos(angle)).toFixed(1),
        y: +(cy + R * ratio * Math.sin(angle)).toFixed(1),
        angle
      };
    };

    const gridRings = [0.33, 0.66, 1]
      .map((r) => {
        const pStr = Array.from({ length: n }, (_, i) => {
          const p = ptAt(i, r);
          return `${p.x},${p.y}`;
        }).join(' ');
        return `<polygon points="${pStr}" fill="none" stroke="var(--border)" stroke-width="1" />`;
      })
      .join('');

    const spokes = Array.from({ length: n }, (_, i) => {
      const p = ptAt(i, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${p.x}" y2="${p.y}" stroke="var(--border)" stroke-width="1" />`;
    }).join('');

    const curPoints = radarSubjects.map((s, i) => ptAt(i, Math.min(1, s.current / maxVal)));
    const curPoly = curPoints.map((p) => `${p.x},${p.y}`).join(' ');

    const prevPoly = hasPrev
      ? radarSubjects
          .map((s, i) => {
            const p = ptAt(i, Math.min(1, s.prev / maxVal));
            return `${p.x},${p.y}`;
          })
          .join(' ')
      : '';

    const labels = radarSubjects
      .map((s, i) => {
        const p = ptAt(i, 1.29);
        const anchor = Math.abs(Math.cos(p.angle)) < 0.25 ? 'middle' : Math.cos(p.angle) > 0 ? 'start' : 'end';
        const shortName = `${s.icon}${s.name.slice(0, 3)}`;
        return `
          <text x="${p.x}" y="${p.y - 2}" text-anchor="${anchor}" fill="var(--text)" font-size="11" font-weight="700">${esc(shortName)}</text>
          <text x="${p.x}" y="${p.y + 11}" text-anchor="${anchor}" fill="var(--muted)" font-size="9.5" font-weight="600">${s.current}枚</text>
        `;
      })
      .join('');

    return `
      <section class="card stack" style="gap:8px">
        <div class="setting-row" style="gap:4px">
          <span class="text-base font-bold">🕸️ 各科投入傾向雷達圖</span>
          <span class="text-xs muted">
            <strong style="color:var(--study)">▬ 本期</strong>${hasPrev ? `　┄ ${prevWord}` : ''}
          </span>
        </div>
        <div class="radar-wrap">
          <svg class="radar-svg" viewBox="0 0 280 232" role="img" aria-label="各科投入傾向雷達圖">
            ${gridRings}
            ${spokes}
            ${
              prevPoly
                ? `<polygon points="${prevPoly}" fill="var(--muted)" fill-opacity="0.10" stroke="var(--muted)" stroke-width="1.4" stroke-dasharray="4 3" />`
                : ''
            }
            ${
              totalSelf > 0
                ? `<polygon points="${curPoly}" fill="var(--study)" fill-opacity="0.24" stroke="var(--study)" stroke-width="2.2" stroke-linejoin="round" />`
                : ''
            }
            ${curPoints
              .map(
                (p, i) =>
                  radarSubjects[i].current > 0
                    ? `<circle cx="${p.x}" cy="${p.y}" r="3.5" fill="var(--study)" stroke="var(--card)" stroke-width="1.5" />`
                    : ''
              )
              .join('')}
            ${labels}
          </svg>
          <div class="text-xs muted" style="text-align:center">
            ${
              totalSelf > 0
                ? '形狀越飽滿代表各科越均衡；哪一角凹下去，就是下週優先排 15 分鐘破冰卡的目標！'
                : '本期尚未完成自主科目學習金幣，打卡後這裡會自動描繪你的各科雷達形狀！'
            }
          </div>
        </div>
      </section>
    `;
  };

  // Period-specific visualization card (Unified 4-color 🟡🔵🟢⚫ + Focus Rate Line / Holiday Red Calendar)
  let visualCardHtml = '';
  if (reportPeriod === 'week') {
    const maxDayCoins = Math.max(
      4,
      ...report.chartBuckets.map((d) => d.study + (d.sport || 0) + d.play + d.rest + d.hole)
    );
    const weekLineSvg = buildFocusLineOverlay(report.chartBuckets, 86);
    visualCardHtml = `
      <section class="card stack">
        <div class="setting-row" style="gap:4px">
          <span class="text-base font-bold">本週五色節奏 × 專注效率（一～日）</span>
          <span class="text-xs muted">🟡學 🩵動 🔵玩 🟢休 ⚫洞 <strong style="color:var(--rest)">━ 專注率%</strong></span>
        </div>
        <div class="combo-chart-wrap">
          ${weekLineSvg}
          <div style="display:grid; grid-template-columns:repeat(7, 1fr); gap:8px; align-items:end; height:128px; padding-top:12px">
            ${report.chartBuckets
              .map((d) => {
                const sp = d.sport || 0;
                const total = +(d.study + sp + d.play + d.rest + d.hole).toFixed(1);
                const dayTag = getCalendarDayTag(d.key);
                const hFor = (val) => (val > 0 ? Math.max(5, Math.round((val / maxDayCoins) * 78)) : 0);
                const sH = hFor(d.study);
                const spH = hFor(sp);
                const pH = hFor(d.play);
                const rH = hFor(d.rest);
                const bH = hFor(d.hole);
                return `
                  <button data-action="jump-date-from-report" data-key="${d.key}" class="stack" style="align-items:center; gap:6px"
                    title="${d.key}：學習 ${d.study} / 運動 ${sp} / 玩樂 ${d.play} / 休息 ${d.rest} / 黑洞 ${d.hole}${d.focusRate !== null ? `・專注率 ${d.focusRate}%` : ''}">
                    <div style="height:86px; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; gap:2px; width:100%">
                      ${
                        d.chill && total === 0
                          ? '<span style="font-size:1.1rem">🌴</span>'
                          : total === 0
                          ? '<div style="width:18px; height:5px; background:var(--subtle); border-radius:6px"></div>'
                          : `
                            ${bH > 0 ? `<div style="width:18px; height:${bH}px; background:var(--hole); border-radius:4px"></div>` : ''}
                            ${rH > 0 ? `<div style="width:18px; height:${rH}px; background:var(--rest); border-radius:4px"></div>` : ''}
                            ${pH > 0 ? `<div style="width:18px; height:${pH}px; background:var(--play); border-radius:4px"></div>` : ''}
                            ${spH > 0 ? `<div style="width:18px; height:${spH}px; background:var(--sport); border-radius:4px"></div>` : ''}
                            ${sH > 0 ? `<div style="width:18px; height:${sH}px; background:var(--study); border-radius:4px"></div>` : ''}
                          `
                      }
                    </div>
                    <span class="text-xs font-semibold ${dayTag.isRedDay ? '' : 'muted'}" style="${dayTag.isRedDay ? 'color:var(--holiday)' : ''}">${d.label}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      </section>
    `;
  } else if (reportPeriod === 'month') {
    visualCardHtml = `
      <section class="card stack">
        <div class="setting-row" style="gap:4px">
          <span class="text-base font-bold">整月五色平衡月曆（點擊可跳轉該日）</span>
          <span class="text-xs muted">🟡學 🩵動 🔵玩 🟢休 ⚫洞 ・<strong style="color:var(--holiday)">紅字</strong>假日</span>
        </div>
        <div class="cal-grid">
          ${MON_FIRST_LABELS.map((l, i) => `<div class="cal-head ${i >= 5 ? 'is-weekend' : ''}">${l}</div>`).join('')}
          ${report.monthCells
            .map((key) => {
              if (!key) return '<div class="cal-day empty"></div>';
              const dNum = parseDateKey(key).getDate();
              const dayTag = getCalendarDayTag(key);
              const info = report.dayMapForMonth[key] || { study: 0, sport: 0, play: 0, rest: 0, hole: 0, chill: false };
              const sp = info.sport || 0;
              const dayTot = +(info.study + sp + info.play + info.rest + info.hole).toFixed(1);
              const wPct = (v) => (dayTot > 0 ? Math.max(8, Math.round((v / dayTot) * 100)) : 0);

              const barHtml =
                dayTot > 0
                  ? `<div class="mini-bar-4" title="學習 ${info.study} / 運動 ${sp} / 玩樂 ${info.play} / 休息 ${info.rest} / 黑洞 ${info.hole}">
                       ${info.study > 0 ? `<span style="width:${wPct(info.study)}%; background:var(--study)"></span>` : ''}
                       ${sp > 0 ? `<span style="width:${wPct(sp)}%; background:var(--sport)"></span>` : ''}
                       ${info.play > 0 ? `<span style="width:${wPct(info.play)}%; background:var(--play)"></span>` : ''}
                       ${info.rest > 0 ? `<span style="width:${wPct(info.rest)}%; background:var(--rest)"></span>` : ''}
                       ${info.hole > 0 ? `<span style="width:${wPct(info.hole)}%; background:var(--hole)"></span>` : ''}
                     </div>
                     <span class="cal-day-meta muted">${dayTot}枚</span>`
                  : dayTag.isNationalHoliday
                  ? `<span class="cal-day-meta" style="color:var(--holiday)">${esc(dayTag.shortLabel)}</span>`
                  : dayTag.isMakeupWork
                  ? `<span class="cal-day-meta muted">補</span>`
                  : info.chill
                  ? `<span class="cal-day-meta">🌴</span>`
                  : `<span class="cal-day-meta">&nbsp;</span>`;

              const showCornerDot = dayTag.isNationalHoliday && dayTot > 0;
              return `
                <button data-action="jump-date-from-report" data-key="${key}" title="${esc(dayTag.fullName || key)}"
                  class="cal-day ${dayTag.isRedDay ? 'is-holiday' : ''}" style="min-height:54px; padding:5px 4px">
                  ${showCornerDot ? '<span class="cal-holiday-dot" aria-hidden="true"></span>' : ''}
                  <span class="cal-day-num">${dNum}</span>
                  ${barHtml}
                </button>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  } else {
    const maxMonthCoins = Math.max(
      8,
      ...report.chartBuckets.map((m) => m.study + (m.sport || 0) + m.play + m.rest + m.hole)
    );
    const yearLineSvg = buildFocusLineOverlay(report.chartBuckets, 90);
    visualCardHtml = `
      <section class="card stack">
        <div class="setting-row" style="gap:4px">
          <span class="text-base font-bold">全年 12 個月五色走勢 × 專注率</span>
          <span class="text-xs muted">🟡學 🩵動 🔵玩 🟢休 ⚫洞 <strong style="color:var(--rest)">━ 專注率%</strong></span>
        </div>
        <div class="combo-chart-wrap">
          ${yearLineSvg}
          <div style="display:grid; grid-template-columns:repeat(12, 1fr); gap:4px; align-items:end; height:132px; padding-top:12px">
            ${report.chartBuckets
              .map((m, idx) => {
                const sp = m.sport || 0;
                const tot = +(m.study + sp + m.play + m.rest + m.hole).toFixed(1);
                const hFor = (val) => (val > 0 ? Math.max(4, Math.round((val / maxMonthCoins) * 82)) : 0);
                const sH = hFor(m.study);
                const spH = hFor(sp);
                const pH = hFor(m.play);
                const rH = hFor(m.rest);
                const bH = hFor(m.hole);
                return `
                  <div class="stack" style="align-items:center; gap:5px" title="${idx + 1}月：學習 ${m.study} / 運動 ${sp} / 玩樂 ${m.play} / 休息 ${m.rest} / 黑洞 ${m.hole}${m.focusRate !== null ? `・專注率 ${m.focusRate}%` : ''}">
                    <div style="height:90px; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; gap:2px; width:100%">
                      ${
                        tot === 0
                          ? '<div style="width:100%; max-width:16px; height:4px; background:var(--subtle); border-radius:4px"></div>'
                          : `
                            ${bH > 0 ? `<div style="width:100%; max-width:16px; height:${bH}px; background:var(--hole); border-radius:3px"></div>` : ''}
                            ${rH > 0 ? `<div style="width:100%; max-width:16px; height:${rH}px; background:var(--rest); border-radius:3px"></div>` : ''}
                            ${pH > 0 ? `<div style="width:100%; max-width:16px; height:${pH}px; background:var(--play); border-radius:3px"></div>` : ''}
                            ${spH > 0 ? `<div style="width:100%; max-width:16px; height:${spH}px; background:var(--sport); border-radius:3px"></div>` : ''}
                            ${sH > 0 ? `<div style="width:100%; max-width:16px; height:${sH}px; background:var(--study); border-radius:3px"></div>` : ''}
                          `
                      }
                    </div>
                    <span class="muted" style="font-size:0.7rem">${idx + 1}</span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </section>
    `;
  }

  const radarCardHtml = buildSubjectRadarHtml(report.radarSubjects || []);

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
    <section class="card card-compact stack" style="gap:8px">
      <div class="row">
        <button data-action="report-shift" data-delta="-1" class="btn-icon" aria-label="上一期">‹</button>
        <div class="stack" style="align-items:center; gap:2px; text-align:center">
          ${
            reportPeriod === 'month'
              ? `<button data-action="ym-toggle" data-scope="report" class="ym-trigger-btn ${ymPickerOpen.report ? 'open' : ''}">
                   <span>${esc(report.titleLabel)}</span>
                   <span class="text-xs muted">▾</span>
                 </button>`
              : `<div class="text-sm font-bold">${esc(report.titleLabel)}</div>`
          }
          <div class="text-xs muted">本期共記錄 ${grandTotal} 枚金幣</div>
        </div>
        <div class="row" style="gap:5px">
          <button data-action="report-reset-now" class="pill pill-subtle" style="padding:5px 9px">本期</button>
          <button data-action="report-shift" data-delta="1" class="btn-icon" aria-label="下一期">›</button>
        </div>
      </div>
      ${reportPeriod === 'month' ? renderYearMonthPickerHtml('report', parseDateKey(reportAnchorKey).getFullYear(), parseDateKey(reportAnchorKey).getMonth()) : ''}
    </section>

    <!-- Local Smart Coach Card -->
    <section class="card stack" style="gap:8px">
      <div class="row">
        <div class="text-sm font-bold" style="color:var(--study)">✨ 本機智慧教練觀察</div>
        ${
          report.qualityClearCount + report.qualityStuckCount > 0
            ? `<div class="row" style="gap:5px">
                 ${report.qualityClearCount > 0 ? `<span class="tag" style="color:var(--rest)">💡 通了 ${report.qualityClearCount}</span>` : ''}
                 ${report.qualityStuckCount > 0 ? `<span class="tag" style="color:var(--study)">🌀 卡關 ${report.qualityStuckCount}</span>` : ''}
               </div>`
            : ''
        }
      </div>
      <div class="stack" style="gap:6px">
        ${(report.coachTips || [report.insight])
          .map((tip) => `<p class="text-sm" style="margin:0; line-height:1.65">${esc(tip)}</p>`)
          .join('')}
      </div>
    </section>

    <!-- Work-Life Balance -->
    <section class="card stack">
      <div class="setting-row" style="gap:4px">
        <span class="text-base font-bold">五色勞逸平衡比例</span>
        <span class="text-xs muted">有學、有動、玩得痛快就是高手</span>
      </div>
      <div class="bar-track" style="height:14px">
        ${totals.study > 0 ? `<div class="bar-fill" style="width:${pct(totals.study)}%; background:var(--study)"></div>` : ''}
        ${(totals.sport || 0) > 0 ? `<div class="bar-fill" style="width:${pct(totals.sport)}%; background:var(--sport)"></div>` : ''}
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
          <div class="text-xs muted">🏃 運動充電</div>
          <div class="text-lg font-bold" style="color:var(--sport)">${totals.sport || 0} 枚</div>
        </div>
        <div class="card-compact" style="background:var(--subtle)">
          <div class="text-xs muted">🔵 盡情玩樂</div>
          <div class="text-lg font-bold" style="color:var(--play)">${totals.play} 枚</div>
        </div>
        <div class="card-compact" style="background:var(--subtle)">
          <div class="text-xs muted">🟢 充電休息</div>
          <div class="text-lg font-bold" style="color:var(--rest)">${totals.rest} 枚</div>
        </div>
        <div class="card-compact" style="background:var(--subtle); grid-column:1 / -1">
          <div class="row">
            <span class="text-xs muted">⚫ 黑洞時間（誠實覺察）</span>
            <span class="text-base font-bold" style="color:var(--hole)">${totals.hole} 枚</span>
          </div>
        </div>
      </div>
    </section>

    ${visualCardHtml}

    ${radarCardHtml}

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

    ${
      appState.settings.style === 'game'
        ? (() => {
            const pb = computePassbookState(appState);
            return `
              <section class="card card-compact setting-row" style="border-color:color-mix(in srgb, var(--study) 45%, var(--border))">
                <div class="setting-copy">
                  <div class="text-sm font-bold" style="color:var(--study)">✨ 星穹收藏館（已收集 ${pb.ownedCount} / ${pb.totalCards}）</div>
                  <div class="text-xs muted">💰 金幣存摺可用 ${pb.available} 枚・盲盒召喚、3D 閃卡與桌布列印</div>
                </div>
                <button data-action="open-collection" data-tab="gallery" class="btn btn-primary text-xs" style="padding:8px 13px">🏛️ 逛展示櫃</button>
              </section>
            `;
          })()
        : ''
    }

    <!-- Mood Vault History Entry -->
    <section class="card card-compact setting-row">
      <div class="setting-copy">
        <div class="text-sm font-bold">🔒 加密心情回憶錄</div>
        <div class="text-xs muted">解鎖查看整月心情月曆、年度像素牆，或匯出備份檔收藏</div>
      </div>
      <button data-action="open-vault" data-tab="year" class="btn btn-subtle text-xs" style="padding:8px 13px">🗝️ 解鎖查看</button>
    </section>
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
              <div class="stack" style="gap:6px">
                <div class="row" style="gap:6px">
                  <span class="tag">${esc(ex.type || '考試')}</span>
                  ${
                    !archived
                      ? `
                        <div class="row-wrap" style="gap:5px; justify-content:flex-end">
                          <button data-action="open-edit-exam" data-id="${esc(ex.id)}" class="pill pill-subtle" style="padding:4px 9px">
                            ✏️ 編輯
                          </button>
                          <button data-action="exam-toggle-days" data-id="${esc(ex.id)}" class="pill pill-subtle" style="padding:4px 9px">
                            ${ex.hideDays ? '👁️ 顯天數' : '🙈 藏天數'}
                          </button>
                          <button data-action="exam-toggle-collapse" data-id="${esc(ex.id)}" class="pill pill-subtle" style="padding:4px 9px">
                            ${ex.collapsed ? '展開' : '收起'}
                          </button>
                        </div>
                      `
                      : ''
                  }
                </div>
                <div class="text-base font-bold" style="word-break:break-word">${esc(ex.name)}</div>
                <div class="row-wrap" style="gap:6px">
                  ${countdownBadge}
                  <span class="text-xs muted">日期 ${esc(ex.date)} • 提前 ${ex.prepWeeks || 2} 週啟動統計</span>
                </div>
              </div>

              ${
                !archived && ex.collapsed
                  ? `<div class="text-sm muted">🕶️ 已收起眼不見為淨，並同步從「今日」首頁隱藏；想看時隨時點「展開」。</div>`
                  : `
                    ${
                      ex.scopeNote
                        ? `<div class="text-xs muted" style="padding:7px 10px; border-radius:10px; background:var(--bg); border:1px solid var(--border)">📌 範圍備忘：${esc(ex.scopeNote)}</div>`
                        : ''
                    }
                    <div class="stack" style="gap:10px; padding-top:4px">
                      ${(ex.subjects || [])
                        .map((s, sIdx) => {
                          const meta = getSubjectById(s.subjectId, appState);
                          const done = coinCounts[s.subjectId] || 0;
                          const target = Math.max(1, Number(s.target) || 4);
                          const pct = Math.min(100, Math.round((done / target) * 100));
                          return `
                            <div class="stack" style="gap:5px">
                              <div class="row text-sm">
                                <span class="font-semibold">${meta.icon} ${esc(meta.name)}</span>
                                <div class="row" style="gap:8px">
                                  <span class="font-bold" style="color:${done === 0 ? 'var(--muted)' : 'var(--study)'}">${done} / ${target} 枚</span>
                                  ${
                                    !archived
                                      ? `<button data-action="open-scope-calc" data-exam="${esc(ex.id)}" data-sidx="${sIdx}" class="text-xs font-semibold" style="color:var(--play)">
                                           🧮 倒推
                                         </button>
                                         <button data-action="open-unit-config" data-exam="${esc(ex.id)}" data-sidx="${sIdx}" class="text-xs muted" style="text-decoration:underline">
                                           調整
                                         </button>`
                                      : ''
                                  }
                                </div>
                              </div>
                              <div class="bar-track">
                                <div class="bar-fill" style="width:${pct}%; background:var(--study)"></div>
                              </div>
                              ${
                                !archived && Number(s.scopeRemaining) > 0
                                  ? (() => {
                                      const liveCalc = computeScopeWeeklySuggestion({
                                        state: appState,
                                        remainingAmount: s.scopeRemaining,
                                        unit: s.scopeUnit || '回',
                                        rate: s.scopeRate || 1,
                                        examDateKey: ex.date,
                                        todayKey
                                      });
                                      return `<div class="text-xs" style="color:${liveCalc.isTight ? 'var(--holiday)' : 'var(--play)'}; line-height:1.45">↳ 🧮 動態倒推（剩 ${s.scopeRemaining} ${esc(s.scopeUnit || '回')}）：${esc(liveCalc.summaryLine)}</div>`;
                                    })()
                                  : ''
                              }
                              ${s.note ? `<div class="text-xs muted">↳ ${esc(s.note)}</div>` : ''}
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
                      <span class="text-xs muted">完成各科學習金幣會自動推進進度條</span>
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
  const { totalEarned } = computeRewardBalance(appState);
  const levelInfo = computeLevelProgress(totalEarned, s.rankTrack || 'slayer');
  const unlockedHiddenForMode = getUnlockedHiddenPalettes(levelInfo.level, s.mode);
  const totalUnlockedHidden = HIDDEN_PALETTES.filter((p) => levelInfo.level >= p.unlockLevel).length;
  const palettes = [...(PALETTES[s.mode] || PALETTES.night), ...unlockedHiddenForMode];
  const healthySleepHours =
    s.sleepHour > s.wakeHour ? 24 - (s.sleepHour - s.wakeHour) : s.wakeHour - s.sleepHour;
  const totalDayCoins = Math.max(20, (24 - healthySleepHours) * 2);

  const syncStatusText =
    storage.lastSyncStatus === 'error'
      ? `⚠️ 同步失敗 (${storage.lastSyncError || 'permission-denied'})`
      : storage.lastSyncStatus === 'synced'
      ? '✅ 雲端已即時同步'
      : '跨手機／電腦自動同步中';

  const cloudCardHtml = cloudUser
    ? `
      <div class="setting-row">
        <div class="setting-copy">
          <div class="text-base font-bold">☁️ ${esc(cloudUser.displayName || 'Google 帳號已連線')}</div>
          <div class="text-xs muted">${esc(cloudUser.email || '')} • ${esc(syncStatusText)}</div>
        </div>
        <div class="row" style="gap:6px">
          <button data-action="force-sync" class="btn btn-subtle text-xs" style="padding:8px 10px">🔄 同步</button>
          <button data-action="google-signout" class="btn btn-outline text-xs" style="padding:8px 11px">登出</button>
        </div>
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

      <div class="row" style="padding-top:4px">
        <span class="text-xs muted">🎁 隱藏限定護眼色：已解鎖 ${totalUnlockedHidden} / ${HIDDEN_PALETTES.length} 款</span>
        <button data-action="open-gamify-modal" class="text-xs font-bold" style="color:var(--study)">查看解鎖圖鑑 ›</button>
      </div>
    </section>

    <!-- Style & Play Rule -->
    <section class="card stack" style="gap:14px">
      <div class="text-base font-bold">✨ 風格與玩樂規則</div>
      <div class="setting-row">
        <div class="setting-copy">
          <div class="text-sm font-bold">介面風格</div>
          <div class="text-xs muted">「極簡」首頁只留今日金幣與任務（隱藏段位、考試橫幅與樹洞入口，分頁仍可隨時使用）</div>
        </div>
        <div class="segmented">
          <button data-action="set-style" data-style="minimal" class="${s.style === 'minimal' ? 'active' : ''}">✨ 極簡</button>
          <button data-action="set-style" data-style="game" class="${s.style === 'game' ? 'active' : ''}">🎮 遊戲</button>
        </div>
      </div>
      ${
        s.style === 'game'
          ? `
            <div class="divider"></div>
            <div class="stack" style="gap:8px">
              <div class="text-sm font-bold">⚔️ 升級段位路線（破 12 階後無限覺醒 ★）</div>
              <div class="track-grid">
                ${Object.values(RANK_TRACKS)
                  .map(
                    (tr) => `
                    <button data-action="set-rank-track" data-track="${tr.id}" class="track-btn ${(s.rankTrack || 'slayer') === tr.id ? 'active' : ''}">
                      ${esc(tr.label.replace(/線$/, ''))}
                    </button>
                  `
                  )
                  .join('')}
              </div>
              <div class="text-xs muted">${esc((RANK_TRACKS[s.rankTrack || 'slayer'] || RANK_TRACKS.slayer).desc)}</div>
            </div>
            <div class="divider"></div>
            <form id="cheer-quotes-form" class="stack" style="gap:8px">
              <div class="row">
                <div>
                  <div class="text-sm font-bold">⚡ 我的本命應援語（最多 5 句）</div>
                  <div class="text-xs muted">每行寫一句喜歡的偶像歌詞或角色台詞，完成金幣或升等時跳出來幫你加油！</div>
                </div>
                <button type="submit" class="btn btn-subtle text-xs" style="padding:7px 12px">儲存</button>
              </div>
              <textarea id="cheer-quotes-input" class="input" rows="3" placeholder="例：燃燒心靈吧！&#10;再撐 15 分鐘就能無罪惡感打電動！">${esc((s.cheerQuotes || []).join('\n'))}</textarea>
            </form>
            <div class="divider"></div>
            <div class="row">
              <div style="min-width:0">
                <div class="text-sm font-bold">🛡️ 硬核自律模式（選配挑戰）</div>
                <div class="text-xs muted">開啟後僅「專注計時器完整跑完」的任務才發放存摺金幣，並獲得硬核自律者徽章</div>
              </div>
              <button data-action="toggle-setting" data-key="hardcoreTimerMode" class="switch ${s.hardcoreTimerMode ? 'on' : ''}" aria-label="切換硬核自律模式">
                <span class="switch-knob"></span>
              </button>
            </div>
          `
          : ''
      }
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

    <!-- My Study Subjects (Rename / Add / Delete) -->
    <section class="card setting-row">
      <div class="setting-copy">
        <div class="text-base font-bold">📚 我的學習科目（${getStudySubjects(appState).length} 科）</div>
        <div class="text-xs muted">可自由改名（如自然 → 理化）或新增科目，補習班標籤、考試與戰報會全站同步連動</div>
      </div>
      <button data-action="open-subject-manager" class="btn btn-subtle text-sm" style="padding:8px 13px">編輯科目</button>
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

    <!-- 3-Tier Flexible Reset -->
    <section class="card setting-row">
      <div class="setting-copy">
        <div class="text-base font-bold">🔄 試玩歸零／重新開始</div>
        <div class="text-xs muted">支援「僅重置今日」、僅重置收藏館，或清空試玩紀錄（加密樹洞獨立保護）</div>
      </div>
      <button data-action="open-reset-modal" class="btn btn-outline text-sm" style="padding:8px 13px">選擇重置</button>
    </section>

    <!-- About, Version, Manual, Release Notes, Feedback & Copyright -->
    <section class="card stack" style="gap:12px">
      <div class="row">
        <div>
          <div class="text-base font-bold">🪙 關於金幣時間（${APP_VERSION}）</div>
          <div class="text-xs muted">更新日期：${APP_RELEASE_DATE}・安全加密迭代升級至 310,000 次</div>
        </div>
        <span class="tag" style="color:var(--study)">${APP_VERSION}</span>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px">
        <button data-action="open-manual-modal" class="btn btn-subtle text-xs" style="padding:10px 8px">📖 新手使用手冊</button>
        <button data-action="open-release-notes-modal" class="btn btn-subtle text-xs" style="padding:10px 8px">📋 版本更新日誌</button>
        <button data-action="check-app-update" class="btn btn-outline text-xs" style="padding:10px 8px">🔄 檢查最新版本</button>
        <a href="${FEEDBACK_FORM_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-outline text-xs" style="padding:10px 8px; text-decoration:none">🐞 回報 Bug／許願</a>
      </div>
      <div class="divider"></div>
      <div class="stack" style="gap:3px; text-align:center">
        <div class="text-xs font-semibold">${COPYRIGHT_TEXT}</div>
        <div class="text-xs muted">時間管理概念啟發自 34 枚金幣時間管理法・本網頁僅供個人學習規劃使用</div>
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

  const cheerForm = document.getElementById('cheer-quotes-form');
  if (cheerForm) {
    cheerForm.onsubmit = (e) => {
      e.preventDefault();
      const raw = document.getElementById('cheer-quotes-input')?.value || '';
      const lines = raw
        .split('\n')
        .map((l) => l.trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 5);
      appState.settings.cheerQuotes = lines;
      saveAndRender();
      showToast(`⚡ 已儲存 ${lines.length} 句專屬應援語！`);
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

let modalOpenAnimTimer = null;

function showModal({ top = false } = {}) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.toggle('modal-top', Boolean(top));
  if (root.classList.contains('hidden')) {
    root.classList.remove('hidden');
    root.classList.add('opening');
    clearTimeout(modalOpenAnimTimer);
    modalOpenAnimTimer = setTimeout(() => {
      root.classList.remove('opening');
    }, 220);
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
  showModal({ top: false });
}

function closeModal() {
  clearPinPadState();
  unmountHoloCardViewer();
  collectionInspectCardId = null;
  pendingResetMode = null;
  ymPickerOpen.cal = false;
  ymPickerOpen.vault = false;
  const root = document.getElementById('modal-root');
  if (root) {
    if (root.dataset.modalKind === 'vault' && moodVault.isUnlocked()) {
      moodVault.lock();
    }
    delete root.dataset.modalKind;
    clearTimeout(modalOpenAnimTimer);
    root.classList.remove('opening', 'modal-top');
    root.classList.add('hidden');
  }
}

/* ---------- Modal: v3 Gamification Gallery (Levels, Blind-Box Palettes, Badges) ---------- */
function openGamifyModal() {
  const root = document.getElementById('modal-root');
  delete root.dataset.modalKind;
  const { totalEarned } = computeRewardBalance(appState);
  const trackId = appState.settings.rankTrack || 'slayer';
  const prog = computeLevelProgress(totalEarned, trackId);
  const achievements = computeAchievements(appState);
  const unlockedBadgeCount = achievements.filter((a) => a.unlocked).length;

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🎁 隱藏升級圖鑑與行動成就</div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      <!-- Current Rank & XP -->
      <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:10px">
        <div class="row">
          <div>
            <div class="text-base font-bold" style="color:var(--study)">${prog.coinTier.icon} Lv.${prog.level} ${esc(prog.rankTitle)}</div>
            <div class="text-xs muted">目前幣階：${prog.coinTier.name}・累計 ${prog.earned} 枚學習金幣</div>
          </div>
          <span class="tag">${prog.progressPct}%</span>
        </div>
        <div class="xp-bar"><div class="xp-bar-fill" style="width:${prog.progressPct}%"></div></div>
        <div class="text-xs muted">再完成 <strong style="color:var(--text)">${prog.coinsToNext} 枚</strong> 學習金幣即可升級 Lv.${prog.level + 1}！（只獎努力過程、絕不扣等）</div>
        <div class="track-grid">
          ${Object.values(RANK_TRACKS)
            .map(
              (tr) => `
              <button data-action="gamify-set-track" data-track="${tr.id}" class="track-btn ${trackId === tr.id ? 'active' : ''}">
                ${esc(tr.label.replace(/線$/, ''))}
              </button>
            `
            )
            .join('')}
        </div>
      </div>

      <!-- Blind-Box Hidden Eye-Care Palettes -->
      <div class="stack" style="gap:8px">
        <div class="text-sm font-bold">🎨 升等盲盒：隱藏限定護眼配色</div>
        <div class="stack" style="gap:7px">
          ${HIDDEN_PALETTES.map((p) => {
            const unlocked = prog.level >= p.unlockLevel;
            const isCurrent = appState.settings.paletteId === p.id;
            return unlocked
              ? `
                <div class="menu-card" style="cursor:default">
                  <div class="row" style="gap:10px; min-width:0">
                    <span class="palette-swatch" style="background:${p.bg}">
                      <span class="palette-dot" style="background:${p.dot}"></span>
                    </span>
                    <div style="min-width:0">
                      <div class="text-sm font-bold">${esc(p.name)} <span class="tag">${p.mode === 'day' ? '☀️日間' : '🌙夜間'}</span></div>
                      <div class="text-xs muted">${esc(p.desc)}</div>
                    </div>
                  </div>
                  <button data-action="apply-hidden-palette" data-id="${p.id}" data-mode="${p.mode}" class="btn ${isCurrent ? 'btn-subtle' : 'btn-primary'} text-xs" style="padding:7px 11px">
                    ${isCurrent ? '使用中' : '套用'}
                  </button>
                </div>
              `
              : `
                <div class="menu-card" style="cursor:default; opacity:0.72">
                  <div class="row" style="gap:10px; min-width:0">
                    <span class="palette-swatch" style="background:var(--subtle)">🔒</span>
                    <div style="min-width:0">
                      <div class="text-sm font-bold">Lv.${p.unlockLevel} ${esc(p.mysteryTitle)}</div>
                      <div class="text-xs muted">升到 Lv.${p.unlockLevel} 自動開箱解鎖！</div>
                    </div>
                  </div>
                  <span class="tag muted">未解鎖</span>
                </div>
              `;
          }).join('')}
        </div>
      </div>

      <!-- Action Achievements -->
      <div class="stack" style="gap:8px">
        <div class="row">
          <span class="text-sm font-bold">🏅 行動成就徽章（不看成績，只獎行動）</span>
          <span class="tag">${unlockedBadgeCount} / ${achievements.length}</span>
        </div>
        <div class="badge-grid">
          ${achievements
            .map(
              (a) => `
              <div class="badge-card ${a.unlocked ? '' : 'locked'}">
                <span style="font-size:1.3rem; line-height:1">${a.unlocked ? a.icon : '🔒'}</span>
                <div style="min-width:0">
                  <div class="text-xs font-bold">${esc(a.name)}</div>
                  <div class="text-xs muted" style="font-size:0.74rem; margin-top:2px">${esc(a.desc)}</div>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
  showModal({ top: false });
}

/* ---------- Modal: v3.3 Encrypted Mood Vault (6-Digit PIN Pad + 2-Step Recovery + Security Center) ---------- */
function openVaultFlow({ tab = 'write', preselectMood = null } = {}) {
  clearPinPadState();
  vaultActiveTab = tab;
  vaultWriteDateKey = currentDateKey;
  vaultMonthKey = currentDateKey;
  vaultPreviewDateKey = currentDateKey;
  vaultYear = parseDateKey(currentDateKey).getFullYear();
  vaultPendingMoodAfterUnlock = preselectMood;

  const root = document.getElementById('modal-root');
  root.dataset.modalKind = 'vault';
  showModal({ top: false });

  if (!isVaultConfigured(appState.moodVault)) {
    startVaultPinFlow('setup');
  } else if (!moodVault.isUnlocked()) {
    startVaultPinFlow('unlock');
  } else {
    if (preselectMood) vaultSelectedMood = preselectMood;
    else {
      const existing = moodVault.getDecryptedEntry(vaultWriteDateKey);
      vaultSelectedMood = existing?.mood || 'calm';
    }
    renderVaultUnlockedModal();
  }
}

function startVaultPinFlow(mode, { pendingRecoveryMaster = null, showHint = false } = {}) {
  pinPad.active = true;
  pinPad.mode = mode;
  pinPad.step = 'enter';
  pinPad.buffer = '';
  pinPad.firstPin = '';
  pinPad.showHint = showHint;
  pinPad.busy = false;
  if (pendingRecoveryMaster) {
    pinPad.pendingRecoveryMaster = pendingRecoveryMaster;
  }
  rerenderActivePinScreen();
}

function rerenderActivePinScreen() {
  if (pinPad.mode === 'unlock') {
    renderVaultLockModal();
  } else {
    renderVaultPinFlowModal();
  }
}

async function handlePinDigitInput(digit) {
  if (!pinPad.active || pinPad.busy || pinPad.step === 'hint') return;
  if (pinPad.buffer.length >= PIN_LEN) return;
  pinPad.buffer += digit;
  // 只原地更新 6 顆圓點，絕不重繪整個彈窗（徹底消除按鍵時畫面上下抖動！）
  if (!updatePinDotsInPlace()) rerenderActivePinScreen();

  if (pinPad.buffer.length < PIN_LEN) return;

  // 已輸入滿 6 碼 → 依模式自動觸發下一步或解鎖！
  const entered = pinPad.buffer;
  pinPad.busy = true;

  if (pinPad.mode === 'unlock') {
    try {
      await moodVault.unlockWithPin(appState.moodVault, entered);
      clearPinPadState();
      if (vaultPendingMoodAfterUnlock) vaultSelectedMood = vaultPendingMoodAfterUnlock;
      else {
        const ex = moodVault.getDecryptedEntry(vaultWriteDateKey);
        vaultSelectedMood = ex?.mood || 'calm';
      }
      renderVaultUnlockedModal();
    } catch {
      pinPad.buffer = '';
      pinPad.busy = false;
      if (!updatePinDotsInPlace()) rerenderActivePinScreen();
      shakePinDots();
      showToast('❌ 6 碼密碼不正確，可點下方看提示或用救援碼');
    }
    return;
  }

  // setup / recover / change 兩次輸入確認流程
  if (pinPad.step === 'enter') {
    pinPad.firstPin = entered;
    pinPad.buffer = '';
    pinPad.step = 'confirm';
    pinPad.busy = false;
    rerenderActivePinScreen();
    return;
  }

  if (pinPad.step === 'confirm') {
    if (entered !== pinPad.firstPin) {
      pinPad.buffer = '';
      pinPad.firstPin = '';
      pinPad.step = 'enter';
      pinPad.busy = false;
      rerenderActivePinScreen();
      shakePinDots();
      showToast('❌ 兩次 6 碼不一致，請重新輸入第一次');
      return;
    }
    pinPad.step = 'hint';
    pinPad.active = false;
    pinPad.busy = false;
    renderVaultPinFlowModal();
  }
}

function renderVaultPinFlowModal() {
  const root = document.getElementById('modal-root');
  const isSetup = pinPad.mode === 'setup';
  const isRecover = pinPad.mode === 'recover';
  const isChange = pinPad.mode === 'change';

  const headerTitle = isSetup
    ? '🔒 建立你的 6 碼加密樹洞'
    : isRecover
    ? '🔑 第 2 步：設定新 6 碼密碼'
    : '🔑 更換 6 碼秘密密碼';

  const cancelBtn = isChange
    ? `<button type="button" id="btn-cancel-pin-flow" class="pill pill-subtle">返回安全中心</button>`
    : `<button type="button" data-action="close-modal" class="pill pill-subtle">關閉</button>`;

  if (pinPad.step === 'hint') {
    showModal({ top: true });
    const defaultHint = isSetup ? '' : appState.moodVault?.hint || '';
    const submitLabel = isSetup
      ? '🔐 建立樹洞並產生救援碼'
      : isRecover
      ? '🎉 儲存新 6 碼並救回所有舊日記'
      : '✅ 儲存新 6 碼密碼與提示語';

    root.innerHTML = `
      <form id="vault-hint-step-form" class="sheet" data-stop-close="1" autocomplete="off">
        <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
          <div class="text-base font-bold">${headerTitle}</div>
          ${cancelBtn}
        </div>
        <div class="card-compact text-sm" style="background:var(--bg); border:1px solid var(--rest); color:var(--rest)">
          ✅ 新的 6 位數字密碼已確認完成！
        </div>
        <div class="stack" style="gap:6px">
          <label class="text-sm font-bold">💡 留給自己的密碼提示語（Tip・${isSetup ? '必填' : '可修改'}）</label>
          <input id="vault-hint-field" class="input" type="text" name="cointime-pin-hint" autocomplete="off" maxlength="60"
            placeholder="例：我最愛的球衣背號＋生日月日 / 本命出道年" value="${esc(defaultHint)}" ${isSetup ? 'required' : ''} />
          <div class="text-xs muted">忘記密碼時可看這句提示想起來（請勿直接寫出 6 碼本身）。</div>
        </div>
        <div class="row" style="gap:8px">
          <button type="button" id="btn-repick-pin" class="btn btn-outline text-sm">重選 6 碼</button>
          <button type="submit" class="btn btn-primary text-sm" style="flex:1">${submitLabel}</button>
        </div>
      </form>
    `;

    const cancelEl = document.getElementById('btn-cancel-pin-flow');
    if (cancelEl) {
      cancelEl.onclick = () => {
        clearPinPadState();
        renderVaultUnlockedModal();
      };
    }

    document.getElementById('btn-repick-pin').onclick = () => {
      pinPad.active = true;
      pinPad.step = 'enter';
      pinPad.buffer = '';
      pinPad.firstPin = '';
      renderVaultPinFlowModal();
    };

    document.getElementById('vault-hint-step-form').onsubmit = async (e) => {
      e.preventDefault();
      const hint = document.getElementById('vault-hint-field').value.trim();
      const newPin = pinPad.firstPin;
      try {
        if (isSetup) {
          const { vaultData, recoveryCode } = await moodVault.setupNewVault(newPin, hint);
          const prevArchived = appState.moodVault?.archivedBooks || [];
          vaultData.archivedBooks = prevArchived;
          appState.moodVault = vaultData;
          clearPinPadState();
          storage.saveState(appState, { immediate: true });
          renderAll();
          renderVaultRecoveryReceipt(recoveryCode, hint, { isNewSetup: true });
        } else if (isRecover) {
          const rawMaster = pinPad.pendingRecoveryMaster;
          pinPad.pendingRecoveryMaster = null; // 移交給 moodVault 控管
          await moodVault.finishRecoveryWithNewPin(appState.moodVault, rawMaster, newPin, hint);
          moodVault.disableBiometric(getAccountScope());
          clearPinPadState();
          storage.saveState(appState, { immediate: true });
          renderAll();
          showToast('🎉 救援成功！舊日記已無損救回並改為新 6 碼密碼！');
          renderVaultUnlockedModal();
        } else if (isChange) {
          await moodVault.changePinAndHint(appState.moodVault, newPin, hint);
          clearPinPadState();
          storage.saveState(appState, { immediate: true });
          renderAll();
          showToast('🔑 已成功更換新的 6 碼秘密密碼！');
          renderVaultUnlockedModal();
        }
      } catch (err) {
        showToast('儲存失敗：' + (err?.message || '請重試'));
      }
    };
    return;
  }

  showModal({ top: false });
  const stepPrompt =
    pinPad.step === 'enter'
      ? isSetup
        ? '請點選一組你好記的 6 位數字（就像手機解鎖密碼）'
        : '請輸入新的 6 位數字密碼'
      : '再點一次相同的 6 位數字做確認';

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">${headerTitle}</div>
        ${cancelBtn}
      </div>
      ${
        isSetup && pinPad.step === 'enter'
          ? `<div class="card-compact text-xs muted" style="background:var(--bg); border:1px solid var(--border); line-height:1.6">
               每篇心情都會在手機端以 <strong style="color:var(--text)">AES-256 真加密</strong> 才同步，連後台也看不到！使用自訂 6 碼數字鎖，完全不會被 iPhone 自動亂填干擾。
             </div>`
          : ''
      }
      <div class="stack" style="align-items:center; gap:4px; text-align:center">
        <div class="text-sm font-bold" style="color:${pinPad.step === 'confirm' ? 'var(--study)' : 'var(--text)'}">${stepPrompt}</div>
        <div class="text-xs muted">步驟 ${pinPad.step === 'enter' ? '1 / 3' : '2 / 3'}（電腦也可直接敲數字鍵）</div>
      </div>
      ${renderPinPadMarkup()}
    </div>
  `;

  const cancelEl = document.getElementById('btn-cancel-pin-flow');
  if (cancelEl) {
    cancelEl.onclick = () => {
      clearPinPadState();
      renderVaultUnlockedModal();
    };
  }
}

function renderVaultRecoveryReceipt(recoveryCode, hint, { isNewSetup = false } = {}) {
  const root = document.getElementById('modal-root');
  showModal({ top: false });
  const scope = getAccountScope();
  const showBioOffer = isNewSetup && vaultBioSupported && !moodVault.hasBiometricEnabled(scope);

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🔑 請保存你的「專屬救援碼」</div>
      </div>
      <div class="card-compact stack" style="background:var(--bg); border:1.5px solid var(--study); align-items:center; text-align:center; gap:8px">
        <div class="text-xs muted">這組救援碼只會顯示這一次！</div>
        <div class="mono text-lg font-bold" style="color:var(--study); letter-spacing:0.06em; user-select:all">${esc(recoveryCode)}</div>
        <div class="text-xs muted">密碼提示：${esc(hint || '（未填寫）')}</div>
      </div>
      <p class="text-xs muted" style="margin:0; line-height:1.65">
        建議立刻點下方<strong>複製貼進自己的上鎖備忘錄</strong>，或點「儲存／分享檔案」存至 <strong>iCloud 檔案、Google 雲端硬碟</strong> 或截圖收藏；未來忘記 6 碼密碼時，用這組救援碼就能無損救回所有舊日記！
      </p>
      <div class="row-wrap" style="gap:8px">
        <button id="btn-copy-recovery" class="btn btn-subtle text-sm" style="flex:1">📋 一鍵複製救援碼</button>
        <button id="btn-download-recovery" class="btn btn-outline text-sm">📥 儲存／分享檔 (.txt)</button>
      </div>
      ${
        showBioOffer
          ? `
            <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:8px">
              <div class="text-xs font-bold">🧬 順便開啟這支手機的 Face ID／指紋快速解鎖？</div>
              <div class="text-xs muted">之後刷臉 0.5 秒就進樹洞（不想開也沒關係，隨時可在「⚙️ 安全」開關）。</div>
              <button id="btn-setup-bio-now" class="btn btn-subtle text-sm">🧬 立即啟用 Face ID／指紋</button>
            </div>
          `
          : ''
      }
      <button id="btn-enter-vault-after-setup" class="btn btn-primary">${isNewSetup ? '我已存好，進入我的秘密樹洞 ›' : '我已存好，返回安全中心 ›'}</button>
    </div>
  `;

  document.getElementById('btn-download-recovery').onclick = async () => {
    const saved = await moodVault.exportRecoveryCodeFile(recoveryCode, hint);
    if (saved) {
      showToast('📥 已送出救援碼備份檔，請確認已存至你的檔案／雲端或備忘錄！');
    }
  };
  document.getElementById('btn-copy-recovery').onclick = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCode);
      showToast('📋 已複製救援碼！');
    } catch {
      showToast('請長按上方救援碼文字複製');
    }
  };
  const bioNowBtn = document.getElementById('btn-setup-bio-now');
  if (bioNowBtn) {
    bioNowBtn.onclick = async () => {
      try {
        await moodVault.enableBiometric(scope, formatDisplayName(appState.settings, cloudUser));
        showToast('🧬 已啟用本機 Face ID／指紋快速解鎖！');
        bioNowBtn.textContent = '✅ Face ID／指紋已啟用';
        bioNowBtn.disabled = true;
      } catch (err) {
        showToast('未啟用生物辨識：' + (err?.message || '已取消，之後仍可在安全中心開啟'));
      }
    };
  }
  document.getElementById('btn-enter-vault-after-setup').onclick = () => {
    if (vaultPendingMoodAfterUnlock) vaultSelectedMood = vaultPendingMoodAfterUnlock;
    renderAll();
    renderVaultUnlockedModal();
  };
}

function renderVaultLockModal() {
  const root = document.getElementById('modal-root');
  showModal({ top: false });
  const scope = getAccountScope();
  const hasBio = vaultBioSupported && moodVault.hasBiometricEnabled(scope);
  const hint = appState.moodVault?.hint || '';

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🔒 解鎖秘密心情樹洞</div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      ${
        hasBio
          ? `<button id="btn-bio-unlock" class="btn btn-primary" style="padding:12px">🧬 使用 Face ID／指紋快速解鎖</button>`
          : ''
      }

      <div class="stack" style="align-items:center; gap:2px; text-align:center">
        <div class="text-sm font-semibold">請點選你的 6 位數字密碼</div>
        <div class="text-xs muted">按滿 6 碼自動解鎖（絕不觸發 iPhone 自動亂填）</div>
      </div>

      ${renderPinPadMarkup()}

      ${
        pinPad.showHint
          ? `<div class="card-compact text-sm" style="background:var(--bg); border:1px solid var(--border)">💡 你的密碼提示：<strong>${esc(hint || '（未設定提示）')}</strong></div>`
          : ''
      }

      <div class="row" style="padding-top:8px; border-top:1px solid var(--border)">
        <button id="btn-show-hint" class="text-xs font-semibold" style="color:var(--study)">💡 看密碼提示</button>
        <button id="btn-open-forgot" class="text-xs muted" style="text-decoration:underline">忘記密碼？用救援碼或重置</button>
      </div>
    </div>
  `;

  const bioBtn = document.getElementById('btn-bio-unlock');
  if (bioBtn) {
    bioBtn.onclick = async () => {
      try {
        await moodVault.unlockWithBiometric(appState.moodVault, scope);
        clearPinPadState();
        if (vaultPendingMoodAfterUnlock) vaultSelectedMood = vaultPendingMoodAfterUnlock;
        else {
          const ex = moodVault.getDecryptedEntry(vaultWriteDateKey);
          vaultSelectedMood = ex?.mood || 'calm';
        }
        renderVaultUnlockedModal();
      } catch {
        showToast('生物辨識未通過，請改用 6 碼密碼解鎖');
      }
    };
  }

  document.getElementById('btn-show-hint').onclick = () => {
    pinPad.showHint = true;
    renderVaultLockModal();
  };
  document.getElementById('btn-open-forgot').onclick = () => {
    clearPinPadState();
    renderVaultForgotModal();
  };
}

function renderVaultForgotModal() {
  const root = document.getElementById('modal-root');
  showModal({ top: true });
  const hint = appState.moodVault?.hint || '（未設定提示）';
  const entryCount = Object.keys(appState.moodVault?.entries || {}).length;

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🛟 忘記密碼救援中心</div>
        <button id="btn-back-lock" class="pill pill-subtle">返回解鎖</button>
      </div>

      <!-- Layer 1: Hint -->
      <div class="card-compact text-sm" style="background:var(--bg); border:1px solid var(--border)">
        <div class="text-xs muted">第 1 層・你的密碼提示</div>
        <div class="font-bold" style="margin-top:2px">💡 ${esc(hint)}</div>
      </div>

      <!-- Layer 2 Step 1 ONLY: Standalone Recovery Code Input (Zero password fields = Zero iOS Gmail overwrite!) -->
      <form id="vault-verify-rec-form" class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:8px" autocomplete="off">
        <div class="text-sm font-bold" style="color:var(--study)">第 2 層・用救援碼無損救回所有舊日記（第 1 步）</div>
        <div class="text-xs muted">先貼上你的救援碼驗證，通過後下一步再用 6 碼數字鍵盤設定新密碼（不會被手機自動填入蓋掉）。</div>
        <input id="rec-code-input" class="input mono" type="text" name="cointime-recovery-key"
          autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false"
          placeholder="貼上救援碼（COIN-XXXX-XXXX-XXXX）" required />
        <button type="submit" class="btn btn-primary text-sm">🔑 驗證救援碼，前往設新 6 碼 ›</button>
      </form>

      <!-- Layer 3: Google Re-Auth Non-Destructive Archive & Reset -->
      <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:8px">
        <div class="text-sm font-bold">第 3 層・救援碼也弄丟了？開啟新日記本</div>
        <div class="text-xs muted" style="line-height:1.6">
          透過你的 Google 帳號重新確認本人身分後，可立刻重設 6 碼密碼繼續寫新日記！原本打不開的 ${entryCount} 篇舊加密日記會安全<strong>封存（不會刪除）</strong>，以後想起舊密碼隨時還能救回。
        </div>
        <button id="btn-google-reset-vault" class="btn btn-outline text-sm">
          🔄 ${cloudUser ? '驗證我的 Google 帳號並開新本' : '封存舊本並重設新密碼'}
        </button>
      </div>
    </div>
  `;

  document.getElementById('btn-back-lock').onclick = () => startVaultPinFlow('unlock', { showHint: true });

  document.getElementById('vault-verify-rec-form').onsubmit = async (e) => {
    e.preventDefault();
    const code = document.getElementById('rec-code-input').value.trim();
    try {
      const rawMaster = await moodVault.verifyRecoveryCode(appState.moodVault, code);
      showToast('✅ 救援碼驗證成功！請設定新的 6 碼密碼');
      startVaultPinFlow('recover', { pendingRecoveryMaster: rawMaster });
    } catch {
      showToast('❌ 救援碼不正確，請檢查大小寫與連字號');
    }
  };

  document.getElementById('btn-google-reset-vault').onclick = async () => {
    const okConfirm = confirm(
      '這會把目前的加密樹洞安全「封存」起來（不會刪除），並讓你設定全新 6 碼密碼開始寫新日記。確定要繼續嗎？'
    );
    if (!okConfirm) return;

    const authRes = await storage.reauthenticateWithGoogle();
    if (!authRes.ok) {
      showToast('Google 身分驗證未完成：' + authRes.reason);
      return;
    }

    const oldVault = appState.moodVault;
    const archivedList = Array.isArray(oldVault.archivedBooks) ? [...oldVault.archivedBooks] : [];
    if (Object.keys(oldVault.entries || {}).length > 0) {
      archivedList.unshift({
        id: `book-${Date.now()}`,
        archivedAt: formatDateKey(),
        hint: oldVault.hint || '',
        entryCount: Object.keys(oldVault.entries || {}).length,
        wrappedKeyByPin: oldVault.wrappedKeyByPin,
        wrappedKeyByRecovery: oldVault.wrappedKeyByRecovery,
        entries: oldVault.entries
      });
    }
    moodVault.disableBiometric(getAccountScope());
    appState.moodVault = {
      enabled: false,
      hint: '',
      entries: {},
      archivedBooks: archivedList.slice(0, 10)
    };
    storage.saveState(appState, { immediate: true });
    renderAll();
    showToast('📦 舊日記本已安全封存！請設定新 6 碼密碼開啟新本');
    startVaultPinFlow('setup');
  };
}

function renderVaultUnlockedModal() {
  const root = document.getElementById('modal-root');
  showModal({ top: false });
  const allEntries = moodVault.getAllDecryptedEntries();
  const totalCount = Object.keys(allEntries).length;
  let tabContentHtml = '';

  if (vaultActiveTab === 'write') {
    const existing = moodVault.getDecryptedEntry(vaultWriteDateKey);
    const dayObj = appState.days?.[vaultWriteDateKey];
    const studyToday = (dayObj?.tasks || [])
      .filter((t) => t.type === 'study' && t.done)
      .reduce((s, t) => s + (Number(t.coins) || 0), 0);
    const playToday = (dayObj?.tasks || [])
      .filter((t) => t.type === 'play' && t.done)
      .reduce((s, t) => s + (Number(t.coins) || 0), 0);

    tabContentHtml = `
      <form id="vault-write-form" class="stack" style="gap:12px">
        <div class="row">
          <span class="text-sm font-bold">📅 ${esc(formatReadableDate(vaultWriteDateKey))}</span>
          <span class="text-xs muted">當日 🟡 ${studyToday} 枚 ・ 🔵 ${playToday} 枚</span>
        </div>
        <div class="mood-pill-row">
          ${MOOD_OPTIONS.map(
            (m) => `
            <button type="button" data-action="vault-pick-mood" data-mood="${m.id}" class="mood-btn ${vaultSelectedMood === m.id ? 'active' : ''}">
              <span class="mood-emoji">${m.icon}</span>
              <span>${m.label}</span>
            </button>
          `
          ).join('')}
        </div>
        <textarea id="vault-text-input" class="input" rows="5" maxlength="2000" placeholder="這裡只有你自己看得到。想抱怨補習班、吐槽考卷、記一件好玩的事，或鼓勵自己一句話都可以（只點表情不寫字也 OK）...">${esc(existing?.text || '')}</textarea>
        <div class="row">
          ${existing ? `<button type="button" id="btn-delete-mood" class="text-xs muted">刪除此篇</button>` : '<span class="text-xs muted">儲存時自動以 AES-256 加密</span>'}
          <button type="submit" class="btn btn-primary">🔐 加密儲存心情</button>
        </div>
      </form>
    `;
  } else if (vaultActiveTab === 'month') {
    const dt = parseDateKey(vaultMonthKey);
    const y = dt.getFullYear();
    const mIdx = dt.getMonth();
    const cells = getMonthCalendarCells(y, mIdx);
    const previewEntry = allEntries[vaultPreviewDateKey];
    const previewMood = previewEntry ? getMoodMeta(previewEntry.mood) : null;

    tabContentHtml = `
      <div class="stack" style="gap:10px">
        <div class="row">
          <button data-action="vault-shift-month" data-delta="-1" class="btn-icon">‹</button>
          <button data-action="ym-toggle" data-scope="vault" class="ym-trigger-btn ${ymPickerOpen.vault ? 'open' : ''}">
            <span>${y} 年 ${mIdx + 1} 月心情月曆</span>
            <span class="text-xs muted">▾</span>
          </button>
          <button data-action="vault-shift-month" data-delta="1" class="btn-icon">›</button>
        </div>
        ${renderYearMonthPickerHtml('vault', y, mIdx)}
        <div class="cal-grid">
          ${MON_FIRST_LABELS.map((l, i) => `<div class="cal-head ${i >= 5 ? 'is-weekend' : ''}">${l}</div>`).join('')}
          ${cells
            .map((key) => {
              if (!key) return '<div class="cal-day empty"></div>';
              const dNum = parseDateKey(key).getDate();
              const dayTag = getCalendarDayTag(key);
              const ent = allEntries[key];
              const m = ent ? getMoodMeta(ent.mood) : null;
              return `
                <button data-action="vault-pick-day" data-key="${key}" title="${esc(dayTag.fullName || key)}"
                  class="cal-day ${key === vaultPreviewDateKey ? 'selected' : ''} ${dayTag.isRedDay ? 'is-holiday' : ''}" style="min-height:46px">
                  <span class="cal-day-num">${dNum}</span>
                  <span class="cal-day-meta">${m ? m.icon : dayTag.isNationalHoliday ? `<span style="color:var(--holiday)">${esc(dayTag.shortLabel.slice(0, 2))}</span>` : '&nbsp;'}</span>
                </button>
              `;
            })
            .join('')}
        </div>
        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:6px">
          <div class="row">
            <span class="text-sm font-bold">${esc(formatReadableDate(vaultPreviewDateKey))} ${previewMood ? `${previewMood.icon} ${previewMood.label}` : ''}</span>
            <button data-action="vault-edit-day" data-key="${vaultPreviewDateKey}" class="pill pill-subtle">✍️ ${previewEntry ? '編輯' : '補寫'}</button>
          </div>
          ${
            previewEntry
              ? `<p class="text-sm" style="margin:0; white-space:pre-wrap">${esc(previewEntry.text || '（這天只留下一顆心情印記）')}</p>
                 <div class="text-xs muted">當日紀錄：🟡 學習 ${previewEntry.studyCoins || 0} 枚 ・ 🔵 玩樂 ${previewEntry.playCoins || 0} 枚</div>`
              : `<div class="text-xs muted">這天沒有心情紀錄。</div>`
          }
        </div>
      </div>
    `;
  } else if (vaultActiveTab === 'year') {
    const yearPrefix = `${vaultYear}-`;
    const yearEntries = Object.entries(allEntries).filter(([k]) => k.startsWith(yearPrefix));
    const moodCounts = {};
    MOOD_OPTIONS.forEach((m) => (moodCounts[m.id] = 0));
    yearEntries.forEach(([, item]) => {
      if (moodCounts[item.mood] !== undefined) moodCounts[item.mood]++;
    });

    const randomEntry = vaultRandomPickKey ? allEntries[vaultRandomPickKey] : null;
    const randomMood = randomEntry ? getMoodMeta(randomEntry.mood) : null;

    // 12 months x up to 31 days pixel grid
    const pixelCols = Array.from({ length: 12 }, (_, m) => {
      const daysInM = new Date(vaultYear, m + 1, 0).getDate();
      const dots = Array.from({ length: daysInM }, (_, d) => {
        const key = `${vaultYear}-${String(m + 1).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
        const ent = allEntries[key];
        const col = ent ? getMoodMeta(ent.mood).color : 'var(--subtle)';
        return `<button data-action="vault-jump-pixel" data-key="${key}" class="pixel-cell" style="background:${col}" title="${key}${ent ? ' ' + getMoodMeta(ent.mood).label : ''}"></button>`;
      }).join('');
      return `<div class="pixel-col"><span class="muted" style="font-size:0.65rem">${m + 1}</span>${dots}</div>`;
    }).join('');

    const privateInsight = moodVault.getPrivateRhythmInsight();

    tabContentHtml = `
      <div class="stack" style="gap:10px">
        <div class="row">
          <button data-action="vault-shift-year" data-delta="-1" class="btn-icon">‹</button>
          <span class="text-base font-bold">${vaultYear} 年度情緒像素牆（${yearEntries.length} 篇）</span>
          <button data-action="vault-shift-year" data-delta="1" class="btn-icon">›</button>
        </div>

        <div class="row-wrap" style="gap:6px">
          ${MOOD_OPTIONS.map((m) => `<span class="tag">${m.icon} ${moodCounts[m.id]}</span>`).join('')}
        </div>

        <div class="card-compact" style="background:var(--bg); border:1px solid var(--border); overflow-x:auto">
          <div class="pixel-grid">${pixelCols}</div>
        </div>

        ${
          privateInsight
            ? `
              <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:4px">
                <div class="text-xs font-bold" style="color:var(--study)">🔮 只有你看得到的節奏觀察（純本機計算・絕不上傳）</div>
                <p class="text-xs muted" style="margin:0; line-height:1.6">${esc(privateInsight)}</p>
              </div>
            `
            : ''
        }

        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:6px">
          <div class="row">
            <span class="text-sm font-bold">🕰️ 時光膠囊（重溫過去的自己）</span>
            <button data-action="vault-random-memory" class="pill pill-subtle" ${totalCount === 0 ? 'disabled' : ''}>🎲 隨機抽一篇</button>
          </div>
          ${
            randomEntry
              ? `<div class="text-xs font-bold" style="color:var(--study)">${vaultRandomPickKey}・${randomMood.icon} ${randomMood.label}</div>
                 <p class="text-sm" style="margin:0; white-space:pre-wrap">${esc(randomEntry.text || '（這天只留下一顆心情印記）')}</p>`
              : `<div class="text-xs muted">目前總共收藏了 ${totalCount} 篇加密心情，點擊上方按鈕或像素格子可重溫！</div>`
          }
        </div>
      </div>
    `;
  } else {
    // Backup & Security tab
    const scope = getAccountScope();
    const bioOn = moodVault.hasBiometricEnabled(scope);
    const archived = appState.moodVault?.archivedBooks || [];
    const ownerName = formatDisplayName(appState.settings, cloudUser);

    tabContentHtml = `
      <div class="stack" style="gap:12px">
        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:8px">
          <div class="text-sm font-bold">📤 匯出／分享心情回憶錄</div>
          <div class="text-xs muted">匯出成排版精美的單一電子回憶錄（未來 20 年都能直接點開看）。手機會開啟系統分享選單，可自由存到 iCloud 檔案、Google 雲端硬碟或備忘錄（電腦會直接下載）。</div>
          <div class="row-wrap" style="gap:8px">
            <button data-action="vault-export" data-format="html" data-scope="all" class="btn btn-primary text-xs" style="flex:1">📖 匯出精美回憶錄 (.html)</button>
            <button data-action="vault-export" data-format="txt" data-scope="all" class="btn btn-subtle text-xs">📄 純文字 (.txt)</button>
          </div>
          <button data-action="vault-export" data-format="html" data-scope="${vaultYear}" class="btn btn-outline text-xs">只匯出 ${vaultYear} 年回憶錄 (.html)</button>
        </div>

        <div class="card-compact setting-row" style="background:var(--bg); border:1px solid var(--border)">
          <div class="setting-copy">
            <div class="text-sm font-bold">🧬 本機 Face ID／指紋快速解鎖</div>
            <div class="text-xs muted">
              ${vaultBioSupported ? (bioOn ? '已在此裝置啟用，下次刷臉／指紋 0.5 秒解鎖（隨時可關閉）' : '啟用後在這支手機免按 6 碼即可刷臉／指紋解鎖') : '此瀏覽器／裝置目前不支援生物辨識，將使用 6 碼數字密碼保護'}
            </div>
          </div>
          ${
            vaultBioSupported
              ? `<button data-action="vault-toggle-bio" class="btn ${bioOn ? 'btn-outline' : 'btn-subtle'} text-xs" style="padding:7px 12px">${bioOn ? '關閉' : '啟用'}</button>`
              : ''
          }
        </div>

        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:10px">
          <div class="setting-row">
            <div class="setting-copy">
              <div class="text-sm font-bold">🔑 更換 6 碼密碼／提示語</div>
              <div class="text-xs muted">隨時可換成新的 6 位數字密碼，所有舊日記完整保留</div>
            </div>
            <button data-action="vault-change-pin" class="btn btn-subtle text-xs" style="padding:7px 12px">更換密碼</button>
          </div>
          <div class="divider"></div>
          <div class="setting-row">
            <div class="setting-copy">
              <div class="text-sm font-bold">🛟 重新產生專屬救援碼</div>
              <div class="text-xs muted">如果原本的救援碼不見了，可立刻重發一組（舊碼自動作廢）</div>
            </div>
            <button data-action="vault-regen-recovery" class="btn btn-outline text-xs" style="padding:7px 12px">重新產生</button>
          </div>
        </div>

        ${
          archived.length
            ? `
              <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:8px">
                <div class="text-sm font-bold">📦 封存的舊日記本（${archived.length} 本）</div>
                <div class="text-xs muted">以前忘記密碼時封存的加密本都還保留著，想起舊密碼隨時可以點開救回！</div>
                ${archived
                  .map(
                    (b, idx) => `
                    <div class="row text-xs" style="padding:6px 8px; border-radius:10px; background:var(--card); border:1px solid var(--border)">
                      <span>封存於 ${esc(b.archivedAt)}（${b.entryCount} 篇・提示：${esc(b.hint || '無')}）</span>
                      <button data-action="vault-unlock-archived" data-idx="${idx}" class="font-bold" style="color:var(--study)">嘗試解鎖</button>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>
    `;
  }

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🔓 我的秘密心情館</div>
        <button data-action="close-modal" class="pill pill-subtle" style="color:var(--study)">🔐 上鎖關閉</button>
      </div>

      <div class="segmented" style="width:100%">
        <button data-action="vault-set-tab" data-tab="write" class="${vaultActiveTab === 'write' ? 'active' : ''}">✍️ 寫心情</button>
        <button data-action="vault-set-tab" data-tab="month" class="${vaultActiveTab === 'month' ? 'active' : ''}">📅 月曆</button>
        <button data-action="vault-set-tab" data-tab="year" class="${vaultActiveTab === 'year' ? 'active' : ''}">🧩 全年</button>
        <button data-action="vault-set-tab" data-tab="backup" class="${vaultActiveTab === 'backup' ? 'active' : ''}">⚙️ 安全</button>
      </div>

      ${tabContentHtml}
    </div>
  `;

  const writeForm = document.getElementById('vault-write-form');
  if (writeForm) {
    writeForm.onsubmit = async (e) => {
      e.preventDefault();
      const text = document.getElementById('vault-text-input')?.value || '';
      const dayObj = appState.days?.[vaultWriteDateKey];
      const studyCoins = (dayObj?.tasks || [])
        .filter((t) => t.type === 'study' && t.done)
        .reduce((s, t) => s + (Number(t.coins) || 0), 0);
      const playCoins = (dayObj?.tasks || [])
        .filter((t) => t.type === 'play' && t.done)
        .reduce((s, t) => s + (Number(t.coins) || 0), 0);
      try {
        await moodVault.saveEntry(appState.moodVault, vaultWriteDateKey, {
          mood: vaultSelectedMood,
          text,
          studyCoins,
          playCoins
        });
        storage.saveState(appState, { immediate: true });
        renderAll();
        renderVaultUnlockedModal();
        showToast('🔐 心情已用 AES-256 加密收藏！');
      } catch (err) {
        showToast('儲存失敗：' + (err?.message || '請重試'));
      }
    };
  }

  const delMoodBtn = document.getElementById('btn-delete-mood');
  if (delMoodBtn) {
    delMoodBtn.onclick = async () => {
      if (!confirm('確定要刪除這篇心情嗎？')) return;
      await moodVault.deleteEntry(appState.moodVault, vaultWriteDateKey);
      storage.saveState(appState);
      renderAll();
      renderVaultUnlockedModal();
      showToast('已刪除此篇心情');
    };
  }
}

function renderAddSheet() {
  const root = document.getElementById('modal-root');
  const hwSubjects = getHomeworkSubjects();
  const studySubjects = getStudySubjects(appState);
  const allValidIds = [...hwSubjects, ...studySubjects].map((s) => s.id);
  if (!allValidIds.includes(sheetSubjectId)) {
    sheetSubjectId = studySubjects[0]?.id || 'math';
  }
  const currentSubject = getSubjectById(sheetSubjectId, appState);
  if (sheetType === 'study' && sheetSubjectId !== 'cram_hw') {
    sheetCountsExam = currentSubject.defaultCountsExam;
  }

  let bodyHtml = '';
  if (sheetType === 'study') {
    const cramSubs = getCramSubSubjects(appState);
    const recentStuck = findRecentStuckTasks(appState, currentDateKey, 3);
    const stuckBannerHtml = recentStuck.length
      ? `
        <div class="card-compact stack" style="background:var(--bg); border:1px solid color-mix(in srgb, var(--study) 45%, var(--border)); gap:6px">
          <div class="text-xs font-bold" style="color:var(--study)">🩹 卡關補洞 ＆ 7 天記憶曲線回顧（15 分鐘就搞定）</div>
          ${recentStuck
            .map(
              (st) => `
              <div class="row" style="gap:6px">
                <span class="text-xs" style="min-width:0; flex:1; word-break:break-word">
                  ${st.reviewType === 'week' ? '<strong style="color:var(--play)">[7天回顧]</strong> ' : ''}${st.subjectIcon} ${esc(st.subjectName)}：${esc(st.title)}
                </span>
                <button data-action="add-stuck-review" data-date="${esc(st.dateKey)}" data-tid="${esc(st.taskId)}" data-rtype="${esc(st.reviewType || 'recent')}" class="pill pill-subtle" style="padding:4px 8px; color:var(--study)">＋0.5枚</button>
                <button data-action="dismiss-stuck-review" data-date="${esc(st.dateKey)}" data-tid="${esc(st.taskId)}" data-rtype="${esc(st.reviewType || 'recent')}" class="text-xs muted" style="padding:4px">略過</button>
              </div>
            `
            )
            .join('')}
        </div>
      `
      : '';

    bodyHtml = `
      ${stuckBannerHtml}
      <div class="stack" style="gap:8px">
        <div class="stack" style="gap:5px">
          <div class="text-xs font-semibold muted">日常作業</div>
          <div class="row-wrap" style="gap:7px">
            ${hwSubjects
              .map(
                (sub) => `
              <button data-action="sheet-select-subject" data-id="${sub.id}" class="pill"
                style="border-color:${sub.id === sheetSubjectId ? 'var(--study)' : 'var(--border)'}; background:${sub.id === sheetSubjectId ? 'var(--subtle)' : 'var(--bg)'}">
                ${sub.icon} ${esc(sub.name)}
              </button>
            `
              )
              .join('')}
          </div>
        </div>
        <div class="stack" style="gap:5px">
          <div class="row">
            <span class="text-xs font-semibold muted">我的科目</span>
            <button data-action="open-subject-manager" class="text-xs muted" style="text-decoration:underline">＋自訂／改名</button>
          </div>
          <div class="row-wrap" style="gap:7px">
            ${studySubjects
              .map(
                (sub) => `
              <button data-action="sheet-select-subject" data-id="${sub.id}" class="pill"
                style="border-color:${sub.id === sheetSubjectId ? 'var(--study)' : 'var(--border)'}; background:${sub.id === sheetSubjectId ? 'var(--subtle)' : 'var(--bg)'}">
                ${sub.icon} ${esc(sub.name)}
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      </div>

      ${
        sheetSubjectId === 'cram_hw'
          ? `
            <div class="stack" style="gap:8px; padding:11px 13px; border-radius:14px; background:var(--bg); border:1px solid var(--border)">
              <div class="text-xs muted">可選填補習科目（自動連動你的科目清單・不選也能 1 秒直接記）：</div>
              <div class="row-wrap" style="gap:6px">
                ${cramSubs
                  .map(
                    (cs) => `
                  <button data-action="sheet-select-cram-sub" data-sub="${esc(cs)}" class="pill"
                    style="padding:5px 11px; border-color:${sheetCramSub === cs ? 'var(--study)' : 'var(--border)'}; background:${sheetCramSub === cs ? 'var(--subtle)' : 'transparent'}">
                    ${esc(cs)}
                  </button>
                `
                  )
                  .join('')}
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

      <div class="segmented-5" style="width:100%">
        <button data-action="sheet-set-type" data-type="study" class="${sheetType === 'study' ? 'active' : ''}">🟡 學習</button>
        <button data-action="sheet-set-type" data-type="sport" class="${sheetType === 'sport' ? 'active' : ''}">🏃 運動</button>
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
  const subMeta = subjectId ? getSubjectById(subjectId, appState) : null;
  day.tasks.push({
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    subjectId: subjectId || '',
    subjectNameSnapshot: subMeta ? subMeta.name : '',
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

/* ---------- Modal: Subject Manager (Rename / Add / Delete / Reset) ---------- */
let subjectMgrNewIcon = '📚';

function openSubjectManagerModal() {
  const root = document.getElementById('modal-root');
  delete root.dataset.modalKind;
  renderSubjectManagerModal();
  showModal({ top: true });
}

function renderSubjectManagerModal() {
  const root = document.getElementById('modal-root');
  const list = getStudySubjects(appState);

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">📚 管理我的學習科目（${list.length} / 12）</div>
        <button data-action="close-modal" class="pill pill-subtle">完成</button>
      </div>
      <div class="text-xs muted">可自由改名（例如自然 → 理化）或新增科目；改名會無痛同步到所有歷史戰報與補習班標籤！</div>

      <div class="stack" style="gap:8px">
        ${list
          .map(
            (sub, idx) => `
          <div class="row" style="gap:6px; padding:8px 10px; border-radius:14px; background:var(--bg); border:1px solid var(--border)">
            <select data-action="sub-icon-change" data-idx="${idx}" class="input" style="width:62px; padding:6px 4px; text-align:center">
              ${SUBJECT_ICON_CHOICES.map((ic) => `<option value="${ic}" ${sub.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}
            </select>
            <input type="text" data-action="sub-name-change" data-idx="${idx}" value="${esc(sub.name)}" maxlength="12" class="input" style="padding:7px 10px" />
            ${
              list.length > 1
                ? `<button data-action="sub-delete" data-idx="${idx}" class="text-xs muted" style="padding:6px">刪除</button>`
                : ''
            }
          </div>
        `
          )
          .join('')}
      </div>

      ${
        list.length < 12
          ? `
            <form id="add-subject-form" class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:8px">
              <div class="text-xs font-bold">＋ 新增一個學習科目</div>
              <div class="row" style="gap:6px">
                <select id="new-sub-icon" class="input" style="width:64px; padding:7px 4px; text-align:center">
                  ${SUBJECT_ICON_CHOICES.map((ic) => `<option value="${ic}" ${subjectMgrNewIcon === ic ? 'selected' : ''}>${ic}</option>`).join('')}
                </select>
                <input id="new-sub-name" class="input" type="text" maxlength="12" placeholder="例：理化 / 生物 / 歷史 / 程式 / 作文" required />
                <button type="submit" class="btn btn-primary text-xs" style="padding:9px 12px">新增</button>
              </div>
            </form>
          `
          : `<div class="text-xs muted">已達上限 12 個科目，刪除不需要的科目即可再新增。</div>`
      }

      <div class="row" style="padding-top:6px; border-top:1px solid var(--border)">
        <button data-action="sub-reset-defaults" class="text-xs muted" style="text-decoration:underline">↺ 恢復預設五科（國英數自社）</button>
        <button data-action="close-modal" class="btn btn-subtle text-xs" style="padding:7px 14px">關閉</button>
      </div>
    </div>
  `;

  const addForm = document.getElementById('add-subject-form');
  if (addForm) {
    addForm.onsubmit = (e) => {
      e.preventDefault();
      const icon = document.getElementById('new-sub-icon')?.value || '📚';
      const name = document.getElementById('new-sub-name')?.value.trim();
      if (!name) return;
      const cur = getStudySubjects(appState).map((s) => ({ id: s.id, name: s.name, icon: s.icon }));
      cur.push({ id: `sub-${Date.now().toString(36)}`, name, icon });
      appState.settings.customSubjects = cur;
      subjectMgrNewIcon = '📚';
      saveAndRender();
      renderSubjectManagerModal();
      showToast(`📚 已新增科目「${icon} ${name}」！`);
    };
  }
}

/* ---------- Modals: Exam / Target & Scope Memo / Reflection / Reward ---------- */
function openAddExamModal() {
  const root = document.getElementById('modal-root');
  const defaultDate = shiftDateKey(formatDateKey(), 14);
  const studySubs = getStudySubjects(appState);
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
            <option value="資優／檢定">資優／檢定</option>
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
        <label class="text-sm font-semibold">範圍備忘（選填）</label>
        <input id="exam-scope-input" class="input" type="text" maxlength="60" placeholder="例：第 1-4 冊總複習 / 數學 2-1~3-2" />
      </div>
      <div class="stack" style="gap:6px">
        <div class="text-sm font-semibold">各科目標金幣數（設 0 表示此考不計該科）</div>
        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(72px, 1fr)); gap:8px">
          ${studySubs
            .map(
              (sub) => `
              <div class="stack" style="gap:4px; align-items:center">
                <span class="text-xs muted" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%">${sub.icon}${esc(sub.name)}</span>
                <input type="number" min="0" max="60" value="${['math', 'science'].includes(sub.id) ? 6 : 4}" data-exam-sub="${sub.id}" class="input" style="padding:7px 4px; text-align:center" />
              </div>
            `
            )
            .join('')}
        </div>
      </div>
      <button type="submit" class="btn btn-primary">建立考試雷達</button>
    </form>
  `;
  showModal({ top: false });

  document.getElementById('add-exam-form').onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('exam-name-input').value.trim();
    const type = document.getElementById('exam-type-input').value;
    const date = document.getElementById('exam-date-input').value;
    const scopeNote = document.getElementById('exam-scope-input').value.trim();
    const prepWeeks = Math.max(1, Number(document.getElementById('exam-weeks-input').value) || 2);
    if (!name || !date) return;

    const subjects = [];
    root.querySelectorAll('[data-exam-sub]').forEach((inp) => {
      const target = Number(inp.value) || 0;
      if (target > 0) {
        subjects.push({ subjectId: inp.dataset.examSub, target, note: '' });
      }
    });

    appState.exams.unshift({
      id: `exam-${Date.now()}`,
      name,
      type,
      date,
      prepWeeks,
      scopeNote,
      hideDays: false,
      collapsed: false,
      archived: false,
      reflection: '',
      createdAt: formatDateKey(),
      subjects: subjects.length ? subjects : [{ subjectId: studySubs[0]?.id || 'math', target: 6, note: '' }]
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
  showModal({ top: true });

  document.getElementById('reflection-form').onsubmit = (e) => {
    e.preventDefault();
    ex.reflection = document.getElementById('reflection-input').value.trim();
    closeModal();
    saveAndRender();
    showToast('📝 已儲存考後檢討！');
  };
}

function openEditExamModal(examId) {
  const ex = appState.exams.find((e) => e.id === examId);
  if (!ex) return;
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <form id="edit-exam-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">✏️ 編輯考試設定</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">取消</button>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">考試名稱</label>
        <input id="edit-exam-name" class="input" type="text" maxlength="30" value="${esc(ex.name)}" required />
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px">
        <div class="stack" style="gap:6px">
          <label class="text-sm font-semibold">類型</label>
          <select id="edit-exam-type" class="input">
            ${['段考', '模擬考', '會考', '資優／檢定']
              .map((tp) => `<option value="${tp}" ${ex.type === tp ? 'selected' : ''}>${tp}</option>`)
              .join('')}
          </select>
        </div>
        <div class="stack" style="gap:6px">
          <label class="text-sm font-semibold">提前幾週啟動統計</label>
          <input id="edit-exam-weeks" class="input" type="number" min="1" max="40" value="${ex.prepWeeks || 2}" required />
        </div>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">考試日期</label>
        <input id="edit-exam-date" class="input" type="date" value="${esc(ex.date)}" required />
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">總範圍備忘（選填）</label>
        <input id="edit-exam-scope" class="input" type="text" maxlength="60" value="${esc(ex.scopeNote || '')}" placeholder="例：第 1-4 冊總複習 / 科學班數理初試" />
      </div>
      <div class="text-xs muted">💡 修改考試日期或提前週數後，所有已設定「🧮 倒推」的科目會自動即時重算可讀日與建議進度！</div>
      <button type="submit" class="btn btn-primary">儲存考試修改</button>
    </form>
  `;
  showModal({ top: true });

  document.getElementById('edit-exam-form').onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('edit-exam-name').value.trim();
    const date = document.getElementById('edit-exam-date').value;
    if (!name || !date) return;
    ex.name = name;
    ex.type = document.getElementById('edit-exam-type').value;
    ex.date = date;
    ex.prepWeeks = Math.max(1, Math.min(40, Number(document.getElementById('edit-exam-weeks').value) || 2));
    ex.scopeNote = document.getElementById('edit-exam-scope').value.trim();
    closeModal();
    saveAndRender();
    showToast(`✏️ 已更新「${ex.name}」設定！`);
  };
}

function openUnitConfigModal(examId, sIdx) {
  const ex = appState.exams.find((e) => e.id === examId);
  if (!ex || !ex.subjects[sIdx]) return;
  const subObj = ex.subjects[sIdx];
  const meta = getSubjectById(subObj.subjectId, appState);
  const hasScope = Number(subObj.scopeRemaining) > 0;
  const liveScope = hasScope
    ? computeScopeWeeklySuggestion({
        state: appState,
        remainingAmount: subObj.scopeRemaining,
        unit: subObj.scopeUnit || '回',
        rate: subObj.scopeRate || 1,
        examDateKey: ex.date
      })
    : null;

  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <form id="unit-config-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">${meta.icon} ${esc(meta.name)} — 目標與範圍備忘</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">考前總目標金幣數（與 🧮 倒推即時連動）</label>
        <input id="unit-target-input" class="input" type="number" min="1" max="300" step="0.5" value="${subObj.target || 4}" />
      </div>
      ${
        liveScope
          ? `
            <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--play); gap:6px">
              <div class="text-xs font-bold" style="color:var(--play)">🧮 目前已連動動態倒推（剩 ${subObj.scopeRemaining} ${esc(subObj.scopeUnit || '回')}）</div>
              <div class="text-xs muted">${esc(liveScope.summaryLine)}</div>
              <div class="row" style="gap:8px; margin-top:2px">
                <button type="button" data-action="open-scope-calc" data-exam="${esc(examId)}" data-sidx="${sIdx}" class="pill pill-subtle" style="padding:4px 9px; color:var(--play)">修改倒推數值</button>
                <label class="row text-xs muted" style="gap:5px; cursor:pointer">
                  <input type="checkbox" id="unit-clear-scope-chk" /> 清除倒推改純手動
                </label>
              </div>
            </div>
          `
          : `<button type="button" data-action="open-scope-calc" data-exam="${esc(examId)}" data-sidx="${sIdx}" class="btn btn-subtle text-xs" style="padding:8px 12px">🧮 改用「講義／範圍倒推小幫手」自動換算總目標</button>`
      }
      <div class="stack" style="gap:6px">
        <label class="text-sm font-semibold">該科範圍備忘（選填・留空則隱藏）</label>
        <input id="unit-note-input" class="input" type="text" maxlength="60" value="${esc(subObj.note || '')}" placeholder="例：理化 3-1~4-2、113會考考古題、L4-L6單字" />
      </div>
      <button type="submit" class="btn btn-primary">儲存設定</button>
    </form>
  `;
  showModal({ top: true });

  document.getElementById('unit-config-form').onsubmit = (e) => {
    e.preventDefault();
    subObj.target = Math.max(1, Number(document.getElementById('unit-target-input').value) || 4);
    subObj.note = document.getElementById('unit-note-input').value.trim();
    if (document.getElementById('unit-clear-scope-chk')?.checked) {
      delete subObj.scopeRemaining;
      delete subObj.scopeUnit;
      delete subObj.scopeRate;
      delete subObj.weeklyTarget;
    }
    closeModal();
    saveAndRender();
    showToast('已更新該科目標與範圍備忘');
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
  showModal({ top: true });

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
  showModal({ top: true });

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

/* ---------- Modal: v4.2 Astral Collection Gallery (Gacha / 24-Slot / Ledger / 3D Holo / Exporters) ---------- */
function openCollectionModal(tab = 'gacha', inspectCardId = null) {
  collectionTab = tab || 'gacha';
  collectionInspectCardId = inspectCardId;
  collectionLastPull = null;
  renderCollectionModal();
  showModal({ top: false });
}

function renderCollectionModal() {
  unmountHoloCardViewer();
  const root = document.getElementById('modal-root');
  root.dataset.modalKind = 'collection';
  const col = ensureCollection(appState);
  const pb = computePassbookState(appState);

  // If inspecting a specific card in 3D Holo Viewer mode
  if (collectionInspectCardId) {
    const card = getCardById(collectionInspectCardId);
    if (card) {
      const hero = getHeroById(card.heroId);
      const rMeta = RARITY_META[card.rarity] || RARITY_META.N;
      const owned = col.owned[card.id] || null;
      const isEquipped = col.equippedCardId === card.id;
      const directCost = getDirectCost(card);
      const tcg = getCardTcgSpec(card);
      const showTcg = owned && card.ready && collectionCardViewMode === 'tcg';

      root.innerHTML = `
        <div class="sheet" data-stop-close="1">
          <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
            <button data-action="col-back-gallery" class="pill pill-subtle">‹ 返回展示櫃</button>
            <div class="text-sm font-bold">${rMeta.icon} ${esc(card.name)}</div>
            <button data-action="close-modal" class="pill pill-subtle">關閉</button>
          </div>

          ${
            owned && card.ready
              ? `
                <div class="segmented" style="width:100%">
                  <button data-action="col-set-view-mode" data-mode="art" class="${collectionCardViewMode === 'art' ? 'active' : ''}">🎨 純原圖賞析</button>
                  <button data-action="col-set-view-mode" data-mode="tcg" class="${collectionCardViewMode === 'tcg' ? 'active' : ''}">🃏 TCG 閃卡模式</button>
                </div>
              `
              : ''
          }

          <div class="holo-stage" id="holo-viewer-stage">
            <div class="holo-card rarity-${card.rarity}" style="${!owned && !card.ready ? `background:${hero.bgGrad}` : ''}">
              ${
                card.ready
                  ? `<img src="${esc(card.image)}" alt="${esc(card.name)}" style="${owned ? '' : 'filter:brightness(0.18) saturate(0.25) contrast(1.2)'}" />`
                  : `<div class="col-slot-sealed" style="padding-bottom:76px">
                       <div style="font-size:3rem; opacity:0.85">${hero.icon}</div>
                       <div class="text-sm font-bold" style="color:#F8FAFC">星穹封印・精雕製作中</div>
                       <div class="text-xs" style="color:rgba(226,232,240,0.75); max-width:200px">${esc(card.styleLabel)}<br/>畫完上傳後自動亮燈解禁！</div>
                     </div>`
              }
              ${showTcg ? '<div class="tcg-holo-stars"></div>' : ''}
              <div class="holo-glare"></div>
              ${
                showTcg
                  ? `
                    <div class="tcg-overlay">
                      <div class="tcg-top-bar">
                        <div class="row" style="gap:5px; min-width:0">
                          <span class="tcg-stage-pill">${esc(tcg.stageLabel)}</span>
                          <span style="font-size:0.84rem; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis">
                            ${esc(card.name.split('・')[0])}${tcg.isEx ? ` <em style="color:${rMeta.borderColor}">EX</em>` : ''}
                          </span>
                        </div>
                        <span class="tcg-fp"><small style="font-size:0.55rem; opacity:0.8">FP</small>${tcg.fp} ${tcg.elem}</span>
                      </div>
                      <div class="tcg-moves-box">
                        ${tcg.moves
                          .map(
                            (mv) => `
                          <div class="tcg-move-row">
                            <div class="tcg-move-head">
                              <span>${mv.cost} ${esc(mv.name)}</span>
                              <span style="color:${rMeta.borderColor}">${esc(mv.power)}</span>
                            </div>
                            <div class="tcg-move-desc">${esc(mv.desc)}</div>
                          </div>
                        `
                          )
                          .join('')}
                        <div class="tcg-footer-bar">
                          <span>S1 ${tcg.cardNo} · ${rMeta.short} ${'★'.repeat(owned.stars || 1)}</span>
                          <span>${tcg.weakness} ｜ ${tcg.bonusTag}</span>
                        </div>
                      </div>
                    </div>
                  `
                  : `
                    <div class="col-slot-badge" style="top:12px; left:12px; font-size:0.78rem; padding:3px 9px; background:${rMeta.badgeBg}">
                      ${rMeta.short}${owned ? ` · ${'★'.repeat(owned.stars || 1)}` : ''}
                    </div>
                    <div class="holo-card-plate">
                      <div class="text-base font-bold">${esc(card.name)}</div>
                      <div class="text-xs" style="color:${rMeta.borderColor}">${esc(hero.name)} · ${esc(card.styleLabel)}${owned ? ` · ${esc(owned.serial)}` : ''}</div>
                    </div>
                  `
              }
            </div>
            <canvas class="holo-fx-canvas"></canvas>
            <div class="holo-quote-bubble">${esc(card.quote)}</div>
          </div>

          ${
            owned
              ? `
                <div class="text-xs muted" style="text-align:center">
                  ✨ 拖曳卡片體驗 3D 全息反光・點一下觸發專屬粒子特效與諧音台詞${card.rarity === 'SSR' ? '（SSR 常駐動態光流）' : ''}
                </div>
                <div class="stack" style="gap:8px">
                  <button data-action="col-equip-card" data-id="${esc(card.id)}" class="btn ${isEquipped ? 'btn-subtle' : 'btn-primary'} text-sm" style="width:100%; padding:11px">
                    ${isEquipped ? '✓ 目前已設為首頁＆計時器陪讀夥伴' : '⭐ 設為我的陪讀夥伴（首頁＋專注計時）'}
                  </button>

                  <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:8px">
                    <div class="text-xs font-bold" style="color:var(--study)">📱 純圖桌布（選填） ＆ 🃏 寶可夢級 TCG 實體閃卡輸出</div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px">
                      <button data-action="col-export-wallpaper" data-id="${esc(card.id)}" data-signed="0" class="btn btn-subtle text-xs" style="padding:9px 6px">📱 純淨桌布</button>
                      <button data-action="col-export-wallpaper" data-id="${esc(card.id)}" data-signed="1" class="btn btn-subtle text-xs" style="padding:9px 6px">📱 編號桌布</button>
                      <button data-action="col-export-print" data-id="${esc(card.id)}" data-twoup="0" class="btn btn-outline text-xs" style="padding:9px 6px">🃏 TCG 閃卡 63×88</button>
                      <button data-action="col-export-print" data-id="${esc(card.id)}" data-twoup="1" class="btn btn-outline text-xs" style="padding:9px 6px">🖨️ ibon 4×6 雙卡</button>
                    </div>
                  </div>
                </div>
              `
              : card.ready
              ? `
                <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:8px; text-align:center">
                  <div class="text-sm font-bold">尚未解鎖此收藏卡</div>
                  <div class="text-xs muted">可透過 15 枚盲盒抽卡，或直接用存摺金幣兌換解鎖（解鎖後即可把玩 3D 閃卡、設為陪讀並下載桌布與實體卡）</div>
                  <button data-action="col-buy-card" data-id="${esc(card.id)}" class="btn btn-primary text-sm" style="width:100%; padding:11px" ${pb.available < directCost ? 'disabled style="opacity:0.55; width:100%; padding:11px"' : ''}>
                    💰 直接兌換解鎖（${directCost} 枚・目前存摺 ${pb.available} 枚）
                  </button>
                </div>
              `
              : `
                <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:6px; text-align:center">
                  <div class="text-sm font-bold" style="color:var(--study)">🔒 高階模型美術精雕中</div>
                  <div class="text-xs muted">台詞預告：${esc(card.quote)}<br/>待圖片完成並上傳至 <code>assets/cards/</code> 後自動開放召喚與直購！</div>
                </div>
              `
          }
        </div>
      `;

      if (owned && card.ready) {
        requestAnimationFrame(() => {
          const stage = document.getElementById('holo-viewer-stage');
          if (stage) mountHoloCardViewer(stage, card);
        });
      }
      return;
    }
  }

  let bodyHtml = '';
  if (collectionTab === 'gacha') {
    const canPull = pb.available >= BLIND_BOX_COST && pb.readyCount > 0;
    const pullResultHtml = collectionLastPull
      ? `
        <div class="card-compact stack" style="background:var(--bg); border:2px solid ${RARITY_META[collectionLastPull.card.rarity].borderColor}; gap:8px; text-align:center">
          <div class="row-wrap" style="justify-content:center; gap:6px">
            <span class="tag" style="background:${RARITY_META[collectionLastPull.card.rarity].badgeBg}; color:#0B101B; font-weight:900">
              ${RARITY_META[collectionLastPull.card.rarity].icon} ${collectionLastPull.card.rarity}
            </span>
            ${collectionLastPull.pityTriggered ? `<span class="tag" style="color:var(--study)">✨ ${esc(collectionLastPull.pityTriggered)}</span>` : ''}
            ${
              collectionLastPull.isDuplicate
                ? `<span class="tag" style="color:var(--rest)">重複升星 ★${collectionLastPull.owned.stars}・退還 +${DUPLICATE_REFUND} 枚</span>`
                : `<span class="tag" style="color:var(--study)">🎉 NEW 新解鎖！</span>`
            }
          </div>
          <div style="width:168px; aspect-ratio:3/4; margin:0 auto; border-radius:14px; overflow:hidden; border:2px solid ${RARITY_META[collectionLastPull.card.rarity].borderColor}">
            <img src="${esc(collectionLastPull.card.image)}" alt="${esc(collectionLastPull.card.name)}" style="width:100%; height:100%; object-fit:cover; object-position:center top" />
          </div>
          <div class="text-base font-bold">${esc(collectionLastPull.card.name)}</div>
          <div class="text-xs muted">${esc(collectionLastPull.card.quote)}</div>
          <button data-action="col-inspect-card" data-id="${esc(collectionLastPull.card.id)}" class="btn btn-primary text-xs" style="padding:9px 14px">
            ✨ 把玩 3D 閃卡・設為陪讀／存桌布
          </button>
        </div>
      `
      : '';

    bodyHtml = `
      ${pullResultHtml}
      <div class="blindbox-stage">
        <div class="blindbox-cube">🎁</div>
        <div>
          <div class="text-base font-bold">Season 1《星穹覺醒錄》盲盒召喚</div>
          <div class="text-xs" style="color:rgba(226,232,240,0.82); margin-top:4px">
            目前已就位 ${pb.readyCount} / ${pb.totalCards} 款精品實圖（只從已就位實圖抽出，絕不抽到空白卡！）
          </div>
        </div>
        <button data-action="col-pull-blindbox" class="btn btn-primary text-sm" style="width:100%; max-width:260px; padding:12px" ${canPull ? '' : 'disabled style="opacity:0.55; width:100%; max-width:260px; padding:12px"'}>
          ✨ 消耗 ${BLIND_BOX_COST} 枚存摺金幣・開啟盲盒
        </button>
        <div class="row-wrap" style="justify-content:center; gap:8px; font-size:0.72rem; color:rgba(226,232,240,0.8)">
          <span>🟣 距必中 SR+ 還差 <strong>${pb.pitySrLeft}</strong> 抽</span>
          <span>•</span>
          <span>🌟 距必中 SSR 還差 <strong>${pb.pitySsrLeft}</strong> 抽</span>
        </div>
        <div style="font-size:0.7rem; color:rgba(148,163,184,0.85)">
          重複卡片自動升星（★1→★3）並退還 +${DUPLICATE_REFUND} 枚存摺幣 • 不想賭運氣也能去展示櫃直接兌換
        </div>
      </div>
    `;
  } else if (collectionTab === 'gallery') {
    bodyHtml = `
      <div class="text-xs muted">
        已收集 <strong style="color:var(--study)">${pb.ownedCount} / ${pb.totalCards}</strong> 張（實圖已就位 ${pb.readyCount} 張，其餘畫完上傳即自動亮燈）。點擊任何卡片可把玩 3D 閃卡、直購兌換或輸出桌布／實體卡！
      </div>
      <div class="stack" style="gap:10px">
        ${SEASON1_HEROES.map((hero) => {
          const heroCards = SEASON1_CARDS.filter((c) => c.heroId === hero.id);
          return `
            <div class="col-hero-group">
              <div class="row">
                <div class="text-sm font-bold">${hero.icon} ${hero.no}. ${esc(hero.name)}</div>
                <span class="text-xs muted">${esc(hero.title)}</span>
              </div>
              <div class="col-grid">
                ${heroCards
                  .map((c) => {
                    const owned = col.owned[c.id];
                    const rMeta = RARITY_META[c.rarity];
                    const isEq = col.equippedCardId === c.id;
                    const cost = getDirectCost(c);
                    return `
                      <button data-action="col-inspect-card" data-id="${esc(c.id)}"
                        class="col-slot rarity-${c.rarity} ${owned ? 'owned' : c.ready ? 'locked' : 'unreleased'}"
                        style="${!c.ready ? `background:${hero.bgGrad}` : ''}"
                        title="${esc(c.name)}">
                        ${
                          c.ready
                            ? `<img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy" />`
                            : `<div class="col-slot-sealed">
                                 <span class="col-slot-seal-icon">${hero.icon}</span>
                                 <span class="col-slot-seal-text">精雕中</span>
                               </div>`
                        }
                        <span class="col-slot-badge" style="background:${rMeta.badgeBg}">${rMeta.short}</span>
                        ${isEq ? '<span class="col-slot-equipped" title="目前陪讀夥伴">★</span>' : ''}
                        <div class="col-slot-footer">
                          <div class="col-slot-name">${esc(c.name.split('・')[0])}</div>
                          <div class="col-slot-sub">
                            ${owned ? '★'.repeat(owned.stars || 1) : c.ready ? `💰 ${cost}枚` : '敬請期待'}
                          </div>
                        </div>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else {
    // Ledger sub-tab
    bodyHtml = `
      <div class="palette-grid">
        <div class="card-compact" style="background:var(--bg); border:1px solid var(--border)">
          <div class="text-xs muted">🏆 生涯累計（永不扣減）</div>
          <div class="text-lg font-bold" style="color:var(--study)">${pb.lifetimeStudyCoins} 枚</div>
        </div>
        <div class="card-compact" style="background:var(--bg); border:1px solid var(--border)">
          <div class="text-xs muted">💰 存摺可用餘額</div>
          <div class="text-lg font-bold" style="color:var(--rest)">${pb.available} 枚</div>
        </div>
      </div>
      <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:4px">
        <div class="row text-xs">
          <span class="muted">🛡️ 今日存摺總入帳額度（防洗幣護欄）</span>
          <strong style="color:var(--text)">${pb.todayPassbookEarned} / ${PASSBOOK_DAILY_CAP} 枚</strong>
        </div>
        <div class="row text-xs">
          <span class="muted">🏃 今日運動換存摺額度（上限 4 枚）</span>
          <strong style="color:var(--sport)">${pb.todaySportPassbook} / ${SPORT_DAILY_PASSBOOK_CAP} 枚</strong>
        </div>
        <div class="row text-xs">
          <span class="muted">⚡ 專注計時認證總次數（享雙倍加碼）</span>
          <strong style="color:var(--rest)">${pb.totalCertifiedCount} 次</strong>
        </div>
        ${
          pb.debt > 0
            ? `<div class="text-xs font-semibold" style="color:var(--holiday); margin-top:4px">⚠️ 偵測到先前已消費的金幣被取消或重置，目前待補回 ${pb.debt} 枚（後續學習金幣會先自動抵銷）。</div>`
            : ''
        }
      </div>
      <div class="stack" style="gap:6px">
        <div class="text-sm font-bold">📒 最近兌換與退幣明細</div>
        ${
          col.ledger.length
            ? col.ledger
                .slice(0, 25)
                .map(
                  (item) => `
                <div class="ledger-row">
                  <div style="min-width:0">
                    <div class="text-xs font-semibold">${esc(item.note)}</div>
                    <div class="text-xs muted">${esc(item.date)} ${esc(item.time || '')}</div>
                  </div>
                  <span class="text-sm font-bold" style="color:${item.delta > 0 ? 'var(--rest)' : item.delta < 0 ? 'var(--study)' : 'var(--muted)'}; white-space:nowrap">
                    ${item.delta > 0 ? `+${item.delta}` : item.delta} 枚
                  </span>
                </div>
              `
                )
                .join('')
            : `<div class="text-xs muted" style="padding:10px 4px">還沒有盲盒召喚或直購紀錄。每次完成學習金幣（或用專注計時拿雙倍認證）都會自動進帳喔！</div>`
        }
      </div>
    `;
  }

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div>
          <div class="text-base font-bold">✨ 星穹收藏館 · 存摺 ${pb.available} 枚</div>
          <div class="text-xs muted">🏆 生涯累計 ${pb.lifetimeStudyCoins} 枚（永不扣減）• 收藏 ${pb.ownedCount}/${pb.totalCards}</div>
        </div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      <div class="col-tabs">
        <button data-action="col-set-tab" data-tab="gacha" class="col-tab-btn ${collectionTab === 'gacha' ? 'active' : ''}">🎁 盲盒召喚</button>
        <button data-action="col-set-tab" data-tab="gallery" class="col-tab-btn ${collectionTab === 'gallery' ? 'active' : ''}">🏛️ 24 格圖鑑</button>
        <button data-action="col-set-tab" data-tab="ledger" class="col-tab-btn ${collectionTab === 'ledger' ? 'active' : ''}">📒 存摺明細</button>
      </div>

      ${bodyHtml}
    </div>
  `;
}

/* ---------- Modal: v4.2 3-Tier Flexible Reset ---------- */
function openResetModal() {
  pendingResetMode = null;
  renderResetModal();
  showModal({ top: false });
}

function renderResetModal() {
  const root = document.getElementById('modal-root');
  root.dataset.modalKind = 'reset';
  const todayKey = formatDateKey();

  const options = [
    {
      mode: 'today',
      icon: '☀️',
      title: `僅重置「今日（${todayKey}）」紀錄（推薦）`,
      desc: '只清空今天排的任務與今日已完成金幣，昨天以前的歷史、課表、科目、考試雷達、心情樹洞與已收集卡片全部完整保留！'
    },
    {
      mode: 'collection',
      icon: '🎁',
      title: '僅重置「金幣存摺與星穹收藏館」',
      desc: '保留課表、科目、考試雷達、心情樹洞與所有學習歷史，只把盲盒收藏櫃與存摺明細歸零重玩。'
    },
    {
      mode: 'demo_all',
      icon: '🧹',
      title: '清空所有試玩紀錄・全新起跑',
      desc: '清空所有日期的學習紀錄、存摺與收藏館；保留 Google 帳號、自訂科目、課表與考試設定，且獨立保護加密心情樹洞不被刪除！'
    }
  ];

  const selectedOpt = options.find((o) => o.mode === pendingResetMode);

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🔄 試玩歸零／重新開始</div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      ${
        selectedOpt
          ? `
            <div class="card-compact stack" style="background:var(--bg); border:2px solid var(--holiday); gap:10px">
              <div class="text-base font-bold" style="color:var(--holiday)">⚠️ 二次確認：${selectedOpt.icon} ${esc(selectedOpt.title)}</div>
              <div class="text-xs muted" style="line-height:1.6">${esc(selectedOpt.desc)}</div>
              <div class="text-xs muted">註：執行後無法復原（建議重大重置前可先點「資料備份 → 匯出」）。</div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:4px">
                <button data-action="reset-cancel-confirm" class="btn btn-subtle text-sm" style="padding:10px">先不要，返回</button>
                <button data-action="reset-confirm-exec" data-mode="${selectedOpt.mode}" class="btn btn-primary text-sm" style="padding:10px; background:var(--holiday); color:#FFFFFF">確定執行重置</button>
              </div>
            </div>
          `
          : `
            <div class="text-xs muted">點選你要重置的範圍（選擇後會進入二次確認，絕不誤刪）：</div>
            <div class="stack" style="gap:8px">
              ${options
                .map(
                  (o) => `
                <button data-action="reset-select-mode" data-mode="${o.mode}" class="reset-option-card">
                  <div class="text-sm font-bold">${o.icon} ${esc(o.title)}</div>
                  <div class="text-xs muted" style="line-height:1.55">${esc(o.desc)}</div>
                </button>
              `
                )
                .join('')}
            </div>
          `
      }
    </div>
  `;
}

/* ---------- Modal: v4.3 Week Planner Board ---------- */
function openWeekPlannerModal(mondayKey = null) {
  weekPlannerMondayKey = mondayKey || getMondayOfWeek(currentDateKey);
  weekQuickSlotSubId = null;
  weekMoveTaskCtx = null;
  renderWeekPlannerModal();
  showModal({ top: false });
}

function renderWeekPlannerModal() {
  const root = document.getElementById('modal-root');
  root.dataset.modalKind = 'week-planner';
  const ov = computeWeekPlanOverview(appState, weekPlannerMondayKey);
  const monDt = parseDateKey(ov.weekKeys[0]);
  const sunDt = parseDateKey(ov.weekKeys[6]);
  const weekRangeLabel = `${monDt.getMonth() + 1}/${monDt.getDate()}（一）– ${sunDt.getMonth() + 1}/${sunDt.getDate()}（日）`;
  const capPct = ov.totalWeekFreeCoins > 0 ? Math.min(100, Math.round((ov.totalWeekPlannedCoins / ov.totalWeekFreeCoins) * 100)) : 0;

  // Quick-slot helper when a user taps a subject pill
  let quickSlotHtml = '';
  if (weekQuickSlotSubId) {
    const sub = getSubjectById(weekQuickSlotSubId, appState);
    const curTarget = ov.subjectRows.find((r) => r.id === weekQuickSlotSubId)?.target || 0;
    quickSlotHtml = `
      <div class="card-compact stack" style="background:var(--bg); border:1.5px solid var(--study); gap:8px">
        <div class="row">
          <span class="text-xs font-bold" style="color:var(--study)">要把「${sub.icon} ${esc(sub.name)}（+1 枚）」塞進這週哪一天？</span>
          <button data-action="week-cancel-move" class="text-xs muted">取消</button>
        </div>
        <div class="row-wrap" style="gap:6px">
          ${ov.days
            .filter((d) => !d.isChill)
            .map(
              (d) => `
              <button data-action="week-slot-to-day" data-sub="${esc(sub.id)}" data-day="${d.key}" class="pill pill-subtle" style="padding:5px 10px">
                週${d.weekdayLabel}（剩${d.remainingCoins}）
              </button>
            `
            )
            .join('')}
        </div>
        <div class="row" style="padding-top:6px; border-top:1px solid var(--border)">
          <span class="text-xs muted">選填本週 ${esc(sub.name)} 目標金幣（0＝不設）：</span>
          <div class="row" style="gap:5px">
            <button data-action="week-edit-target" data-sub="${esc(sub.id)}" data-val="${Math.max(0, curTarget - 1)}" class="btn-icon" style="width:28px; height:28px">−</button>
            <strong class="text-xs" style="min-width:34px; text-align:center">${curTarget} 枚</strong>
            <button data-action="week-edit-target" data-sub="${esc(sub.id)}" data-val="${Math.min(30, curTarget + 1)}" class="btn-icon" style="width:28px; height:28px">＋</button>
          </div>
        </div>
      </div>
    `;
  }

  // Quick-move helper when a user taps a task chip
  let moveTaskHtml = '';
  if (weekMoveTaskCtx) {
    const srcDay = appState.days?.[weekMoveTaskCtx.fromDateKey];
    const srcTask = srcDay?.tasks?.find((t) => t.id === weekMoveTaskCtx.taskId);
    if (srcTask) {
      moveTaskHtml = `
        <div class="card-compact stack" style="background:var(--bg); border:1.5px solid var(--play); gap:8px">
          <div class="row">
            <span class="text-xs font-bold" style="color:var(--play)">📅 調整任務：「${esc(srcTask.title.slice(0, 22))}」</span>
            <button data-action="week-cancel-move" class="text-xs muted">取消</button>
          </div>
          <div class="text-xs muted">點選這週別天即可一鍵挪過去（免刪掉重打！）：</div>
          <div class="row-wrap" style="gap:6px">
            ${ov.days
              .filter((d) => d.key !== weekMoveTaskCtx.fromDateKey && !d.isChill)
              .map(
                (d) => `
                <button data-action="week-move-task-to-day" data-day="${d.key}" class="pill pill-subtle" style="padding:5px 10px">
                  挪去週${d.weekdayLabel}（剩${d.remainingCoins}）
                </button>
              `
              )
              .join('')}
            <button data-action="week-delete-task" class="pill" style="padding:5px 10px; border-color:var(--holiday); color:var(--holiday)">🗑️ 移除</button>
          </div>
        </div>
      `;
    }
  }

  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div>
          <div class="text-base font-bold">🗓️ 週計畫總覽板</div>
          <div class="text-xs muted">看整週各科配比，點 2 下輕鬆塞進空檔或挪去別天</div>
        </div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      <!-- Week Navigator -->
      <div class="row">
        <button data-action="week-shift" data-delta="-1" class="btn-icon" aria-label="上一週">‹</button>
        <div class="text-sm font-bold">${esc(weekRangeLabel)}</div>
        <div class="row" style="gap:5px">
          <button data-action="week-go-current" class="pill pill-subtle" style="padding:5px 9px">本週</button>
          <button data-action="week-shift" data-delta="1" class="btn-icon" aria-label="下一週">›</button>
        </div>
      </div>

      <!-- Capacity & Reality Health Check -->
      <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:6px">
        <div class="row text-xs">
          <span>本週已排 <strong style="color:var(--study)">${ov.totalWeekPlannedCoins}</strong> / 可用自由金幣 <strong>${ov.totalWeekFreeCoins} 枚</strong></span>
          <span class="muted">🟡${ov.totalWeekStudyPlanned} 🩵${ov.totalWeekSportPlanned} 🔵${ov.totalWeekPlayPlanned}</span>
        </div>
        <div class="bar-track" style="height:8px">
          <div class="bar-fill" style="width:${capPct}%; background:${ov.totalWeekPlannedCoins > ov.totalWeekFreeCoins ? 'var(--holiday)' : 'var(--study)'}"></div>
        </div>
        ${
          ov.isOverloaded
            ? `<div class="text-xs font-semibold" style="color:var(--holiday)">⚠️ 本週各科總目標（${ov.totalTargetDemand} 枚）超過實際可用自由金幣（${ov.totalWeekFreeCoins} 枚）——建議先保主科或放寬目標，別排不可能的超人課表！</div>`
            : ''
        }
      </div>

      <!-- Subject Ratio Pills (tap to quick-slot or set target) -->
      <div class="stack" style="gap:6px">
        <div class="row">
          <span class="text-xs font-semibold muted">整週各科配比（點科目可快塞或調目標）</span>
        </div>
        <div class="row-wrap" style="gap:6px">
          ${ov.subjectRows
            .map((r) => {
              const isMet = r.target > 0 && r.planned >= r.target;
              const isNeed = r.target > 0 && r.planned < r.target;
              return `
                <button data-action="week-pick-sub-slot" data-sub="${esc(r.id)}"
                  class="week-target-pill ${isMet ? 'met' : isNeed ? 'need' : ''}"
                  style="${weekQuickSlotSubId === r.id ? 'border-color:var(--study); background:var(--subtle)' : ''}">
                  <span>${r.icon} ${esc(r.name)}</span>
                  <span>${r.target > 0 ? `${r.planned}/${r.target}${isMet ? ' ✓' : ''}` : `${r.planned}枚`}</span>
                </button>
              `;
            })
            .join('')}
          <span class="week-target-pill" style="border-color:var(--sport); color:var(--sport)">🏃 運動 ${ov.totalWeekSportPlanned}枚</span>
        </div>
      </div>

      ${quickSlotHtml}
      ${moveTaskHtml}

      <!-- One-Tap Smart Fill & Calendar Reminder -->
      <div style="display:grid; grid-template-columns:1fr auto; gap:8px">
        <button data-action="week-auto-fill" class="btn btn-primary text-xs" style="padding:10px 12px">
          ✨ 幫我排這週剩下幾天
        </button>
        <button data-action="open-ics-modal" class="btn btn-subtle text-xs" style="padding:10px 12px">
          🔔 加行事曆提醒
        </button>
      </div>

      <!-- 7-Day Vertical List -->
      <div class="stack" style="gap:8px">
        ${ov.days
          .map((d) => {
            const dt = parseDateKey(d.key);
            const dayTag = getCalendarDayTag(d.key);
            return `
              <div class="week-day-row ${d.isToday ? 'is-today' : ''}">
                <div class="row">
                  <div class="row-wrap" style="gap:6px">
                    <span class="text-sm font-bold" style="${dayTag.isRedDay ? 'color:var(--holiday)' : ''}">
                      週${d.weekdayLabel} ${dt.getMonth() + 1}/${dt.getDate()}${d.isToday ? '（今天）' : ''}
                    </span>
                    ${dayTag.isNationalHoliday ? `<span class="tag" style="color:var(--holiday)">${esc(dayTag.shortLabel)}</span>` : ''}
                    ${d.isChill ? '<span class="tag" style="color:var(--rest)">🌴 放飛日</span>' : `<span class="text-xs muted">已排 ${d.usedCoins}/${d.freeCoins} 枚</span>`}
                  </div>
                  ${
                    d.isChill
                      ? `<button data-action="week-toggle-chill" data-day="${d.key}" class="pill pill-subtle" style="padding:3px 9px; font-size:0.74rem; color:var(--play)">📖 這天改念書</button>`
                      : `<button data-action="week-open-add-for-day" data-day="${d.key}" class="pill pill-subtle" style="padding:3px 9px; font-size:0.74rem">＋ 塞這天</button>`
                  }
                </div>
                ${
                  d.tasks.length
                    ? `<div class="row-wrap" style="gap:5px">
                         ${d.tasks
                           .map((t) => {
                             const cVar = getTypeColorVar(t.type);
                             return `
                               <button data-action="week-tap-task" data-day="${d.key}" data-tid="${esc(t.id)}"
                                 class="week-task-chip ${t.done ? 'done' : ''}"
                                 style="border-color:${cVar}">
                                 <span style="color:${cVar}">${t.done ? '✓' : '●'}</span>
                                 <span>${esc(getTaskLabel(t).replace(/^.+?\s/, ''))} ${t.coins}</span>
                               </button>
                             `;
                           })
                           .join('')}
                       </div>`
                    : `<div class="text-xs muted">${d.isChill ? '安心充電休息日' : '尚無安排・點右側「＋ 塞這天」快速加入'}</div>`
                }
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

/* ---------- Modal: v4.3 Scope-to-Weekly-Coins Calculator (Progressive inside Exam Radar) ---------- */
function openScopeCalcModal(examId, sIdx) {
  const ex = appState.exams.find((x) => x.id === examId);
  const subItem = ex?.subjects?.[Number(sIdx)];
  if (!ex || !subItem) return;
  const meta = getSubjectById(subItem.subjectId, appState);
  const initRem = Number(subItem.scopeRemaining) || 12;
  const initUnit = subItem.scopeUnit || '回';
  const initRate = Number(subItem.scopeRate) || (initUnit === '頁' ? 5 : 2);

  const root = document.getElementById('modal-root');
  root.dataset.modalKind = 'scope-calc';

  const doneNow = computeExamSubjectCoins(appState, ex)[subItem.subjectId] || 0;

  const renderPreviewText = (rem, unit, rate) => {
    const res = computeScopeWeeklySuggestion({
      state: appState,
      remainingAmount: rem,
      unit,
      rate,
      examDateKey: ex.date
    });
    const newTotalTarget = Math.max(1, Math.ceil((doneNow + res.totalCoinsNeeded) * 2) / 2);
    return `
      <div class="text-xs muted">
        距離「${esc(ex.name)}」共剩 <strong>${res.daysLeft} 天</strong>${res.chillDaysMasked > 0 ? `（已自動扣掉 <strong>${res.chillDaysMasked} 天放飛日</strong> → 實剩 <strong>${res.studyDaysLeft} 個可讀日</strong>）` : `（實剩 <strong>${res.studyDaysLeft} 個可讀日</strong>）`}
      </div>
      <div class="text-base font-bold" style="color:${res.isTight ? 'var(--holiday)' : 'var(--study)'}; margin-top:4px">
        ${
          res.isFinalSprint
            ? `👉 最後衝刺期：共還需 ${res.totalCoinsNeeded} 枚，平均 ${res.perStudyDayCoins} 枚／可讀日`
            : `👉 建議每週排 ${res.weeklyCoins} 枚金幣（約 ${(res.weeklyCoins * 0.5).toFixed(1).replace(/\.0$/, '')} 小時・${res.weeklyAmount} ${esc(unit)}/週）`
        }
      </div>
      <div class="text-xs muted" style="margin-top:3px; line-height:1.5">
        套用後會同步把此科考試總目標更新為 <strong>${doneNow}（已讀）＋ ${res.totalCoinsNeeded}（還需）＝ ${newTotalTarget} 枚</strong>（與「調整」及「🗓️ 週計畫」即時連動，若日後取消某天放飛日也會自動重算！）。
      </div>
      ${
        res.isTight
          ? `<div class="text-xs font-semibold" style="color:var(--holiday); margin-top:4px">⚠️ 時間偏緊（區間可用自由金幣約 ${res.totalFreeCoinsInWindow} 枚），建議優先挑錯題或核心重點寫，別硬撐！</div>`
          : ''
      }
    `;
  };

  root.innerHTML = `
    <form id="scope-calc-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🧮 講義／範圍倒推小幫手（${meta.icon} ${esc(meta.name)}）</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">取消</button>
      </div>

      <div class="text-xs muted" style="line-height:1.55">
        不用輸入 100 個單元名稱！只要填 2 個數字，系統就幫你把剩餘頁數／回數換算成「這週該排幾枚金幣」。
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px">
        <div class="stack" style="gap:5px">
          <label class="text-xs font-semibold muted">這科總共還剩多少？</label>
          <input id="sc-rem" class="input" type="number" min="1" max="2000" step="1" value="${initRem}" required />
        </div>
        <div class="stack" style="gap:5px">
          <label class="text-xs font-semibold muted">單位</label>
          <select id="sc-unit" class="input">
            <option value="回" ${initUnit === '回' ? 'selected' : ''}>回（題本／模擬回）</option>
            <option value="單元" ${initUnit === '單元' ? 'selected' : ''}>單元（章節）</option>
            <option value="頁" ${initUnit === '頁' ? 'selected' : ''}>頁（總複習講義頁數）</option>
          </select>
        </div>
      </div>

      <div class="stack" style="gap:5px">
        <label id="sc-rate-label" class="text-xs font-semibold muted">
          ${initUnit === '頁' ? '每 1 枚金幣（30 分鐘）大約可念幾頁？' : `每 1 ${initUnit}大約需要幾枚金幣（1 枚＝30 分鐘）？`}
        </label>
        <input id="sc-rate" class="input" type="number" min="0.5" max="100" step="0.5" value="${initRate}" required />
        <div class="text-xs muted">💡 不確定自己速度？先開計時器寫 1 枚金幣（30 分鐘）實測，隨時可以回來改！</div>
      </div>

      <div id="sc-preview" class="card-compact" style="background:var(--bg); border:1.5px solid var(--study)">
        ${renderPreviewText(initRem, initUnit, initRate)}
      </div>

      <button type="submit" class="btn btn-primary" style="padding:12px">套用為本週建議目標 ✓</button>
    </form>
  `;
  showModal({ top: true });

  const remEl = document.getElementById('sc-rem');
  const unitEl = document.getElementById('sc-unit');
  const rateEl = document.getElementById('sc-rate');
  const rateLabel = document.getElementById('sc-rate-label');
  const previewEl = document.getElementById('sc-preview');

  const updatePreview = () => {
    const u = unitEl.value;
    rateLabel.textContent = u === '頁' ? '每 1 枚金幣（30 分鐘）大約可念幾頁？' : `每 1 ${u}大約需要幾枚金幣（1 枚＝30 分鐘）？`;
    previewEl.innerHTML = renderPreviewText(Number(remEl.value), u, Number(rateEl.value));
  };

  unitEl.onchange = () => {
    rateEl.value = unitEl.value === '頁' ? 5 : 2;
    updatePreview();
  };
  remEl.oninput = updatePreview;
  rateEl.oninput = updatePreview;

  document.getElementById('scope-calc-form').onsubmit = (e) => {
    e.preventDefault();
    const rem = Math.max(1, Number(remEl.value) || 1);
    const u = unitEl.value;
    const rate = Math.max(0.5, Number(rateEl.value) || 1);
    const res = computeScopeWeeklySuggestion({
      state: appState,
      remainingAmount: rem,
      unit: u,
      rate,
      examDateKey: ex.date
    });
    const newTotalTarget = Math.max(1, Math.ceil((doneNow + res.totalCoinsNeeded) * 2) / 2);
    subItem.scopeRemaining = rem;
    subItem.scopeUnit = u;
    subItem.scopeRate = rate;
    subItem.weeklyTarget = res.weeklyCoins;
    subItem.target = newTotalTarget;
    if (String(subItem.note || '').startsWith('倒推：')) {
      subItem.note = '';
    }
    if (!appState.settings.weeklyTargets || typeof appState.settings.weeklyTargets !== 'object') {
      appState.settings.weeklyTargets = {};
    }
    appState.settings.weeklyTargets[subItem.subjectId] = res.weeklyCoins;
    closeModal();
    saveAndRender();
    showToast(`🧮 已連動更新！${meta.name}總目標改為 ${newTotalTarget} 枚（每週建議 ${res.weeklyCoins} 枚）`);
  };
}

/* ---------- Modal: v4.3 Native Phone Calendar Reminder (.ics) ---------- */
function openIcsReminderModal(dateKey = currentDateKey) {
  const day = getOrInitDay(appState, dateKey);
  const studyTitles = (day.tasks || [])
    .filter((t) => !t.done && (t.type === 'study' || t.type === 'sport'))
    .slice(0, 3)
    .map((t) => `${getTaskLabel(t)} ${t.coins}枚`)
    .join('、');
  const defaultTitle = studyTitles ? `🪙 金幣開工：${studyTitles}` : '🪙 金幣時間：開始今天第一枚 0.5 暖身！';

  const root = document.getElementById('modal-root');
  root.dataset.modalKind = 'ics-reminder';
  root.innerHTML = `
    <form id="ics-reminder-form" class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">🔔 加到手機行事曆提醒（原生鬧鐘必響）</div>
        <button type="button" data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      <div class="text-xs muted" style="line-height:1.55">
        網頁版關掉後不會亂跳推播打擾你；如果想在指定時間準時收到 iPhone／Android 原生提醒，可自選時間加入手機行事曆（內含回連金幣時間的網址）。
      </div>

      <div class="stack" style="gap:5px">
        <label class="text-xs font-semibold muted">提醒標題</label>
        <input id="ics-title" class="input" type="text" maxlength="60" value="${esc(defaultTitle)}" required />
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px">
        <div class="stack" style="gap:5px">
          <label class="text-xs font-semibold muted">日期</label>
          <input id="ics-date" class="input" type="date" value="${esc(dateKey)}" required />
        </div>
        <div class="stack" style="gap:5px">
          <label class="text-xs font-semibold muted">預計開工時間</label>
          <input id="ics-time" class="input" type="time" value="19:30" required />
        </div>
      </div>

      <div class="stack" style="gap:5px">
        <label class="text-xs font-semibold muted">預計專注長度</label>
        <select id="ics-dur" class="input">
          <option value="15">15 分鐘（0.5 枚暖身）</option>
          <option value="30" selected>30 分鐘（1 枚完整金幣）</option>
          <option value="60">60 分鐘（2 枚金幣）</option>
        </select>
      </div>

      <button type="submit" class="btn btn-primary" style="padding:12px">📅 產生行事曆提醒檔（.ics）</button>
    </form>
  `;
  showModal({ top: true });

  document.getElementById('ics-reminder-form').onsubmit = async (e) => {
    e.preventDefault();
    const title = document.getElementById('ics-title').value.trim() || '🪙 金幣時間開工提醒';
    const dKey = document.getElementById('ics-date').value || formatDateKey();
    const tVal = document.getElementById('ics-time').value || '19:30';
    const dur = Number(document.getElementById('ics-dur').value) || 30;
    const icsText = buildCalendarIcsContent({
      title,
      dateKey: dKey,
      timeHHMM: tVal,
      durationMinutes: dur
    });
    const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });
    const filename = `cointime-reminder-${dKey}.ics`;

    if (typeof File !== 'undefined' && navigator.share && navigator.canShare) {
      const file = new File([blob], filename, { type: 'text/calendar' });
      try {
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file] });
          closeModal();
          showToast('🔔 已開啟分享，點「加入行事曆」即可準時響鈴！');
          return;
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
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
    closeModal();
    showToast('🔔 已下載行事曆提醒檔（.ics），點開即可加入手機原生提醒！');
  };
}

function openManualModal() {
  const root = document.getElementById('modal-root');
  delete root.dataset.modalKind;
  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">📖 金幣時間・新手使用手冊</div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      <div class="stack" style="gap:10px">
        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:4px">
          <div class="text-sm font-bold" style="color:var(--study)">1. 🪙 金幣怎麼玩？（不看幾點幾分，只看金幣）</div>
          <div class="text-xs muted" style="line-height:1.65">
            • <strong>1 枚金幣 ＝ 30 分鐘</strong>，<strong>0.5 枚 ＝ 15 分鐘無痛暖身</strong>。<br/>
            • 放學或放假剩幾小時，就決定今天有幾枚自由金幣；不用死背時刻表，念完就能無罪惡感享受 <strong>🔵 玩樂金幣</strong> 與 <strong>🟢 休息金幣</strong>！<br/>
            • 如果手機不在身邊，點任務卡上的「<strong>直接打卡 ✓</strong>」也能記下金幣。
          </div>
        </div>

        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:4px">
          <div class="text-sm font-bold" style="color:var(--play)">2. ✨ 看到空白不知道念什麼？</div>
          <div class="text-xs muted" style="line-height:1.65">
            • 直接點「<strong>✨ 幫我安排今天</strong>」，系統會自動把你最近考試落後的科目、這週少碰的科目、昨天標記卡關的 15 分鐘補洞，搭配文理交替與玩樂金幣一次排好！<br/>
            • 排完一樣可以隨手刪改，完全由你自己掌控。
          </div>
        </div>

        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:4px">
          <div class="text-sm font-bold" style="color:var(--rest)">3. 🌴 放飛日盾牌 ＆ 💡 懂了／卡關標記</div>
          <div class="text-xs muted" style="line-height:1.65">
            • 週末探視、連假或真的太累時，點左上角「<strong>🌴 放飛</strong>」開啟保護盾——今天不排進度、不計黑洞、連勝紀錄完整保留！<br/>
            • 完成學習任務後，可隨意點一下「<strong>💡 通了</strong>」或「<strong>🌀 卡關</strong>」（完全選填）；標記卡關的項目隔天會溫柔提醒你花 15 分鐘回頭看。
          </div>
        </div>

        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:4px">
          <div class="text-sm font-bold">4. 🏫 補習班作業 vs 學校段考（科目也能自訂！）</div>
          <div class="text-xs muted" style="line-height:1.65">
            • 補習班超前進度預設<strong>不計入學校段考進度條</strong>，避免以為複習完了其實沒念到學校範圍。<br/>
            • 到「⚙️ 設定 → 編輯科目」可自由改名（如自然 → 理化）或新增科目，全站同步連動；嫌首頁太多資訊也能一鍵切「<strong>✨ 極簡</strong>」模式！
          </div>
        </div>

        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:4px">
          <div class="text-sm font-bold">5. 🔒 秘密心情樹洞（真的只有你看得到）</div>
          <div class="text-xs muted" style="line-height:1.65">
            • 每篇心情都在手機本機以 <strong>AES-256 真加密</strong>（PBKDF2 310,000 次迭代）上鎖，連家長與後台都看不懂。<br/>
            • 設好 6 碼數字鎖後，記得把「<strong>專屬救援碼</strong>」複製到上鎖備忘錄或存進檔案，以後換手機也能永久匯出成電子回憶錄收藏。
          </div>
        </div>

        <div class="card-compact stack" style="background:var(--bg); border:1px solid var(--border); gap:4px">
          <div class="text-sm font-bold" style="color:var(--study)">6. ✨ 星穹收藏館・運動金幣・週計畫與防鎖屏</div>
          <div class="text-xs muted" style="line-height:1.65">
            • 開啟遊戲風格後，完成學習金幣與 <strong>🏃 運動金幣</strong>（運動每日存摺子上限 4 枚，總上限 14 枚）皆可累積存摺開盲盒或直購原創收藏卡；解鎖卡片不分稀有度都支援切換「<strong>🃏 寶可夢級 TCG 閃卡</strong>」與匯出 7-11 ibon 實體卡！<br/>
            • 點今日頂端「<strong>🗓️ 週計畫</strong>」可俯瞰整週七天、一鍵把任務挪去別天、用考試「<strong>🧮 倒推</strong>」自動算出每週建議金幣，或按「<strong>🔔 提醒</strong>」加進手機行事曆。<br/>
            • 專注計時支援「<strong>💡 保持螢幕常亮</strong>」開關，跑完即獲陪讀夥伴 👏 拍拍手與 <strong>⚡ 專注認證加碼</strong>；試玩想重來可到設定選「<strong>🔄 三段式重置</strong>」。
          </div>
        </div>
      </div>

      <div class="row" style="padding-top:6px; border-top:1px solid var(--border)">
        <span class="text-xs muted">${COPYRIGHT_TEXT}</span>
        <button data-action="close-modal" class="btn btn-primary text-xs" style="padding:8px 16px">懂了，開始使用！</button>
      </div>
    </div>
  `;
  showModal({ top: false });
}

function openReleaseNotesModal() {
  const root = document.getElementById('modal-root');
  delete root.dataset.modalKind;
  root.innerHTML = `
    <div class="sheet" data-stop-close="1">
      <div class="row" style="padding-bottom:8px; border-bottom:1px solid var(--border)">
        <div class="text-base font-bold">📋 版本更新日誌（目前 ${APP_VERSION}）</div>
        <button data-action="close-modal" class="pill pill-subtle">關閉</button>
      </div>

      <div class="stack" style="gap:10px">
        ${RELEASE_NOTES.map(
          (rel, i) => `
          <div class="card-compact stack" style="background:var(--bg); border:1px solid ${i === 0 ? 'var(--study)' : 'var(--border)'}; gap:6px">
            <div class="row">
              <span class="text-sm font-bold" style="color:${i === 0 ? 'var(--study)' : 'var(--text)'}">${esc(rel.version)}${i === 0 ? '（最新）' : ''}</span>
              <span class="text-xs muted">${esc(rel.date)}</span>
            </div>
            <ul style="margin:0; padding-left:18px; display:flex; flex-direction:column; gap:4px" class="text-xs muted">
              ${rel.items.map((item) => `<li style="line-height:1.55">${esc(item)}</li>`).join('')}
            </ul>
          </div>
        `
        ).join('')}
      </div>

      <div class="row" style="padding-top:6px; border-top:1px solid var(--border)">
        <a href="${FEEDBACK_FORM_URL}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold" style="color:var(--study); text-decoration:underline">🐞 發現 Bug 或有新點子？點此回報</a>
        <button data-action="close-modal" class="btn btn-subtle text-xs" style="padding:7px 14px">關閉</button>
      </div>
    </div>
  `;
  showModal({ top: false });
}

/* ---------- Focus Timer Overlay ---------- */
function startFocusForTask(taskId) {
  const day = getOrInitDay(appState, currentDateKey);
  const task = day.tasks.find((t) => t.id === taskId);
  if (!task) return;

  const guard = checkTaskCompletionAllowed(currentDateKey, task.type);
  if (!guard.allowed) {
    showToast(guard.msg);
    return;
  }

  activeTimerTaskId = taskId;
  activeTimerFinishedHalf = false;
  activeTimerCelebration = null;
  focusTimer.setKeepScreenAwake(appState.settings.keepScreenAwake !== false);
  const durationSec = Math.round((Number(task.coins) || 0.5) * 30 * 60);
  focusTimer.start(durationSec);
  renderTimerOverlay();
  document.getElementById('timer-root').classList.remove('hidden');
}

function triggerCertifiedTimerCelebration(task) {
  const comp = getEquippedCompanion(appState);
  const hero = comp ? comp.hero : SEASON1_HEROES[0];
  task.done = true;
  if (task.type === 'study') {
    task.timerCertified = true;
    task.certifiedBonus = Number(task.coins) || 0.5;
  }
  storage.saveState(appState);
  activeTimerFinishedHalf = false;
  activeTimerCelebration = {
    task: { ...task },
    hero,
    card: comp ? comp.card : null
  };
  renderTimerOverlay();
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

  triggerCertifiedTimerCelebration(task);
}

function closeTimerOverlay() {
  focusTimer.stop();
  activeTimerTaskId = null;
  activeTimerFinishedHalf = false;
  activeTimerCelebration = null;
  document.getElementById('timer-root').classList.add('hidden');
}

function renderTimerOverlay() {
  const root = document.getElementById('timer-root');
  const day = getOrInitDay(appState, currentDateKey);
  const task = day.tasks.find((t) => t.id === activeTimerTaskId);

  if (activeTimerCelebration) {
    const { task: cTask, hero, card } = activeTimerCelebration;
    const thumbSrc = hero.studyReady ? hero.studyImg : card?.image || '';
    const isStudy = cTask.type === 'study';
    root.innerHTML = `
      <div class="row" style="width:100%; max-width:440px">
        <span class="pill pill-subtle" style="color:var(--rest)">⚡ 專注認證達標！</span>
      </div>
      <div class="stack" style="align-items:center; gap:14px; max-width:380px">
        <div class="timer-clap-avatar">
          ${thumbSrc ? `<img src="${esc(thumbSrc)}" alt="${esc(hero.name)}" />` : `<span style="font-size:3rem">${hero.icon}</span>`}
        </div>
        <div class="pill" style="background:var(--study); color:var(--study-ink); font-weight:900">👏 啪啪啪！陪讀夥伴為你拍手！</div>
        <h2 class="text-xl font-bold" style="margin:0">${esc(hero.clapQuote)}</h2>
        <p class="text-sm muted" style="margin:0; line-height:1.6">
          已完成「<strong>${esc(cTask.title)}</strong>」<br/>
          ${
            isStudy
              ? `獲得 <strong style="color:var(--study)">+${cTask.coins} 枚學習金幣</strong> ＋ <strong style="color:var(--rest)">⚡ +${cTask.certifiedBonus || cTask.coins} 枚專注認證加碼</strong>！`
              : `已順利完成 +${cTask.coins} 枚金幣！`
          }
        </p>
      </div>
      <div class="stack" style="width:100%; max-width:360px">
        <button data-action="timer-celebration-done" class="btn btn-primary" style="padding:14px">
          ✨ 開心收下金幣
        </button>
      </div>
    `;
    return;
  }

  if (!task) return;

  const colorVar = getTypeColorVar(task.type);
  const comp = getEquippedCompanion(appState);
  const compHero = comp ? comp.hero : null;
  const studyImgSrc = compHero && compHero.studyReady ? compHero.studyImg : comp?.card?.image || '';
  const useLargePoster = appState.settings.style === 'game' && Boolean(compHero && studyImgSrc);
  const progressPct =
    focusTimer.totalSeconds > 0
      ? Math.min(100, Math.max(0, Math.round(((focusTimer.totalSeconds - focusTimer.remainingSeconds) / focusTimer.totalSeconds) * 100)))
      : 0;

  if (activeTimerFinishedHalf) {
    root.innerHTML = `
      <div class="row" style="width:100%; max-width:440px">
        <span class="pill pill-subtle">🔥 15 分鐘暖身達標！</span>
      </div>
      <div class="stack" style="align-items:center; gap:14px; max-width:380px">
        <div style="font-size:3.6rem">🪙</div>
        <h2 class="text-xl font-bold" style="margin:0">撐過前 15 分鐘最難的門檻了！</h2>
        <p class="text-sm muted" style="margin:0">
          現在已經順利進入狀態，要順手再拼 15 分鐘湊滿「1 枚完整認證金幣」，還是先收下 0.5 枚認證金幣休息一下？
        </p>
      </div>
      <div class="stack" style="width:100%; max-width:380px">
        <button data-action="timer-extend-full" class="btn btn-primary" style="padding:14px">
          🔥 順手再拼 15 分鐘（升級成 1 枚認證金幣）
        </button>
        <button data-action="timer-accept-half-certified" class="btn btn-subtle" style="padding:12px">
          👏 先收下 0.5 枚認證金幣，休息一下！
        </button>
      </div>
    `;
    return;
  }

  const keepAwake = appState.settings.keepScreenAwake !== false;
  const centerStageHtml = useLargePoster
    ? `
      <div class="stack" style="align-items:center; gap:12px; width:100%; max-width:380px">
        <button data-action="timer-tap-companion" class="timer-study-frame" style="border-color:${colorVar}" title="點一下看夥伴打氣話">
          <img src="${esc(studyImgSrc)}" alt="${esc(compHero.name)} 書桌陪讀" />
          <div id="timer-cheer-bubble" class="timer-cheer-bubble">${esc(comp.card.quote)}</div>
        </button>
        <div class="row-wrap" style="justify-content:center; gap:6px">
          <span class="pill pill-subtle" style="padding:4px 10px; font-size:0.74rem; color:${colorVar}">
            📖 ${esc(compHero.name)} 陪讀中・點圖打氣
          </span>
        </div>
        <div id="live-timer-clock" class="timer-digital-clock">${formatClock(focusTimer.remainingSeconds)}</div>
        <div class="timer-progress-track">
          <div id="live-timer-progress" class="timer-progress-fill" style="width:${progressPct}%; background:${colorVar}"></div>
        </div>
        <div style="padding:0 8px">
          <div class="text-sm font-bold">${esc(getTaskLabel(task))} · ${esc(task.title)}</div>
          <div class="text-xs muted" style="margin-top:3px">完整跑完即蓋上「⚡ 專注認證章」並解鎖夥伴拍拍手加碼！</div>
        </div>
      </div>
    `
    : `
      <div class="stack" style="align-items:center; gap:14px; max-width:390px">
        <div class="timer-ring" style="border-color:${colorVar}">
          <span class="text-xs font-bold" style="color:${colorVar}">${esc(getTaskLabel(task))}</span>
          <div id="live-timer-clock" class="timer-clock">${formatClock(focusTimer.remainingSeconds)}</div>
          <span class="text-xs muted">${task.coins === 0.5 ? '0.5 枚暖身金幣' : `${task.coins} 枚完整金幣`}</span>
        </div>
        <div>
          <div class="text-base font-bold">${esc(task.title)}</div>
          <div class="text-xs muted" style="margin-top:4px">完整跑完倒數即可蓋上「⚡ 專注認證章」並解鎖夥伴拍拍手加碼！</div>
        </div>
        ${
          appState.settings.style === 'game'
            ? `
              <div class="timer-companion-card">
                <span style="font-size:1.5rem">🎁</span>
                <div class="text-xs muted" style="line-height:1.45">
                  存滿 <strong style="color:var(--study)">15 枚</strong> 在「星穹收藏館」抽中第一位夥伴後，這裡就會變身 <strong>220px 大幅書桌陪讀畫框</strong> 陪你一起念書！
                </div>
              </div>
            `
            : ''
        }
      </div>
    `;

  root.innerHTML = `
    <div class="row" style="width:100%; max-width:440px; gap:6px">
      <button data-action="timer-toggle-wakelock" class="pill pill-subtle" style="${keepAwake ? 'border-color:var(--study); color:var(--study)' : ''}" title="切換倒數時手機是否保持螢幕常亮">
        ${keepAwake ? '💡 常亮中' : '🌙 可休眠'}
      </button>
      <span class="text-xs muted" style="flex:1; text-align:center">安心放書桌上專注</span>
      <button data-action="timer-close" class="pill pill-subtle">返回</button>
    </div>

    ${centerStageHtml}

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

    case 'set-rank-track':
      appState.settings.rankTrack = btn.dataset.track;
      saveAndRender();
      showToast(`⚔️ 已切換為「${RANK_TRACKS[btn.dataset.track]?.label || '新段位'}」`);
      break;

    case 'open-gamify-modal':
      openGamifyModal();
      break;

    case 'gamify-set-track':
      appState.settings.rankTrack = btn.dataset.track;
      saveAndRender();
      openGamifyModal();
      break;

    case 'apply-hidden-palette':
      appState.settings.mode = btn.dataset.mode;
      appState.settings.paletteId = btn.dataset.id;
      saveAndRender();
      openGamifyModal();
      showToast('🎨 已套用隱藏限定護眼配色！');
      break;

    case 'open-vault':
      openVaultFlow({ tab: btn.dataset.tab || 'write' });
      break;

    case 'quick-mood-tap':
      openVaultFlow({ tab: 'write', preselectMood: btn.dataset.mood });
      break;

    case 'pin-digit':
      await handlePinDigitInput(btn.dataset.digit);
      break;

    case 'pin-back':
      if (pinPad.active && !pinPad.busy && pinPad.buffer.length > 0) {
        pinPad.buffer = pinPad.buffer.slice(0, -1);
        if (!updatePinDotsInPlace()) rerenderActivePinScreen();
      }
      break;

    case 'pin-clear':
      if (pinPad.active && !pinPad.busy) {
        pinPad.buffer = '';
        if (!updatePinDotsInPlace()) rerenderActivePinScreen();
      }
      break;

    case 'vault-change-pin':
      startVaultPinFlow('change');
      break;

    case 'vault-regen-recovery': {
      if (!confirm('確定要產生一組全新的專屬救援碼嗎？（產生後，以前那組舊救援碼將會自動失效）')) return;
      try {
        const newCode = await moodVault.regenerateRecoveryCode(appState.moodVault);
        storage.saveState(appState, { immediate: true });
        renderVaultRecoveryReceipt(newCode, appState.moodVault?.hint || '', { isNewSetup: false });
        showToast('🛟 已產生全新救援碼！記得複製或儲存到安全的地方');
      } catch (err) {
        showToast('產生失敗：' + (err?.message || '請重試'));
      }
      break;
    }

    case 'vault-set-tab':
      vaultActiveTab = btn.dataset.tab;
      moodVault.touchActivity();
      renderVaultUnlockedModal();
      break;

    case 'vault-pick-mood':
      vaultSelectedMood = btn.dataset.mood;
      moodVault.touchActivity();
      renderVaultUnlockedModal();
      break;

    case 'vault-shift-month':
      vaultMonthKey = shiftMonthKey(vaultMonthKey, Number(btn.dataset.delta) || 0);
      moodVault.touchActivity();
      renderVaultUnlockedModal();
      break;

    case 'vault-pick-day':
      vaultPreviewDateKey = btn.dataset.key;
      moodVault.touchActivity();
      renderVaultUnlockedModal();
      break;

    case 'vault-edit-day':
      vaultWriteDateKey = btn.dataset.key;
      vaultSelectedMood = moodVault.getDecryptedEntry(vaultWriteDateKey)?.mood || 'calm';
      vaultActiveTab = 'write';
      renderVaultUnlockedModal();
      break;

    case 'vault-shift-year':
      vaultYear += Number(btn.dataset.delta) || 0;
      moodVault.touchActivity();
      renderVaultUnlockedModal();
      break;

    case 'vault-jump-pixel':
      vaultPreviewDateKey = btn.dataset.key;
      vaultMonthKey = btn.dataset.key;
      vaultActiveTab = 'month';
      renderVaultUnlockedModal();
      break;

    case 'vault-random-memory': {
      const keys = Object.keys(moodVault.getAllDecryptedEntries());
      if (keys.length) {
        vaultRandomPickKey = keys[Math.floor(Math.random() * keys.length)];
        renderVaultUnlockedModal();
      }
      break;
    }

    case 'vault-export': {
      try {
        const res = await moodVault.exportMemoir({
          format: btn.dataset.format || 'html',
          yearFilter: btn.dataset.scope || 'all',
          ownerName: formatDisplayName(appState.settings, cloudUser)
        });
        if (!res.cancelled) {
          showToast(`📤 已送出 ${res.count} 篇回憶錄備份檔，請確認已完成儲存！`);
        }
      } catch (err) {
        showToast('匯出失敗：' + (err?.message || '請重試'));
      }
      break;
    }

    case 'vault-toggle-bio': {
      const scope = getAccountScope();
      if (moodVault.hasBiometricEnabled(scope)) {
        moodVault.disableBiometric(scope);
        showToast('已關閉此裝置的生物辨識解鎖');
        renderVaultUnlockedModal();
      } else {
        try {
          await moodVault.enableBiometric(scope, formatDisplayName(appState.settings, cloudUser));
          showToast('🧬 已啟用本機 Face ID／指紋快速解鎖！');
          renderVaultUnlockedModal();
        } catch (err) {
          showToast('無法啟用生物辨識：' + (err?.message || '裝置取消驗證'));
        }
      }
      break;
    }

    case 'vault-unlock-archived': {
      const idx = Number(btn.dataset.idx);
      const book = appState.moodVault?.archivedBooks?.[idx];
      if (!book) return;
      const secret = prompt('請輸入這本舊日記的「舊密碼」或「舊救援碼（COIN-...）」：');
      if (!secret) return;
      const isRecovery = secret.trim().toUpperCase().startsWith('COIN-');
      try {
        const recovered = await moodVault.decryptArchivedBook(book, secret.trim(), isRecovery);
        const count = Object.keys(recovered).length;
        for (const [dKey, entry] of Object.entries(recovered)) {
          if (!appState.moodVault.entries[dKey]) {
            await moodVault.saveEntry(appState.moodVault, dKey, entry);
          }
        }
        appState.moodVault.archivedBooks.splice(idx, 1);
        storage.saveState(appState);
        renderVaultUnlockedModal();
        showToast(`🎉 成功救回 ${count} 篇舊日記並合併回目前樹洞！`);
      } catch {
        showToast('❌ 舊密碼或救援碼不正確');
      }
      break;
    }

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
      if (hasUndone && !confirm('這會依你最近的考試落後科目與學習節奏，重新幫你排一組「文理交替＋玩樂充電」計畫（已完成的會保留），確定嗎？')) {
        return;
      }
      const keptDone = day.tasks.filter((t) => t.done);
      const usedDone = keptDone.reduce((s, t) => s + (Number(t.coins) || 0), 0);
      const leftForCombo = Math.max(4, day.freeCoins - usedDone);
      const plan = generateSmartDayPlan(appState, currentDateKey, leftForCombo, true);
      day.tasks = [...keptDone, ...plan.tasks];
      saveAndRender();
      showToast(`✨ 已安排今天：${plan.summaryReason}`);
      break;
    }

    case 'set-task-quality': {
      const day = getOrInitDay(appState, currentDateKey);
      const task = day.tasks.find((t) => t.id === btn.dataset.id);
      if (!task) return;
      const nextQ = btn.dataset.q;
      task.quality = task.quality === nextQ ? '' : nextQ;
      if (task.quality === 'stuck') task.stuckDismissed = false;
      saveAndRender();
      if (task.quality === 'clear') showToast('💡 太棒了，已記下這段觀念通了！');
      else if (task.quality === 'stuck') showToast('🌀 已標記卡關，明天投入金幣時會悄悄提醒你補洞');
      break;
    }

    case 'add-stuck-review': {
      const srcDay = appState.days?.[btn.dataset.date];
      const srcTask = srcDay?.tasks?.find((t) => t.id === btn.dataset.tid);
      if (!srcTask) return;
      const isWeek = btn.dataset.rtype === 'week';
      if (isWeek) srcTask.weekReviewDismissed = true;
      else srcTask.stuckDismissed = true;
      const prefix = isWeek ? '🔁 7天回顧：' : '🩹 回頭補洞：';
      addTaskToCurrentDay({
        type: 'study',
        subjectId: srcTask.subjectId || 'other',
        cramSub: '',
        title: `${prefix}${srcTask.title.replace(/^(🩹 回頭補洞：|🔁 7天回顧：)/, '')}`.slice(0, 56),
        coins: 0.5,
        countsExam: srcTask.subjectId !== 'cram_hw'
      });
      break;
    }

    case 'dismiss-stuck-review': {
      const srcDay = appState.days?.[btn.dataset.date];
      const srcTask = srcDay?.tasks?.find((t) => t.id === btn.dataset.tid);
      if (srcTask) {
        if (btn.dataset.rtype === 'week') srcTask.weekReviewDismissed = true;
        else srcTask.stuckDismissed = true;
        storage.saveState(appState);
        renderAddSheet();
      }
      break;
    }

    case 'open-manual-modal':
      openManualModal();
      break;

    case 'open-release-notes-modal':
      openReleaseNotesModal();
      break;

    case 'check-app-update': {
      showToast('🔄 正在檢查並載入最新版本…');
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update().catch(() => {})));
        }
      } catch {
        // ignore cache API errors in private mode
      }
      setTimeout(() => location.reload(), 350);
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
      const sub = getSubjectById(sheetSubjectId, appState);
      sheetCountsExam = sub.defaultCountsExam;
      renderAddSheet();
      break;
    }

    case 'sheet-select-cram-sub':
      sheetCramSub = sheetCramSub === btn.dataset.sub ? '' : btn.dataset.sub;
      renderAddSheet();
      break;

    case 'add-preset-card': {
      const sub = getSubjectById(sheetSubjectId, appState);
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
      if (!task.done) {
        const guard = checkTaskCompletionAllowed(currentDateKey, task.type);
        if (!guard.allowed) {
          showToast(guard.msg);
          return;
        }
      }
      const prevEarned = computeRewardBalance(appState).totalEarned;
      task.done = !task.done;
      if (!task.done) {
        task.timerCertified = false;
        task.certifiedBonus = 0;
      }
      saveAndRender();
      if (task.done && task.type === 'study') {
        handleStudyCompletionFeedback(prevEarned, day);
      } else {
        showToast(task.done ? `✨ +${task.coins} 枚金幣入袋！` : '已取消勾選（存摺已同步扣回）');
      }
      break;
    }

    case 'ym-toggle': {
      const scope = btn.dataset.scope;
      ymPickerOpen[scope] = !ymPickerOpen[scope];
      if (ymPickerOpen[scope]) {
        const srcKey = scope === 'cal' ? calMonthDateKey : scope === 'report' ? reportAnchorKey : vaultMonthKey;
        ymPickerYear[scope] = parseDateKey(srcKey).getFullYear();
      }
      if (scope === 'cal') renderCalendarModal();
      else if (scope === 'report') renderAll();
      else if (scope === 'vault') {
        moodVault.touchActivity();
        renderVaultUnlockedModal();
      }
      break;
    }

    case 'ym-shift-year': {
      const scope = btn.dataset.scope;
      ymPickerYear[scope] = (ymPickerYear[scope] || new Date().getFullYear()) + (Number(btn.dataset.delta) || 0);
      if (scope === 'cal') renderCalendarModal();
      else if (scope === 'report') renderAll();
      else if (scope === 'vault') {
        moodVault.touchActivity();
        renderVaultUnlockedModal();
      }
      break;
    }

    case 'ym-pick-month': {
      const scope = btn.dataset.scope;
      const y = Number(btn.dataset.year);
      const m = Number(btn.dataset.month);
      const nextKey = formatDateKey(new Date(y, m, 1));
      ymPickerOpen[scope] = false;
      if (scope === 'cal') {
        calMonthDateKey = nextKey;
        renderCalendarModal();
      } else if (scope === 'report') {
        reportAnchorKey = nextKey;
        renderAll();
      } else if (scope === 'vault') {
        vaultMonthKey = nextKey;
        moodVault.touchActivity();
        renderVaultUnlockedModal();
      }
      break;
    }

    case 'open-collection':
      openCollectionModal(btn.dataset.tab || 'gacha');
      break;

    case 'open-collection-inspect':
      openCollectionModal('gallery', btn.dataset.id);
      break;

    case 'timer-tap-companion': {
      const bubble = document.getElementById('timer-cheer-bubble');
      if (bubble) {
        bubble.classList.add('show');
        clearTimeout(bubble._hideT);
        bubble._hideT = setTimeout(() => bubble.classList.remove('show'), 2800);
      }
      break;
    }

    case 'col-set-tab':
      collectionTab = btn.dataset.tab || 'gacha';
      collectionInspectCardId = null;
      renderCollectionModal();
      break;

    case 'col-pull-blindbox': {
      const res = performBlindBoxPull(appState);
      if (!res.ok) {
        showToast(res.msg);
        return;
      }
      collectionLastPull = res;
      storage.saveState(appState);
      renderAll();
      renderCollectionModal();
      showToast(
        res.isDuplicate
          ? `✨ 抽中重複 ${res.card.name}，自動升星並退還 +${DUPLICATE_REFUND} 枚！`
          : `🎉 恭喜解鎖 ${res.card.rarity}「${res.card.name}」！`
      );
      break;
    }

    case 'col-inspect-card':
      collectionInspectCardId = btn.dataset.id;
      renderCollectionModal();
      break;

    case 'col-set-view-mode':
      collectionCardViewMode = btn.dataset.mode === 'tcg' ? 'tcg' : 'art';
      renderCollectionModal();
      break;

    case 'open-week-planner':
      openWeekPlannerModal();
      break;

    case 'week-shift':
      weekPlannerMondayKey = shiftDateKey(weekPlannerMondayKey, (Number(btn.dataset.delta) || 0) * 7);
      weekQuickSlotSubId = null;
      weekMoveTaskCtx = null;
      renderWeekPlannerModal();
      break;

    case 'week-go-current':
      weekPlannerMondayKey = getMondayOfWeek(formatDateKey());
      weekQuickSlotSubId = null;
      weekMoveTaskCtx = null;
      renderWeekPlannerModal();
      break;

    case 'week-pick-sub-slot':
      weekMoveTaskCtx = null;
      weekQuickSlotSubId = weekQuickSlotSubId === btn.dataset.sub ? null : btn.dataset.sub;
      renderWeekPlannerModal();
      break;

    case 'week-slot-to-day': {
      const sub = getSubjectById(btn.dataset.sub, appState);
      const targetDay = getOrInitDay(appState, btn.dataset.day);
      const card = sub.cards.find((c) => c.coins === 1) || sub.cards[0];
      targetDay.tasks.push({
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'study',
        subjectId: sub.id,
        subjectNameSnapshot: sub.name,
        cramSub: '',
        title: card.title,
        coins: 1,
        done: false,
        countsExam: true
      });
      storage.saveState(appState);
      renderAll();
      renderWeekPlannerModal();
      showToast(`✨ 已把「${sub.icon} ${sub.name} 1 枚」塞進 ${btn.dataset.day.slice(5)}！`);
      break;
    }

    case 'week-edit-target': {
      if (!appState.settings.weeklyTargets || typeof appState.settings.weeklyTargets !== 'object') {
        appState.settings.weeklyTargets = {};
      }
      appState.settings.weeklyTargets[btn.dataset.sub] = Math.max(0, Number(btn.dataset.val) || 0);
      storage.saveState(appState);
      renderWeekPlannerModal();
      break;
    }

    case 'week-open-add-for-day':
      currentDateKey = btn.dataset.day;
      closeModal();
      renderAll();
      openAddSheet();
      break;

    case 'week-tap-task':
      weekQuickSlotSubId = null;
      weekMoveTaskCtx = { fromDateKey: btn.dataset.day, taskId: btn.dataset.tid };
      renderWeekPlannerModal();
      break;

    case 'week-move-task-to-day': {
      if (!weekMoveTaskCtx) return;
      const fromDay = appState.days?.[weekMoveTaskCtx.fromDateKey];
      const idx = fromDay?.tasks?.findIndex((t) => t.id === weekMoveTaskCtx.taskId);
      if (fromDay && idx >= 0) {
        const [moved] = fromDay.tasks.splice(idx, 1);
        const toDay = getOrInitDay(appState, btn.dataset.day);
        toDay.tasks.push(moved);
        weekMoveTaskCtx = null;
        storage.saveState(appState);
        renderAll();
        renderWeekPlannerModal();
        showToast(`📅 已挪到 ${btn.dataset.day.slice(5)}！`);
      }
      break;
    }

    case 'week-delete-task': {
      if (!weekMoveTaskCtx) return;
      const fromDay = appState.days?.[weekMoveTaskCtx.fromDateKey];
      if (fromDay && Array.isArray(fromDay.tasks)) {
        fromDay.tasks = fromDay.tasks.filter((t) => t.id !== weekMoveTaskCtx.taskId);
      }
      weekMoveTaskCtx = null;
      storage.saveState(appState);
      renderAll();
      renderWeekPlannerModal();
      showToast('🗑️ 已從這週移除任務');
      break;
    }

    case 'week-cancel-move':
      weekQuickSlotSubId = null;
      weekMoveTaskCtx = null;
      renderWeekPlannerModal();
      break;

    case 'week-auto-fill': {
      const res = generateRemainingWeekPlan(appState, weekPlannerMondayKey);
      storage.saveState(appState);
      renderAll();
      renderWeekPlannerModal();
      showToast(res.msg);
      break;
    }

    case 'open-scope-calc':
      openScopeCalcModal(btn.dataset.exam, btn.dataset.sidx);
      break;

    case 'open-edit-exam':
      openEditExamModal(btn.dataset.id);
      break;

    case 'week-toggle-chill': {
      const dObj = getOrInitDay(appState, btn.dataset.day);
      dObj.chillDay = !dObj.chillDay;
      dObj.manualOverride = true;
      storage.saveState(appState);
      renderAll();
      renderWeekPlannerModal();
      showToast(
        dObj.chillDay
          ? `🌴 已將 ${btn.dataset.day.slice(5)} 設為放飛日（考試倒推已即時重算）`
          : `📖 已取消 ${btn.dataset.day.slice(5)} 放飛日，改為一般金幣日（倒推與週容量已即時更新！）`
      );
      break;
    }

    case 'open-ics-modal':
      openIcsReminderModal(currentDateKey);
      break;

    case 'timer-toggle-wakelock': {
      const next = !(appState.settings.keepScreenAwake !== false);
      appState.settings.keepScreenAwake = next;
      focusTimer.setKeepScreenAwake(next);
      storage.saveState(appState);
      renderTimerOverlay();
      showToast(next ? '💡 倒數期間將盡力保持螢幕常亮' : '🌙 已允許倒數時自動休眠省電');
      break;
    }

    case 'col-back-gallery':
      collectionInspectCardId = null;
      collectionTab = 'gallery';
      renderCollectionModal();
      break;

    case 'col-buy-card': {
      const res = performDirectCardBuy(appState, btn.dataset.id);
      if (!res.ok) {
        showToast(res.msg);
        return;
      }
      storage.saveState(appState);
      renderAll();
      renderCollectionModal();
      showToast(`🎉 已直購解鎖「${res.card.name}」！`);
      break;
    }

    case 'col-equip-card': {
      const col = ensureCollection(appState);
      if (!col.owned[btn.dataset.id]) return;
      col.equippedCardId = btn.dataset.id;
      storage.saveState(appState);
      renderAll();
      renderCollectionModal();
      showToast('⭐ 已設為你的首頁＆專注計時陪讀夥伴！');
      break;
    }

    case 'col-export-wallpaper': {
      const card = getCardById(btn.dataset.id);
      const owned = ensureCollection(appState).owned[btn.dataset.id];
      if (!card || !owned || !card.ready) return;
      showToast('📱 正在合成高畫質 iPhone 鎖屏桌布...');
      try {
        const res = await exportCardWallpaper(card, owned, { commemorative: btn.dataset.signed === '1' });
        if (!res.cancelled) {
          showToast(res.shared ? '📱 已開啟分享，可儲存至照片設為鎖屏桌布！' : '📱 高畫質鎖屏桌布已下載！');
        }
      } catch (err) {
        console.error(err);
        showToast('⚠️ 桌布產生失敗，請稍後再試');
      }
      break;
    }

    case 'col-export-print': {
      const card = getCardById(btn.dataset.id);
      const owned = ensureCollection(appState).owned[btn.dataset.id];
      if (!card || !owned || !card.ready) return;
      const twoUp = btn.dataset.twoup === '1';
      showToast(twoUp ? '🖨️ 正在排版 300 DPI 4×6 雙卡列印檔...' : '🃏 正在產生 300 DPI 實體閃卡...');
      try {
        const res = await exportPrintableCard(card, owned, { twoUp4x6: twoUp });
        if (!res.cancelled) {
          showToast(
            twoUp
              ? '🖨️ 4×6 雙卡列印檔已完成！帶去 7-11 ibon / 全家列印裁切即可入套！'
              : '🃏 300 DPI 實體閃卡已輸出！'
          );
        }
      } catch (err) {
        console.error(err);
        showToast('⚠️ 列印檔產生失敗，請稍後再試');
      }
      break;
    }

    case 'open-reset-modal':
      openResetModal();
      break;

    case 'reset-select-mode':
      pendingResetMode = btn.dataset.mode;
      renderResetModal();
      break;

    case 'reset-cancel-confirm':
      pendingResetMode = null;
      renderResetModal();
      break;

    case 'reset-confirm-exec': {
      const res = resetUserData(appState, btn.dataset.mode);
      if (res.ok) {
        closeModal();
        saveAndRender();
        showToast(res.msg);
      }
      break;
    }

    case 'timer-accept-half-certified': {
      const day = getOrInitDay(appState, currentDateKey);
      const task = day.tasks.find((t) => t.id === activeTimerTaskId);
      if (task) {
        triggerCertifiedTimerCelebration(task);
      } else {
        closeTimerOverlay();
      }
      break;
    }

    case 'timer-celebration-done': {
      const prevEarned = computeRewardBalance(appState).totalEarned;
      const day = getOrInitDay(appState, currentDateKey);
      closeTimerOverlay();
      saveAndRender();
      showToast('🎉 專注認證金幣＋加碼獎勵已入帳！');
      void prevEarned;
      void day;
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
      const prevEarned = computeRewardBalance(appState).totalEarned;
      if (task) task.done = true;
      closeTimerOverlay();
      saveAndRender();
      if (task && task.type === 'study') {
        handleStudyCompletionFeedback(prevEarned, day);
      } else {
        showToast('🎉 金幣入袋！幹得好！');
      }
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

    case 'open-subject-manager':
      openSubjectManagerModal();
      break;

    case 'sub-delete': {
      const idx = Number(btn.dataset.idx);
      const cur = getStudySubjects(appState).map((s) => ({ id: s.id, name: s.name, icon: s.icon }));
      if (cur.length <= 1 || !cur[idx]) return;
      const [removed] = cur.splice(idx, 1);
      appState.settings.customSubjects = cur;
      saveAndRender();
      renderSubjectManagerModal();
      showToast(`已刪除科目「${removed.name}」（歷史紀錄仍完整保留）`);
      break;
    }

    case 'sub-reset-defaults':
      if (!confirm('確定要恢復成預設五科（數學、自然、英文、國文、社會）嗎？（歷史紀錄不會受影響）')) return;
      appState.settings.customSubjects = DEFAULT_STUDY_SUBJECTS.map((s) => ({ ...s }));
      saveAndRender();
      renderSubjectManagerModal();
      showToast('↺ 已恢復預設五科（國英數自社）');
      break;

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

    case 'force-sync': {
      const res = await storage.forceSyncNow(appState);
      renderAll();
      showToast(res.ok ? '✅ 雲端同步成功！手機與電腦資料已一致' : `⚠️ 同步失敗（${res.reason}）請確認 Firebase 規則已發布`);
      break;
    }

    case 'google-signout':
      moodVault.lock();
      await storage.signOut();
      appState = storage.loadLocal(null);
      applyTheme();
      renderAll();
      showToast('已登出並上鎖樹洞，切換回獨立訪客畫面');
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
  } else if (target.dataset.action === 'sub-icon-change') {
    const idx = Number(target.dataset.idx);
    const cur = getStudySubjects(appState).map((s) => ({ id: s.id, name: s.name, icon: s.icon }));
    if (cur[idx]) {
      cur[idx].icon = target.value;
      appState.settings.customSubjects = cur;
      saveAndRender();
    }
  } else if (target.dataset.action === 'sub-name-change') {
    const idx = Number(target.dataset.idx);
    const cur = getStudySubjects(appState).map((s) => ({ id: s.id, name: s.name, icon: s.icon }));
    if (cur[idx]) {
      const val = target.value.trim().slice(0, 12);
      if (!val) {
        target.value = cur[idx].name;
        showToast('科目名稱不能空白喔！');
        return;
      }
      cur[idx].name = val;
      appState.settings.customSubjects = cur;
      saveAndRender();
      showToast(`已將科目改名為「${val}」，全站已同步！`);
    }
  }
});

/* ---------- Bootstrap ---------- */
async function bootstrap() {
  applyTheme();
  renderAll();

  vaultBioSupported = await moodVault.isBiometricSupported();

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
      if ((remoteState.updatedAt || 0) > (appState.updatedAt || 0)) {
        // 保護本機已啟用樹洞不被空的遠端覆蓋
        if (isVaultConfigured(appState.moodVault) && !isVaultConfigured(remoteState.moodVault)) {
          remoteState.moodVault = appState.moodVault;
        }
        appState = remoteState;
        applyTheme();
        renderAll();
      }
    },
    onSyncError: (code) => {
      if (code === 'permission-denied') {
        showToast('⚠️ 雲端同步被規則擋下（已先安全存於本機）！請至 Firebase 發布最新版 firestore.rules');
      }
    }
  });
  renderAll();
}

bootstrap();
