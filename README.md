# 茄苳島

彰化大村茄苳社區的互動式解謎地圖。從活動中心出發，走訪七個景點、閱讀地方故事並解開線索，再上傳一張該景點的照片，每個景點可找回一片迎賓圖拼片。在「我的旅遊拼圖」拼好七片即可完成迎賓圖。集滿 10 個電土可搭火箭飛往竹筒炮島，每次點火會使用 10 個電土。散步拾取的電土和劍門摘橘子仍可獨立遊玩。

[開啟茄苳島官網](https://hannahyen9211088.github.io/jiadong-island/)

提供的手繪插圖用在景點故事卡、橘園小遊戲與竹筒炮島，地圖及介面也採用同一套色彩。

再發商店理貨小遊戲開場有 20 層放滿的展示貨架，共 60 件商品，兩組整理區各有 3 個空格。商品插圖位於 `img/shop/`。

## 本機預覽

在儲存庫根目錄執行 `python3 -m http.server 8000`，再用瀏覽器開啟 `http://localhost:8000`。網站使用 HTML、CSS 和原生 JavaScript，無需安裝套件。

- `index.html` 包含頁面結構。
- `style.css` 包含地圖介面、角色編輯器與響應式樣式。
- `island.js` 包含地圖繪製、角色、行走邏輯與景點資料。
- `orchard.js` 包含劍門摘橘子競賽、排行榜、電土與竹筒砲。
- `puzzle.js` 包含七條景點線索、我的旅遊拼圖、拼圖與慶典解鎖。
- `landmarks.js` 包含七個景點的地址與故事。
- `checkin.js` 包含景點照片打卡與打卡相簿。
- `collage.js` 包含拼貼作品的排版、作品牆、列印與下載。

- `img/carbide.png` 是電土的圖，`img/cannon-island.jpg` 是竹筒炮島的插圖。

預設開啟聲音。若瀏覽器要求先互動，點一下畫面或按鍵後就會播放。右下角的喇叭可同時開關背景音樂、竹筒炮音效、摘橘子的「啪」聲，以及理貨裝籃的恭喜音效。竹筒炮島會顯示這個瀏覽器的累計點火次數。

## 景點照片打卡

- 每個景點的拼圖片要完成兩步：答對景點線索，並上傳一張這個景點的照片。
- 不檢查手機定位，也不限制拍攝時間。照片可以當場拍，也可以之後從相簿選；旅程最後可在「我的旅遊拼圖」的「景點照片相簿」按 📷 一次補齊。線索已答對的景點，補上照片後就會收下拼圖片。
- 照片會縮到最長邊 1280 像素並轉成 JPEG，同時去除原始照片的 EXIF 資訊。
- 每位玩家都要登入或註冊才能上島，照片一律綁定帳號。照片上傳到 Supabase Storage 的私人 bucket `jiadong-checkins`，由資料庫函式 `submit_jiadong_photo` 確認照片確實上傳後才記錄。網路暫時中斷時，照片先暫存在這台裝置，恢復連線後自動上傳。
- 打卡成功後，Edge Function `jiadong-checkin-notion` 會把照片、遊戲暱稱、景點與打卡時間寫進 Notion 資料庫「茄苳島打卡照片」，方便活動結束後彙整。同一位玩家在同一景點重傳會更新同一筆；寫入失敗的，下次登入時自動補送。打卡畫面會告知玩家照片會提供給活動彙整。
- v0.7.0 以前的定位打卡（`submit_jiadong_checkin` 與 `jiadong_private.checkin_spots` 景點座標）仍留在資料庫，只給尚未更新的舊頁面使用。

### 開啟雲端照片儲存（專案管理者做一次）

照片上傳需要 `supabase/checkins.sql` 建立的儲存空間和資料表。repo 裡有一個 GitHub Actions 可以直接套用：

1. 到 [Supabase 權杖頁](https://supabase.com/dashboard/account/tokens) 按「Generate new token」，名稱可填 `jiadong-github`，複製產生的權杖。要用能管理茄苳島 Supabase 專案的帳號登入。
2. 到這個 repo 的 **Settings → Secrets and variables → Actions → New repository secret**，Name 填 `SUPABASE_ACCESS_TOKEN`，Secret 貼上權杖。
3. 到 **Actions → 套用 Supabase 打卡設定 → Run workflow**。跑完出現綠色勾勾和「打卡設定已套用」就完成了。

之後修改 `supabase/checkins.sql` 時，再跑一次同一個 workflow 即可，重複執行不會出錯。

不想設定權杖的話，也可以打開 Supabase 專案的 **SQL Editor**，把 `supabase/checkins.sql` 全部貼上後按 Run，最後一列五個欄位都是 `true` 就完成了。

### 同步到 Notion（Notion 資料庫擁有者做一次）

1. 到 [Notion 整合頁](https://www.notion.so/profile/integrations) 建立一個 Internal integration（名稱可填 `茄苳島打卡同步`），複製「Internal Integration Secret」。
2. 打開 Notion 的「茄苳島打卡照片」資料庫，右上角 **⋯ → Connections**，加入剛建立的整合。
3. 到 Supabase 專案的 **Edge Functions → Secrets**，新增 `NOTION_TOKEN`，值貼上第 1 步的密鑰。

函式原始碼在 `supabase/functions/jiadong-checkin-notion/`，部署時關閉「Verify JWT」（函式自己驗證玩家身分）。要換資料庫時，另設 Secret `NOTION_DATABASE_ID`。

## 拼貼作品

- 在「我的旅遊拼圖」按「🖼️ 拼貼作品」進入。版型是 `img/collage-template.webp`（1122×1402），左邊有四格相框。
- 「我的作品」：先點一格相框（或按 1–4），再從「我的景點照片」選一張放進去。拖曳照片調整位置，滑桿或滑鼠滾輪放大縮小；鍵盤可用方向鍵移動、加減號縮放。排版會暫存在這台裝置，關掉再開會接著編。
- 「儲存作品」把成品存成 JPEG，一人一件，重新儲存會取代舊作品並刪掉舊圖。按「列印」或「下載圖片」時，排版有改過也會自動儲存。勾選「分享到『大家的作品』」，其他登入的玩家才看得到；沒勾的只有本人看得到。不管有沒有分享，作品都會備份到 Notion。
- 「大家的作品」列出分享中的作品，點一下看大圖，也能直接列印。
- 「🖨️ 列印」先開「列印設定」：選紙張（A4、A5、A6、明信片、4×6、5×7 相片、Letter 或自訂寬高）、直式或橫式、白邊（無、5、10、15 mm，預設 5 mm），右邊即時預覽。作品維持原比例置中，多出來的地方補白。按「列印」會另開一頁只放作品，圖片載入完成才叫出瀏覽器的列印視窗，電腦接了印表機就能直接印，也可以存成 PDF；列印視窗的紙張要選同一種、縮放選「預設」或 100%。瀏覽器擋彈出視窗時，可改按「下載這個尺寸」存成圖片再印。「下載圖片」存一份原尺寸 JPEG。
- 儲存後，Edge Function `jiadong-collage-notion` 把作品圖、作者、用到的景點、是否分享與更新時間備份到 Notion 資料庫「茄苳島拼貼作品」，一人一頁，重新儲存會更新同一頁；寫入失敗的，下次登入時自動補送。
- 資料表 `jiadong_collages` 與函式 `save_jiadong_collage`、`list_jiadong_collages` 在 `supabase/checkins.sql` 的 v0.8.0 段。作品圖和打卡照片放在同一個私人 bucket 的「玩家 ID/collage-時間.jpg」。
- 函式原始碼在 `supabase/functions/jiadong-collage-notion/`，和打卡同步共用 Secret `NOTION_TOKEN`，部署時一樣關閉「Verify JWT」。Notion 資料庫要連到同一個整合「茄苳島打卡同步」；要換資料庫時，另設 Secret `NOTION_COLLAGE_DATABASE_ID`。

## 線上多人

- 帳號使用姓名與自訂密碼，不需要 Google 或電子郵件。登入姓名不會顯示在地圖或排行榜。相同姓名只對應一個帳號，沒有電子郵件自助重設密碼。
- 登入後可保存遊戲暱稱與角色造型，從右上角開啟「我的遊戲身分證」。線上旅人的位置與造型透過 Presence 同步。
- 摘橘子排行榜保留每位玩家的最高分，理貨排行榜保留清空貨架的最快時間。
- 排行榜的紀錄由登入帳號提交，遊戲分數在瀏覽器計算。線上更新缺少即時通知時，遊戲視窗約每五秒查詢一次。
- Supabase 定義位於 `supabase/multiplayer.sql` 與 `supabase/functions/jiadong-register/`。瀏覽器設定只使用 publishable key 及公開的 legacy anon key；服務金鑰留在 Edge Function 環境。

## 協作

歡迎在 Issues 提出景點資料修訂或功能建議。要修改程式，可以 Fork 此儲存庫、建立分支，再向 `main` 送出 Pull Request。修改景點時請附上來源，修改互動時請描述測試方式。

GitHub 是原始碼與版本的來源。GitHub Pages 從 `main` 分支的根目錄發布，合併程式碼後會自動部署。

## 版本

GitHub 的歷史快照保存在 `versions/` 分支。

- `v0.1.0` 初版，包含捏角色、登島與七個景點。
- `v0.1.1` 景點資料查核與修訂。
- `v0.2.0` 等角島嶼改版，加入拖曳旋轉、縮放與地標互動。
- `v0.3.0` 群島版，活動中心主島以四座木橋和兩條滑索串聯六座景點島。
- `v0.3.1` 介面改版，參考豆苗島的風格：滿版地圖、圓角紙卡資訊列、下方景點卡片、對話框式景點介紹，手機版重新排版。
- `v0.3.2` 專案移到 GitHub Pages，將 HTML、CSS 和 JavaScript 拆成獨立檔案。
- `v0.4.0` 劍門摘橘子競賽：抵達劍門開始 30 秒摘橘子（橘子 +1、金橘子 +3、青橘子 −1），附排行榜（記在目前的瀏覽器），每玩完一次得 1 個電土；散步時島上會隨機出現電土可撿；集滿 10 個電土可以放竹筒砲。
- `v0.5.0` 現場拍照打卡：答對線索並在景點現場定位、拍照後，才能拿到該景點的拼圖片；加入打卡相簿與 Supabase 私人照片儲存。
- `v0.6.0` 一定要登入才能上島（取消遊客模式）；打卡照片自動寫進 Notion「茄苳島打卡照片」資料庫，打卡前告知照片用途。
- `v0.7.0` 取消 GPS 定位：上傳該景點的照片就算完成照片任務，可以當場拍或之後從相簿選，也能在「我的旅遊拼圖」一次補齊。
- `v0.8.0` 拼貼作品：把自己的景點照片排進四格版型，可儲存、分享到「大家的作品」、直接列印或下載；作品同時備份到 Notion「茄苳島拼貼作品」。
- `v0.8.1` 列印改成另開列印頁，修正印出空白、圖片消失的問題；可選紙張尺寸、方向與白邊；沒勾分享的作品也會備份到 Notion，列印或下載時自動儲存。
