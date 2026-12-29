/**
 * Firebase 雲端設定檔（已連線至 cointime-a68d4 專案）
 * 支援 Google 一鍵登入與 Firestore 跨手機／平板／電腦即時同步。
 * （Firebase Web Config 屬於前端公開識別設定，資料安全性由 firestore.rules 嚴格隔離把關。）
 */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyB-ICiLds3YcFJ1FmW-JSYyrdqL8VjzG24",
  authDomain: "cointime-a68d4.firebaseapp.com",
  projectId: "cointime-a68d4",
  storageBucket: "cointime-a68d4.firebasestorage.app",
  messagingSenderId: "772710114848",
  appId: "1:772710114848:web:2dd9e0f684d3e0ff87be45",
  measurementId: "G-CGXQ4K2QKN"
};

export const APP_VERSION = 'v4.2';
export const APP_RELEASE_DATE = '2026-12-29';
export const FEEDBACK_FORM_URL = 'https://forms.gle/1crAa3U2spGK8FBDA';
export const COPYRIGHT_OWNER = 'ARK';
export const COPYRIGHT_TEXT = '© 2026 CoinTime（金幣時間）· ARK. All rights reserved.';

export const RELEASE_NOTES = [
  {
    version: 'v4.2',
    date: '2026-12-29',
    items: [
      '全新「✨ 星穹收藏館（Season 1《星穹覺醒錄》）」：6 大原創主角 × 4 階高階收藏卡（24 格展示櫃、3D 全息傾斜閃卡、SSR 常駐動態粒子、台灣諧音梗台詞），採圖片解耦架構可持續分批上新',
      '雙軌金幣存摺＆優雅防洗幣護欄：生涯累計永不扣減；存摺每日上限 14 枚、淨值公式防重複勾選洗幣、未來不可提前打卡、3 天補登護欄，並新增「🛡️ 硬核自律模式」與「🔄 三段式彈性重置（支援僅重置今日）」',
      '陪讀夥伴 × 專注計時器升級：倒數中顯示書桌陪讀小圖，完整倒數達標觸發「👏 拍拍手慶祝＋⚡ 專注認證加碼金幣」',
      '全稀有度（N / R / SR / SSR）已解鎖皆支援一鍵匯出「📱 iPhone 鎖屏桌布（純淨／紀念編號）」與「🃏 300 DPI 實體閃卡／7-11 ibon 4×6 兩張合印檔」',
      '全站月曆（計畫月曆總覽、戰報月曆、心情樹洞月曆）升級一按快選「年／月」跳轉，免逐月左右滑動'
    ]
  },
  {
    version: 'v4.1',
    date: '2026-12-29',
    items: [
      '全站月曆＆7 日條升級：週末與台灣國定假日統一護眼暖紅字（日／夜雙模式高對比調色，並自動避開補班日標示「補」）',
      '戰報新增「🕸️ 各科投入傾向雷達圖」（自動連動自訂科目，本期實線 vs 上期虛線，一眼看穿偏科凹角）',
      '週／年戰報升級為「📊 四色柱狀 × 專注淨效率％折線」複合圖，同時看見投入量與專注品質',
      '學霸級智慧教練升級：新增偏科逃避提醒、高卡關率費曼觀念重整建議、補習 vs 自主輸出提醒，以及 7 天艾賓浩斯記憶曲線回顧',
      '新增第 4 條「⚡ 暗影獵人線（E 級 → 暗影君王）」並取消等級封頂（破 12 階後開啟無限覺醒星等 ★）；移除舊版心願獎勵商店，為下一版角色收集基地鋪路'
    ]
  },
  {
    version: 'v4.0',
    date: '2026-12-28',
    items: [
      '「✨ 幫我安排今天」智慧排程：自動優先考前落後科、近期少碰科目與昨日卡關項目，搭配文理交替與玩樂金幣',
      '升級本機「智慧教練週報」：自動比對上期變化、考前 14 天提醒、連 3 天停擺降門檻建議，零 API 零外洩',
      '極簡模式瘦身：首頁只留金幣與任務（隱藏段位、考試橫幅與樹洞入口，分頁仍可隨時進入）',
      '極輕量理解度標記（💡 通了 / 🌀 卡關）＋隔天溫柔補洞提示，以及樹洞解鎖後的私密情緒節奏小觀察',
      '安全升級：樹洞新密碼 PBKDF2 迭代升至 310,000 次（向下完全相容舊密碼）；新增使用手冊、更新日誌、一鍵檢查更新與回報表單'
    ]
  },
  {
    version: 'v3.5.1',
    date: '2026-12-23',
    items: [
      '修復 iPhone 鍵盤游標偏移（輸入型彈窗偏上顯示）與 6 碼鍵盤按鍵零抖動原地更新',
      '修復 iOS 匯出回憶錄多存空白文字檔問題，全面正名為單檔分享（iCloud／Google 雲端硬碟／備忘錄）',
      '移除舊版英數密碼入口，改為純淨 6 碼數字鎖與 Face ID 解鎖畫面'
    ]
  },
  {
    version: 'v3.4',
    date: '2026-12-23',
    items: [
      '投入金幣改為兩區展開（日常作業／我的科目）並徹底防壓扁',
      '新增自訂科目管理（改名／換圖示／新增／恢復預設），全站補習標籤、考試與戰報自動連動',
      '考試雷達精簡化（移除數字單元格，改為選填範圍備忘）；週／月／年戰報統一四色平衡視覺'
    ]
  },
  {
    version: 'v3.3',
    date: '2026-12-22',
    items: [
      '心情樹洞全面改用自訂 6 碼數字鍵盤與兩步驟救援流程，避開 iPhone 強密碼自動填入干擾',
      '新增樹洞安全中心（隨時更換 6 碼密碼、重發救援碼、獨立開關 Face ID）'
    ]
  }
];

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.authDomain &&
    FIREBASE_CONFIG.projectId &&
    FIREBASE_CONFIG.appId
  );
}
