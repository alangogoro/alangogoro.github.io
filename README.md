# 陳立倫 Alan Chen｜個人網站

三個分頁共用一份靜態 HTML。Node.js 在建置時讀取 `content.zh-TW.json`，產生頁面、圖示與分享標籤。瀏覽器負責網址切換、工作經歷展開、名片、QR Code 和決策視窗，發布後無須執行 Node.js。

## 本機預覽

使用 Node.js 22 以上版本。首次取得原始碼時，在本目錄執行以下指令。

```sh
npm ci --ignore-scripts
npm start
```

開啟[本機首頁](http://127.0.0.1:4173/)。伺服器只監聽本機，按 Ctrl+C 可停止。若已啟動伺服器，更新資料後執行 `npm run build` 並重新整理瀏覽器即可。

## 更新內容

- `person`、`meta`、`nav`、`ui` 管理聯絡方式、分享文案、導覽與介面文字。
- `home`、`featured` 管理自介、指標、核心能力、成就卡、決策視窗與名片亮點。
- `career.jobs`、`career.projects` 管理工作及專案。請保留既有的 `id`，以維持外部連結。新增項目時，使用唯一的英數短名與連字號。
- `skills.groups` 的每列依序是技術名稱、證據類型和實作場景。類型可填 `live`、`project`、`course`，不標示時用 `null`。

網址使用 `#home`、`#career`、`#skills`。每段工作和每個專案都可直接開啟，例如[三貝德](http://127.0.0.1:4173/#career/sanbyte)、[Tasker](http://127.0.0.1:4173/#career/tasker)、[心上 OnMind](http://127.0.0.1:4173/#career/onmind) 和[遊任有娛](http://127.0.0.1:4173/#career/tabletop)。

## 補上專案截圖

將經過確認的圖片放到 `assets/`，把對應的 `media: null` 改成包含 `file`、`width`、`height`、`alt` 的物件。填入圖片檔名、實際像素寬高及描述畫面的替代文字。支援 WebP、PNG、JPG，檔名使用英數、底線或連字號。尚無圖片時保留 `null`。

畫面只能使用虛構人物，請先排除真實聯絡資訊與第三方心得原文。遊任有娛須保留 `credit` 的前端製作註記。

## 建置與驗證

```sh
npm run build
npm test
```

測試檢查標題、缺漏文字、分頁、專案連結、彈窗目標、資源、聯絡方式與分享圖片網址。字型、圖示與 QR Code 程式庫均隨網站提供，只需發布 `dist/`。

[Pages 工作流程](.github/workflows/pages.yml)在推送至 main 或手動觸發時建置及測試。發布來源選用 GitHub Actions 後，工作流程以 Pages 提供的 `base_url` 設定 `SITE_URL`，產生含完整子路徑的 `og:url` 與 `og:image`。其他資源都採相對路徑。若另行建置，請將 `SITE_URL` 設為實際網站根網址。

名片會使用目前頁面的網站根網址，去除分頁、專案路徑及查詢參數。本機 QR Code 指向本機，上線後才適合分享給其他裝置。
