# 茄苳島

彰化大村茄苳社區的互動式散步地圖。捏好角色後，從活動中心主島搭滑索或走木橋到六座景點島。

[開啟茄苳島官網](https://jiadong-island.iridescenthinny5.chatgpt.site/)

## 本機預覽

在儲存庫根目錄執行 `python3 -m http.server 8000 --directory dist`，再用瀏覽器開啟 `http://localhost:8000`。網站使用 HTML、CSS 和原生 JavaScript，無需安裝套件。

- `dist/index.html` 包含頁面結構與樣式。
- `dist/island.js` 包含地圖繪製、角色、行走邏輯與景點資料。

## 協作

歡迎在 Issues 提出景點資料修訂或功能建議。要修改程式，可以 Fork 此儲存庫、建立分支，再向 `main` 送出 Pull Request。修改景點時請附上來源，修改互動時請描述測試方式。

GitHub 保存原始碼及版本。官網由 Sites 部署，GitHub 合併後需另外發布官網。

## 版本

GitHub 的歷史快照保存在 `versions/` 分支。離線 Git 備份使用同名版本標籤。

- `v0.1.0` 初版，包含捏角色、登島與七個景點。
- `v0.1.1` 景點資料查核與修訂。
- `v0.2.0` 等角島嶼改版，加入拖曳旋轉、縮放與地標互動。
- `v0.3.0` 群島版，活動中心主島以四座木橋和兩條滑索串聯六座景點島。
