/**
 * 金幣時間 CoinTime v3 — 真・端對端加密心情樹洞引擎（Web Crypto AES-256-GCM + WebAuthn Face ID / 指紋）
 *
 * 加密架構（業界標準信封加密 Envelope Encryption）：
 * 1. 每本心情日記本擁有一把隨機 256-bit 主金鑰（Master Key, MK），僅在解鎖時存在於記憶體中。
 * 2. MK 分別以兩把金鑰加密包裝後存至雲端：
 *    - wrappedKeyByPin：由孩子自訂的秘密密碼（PBKDF2-SHA256 120,000 次迭代）加密包裝
 *    - wrappedKeyByRecovery：由一組專屬救援碼（COIN-XXXX-XXXX-XXXX）加密包裝
 * 3. 每篇日記的文字與心情以 MK（AES-256-GCM）在本地加密成 { iv, ct } 亂碼才存檔，
 *    連 Firebase 後台與管理員都完全無法閱讀明文！
 * 4. 支援同裝置 WebAuthn（Face ID / Touch ID / 指紋）快速解鎖，以及自動上鎖與精美回憶錄匯出。
 */

const LEGACY_ITERATIONS = 120000;
const ITERATIONS = 310000;
const BIO_STORE_PREFIX = 'cointime_vault_bio_v1_';
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 排除易混淆字元 0/O/1/I

export const MOOD_OPTIONS = [
  { id: 'fired', icon: '🔥', label: '有幹勁', color: '#E5AE44' },
  { id: 'calm', icon: '😌', label: '平靜', color: '#52B788' },
  { id: 'happy', icon: '🎮', label: '超爽', color: '#5BA3E6' },
  { id: 'tired', icon: '😮‍💨', label: '有點累', color: '#8FA3BF' },
  { id: 'annoyed', icon: '😤', label: '好煩躁', color: '#E07A5F' },
  { id: 'down', icon: '🌧️', label: '低落', color: '#9C8CC4' }
];

export function getMoodMeta(id) {
  return MOOD_OPTIONS.find((m) => m.id === id) || MOOD_OPTIONS[1];
}

function toBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function randomBytes(len) {
  const b = new Uint8Array(len);
  crypto.getRandomValues(b);
  return b;
}

export function generateRecoveryCode() {
  const groups = [];
  for (let g = 0; g < 3; g++) {
    const rnd = randomBytes(4);
    let part = '';
    for (let i = 0; i < 4; i++) {
      part += RECOVERY_ALPHABET[rnd[i] % RECOVERY_ALPHABET.length];
    }
    groups.push(part);
  }
  return `COIN-${groups.join('-')}`;
}

async function deriveWrappingKey(secret, saltBytes, iterations = ITERATIONS) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret).trim()),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function wrapMasterKey(rawMasterBytes, secret, iterations = ITERATIONS) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const wrapKey = await deriveWrappingKey(secret, salt, iterations);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrapKey, rawMasterBytes);
  return {
    salt: toBase64(salt),
    iv: toBase64(iv),
    ct: toBase64(ct),
    iter: iterations
  };
}

async function unwrapMasterKey(wrappedObj, secret) {
  if (!wrappedObj?.salt || !wrappedObj?.iv || !wrappedObj?.ct) {
    throw new Error('金鑰資料不完整');
  }
  const salt = fromBase64(wrappedObj.salt);
  const iv = fromBase64(wrappedObj.iv);
  const ct = fromBase64(wrappedObj.ct);
  // 向下完全相容舊版 120,000 次迭代密文，新版與改密碼後自動套用 310,000 次
  const iterations = Number(wrappedObj.iter) || LEGACY_ITERATIONS;
  const wrapKey = await deriveWrappingKey(secret, salt, iterations);
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, wrapKey, ct);
  return new Uint8Array(plainBuf);
}

async function importMasterKey(rawBytes) {
  return crypto.subtle.importKey('raw', rawBytes, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt'
  ]);
}

async function encryptJson(masterKey, obj) {
  const iv = randomBytes(12);
  const data = new TextEncoder().encode(JSON.stringify(obj));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, masterKey, data);
  return {
    iv: toBase64(iv),
    ct: toBase64(ct)
  };
}

async function decryptJson(masterKey, envelope) {
  const iv = fromBase64(envelope.iv);
  const ct = fromBase64(envelope.ct);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, masterKey, ct);
  return JSON.parse(new TextDecoder().decode(plain));
}

