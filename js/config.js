/**
 * Firebase 雲端設定檔（供 Google 一鍵登入與跨裝置 Firestore 即時同步使用）
 *
 * 【啟用方式】
 * 依照 DEPLOY_GUIDE.md 的 5 分鐘免費步驟，將 Firebase Console 提供的
 * firebaseConfig 貼到下方物件中，部署上網後即可自動啟用「Google 帳號登入」
 * 與「手機／平板／電腦即時同步」。
 *
 * 【未填寫前】
 * 系統會自動以「本機模式（localStorage）」運作，完全可直接使用與試玩！
 */
export const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.authDomain &&
    FIREBASE_CONFIG.projectId &&
    FIREBASE_CONFIG.appId
  );
}
