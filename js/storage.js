/**
 * 儲存與雲端同步層 v3.1：
 * - 未設定 Firebase 時：使用本機 localStorage（零設定即可完整使用）
 * - 設定 Firebase 後：支援 Google 一鍵登入 + Firestore 跨手機／平板／電腦即時同步
 * - 修正：絕不覆寫遠端快照的 updatedAt 時間戳記；絕不讓較舊或回滾的雲端快照洗掉剛建立的加密樹洞；
 *   若雲端寫入被權限規則拒絕，立即回報友善提示而不靜默遺失本機資料。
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
    this.lastLocalWriteAt = 0;
    this.cloudWriteBlocked = false;
    this.lastSyncStatus = 'idle'; // 'idle' | 'synced' | 'error'
    this.lastSyncError = '';
    this.onAuthChangeCallback = null;
    this.onRemoteStateCallback = null;
    this.onSyncErrorCallback = null;
  }

  loadLocal(uid = null) {
    try {
      let raw = localStorage.getItem(keyForUid(uid));
      if (!raw && !uid) {
        raw = localStorage.getItem(LEGACY_LOCAL_KEY);
      }
      if (!raw) {
        // 尚無本機存檔時 updatedAt 設為 0，避免新裝置空白狀態誤蓋過雲端真實紀錄
        const fresh = createDefaultState();
        fresh.updatedAt = 0;
        return fresh;
      }
      return this.mergeWithDefault(JSON.parse(raw));
    } catch {
      const fresh = createDefaultState();
      fresh.updatedAt = 0;
      return fresh;
    }
  }

  saveLocal(state, uid = null, { preserveTimestamp = false } = {}) {
    try {
      if (!preserveTimestamp) {
        state.updatedAt = Date.now();
      }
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
      // 保留遠端／原本的 updatedAt，不要用 def.updatedAt 蓋掉舊資料！
      updatedAt: typeof incoming.updatedAt === 'number' ? incoming.updatedAt : 0,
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
      },
      collection: {
        ...def.collection,
        ...(incoming.collection || {}),
        owned: incoming.collection?.owned && typeof incoming.collection.owned === 'object'
          ? incoming.collection.owned
          : {},
        ledger: Array.isArray(incoming.collection?.ledger)
          ? incoming.collection.ledger
          : []
      }
    };
  }

  async initCloud({ onAuthChange, onRemoteState, onSyncError }) {
    this.onAuthChangeCallback = onAuthChange;
    this.onRemoteStateCallback = onRemoteState;
    this.onSyncErrorCallback = onSyncError;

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
        this.cloudWriteBlocked = false;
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
        // 忽略本機尚未送達伺服器的暫時性快照回聲
        if (snap.metadata?.hasPendingWrites) return;

        const local = this.loadLocal(uid);
        if (snap.exists()) {
          const remote = this.mergeWithDefault(snap.data());
          const localTs = Number(local.updatedAt) || 0;
          const remoteTs = Number(remote.updatedAt) || 0;

          // 若本機資料明確比雲端新（例如剛建立加密樹洞、或雲端規則尚未發布導致寫入回滾），
          // 絕對不可用較舊的雲端快照覆蓋掉本機資料！
          if (localTs > remoteTs) {
            if (!this.cloudWriteBlocked) {
              setDoc(ref, local, { merge: true }).catch((err) => {
                this._handleCloudWriteError(err);
              });
            }
            return;
          }

          // 安全保護：即使時間相近，也絕不讓空的遠端 moodVault 蓋掉本機已啟用的樹洞
          if (local.moodVault?.enabled && !remote.moodVault?.enabled && localTs >= remoteTs) {
            return;
          }

          // 保留遠端原始時間戳記，不改寫成 Date.now()
          this.saveLocal(remote, uid, { preserveTimestamp: true });
          if (this.onRemoteStateCallback) {
            this.onRemoteStateCallback(remote);
          }
        } else {
          // 首次登入這個 Google 帳號：將本機狀態同步建立至雲端
          setDoc(ref, local).catch((err) => {
            this._handleCloudWriteError(err);
          });
          if (this.onRemoteStateCallback) {
            this.onRemoteStateCallback(local);
          }
        }
      },
      (err) => {
        console.warn('雲端同步監聽錯誤:', err);
      }
    );
  }

  _handleCloudWriteError(err) {
    console.warn('雲端存檔失敗:', err);
    this.lastSyncStatus = 'error';
    this.lastSyncError = err?.code || err?.message || 'unknown';
    if (err?.code === 'permission-denied') {
      this.cloudWriteBlocked = true;
      if (this.onSyncErrorCallback) {
        this.onSyncErrorCallback('permission-denied');
      }
    }
  }

  async forceSyncNow(state) {
    const uid = this.user?.uid;
    if (!this.cloudReady || !uid || !this.db || !this.firebaseMods) {
      return { ok: false, reason: '尚未登入 Google 帳號' };
    }
    this.cloudWriteBlocked = false;
    this.saveLocal(state, uid, { preserveTimestamp: false });
    const { doc, setDoc } = this.firebaseMods.fsMod;
    const ref = doc(this.db, 'users', uid);
    try {
      const payload = JSON.parse(JSON.stringify(state));
      await setDoc(ref, payload, { merge: true });
      this.lastSyncStatus = 'synced';
      this.lastSyncError = '';
      return { ok: true };
    } catch (err) {
      this._handleCloudWriteError(err);
      return { ok: false, reason: err?.code || err?.message || '同步失敗' };
    }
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

  saveState(state, { immediate = false } = {}) {
    const uid = this.user?.uid || null;
    this.saveLocal(state, uid, { preserveTimestamp: false });
    this.lastLocalWriteAt = state.updatedAt;
    if (!this.cloudReady || !uid || !this.db || !this.firebaseMods) return;

    const doWrite = () => {
      const { doc, setDoc } = this.firebaseMods.fsMod;
      const ref = doc(this.db, 'users', uid);
      // 傳入純深拷貝避免後續修改造成序列化競爭
      const payload = JSON.parse(JSON.stringify(state));
      setDoc(ref, payload, { merge: true })
        .then(() => {
          this.cloudWriteBlocked = false;
          this.lastSyncStatus = 'synced';
          this.lastSyncError = '';
        })
        .catch((err) => {
          this._handleCloudWriteError(err);
        });
    };

    clearTimeout(this.saveTimer);
    if (immediate) {
      doWrite();
    } else {
      this.saveTimer = setTimeout(doWrite, 300);
    }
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
