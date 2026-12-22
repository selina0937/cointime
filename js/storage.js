/**
 * 儲存與雲端同步層 v2：
 * - 未設定 Firebase 時：使用本機 localStorage（零設定即可完整使用）
 * - 設定 Firebase 後：支援 Google 一鍵登入 + Firestore 跨手機／平板／電腦即時同步
 * - 共用電腦防混用設計：每個 Google 帳號獨立本機快取，登出時自動切回乾淨訪客區，不外洩兄弟姊妹紀錄
 */
import { FIREBASE_CONFIG, isFirebaseConfigured } from './config.js';
import { createDefaultState } from './data.js';

const LEGACY_LOCAL_KEY = 'cointime_state_v1';
const GUEST_KEY = 'cointime_state_v2_guest';

function keyForUid(uid) {
  return uid ? `cointime_state_v2_${uid}` : GUEST_KEY;
}

class StorageManager {
  constructor() {
    this.cloudReady = false;
    this.user = null;
    this.auth = null;
    this.db = null;
    this.firebaseMods = null;
    this.unsubscribeDoc = null;
    this.saveTimer = null;
    this.onAuthChangeCallback = null;
    this.onRemoteStateCallback = null;
  }

  loadLocal(uid = null) {
    try {
      let raw = localStorage.getItem(keyForUid(uid));
      // 向下相容舊版 v1 本機紀錄
      if (!raw && !uid) {
        raw = localStorage.getItem(LEGACY_LOCAL_KEY);
      }
      if (!raw) return createDefaultState();
      return this.mergeWithDefault(JSON.parse(raw));
    } catch {
      return createDefaultState();
    }
  }

  saveLocal(state, uid = null) {
    try {
      state.updatedAt = Date.now();
      localStorage.setItem(keyForUid(uid), JSON.stringify(state));
    } catch (err) {
      console.warn('localStorage 寫入失敗:', err);
    }
  }

  mergeWithDefault(incoming) {
    const def = createDefaultState();
    if (!incoming || typeof incoming !== 'object') return def;
    return {
      ...def,
      ...incoming,
      settings: {
        ...def.settings,
        ...(incoming.settings || {})
      },
      days: incoming.days || {},
      exams: Array.isArray(incoming.exams)
        ? incoming.exams.map((ex) => ({
            archived: false,
            reflection: '',
            ...ex
          }))
        : def.exams,
      rewards: Array.isArray(incoming.rewards) ? incoming.rewards : def.rewards,
      moodVault: {
        ...def.moodVault,
        ...(incoming.moodVault || {}),
        entries: incoming.moodVault?.entries || {},
        archivedBooks: Array.isArray(incoming.moodVault?.archivedBooks)
          ? incoming.moodVault.archivedBooks
          : []
      }
    };
  }

  async initCloud({ onAuthChange, onRemoteState }) {
    this.onAuthChangeCallback = onAuthChange;
    this.onRemoteStateCallback = onRemoteState;

    if (!isFirebaseConfigured()) {
      this.cloudReady = false;
      return false;
    }

    try {
      const [appMod, authMod, fsMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js')
      ]);

      this.firebaseMods = { appMod, authMod, fsMod };
      const app = appMod.initializeApp(FIREBASE_CONFIG);
      this.auth = authMod.getAuth(app);
      this.db = fsMod.getFirestore(app);
      this.cloudReady = true;

      authMod.onAuthStateChanged(this.auth, (user) => {
        this.user = user || null;
        if (this.unsubscribeDoc) {
          this.unsubscribeDoc();
          this.unsubscribeDoc = null;
        }
        if (user) {
          this.subscribeUserDoc(user.uid);
        }
        if (this.onAuthChangeCallback) {
          this.onAuthChangeCallback(this.user);
        }
      });

      return true;
    } catch (err) {
      console.warn('Firebase 初始化失敗，將自動使用本機模式:', err);
      this.cloudReady = false;
      return false;
    }
  }

  subscribeUserDoc(uid) {
    if (!this.db || !this.firebaseMods) return;
    const { doc, onSnapshot, setDoc } = this.firebaseMods.fsMod;
    const ref = doc(this.db, 'users', uid);

    this.unsubscribeDoc = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const remote = this.mergeWithDefault(snap.data());
          this.saveLocal(remote, uid);
          if (this.onRemoteStateCallback) {
            this.onRemoteStateCallback(remote);
          }
        } else {
          // 首次登入這個 Google 帳號：優先讀取此帳號曾存的本機檔或訪客檔
          const initial = this.loadLocal(uid);
          setDoc(ref, initial).catch((e) => console.warn('首次雲端寫入失敗:', e));
          if (this.onRemoteStateCallback) {
            this.onRemoteStateCallback(initial);
          }
        }
      },
      (err) => {
        console.warn('雲端同步監聽錯誤:', err);
      }
    );
  }

  async signInWithGoogle() {
    if (!this.cloudReady || !this.auth || !this.firebaseMods) {
      return { ok: false, reason: 'not_configured' };
    }
    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = this.firebaseMods.authMod;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(this.auth, provider);
      return { ok: true };
    } catch (err) {
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/cancelled-popup-request') {
        await signInWithRedirect(this.auth, provider);
        return { ok: true };
      }
      return { ok: false, reason: err?.message || '登入取消或失敗' };
    }
  }

  async reauthenticateWithGoogle() {
    if (!this.cloudReady || !this.auth || !this.user || !this.firebaseMods) {
      return { ok: true, localFallback: true };
    }
    const { GoogleAuthProvider, reauthenticateWithPopup } = this.firebaseMods.authMod;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await reauthenticateWithPopup(this.user, provider);
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err?.message || 'Google 身分驗證取消或失敗' };
    }
  }

  async signOut() {
    if (!this.auth || !this.firebaseMods) return;
    if (this.unsubscribeDoc) {
      this.unsubscribeDoc();
      this.unsubscribeDoc = null;
    }
    await this.firebaseMods.authMod.signOut(this.auth);
  }

  saveState(state) {
    const uid = this.user?.uid || null;
    this.saveLocal(state, uid);
    if (!this.cloudReady || !uid || !this.db || !this.firebaseMods) return;

    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      const { doc, setDoc } = this.firebaseMods.fsMod;
      const ref = doc(this.db, 'users', uid);
      setDoc(ref, state, { merge: true }).catch((err) => {
        console.warn('雲端存檔失敗:', err);
      });
    }, 350);
  }

  exportJSON(state) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cointime-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export const storage = new StorageManager();
