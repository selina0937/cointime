/**
 * 台灣行政院人事行政總處（DGPA）國定假日、補假與彈性放假自動抓取與快取模組
 * 資料來源：開源 TaiwanCalendar（同步自政府資料開放平台）
 * 內建 2026–2027 基本國定假日離線備援，抓到線上完整 JSON 後自動快取於 localStorage
 */

const CACHE_PREFIX = 'cointime_tw_holidays_v1_';
const CDN_BASE = 'https://cdn.jsdelivr.net/gh/ruyut/TaiwanCalendar/data';

// 離線備援（當無網路或 CDN 暫時不可用時仍能辨識主要國定假日）
const FALLBACK_HOLIDAYS = {
  // 2026 主要國定假日與補假
  '2026-01-01': { name: '開國紀念日', shortName: '元旦', isNationalHoliday: true, isMakeupWork: false },
  '2026-02-15': { name: '小年夜', shortName: '小年夜', isNationalHoliday: true, isMakeupWork: false },
  '2026-02-16': { name: '農曆除夕', shortName: '除夕', isNationalHoliday: true, isMakeupWork: false },
  '2026-02-17': { name: '春節', shortName: '春節', isNationalHoliday: true, isMakeupWork: false },
  '2026-02-18': { name: '春節', shortName: '春節', isNationalHoliday: true, isMakeupWork: false },
  '2026-02-19': { name: '春節', shortName: '春節', isNationalHoliday: true, isMakeupWork: false },
  '2026-02-20': { name: '補假', shortName: '補假', isNationalHoliday: true, isMakeupWork: false },
  '2026-02-27': { name: '補假', shortName: '補假', isNationalHoliday: true, isMakeupWork: false },
  '2026-02-28': { name: '和平紀念日', shortName: '228', isNationalHoliday: true, isMakeupWork: false },
  '2026-04-03': { name: '補假', shortName: '補假', isNationalHoliday: true, isMakeupWork: false },
  '2026-04-04': { name: '兒童節', shortName: '兒童節', isNationalHoliday: true, isMakeupWork: false },
  '2026-04-05': { name: '民族掃墓節', shortName: '清明', isNationalHoliday: true, isMakeupWork: false },
  '2026-04-06': { name: '補假', shortName: '補假', isNationalHoliday: true, isMakeupWork: false },
  '2026-06-19': { name: '端午節', shortName: '端午', isNationalHoliday: true, isMakeupWork: false },
  '2026-09-25': { name: '中秋節', shortName: '中秋', isNationalHoliday: true, isMakeupWork: false },
  '2026-09-28': { name: '教師節', shortName: '教師節', isNationalHoliday: true, isMakeupWork: false },
  '2026-10-09': { name: '補假', shortName: '補假', isNationalHoliday: true, isMakeupWork: false },
  '2026-10-10': { name: '國慶日', shortName: '國慶', isNationalHoliday: true, isMakeupWork: false },
  '2026-10-25': { name: '光復節', shortName: '光復節', isNationalHoliday: true, isMakeupWork: false },
  '2026-12-25': { name: '行憲紀念日', shortName: '行憲日', isNationalHoliday: true, isMakeupWork: false },
  // 2027 主要國定假日
  '2027-01-01': { name: '開國紀念日', shortName: '元旦', isNationalHoliday: true, isMakeupWork: false },
  '2027-02-04': { name: '小年夜', shortName: '小年夜', isNationalHoliday: true, isMakeupWork: false },
  '2027-02-05': { name: '農曆除夕', shortName: '除夕', isNationalHoliday: true, isMakeupWork: false },
  '2027-02-06': { name: '春節', shortName: '春節', isNationalHoliday: true, isMakeupWork: false },
  '2027-02-07': { name: '春節', shortName: '春節', isNationalHoliday: true, isMakeupWork: false },
  '2027-02-08': { name: '春節', shortName: '春節', isNationalHoliday: true, isMakeupWork: false },
  '2027-02-09': { name: '補假', shortName: '補假', isNationalHoliday: true, isMakeupWork: false },
  '2027-02-28': { name: '和平紀念日', shortName: '228', isNationalHoliday: true, isMakeupWork: false },
  '2027-04-04': { name: '兒童節', shortName: '兒童節', isNationalHoliday: true, isMakeupWork: false },
  '2027-04-05': { name: '民族掃墓節', shortName: '清明', isNationalHoliday: true, isMakeupWork: false },
  '2027-06-09': { name: '端午節', shortName: '端午', isNationalHoliday: true, isMakeupWork: false },
  '2027-09-15': { name: '中秋節', shortName: '中秋', isNationalHoliday: true, isMakeupWork: false },
  '2027-10-10': { name: '國慶日', shortName: '國慶', isNationalHoliday: true, isMakeupWork: false }
};

const memoryByYear = {};
const inflightYears = new Set();