class MoodVaultController {
  constructor() {
    this.masterKey = null;
    this.rawMasterBytes = null;
    this.decryptedCache = {}; // { [dateKey]: { mood, text, savedAt, studyCoins, playCoins } }
    this.idleTimer = null;
    this.onLockCallback = null;
  }

  isUnlocked() {
    return Boolean(this.masterKey);
  }

  setOnLock(cb) {
    this.onLockCallback = cb;
  }

  touchActivity() {
    if (!this.isUnlocked()) return;
    clearTimeout(this.idleTimer);
    // 閒置 3 分鐘自動上鎖清空明文
    this.idleTimer = setTimeout(() => {
      this.lock();
    }, 3 * 60 * 1000);
  }

  lock() {
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
    this.masterKey = null;
    if (this.rawMasterBytes) {
      this.rawMasterBytes.fill(0);
      this.rawMasterBytes = null;
    }
    this.decryptedCache = {};
    if (this.onLockCallback) this.onLockCallback();
  }

  /**
   * 首次建立加密樹洞：產生隨機主金鑰 + 以 PIN 與救援碼雙重封裝
   */
  async setupNewVault(pin, hint) {
    const rawMaster = randomBytes(32);
    const recoveryCode = generateRecoveryCode();
    const [wrappedKeyByPin, wrappedKeyByRecovery] = await Promise.all([
      wrapMasterKey(rawMaster, pin),
      wrapMasterKey(rawMaster, recoveryCode)
    ]);

    this.rawMasterBytes = rawMaster;
    this.masterKey = await importMasterKey(rawMaster);
    this.decryptedCache = {};
    this.touchActivity();

    return {
      vaultData: {
        enabled: true,
        hint: String(hint || '').trim().slice(0, 80),
        wrappedKeyByPin,
        wrappedKeyByRecovery,
        entries: {},
        archivedBooks: []
      },
      recoveryCode
    };
  }

  async unlockWithPin(vaultData, pin) {
    const rawMaster = await unwrapMasterKey(vaultData.wrappedKeyByPin, pin);
    this.rawMasterBytes = rawMaster;
    this.masterKey = await importMasterKey(rawMaster);
    await this._decryptAllEntries(vaultData.entries || {});
    this.touchActivity();
    return true;
  }

  /**
   * 兩步驟救援 第 1 步：僅驗證救援碼是否正確，回傳解密後的主金鑰位元組供第 2 步重設 6 碼 PIN
   */
  async verifyRecoveryCode(vaultData, recoveryCode) {
    const normalized = String(recoveryCode || '').trim().toUpperCase();
    const rawMaster = await unwrapMasterKey(vaultData.wrappedKeyByRecovery, normalized);
    return rawMaster;
  }

  /**
   * 兩步驟救援 第 2 步：以驗證過的主金鑰重新綁定新 6 碼 PIN 碼與提示語，並無損解鎖全部舊日記
   */
  async finishRecoveryWithNewPin(vaultData, rawMaster, newPin, newHint) {
    const newWrappedByPin = await wrapMasterKey(rawMaster, newPin);
    vaultData.wrappedKeyByPin = newWrappedByPin;
    if (newHint !== undefined) {
      vaultData.hint = String(newHint || '').trim().slice(0, 80);
    }

    this.rawMasterBytes = rawMaster;
    this.masterKey = await importMasterKey(rawMaster);
    await this._decryptAllEntries(vaultData.entries || {});
    this.touchActivity();
    return true;
  }

  /**
   * 透過救援碼無損解鎖舊日記，並順便重設新 PIN 碼與提示語（向下相容單步呼叫）
   */
  async recoverAndResetPin(vaultData, recoveryCode, newPin, newHint) {
    const rawMaster = await this.verifyRecoveryCode(vaultData, recoveryCode);
    return this.finishRecoveryWithNewPin(vaultData, rawMaster, newPin, newHint);
  }

  /**
   * 已解鎖狀態下：隨時更換 6 碼密碼與提示語（零損耗，保留所有舊日記）
   */
  async changePinAndHint(vaultData, newPin, newHint) {
    if (!this.rawMasterBytes) throw new Error('請先解鎖樹洞再更換密碼');
    vaultData.wrappedKeyByPin = await wrapMasterKey(this.rawMasterBytes, newPin);
    if (newHint !== undefined) {
      vaultData.hint = String(newHint || '').trim().slice(0, 80);
    }
    this.touchActivity();
    return true;
  }

