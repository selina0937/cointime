# 🚀 金幣時間（CoinTime）免費放上網路 ＋ Google 帳號同步設定指南

這套網頁採用**純靜態現代網頁（零編譯、PWA 支援手機加入主畫面）**，搭配 **Firebase 免費額度**（三位孩子一輩子都用不完免費額度），照以下 3 大步驟即可讓三個小孩用自己的 Google 帳號在手機、平板、電腦即時同步！

---

## 第一步：建立免費的 Firebase 雲端專案（開啟 Google 登入與資料隔離）

1. 前往 [Firebase Console](https://console.firebase.google.com/)，用你的 Google 帳號登入並點選 **「新增專案」**（專案名稱可填 `cointime-study`；Google Analytics 可關閉以節省時間）。
2. **開啟 Google 一鍵登入**：
   * 左側選單點 **「建構 → Authentication（驗證）」** → 點「開始使用」。
   * 在「Sign-in method（登入方式）」中選擇 **Google** → 開啟「啟用」→ 選取支援電子郵件 → 點「儲存」。
3. **開啟雲端資料庫（Firestore）**：
   * 左側選單點 **「建構 → Firestore Database」** → 點「建立資料庫」。
   * 位置選 `asia-east1 (台灣)`，安全性規則先選 **「以正式版模式啟動」** → 點「建立」。
   * 建立完成後，點上方 **「規則（Rules）」** 分頁，把內容改成下方這段規則後點「發布」（確保**每個孩子只能讀寫自己的資料，彼此與外人完全看不到**）：

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

4. **取得網頁設定檔（`firebaseConfig`）**：
   * 左上角點齒輪 **「專案設定」** → 往下捲到「您的應用程式」→ 點擊 **`</>`（網頁圖示）** 註冊一個網頁應用程式（暱稱填 `cointime-web`）。
   * 複製畫面上顯示的 `firebaseConfig` 六個欄位，貼到本專案的 `js/config.js` 裡並儲存！

---

## 第二步：免費放上網路（二選一，都免信用卡）

### 方式 A：GitHub Pages（最單純、完全免費）
1. 在 [GitHub](https://github.com/) 建立一個新的公開或免費 Repository（例如 `cointime`）。
2. 把整個 `d:\study\studyPlan` 資料夾裡的檔案上傳（或 `git push`）到這個 Repository。
3. 到 Repository 的 **Settings → Pages** → Source 選擇 `Deploy from a branch`，Branch 選 `main` / `/ (root)` → 按 Save。
4. 等 1 分鐘就會拿到專屬 HTTPS 網址（例如 `https://你的帳號.github.io/cointime/`）。

### 方式 B：Cloudflare Pages / Vercel（拖曳上傳更快速）
1. 登入 [Cloudflare Pages](https://pages.cloudflare.com/) 或 [Vercel](https://vercel.com/)。
2. 選擇 **直接上傳資料夾（Direct Upload）** 或連結你的 GitHub Repository，零設定即刻部署並取得 HTTPS 網址。

---

## 第三步：把網址加入 Firebase 授權網域（關鍵一步！）

為了安全，Google 登入只允許在授權網域上執行：
1. 回到 Firebase Console → **Authentication → Settings（設定）→ Authorized domains（已授權的網域）**。
2. 點「新增網域」，填入你剛剛拿到的網址網域（例如 `你的帳號.github.io` 或 `cointime.pages.dev`）。
3. 完成！現在把網址傳給三個孩子：
   * **iPhone (Safari)**：點下方「分享」→「加入主畫面」，就會像真正的 App 一樣出現在桌面！
   * **Android (Chrome)**：點右上角選單 →「安裝應用程式／加到主畫面」。
   * **電腦／平板**：直接打開同一個網址，用自己的 Google 帳號登入，所有金幣紀錄即時同步！
