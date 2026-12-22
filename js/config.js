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

export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.authDomain &&
    FIREBASE_CONFIG.projectId &&
    FIREBASE_CONFIG.appId
  );
}