  /**
   * 已解鎖狀態下：重新產生一組全新救援碼（舊救援碼立刻失效）
   */
  async regenerateRecoveryCode(vaultData) {
    if (!this.rawMasterBytes) throw new Error('請先解鎖樹洞再重新產生救援碼');
    const newCode = generateRecoveryCode();
    vaultData.wrappedKeyByRecovery = await wrapMasterKey(this.rawMasterBytes, newCode);
    this.touchActivity();
    return newCode;
  }

  /**
   * 解鎖封存的舊日記本（若哪天想起舊密碼或找到舊救援碼！）
   */
  async decryptArchivedBook(book, secret, useRecovery = false) {
    const wrapped = useRecovery ? book.wrappedKeyByRecovery : book.wrappedKeyByPin;
    const rawMaster = await unwrapMasterKey(wrapped, useRecovery ? String(secret).trim().toUpperCase() : secret);
    const mk = await importMasterKey(rawMaster);
    const out = {};
    for (const [k, env] of Object.entries(book.entries || {})) {
      try {
        out[k] = await decryptJson(mk, env);
      } catch {
        // 忽略無法解密之單筆
      }
    }
    rawMaster.fill(0);
    return out;
  }

  /**
   * 加密並存入單日心情
   */
  async saveEntry(vaultData, dateKey, entryPayload) {
    if (!this.masterKey) throw new Error('樹洞尚未解鎖');
    const clean = {
      mood: entryPayload.mood || 'calm',
      text: String(entryPayload.text || '').trim().slice(0, 2000),
      savedAt: Date.now(),
      studyCoins: Number(entryPayload.studyCoins) || 0,
      playCoins: Number(entryPayload.playCoins) || 0
    };
    const envelope = await encryptJson(this.masterKey, clean);
    if (!vaultData.entries) vaultData.entries = {};
    vaultData.entries[dateKey] = envelope;
    this.decryptedCache[dateKey] = clean;
    this.touchActivity();
    return clean;
  }

  async deleteEntry(vaultData, dateKey) {
    if (!this.masterKey) throw new Error('樹洞尚未解鎖');
    if (vaultData.entries) delete vaultData.entries[dateKey];
    delete this.decryptedCache[dateKey];
    this.touchActivity();
  }

  getDecryptedEntry(dateKey) {
    return this.decryptedCache[dateKey] || null;
  }

  getAllDecryptedEntries() {
    return this.decryptedCache;
  }