export function shortenHolidayName(desc) {
  const s = String(desc || '').trim();
  if (!s) return '';
  if (s.includes('開國紀念')) return '元旦';
  if (s.includes('除夕')) return '除夕';
  if (s.includes('小年夜')) return '小年夜';
  if (s.includes('春節')) return '春節';
  if (s.includes('和平紀念')) return '228';
  if (s.includes('掃墓') || s.includes('清明')) return '清明';
  if (s.includes('兒童')) return '兒童節';
  if (s.includes('端午')) return '端午';
  if (s.includes('中秋')) return '中秋';
  if (s.includes('國慶')) return '國慶';
  if (s.includes('勞動')) return '勞動節';
  if (s.includes('教師')) return '教師節';
  if (s.includes('光復')) return '光復節';
  if (s.includes('行憲')) return '行憲日';
  if (s.includes('補假') || s.includes('彈性放假') || s.includes('調整放假')) return '補假';
  if (s.includes('補行上班')) return '補課';
  return s.slice(0, 3);
}

function formatCompactDate(yyyymmdd) {
  const s = String(yyyymmdd || '');
  if (s.length !== 8) return '';
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

function readYearCache(year) {
  if (memoryByYear[year]) return memoryByYear[year];
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${year}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        memoryByYear[year] = parsed;
        return parsed;
      }
    }
  } catch {
    // 忽略快取讀取錯誤
  }
  return null;
}

export function getTaiwanHoliday(dateKey) {
  if (!dateKey || dateKey.length < 10) return null;
  const year = Number(dateKey.slice(0, 4));
  const cachedYear = readYearCache(year);
  if (cachedYear) {
    return cachedYear[dateKey] || null;
  }
  return FALLBACK_HOLIDAYS[dateKey] || null;
}

/**
 * 統一判斷任意日期於月曆／7 日條的假日顯示狀態：
 * - isRedDay: 國定假日／補假，或「非補班日」的週六、週日
 * - isMakeupWork: 行政院公布補行上班／上課日（維持平日字色並標「補」）
 */
export function getCalendarDayTag(dateKey) {
  if (!dateKey || dateKey.length < 10) {
    return { isRedDay: false, isNationalHoliday: false, isMakeupWork: false, isWeekend: false, shortLabel: '', fullName: '' };
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  const wd = new Date(y, (m || 1) - 1, d || 1).getDay();
  const isWeekend = wd === 0 || wd === 6;
  const h = getTaiwanHoliday(dateKey);
  const isNationalHoliday = Boolean(h?.isNationalHoliday);
  const isMakeupWork = Boolean(h?.isMakeupWork);
  const isRedDay = isNationalHoliday || (isWeekend && !isMakeupWork);
  const shortLabel = isNationalHoliday ? h.shortName : isMakeupWork ? '補' : '';
  const fullName = h?.name || (isWeekend && !isMakeupWork ? (wd === 0 ? '週日' : '週六') : '');
  return { isRedDay, isNationalHoliday, isMakeupWork, isWeekend, shortLabel, fullName };
}

export function isHolidayYearLoaded(year) {
  const existing = readYearCache(Number(year));
  return Boolean(existing && Object.keys(existing).length > 0);
}

export function getLoadedHolidayYears() {
  return Object.keys(memoryByYear)
    .map(Number)
    .sort((a, b) => a - b);
}

export async function loadTaiwanHolidaysForYear(year) {
  const y = Number(year);
  if (!y || y < 2020 || y > 2035) return null;
  const existing = readYearCache(y);
  if (existing && Object.keys(existing).length > 0) return existing;
  if (inflightYears.has(y)) return null;

  inflightYears.add(y);
  try {
    const res = await fetch(`${CDN_BASE}/${y}.json`, { cache: 'force-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const list = await res.json();
    if (!Array.isArray(list)) throw new Error('Unexpected JSON');

    const map = {};
    list.forEach((item) => {
      const desc = String(item.description || '').trim();
      if (!desc) return;
      const key = formatCompactDate(item.date);
      if (!key) return;
      const isNationalHoliday = Boolean(item.isHoliday);
      const isMakeupWork = !isNationalHoliday && desc.includes('補行上班');
      if (isNationalHoliday || isMakeupWork) {
        map[key] = {
          name: desc,
          shortName: shortenHolidayName(desc),
          isNationalHoliday,
          isMakeupWork
        };
      }
    });

    memoryByYear[y] = map;
    try {
      localStorage.setItem(`${CACHE_PREFIX}${y}`, JSON.stringify(map));
    } catch {
      // localStorage 滿了仍可使用記憶體快取
    }
    return map;
  } catch (err) {
    console.warn(`載入 ${y} 年台灣國定假日失敗，改用內建備援:`, err);
    return null;
  } finally {
    inflightYears.delete(y);
  }
}

export async function preloadTaiwanHolidays(baseYear = new Date().getFullYear(), onUpdated) {
  const results = await Promise.all([
    loadTaiwanHolidaysForYear(baseYear),
    loadTaiwanHolidaysForYear(baseYear + 1)
  ]);
  if (onUpdated && results.some(Boolean)) {
    onUpdated();
  }
}
