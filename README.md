# 陳立倫 Alan Chen｜Signal Crest 03 沉浸式數位地景

三個分頁共用一份靜態 HTML。Node.js 在建置時讀取 `content.zh-TW.json`，產生頁面、圖示與分享標籤。瀏覽器負責網址切換、工作經歷展開、名片、QR Code、決策視窗與 3D 場景。圖片、字型、圖示和執行時模組全部放在本機，靜態主機即可提供服務。

## 導覽和動態

- 首頁的滑鼠與觸控位置會改變 WebGL 2 點陣山谷的視角與高度。向下捲動時，鏡頭沿作品路徑前進，亮點跟著進度移動。可按圓形箭頭直接閱讀自介。
- 首頁地景的四個節點和底部連結都能開啟作品。OnMind 的訊號連起人物卡和客戶偏好，TalkMate 的訊號連起手機與視訊對話。Tabletop TW 的骰子、棋子與棋盤，以及 AI-Bag 的書頁由 Three.js 繪製。移入作品可改變視角，點一下短暫加速。作品進入視窗時才會載入 Three.js。
- 技術版圖用 Canvas 2D 投影立體球面。橫向拖曳或按分類切換，也支援方向鍵、Home、End 和上／下一項按鈕。直向手勢保留捲動。
- 選單與頁尾可以暫停動畫。依系統的減少動態偏好設定初始狀態。沒有 WebGL 2 時使用靜態地景和專案插畫，保留所有連結與說明。名片與案例採用原生 dialog，支援 Esc 與焦點返回。
- 首頁段落使用 `#about`、`#strengths`、`#work/onmind`、`#work/tabletop`、`#work/ai-bag`、`#work/talkmate`。職涯分類使用 `#career/work`、`#career/projects`、`#career/education`、`#career/awards`。原有職涯網址繼續有效。

## 本機預覽

使用 Node.js 22 以上版本。首次取得原始碼時，在本目錄執行以下指令。

```sh
npm ci --ignore-scripts
npm start
```

開啟[本機首頁](http://127.0.0.1:4173/)。伺服器只監聽本機，按 Ctrl+C 可停止。已有相依套件時可直接執行 `npm start`。若已啟動伺服器，更新資料後執行 `npm run build` 並重新整理瀏覽器即可。

## 更新內容

- `person`、`meta`、`nav`、`ui` 管理聯絡方式、分享文案、導覽與介面文字。名片和頁尾的電話顯示圖示及 Phone 文字，`tel:` 連結仍包含公開可讀的號碼。
- `home`、`featured` 管理自介、指標、核心能力、成就卡、決策視窗與名片亮點。`featured` 的順序決定作品編號。
- `career.jobs`、`career.projects` 管理工作及專案。請保留既有的 `id`，以維持外部連結。新增項目時，使用唯一的英數短名與連字號。
- `skills.groups` 的每列依序是技術名稱、證據類型和實作場景。類型可填 `live`、`project`、`course`，不標示時用 `null`。

網址使用 `#home`、`#career`、`#skills`。每段工作和每個專案都可直接開啟，例如[三貝德](http://127.0.0.1:4173/#career/sanbyte)、[Tasker](http://127.0.0.1:4173/#career/tasker)、[OnMind](http://127.0.0.1:4173/#career/onmind)、[Tabletop TW](http://127.0.0.1:4173/#career/tabletop) 和 [TalkMate](http://127.0.0.1:4173/#career/talkmate)。

## 補上專案截圖

將經過確認的圖片放到 `assets/`，把對應的 `media: null` 改成包含 `file`、`width`、`height`、`alt` 的物件。填入圖片檔名、實際像素寬高及描述畫面的替代文字。支援 WebP、PNG、JPG，檔名使用英數、底線或連字號。尚無圖片時保留 `null`。

畫面只能使用虛構人物，請先排除真實聯絡資訊與第三方心得原文。Tabletop TW 須保留 `credit` 的前端製作註記。

## 建置與驗證

```sh
npm run build
npm test
```

測試檢查標題、文字、分頁、技能實例、專案連結、彈窗目標、靜態素材、聯絡方式與分享圖片網址。原站資料由 `src/render.mjs`、`pages.mjs`、`details.mjs`、`career.mjs` 及 `skills.mjs` 產生頁面。`site.js` 處理路由與動畫生命週期，`terrain.js` 和 `sculptures.js` 各自負責地景和作品。網站成品只需 `dist/`。

### 瀏覽器驗收

保持本機伺服器執行中，在另一個終端機進入專案目錄。Chrome 驗收使用已安裝的 Google Chrome。若需要另外檢查 WebKit 與 Firefox，可先在測試環境以 `npx playwright install webkit firefox` 取得對應版本。

```sh
npm run check:browser -- chrome webkit firefox
npm run check:touch
npm run check:a11y
npm run capture -- ./previews
```

單跑 Chrome 可用 `npm run check:browser`。驗收只連線至本機，觸控測試使用模擬剪貼簿，無須更動系統剪貼簿。截圖寫到指定目錄，若保留先前結果，請指定新目錄。實體裝置、讀屏軟體及外部連結目的地須另外驗證。

[Pages 工作流程](.github/workflows/pages.yml)在推送至 main 或手動觸發時建置及測試。發布來源選用 GitHub Actions 後，工作流程以 Pages 提供的 `base_url` 設定 `SITE_URL`，產生含完整子路徑的 `og:url` 與 `og:image`。其他資源都採相對路徑。若另行建置，請將 `SITE_URL` 設為實際網站根網址。

名片會使用目前頁面的網站根網址，去除分頁、專案路徑及查詢參數。本機 QR Code 指向本機，上線後才適合分享給其他裝置。