  /**
   * 僅在樹洞已解鎖狀態下，於本機記憶體計算「私密情緒 × 學習節奏小觀察」
   * （絕不上傳、不外流至樹洞以外頁面、也不對情緒評分）
   */
  getPrivateRhythmInsight() {
    if (!this.isUnlocked()) return '';
    const entries = Object.entries(this.decryptedCache).sort(([a], [b]) => b.localeCompare(a));
    if (entries.length < 2) {
      return '多留幾筆心情印記後，這裡只會對你顯示專屬的「情緒 × 勞逸節奏」觀察（完全本機計算，外人看不到）。';
    }
    const recent5 = entries.slice(0, 5).map(([, e]) => e);
    const lowMoods = ['tired', 'annoyed', 'down'];
    const recentLowCount = recent5.filter((e) => lowMoods.includes(e.mood)).length;
    if (recentLowCount >= 3) {
      return `🫂 最近 ${recent5.length} 筆心情裡有 ${recentLowCount} 次覺得累、煩躁或低落——辛苦了！這週末記得幫自己開一天「🌴 放飛日」或多排幾枚 🟢 休息金幣充充電。`;
    }

    const firedDays = entries.filter(([, e]) => e.mood === 'fired');
    if (firedDays.length >= 2) {
      const avgPlay = +(
        firedDays.reduce((s, [, e]) => s + (Number(e.playCoins) || 0), 0) / firedDays.length
      ).toFixed(1);
      if (avgPlay >= 0.5) {
        return `✨ 小發現：你寫下「🔥 有幹勁」的日子，平均也安排了 ${avgPlay} 枚玩樂金幣——玩得夠爽真的能讓念書更有勁！`;
      }
      return `🔥 你已經記錄了 ${firedDays.length} 次超有幹勁的日子！衝刺之餘也別忘了幫自己排一點玩樂放鬆。`;
    }

    const topCounts = {};
    entries.forEach(([, e]) => {
      topCounts[e.mood] = (topCounts[e.mood] || 0) + 1;
    });
    const topMoodId = Object.entries(topCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
    const m = getMoodMeta(topMoodId);
    return `🌱 目前共收藏 ${entries.length} 篇秘密心情，最常出現的狀態是「${m.icon} ${m.label}」。不管好心情或壞心情，留給未來的自己都是很珍貴的紀錄。`;
  }

  async _decryptAllEntries(entriesMap) {
    const next = {};
    for (const [dateKey, env] of Object.entries(entriesMap || {})) {
      if (!env?.iv || !env?.ct) continue;
      try {
        next[dateKey] = await decryptJson(this.masterKey, env);
      } catch {
        // 略過損毀項目
      }
    }
    this.decryptedCache = next;
  }

  /* ---------- WebAuthn Face ID / 指紋本機快速解鎖 ---------- */
  async isBiometricSupported() {
    try {
      if (!window.PublicKeyCredential || !navigator.credentials) return false;
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }

  hasBiometricEnabled(accountScope = 'guest') {
    try {
      return Boolean(localStorage.getItem(`${BIO_STORE_PREFIX}${accountScope}`));
    } catch {
      return false;
    }
  }

  async enableBiometric(accountScope = 'guest', displayName = 'CoinTime User') {
    if (!this.rawMasterBytes) throw new Error('請先用密碼解鎖後再啟用生物辨識');
    const challenge = randomBytes(32);
    const userId = randomBytes(16);

    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: '金幣時間 CoinTime 心情樹洞' },
        user: {
          id: userId,
          name: accountScope,
          displayName
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required'
        },
        timeout: 60000
      }
    });

    if (!cred?.rawId) throw new Error('生物辨識註冊失敗');
    const credIdB64 = toBase64(cred.rawId);
    // 用本機憑證 ID 封裝主金鑰（僅存此裝置 localStorage，絕不傳送至雲端）
    const wrappedLocal = await wrapMasterKey(this.rawMasterBytes, `webauthn:${credIdB64}`);
    localStorage.setItem(
      `${BIO_STORE_PREFIX}${accountScope}`,
      JSON.stringify({ credId: credIdB64, wrappedLocal })
    );
    return true;
  }

  disableBiometric(accountScope = 'guest') {
    try {
      localStorage.removeItem(`${BIO_STORE_PREFIX}${accountScope}`);
    } catch {
      // ignore
    }
  }

  async unlockWithBiometric(vaultData, accountScope = 'guest') {
    const raw = localStorage.getItem(`${BIO_STORE_PREFIX}${accountScope}`);
    if (!raw) throw new Error('此裝置尚未設定 Face ID／指紋');
    const saved = JSON.parse(raw);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        allowCredentials: [{ type: 'public-key', id: fromBase64(saved.credId) }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    if (!assertion) throw new Error('生物辨識驗證未通過');

    const rawMaster = await unwrapMasterKey(saved.wrappedLocal, `webauthn:${saved.credId}`);
    this.rawMasterBytes = rawMaster;
    this.masterKey = await importMasterKey(rawMaster);
    await this._decryptAllEntries(vaultData.entries || {});
    this.touchActivity();
    return true;
  }

  /* ---------- 匯出精美電子回憶錄（支援手機直接存 Google Drive） ---------- */
  async exportMemoir({ format = 'html', yearFilter = 'all', ownerName = '我' } = {}) {
    if (!this.isUnlocked()) throw new Error('請先解鎖樹洞再匯出');
    const entries = Object.entries(this.decryptedCache)
      .filter(([k]) => yearFilter === 'all' || k.startsWith(`${yearFilter}-`))
      .sort(([a], [b]) => b.localeCompare(a));

    const scopeLabel = yearFilter === 'all' ? '全部時光' : `${yearFilter} 年`;
    const dateStamp = new Date().toISOString().slice(0, 10);

    let content = '';
    let mime = 'text/html;charset=utf-8';
    let filename = `CoinTime-${scopeLabel}心情回憶錄-${dateStamp}.html`;

    if (format === 'txt') {
      mime = 'text/plain;charset=utf-8';
      filename = `CoinTime-${scopeLabel}心情回憶錄-${dateStamp}.txt`;
      const lines = [
        `=== ${ownerName} 的金幣時間心情回憶錄（${scopeLabel}）===`,
        `匯出日期：${dateStamp}｜共 ${entries.length} 篇`,
        ''
      ];
      entries.forEach(([dateKey, item]) => {
        const m = getMoodMeta(item.mood);
        lines.push(`【${dateKey}】${m.icon} ${m.label}（學習 ${item.studyCoins || 0} 枚 / 玩樂 ${item.playCoins || 0} 枚）`);
        lines.push(item.text || '（只記錄了當下的心情）');
        lines.push('----------------------------------------');
      });
      content = lines.join('\n');
    } else {
      const escHtml = (s) =>
        String(s || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\n/g, '<br/>');

      const cards = entries
        .map(([dateKey, item]) => {
          const m = getMoodMeta(item.mood);
          return `
            <article class="entry">
              <div class="meta">
                <span class="date">${dateKey}</span>
                <span class="mood" style="border-color:${m.color};color:${m.color}">${m.icon} ${m.label}</span>
                <span class="coins">🟡 ${item.studyCoins || 0} 枚 ・ 🔵 ${item.playCoins || 0} 枚</span>
              </div>
              <p class="text">${item.text ? escHtml(item.text) : '<span class="empty">（這天只留下一顆心情印記）</span>'}</p>
            </article>
          `;
        })
        .join('');

      content = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escHtml(ownerName)} 的心情回憶錄（${scopeLabel}）</title>
<style>
  body { margin:0; padding:24px 16px; background:#F6F3EC; color:#2D2A26; font-family:-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif; line-height:1.7; }
  .wrap { max-width:680px; margin:0 auto; }
  h1 { margin:0 0 6px; font-size:24px; }
  .sub { color:#70695F; font-size:14px; margin-bottom:24px; }
  .entry { background:#FCFBF7; border:1px solid #E2D9C9; border-radius:18px; padding:16px 18px; margin-bottom:14px; }
  .meta { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:8px; font-size:13px; }
  .date { font-weight:700; }
  .mood { padding:2px 9px; border-radius:999px; border:1px solid; font-weight:700; }
  .coins { color:#70695F; margin-left:auto; }
  .text { margin:0; font-size:15px; }
  .empty { color:#9A9185; font-style:italic; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>🔒 ${escHtml(ownerName)} 的心情回憶錄</h1>
    <div class="sub">範圍：${scopeLabel}｜共 ${entries.length} 篇｜匯出於 ${dateStamp}（由 CoinTime 加密樹洞匯出，可永久保存於手機檔案、iCloud 或雲端硬碟）</div>
    ${cards || '<p>目前尚無日記內容。</p>'}
  </div>
</body>
</html>`;
    }

    const blob = new Blob([content], { type: mime });
    // 手機優先呼叫原生分享（僅傳 files，避免 iOS Safari 把 text 誤存成第二個 .txt 檔）
    if (navigator.canShare && navigator.share) {
      try {
        const file = new File([blob], filename, { type: mime });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file]
          });
          return { shared: true, filename, count: entries.length };
        }
      } catch (err) {
        if (err?.name === 'AbortError') return { cancelled: true };
      }
    }

    // 電腦或不支援原生分享時直接下載檔案
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return { downloaded: true, filename, count: entries.length };
  }

  /**
   * 匯出救援碼純文字檔（手機透過系統分享可存至 iCloud 檔案、Google 雲端硬碟或備忘錄）
   */
  async exportRecoveryCodeFile(recoveryCode, hint) {
    const content = [
      '=== 金幣時間 CoinTime 心情樹洞・專屬救援碼 ===',
      '',
      `你的救援碼：${recoveryCode}`,
      `你的密碼提示：${hint || '（未填寫）'}`,
      '',
      '【重要提醒】',
      '1. 請將這份檔案存到你自己的安全位置（如 iCloud 檔案、Google 雲端硬碟、上鎖備忘錄或電腦資料夾）。',
      '2. 若未來忘記樹洞密碼，輸入這組救援碼即可無損救回所有歷史心情日記並重設新密碼！',
      '3. 沒有這組救援碼也沒有密碼時，連開發者與家長都無法解密你的舊日記喔。'
    ].join('\n');

    const filename = `CoinTime-心情樹洞救援碼.txt`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    if (navigator.canShare && navigator.share) {
      try {
        const file = new File([blob], filename, { type: 'text/plain;charset=utf-8' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file]
          });
          return true;
        }
      } catch (err) {
        if (err?.name === 'AbortError') return false;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }
}

export const moodVault = new MoodVaultController();
