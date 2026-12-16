# Echo Heist · 迴聲劫案：香港行動

**[立即遊玩](https://echo-heist-loop-vault.kevinqjchen.chatgpt.site/)　·　[下載離線版（ZIP）](https://github.com/KevinQianjin/Echo_Heist/raw/refs/heads/main/downloads/Echo-Heist-Offline.zip)　·　[觀看 60 秒預告片](https://echo-heist-loop-vault.kevinqjchen.chatgpt.site/media/nailong-30948115.mp4)　·　[本機啟動](#本機啟動)　·　[授權與致謝](#授權與致謝)**

一個人要怎樣同時操作吊車、接通門鎖，還能走進金庫拿走時間核心？

在第一個 60 秒，你負責吊車。按下 **R** 倒帶，剛才的你會沿原路走回去，替你留守。再錄下一段開鎖的動作，第三輪就有兩個過去的自己陪你闖關。

*A single-player 3D puzzle game set in Hong Kong. Record your moves, rewind time and pull off a heist with two past versions of yourself.*

[![《迴聲劫案 · 奶龍香港大作戰》預告片劇照，點擊播放 1080p 影片](docs/trailer.png)](https://echo-heist-loop-vault.kevinqjchen.chatgpt.site/media/nailong-30948115.mp4)

**遊戲設計與開發**　[CHEN Qianjin (@KevinQianjin)](https://github.com/KevinQianjin)<br>
**平台**　桌面及手機瀏覽器 · 繁體中文 · JavaScript / Three.js

## 離線遊玩

1. [下載 Echo-Heist-Offline.zip](https://github.com/KevinQianjin/Echo_Heist/raw/refs/heads/main/downloads/Echo-Heist-Offline.zip) 並解壓縮。
2. 用 Chrome 或 Edge 開啟 `Echo-Heist-Offline.html`。無須安裝開發工具或啟動伺服器。
3. 首次開啟可跟奶龍練習，或選「跳過，直接選關」。在香港地圖上選擇關卡，按「開始行動」。

第 00 關粵語教學、七個正式關卡、角色選擇、音樂、PolyU 問答與獎章均可離線使用。建議固定檔案位置並使用同一個瀏覽器保存進度。跨裝置排行榜、機器人示範驗證和預告片請使用[網頁版](https://echo-heist-loop-vault.kevinqjchen.chatgpt.site/)。

## 1.1 新增 · 00 特工學院

![夕陽下的維港天台，奶龍向新特工揮手](docs/academy.jpg)

[直接進入特工學院](https://echo-heist-loop-vault.kevinqjchen.chatgpt.site/?training=1)，或在香港地圖按 **00 新手訓練**，隨時回到維港天台。奶龍會以粵語和字幕帶你練習，約 90 秒，不限時、不扣血。七個正式關卡一直可以自由選擇。

| 訓練 | 過關方法 |
| --- | --- |
| 維港集合 | 看五秒開場，或按空白鍵略過 |
| 移動與視角 | 走進光圈、望向奶龍，試試奔跑和環顧 |
| 瞄準與發球 | 把氣球移到畫面中央。準星變紅後按左鍵或 `F`，擊破三個氣球 |
| 閃避與反彈 | 跳起或翻滾避開來球，再用 `X` 把下一球彈回去 |
| 時間倒帶 | 站在 A 按 `R`，自己改走 B，等分身沿原路回到 A |
| 核心考核 | 擊退守衛，這次讓分身守 B，自己站上 A，再穿門取走核心 |

教學內按 `C` 可看向目標，按 `Q` 切換環顧。觸控裝置用左側搖桿和右側按鈕，將搖桿推到底即可奔跑。正式行動失敗後，如畫面提供針對性練習，可完成該項練習後重試原來的一輪。

完成全套教學可獲「新晉特工」，三發擊破三個氣球可獲「神準射手」，首次與分身開門可獲「時間旅人」。這三枚獎章保存在本機，不計入正式排名。

## 第一次行動

從地圖選擇任一關，挑選港口特工、奶龍或薄荷翼龍。可在 5 秒倒數時先按住移動鍵，倒數結束就會起步。第一次玩，建議從彩虹邨出發。

1. **留下操作員。** 到 A 吊車台擊退守衛，站在台上按 `R`。分身會重演路線，並停在錄影結束的位置。
2. **留下開鎖員。** 登上貨櫃，等第一個分身把你送到三樓。在 B 接通門鎖，再按一次 `R`。
3. **取走核心。** 讓兩個分身各守一座機關。避開巡邏機的視線，走進金庫。

每輪最多保留兩個分身。越到後面，有時讓分身**準時離開**機關，和讓它準時抵達一樣重要。

## 七個香港場景

| 彩虹邨 · 晨光球場 | 旺角 · 霓虹夜市 | 維多利亞港 · 海濱終局 |
| --- | --- | --- |
| ![彩虹邨關卡圖](dist/assets/station-1.webp) | ![旺角關卡圖](dist/assets/station-3.webp) | ![維多利亞港關卡圖](dist/assets/station-7.webp) |

| 關卡 | 地點 | 合作目標 |
| --- | --- | --- |
| 01 | 彩虹邨 | 操作吊車、接通門鎖，取走時間核心 |
| 02 | 銅鑼灣 | 同時轉動兩座手輪，讓東岸的鑰匙艙解鎖 |
| 03 | 旺角 | 讓兩個分身踩住踏板，抓準雷射熄滅的空檔 |
| 04 | 港鐵金鐘站 | 保持載波在線，在限時內完成訊號交接 |
| 05 | 中環 | 錯開兩道氣閘的供壓時間，在安全範圍內鎖壓 |
| 06 | 葵青碼頭 | 跟分身分兩拍換位，送出星圖座標 |
| 07 | 維多利亞港 | 護送核心穿過貨櫃區，聯手挑戰泡泡王 |

- **PolyU 模式**在闖關中加入 24 道原創物理、數學練習題。也可以匯入自己的題目，個人題庫只留在瀏覽器內。
- **獎章與排名**記錄每關表現。網頁版登入後可以提交成績，普通模式與 PolyU 模式分榜計算。
- **機器人示範**可按關卡觀看。網頁版需要輸入每小時更新的示範密碼，只有站主登入後可以查看。

## 闖關操作

| 動作 | 鍵盤及滑鼠 |
| --- | --- |
| 移動、奔跑 | `W A S D` 或方向鍵，教學與第 7 關可按住 `Shift` 奔跑 |
| 轉身、環顧 | 移動滑鼠轉身，按住右鍵環顧時身體朝向保持不變 |
| 鍵盤調整鏡頭 | 背後及第一人稱可用 `J` / `L` 左右轉、`I` / `K` 調高低 |
| 切換視角 | `V`，可切換至第一人稱 |
| 操作機關 | `E` 或按住 `Alt` 釋放游標後點選 |
| 倒帶 | 探索時按 `R` 錄下分身。戰鬥封鎖期間按 `R` 會重試本輪，保留已有分身 |
| 發射泡泡 | 背後及第一人稱使用中央準星，變紅後按左鍵或 `F`。三球連發後冷卻 1.5 秒 |
| 戰鬥閃避 | 空白鍵跳躍、`Z` 翻滾、`X` 反彈 |
| 暫停、指南、聲音 | `Esc`、`H`、`M` |

手機上用左側搖桿移動，右側滑動轉身、輕點發球。點選場景標記即可前往機關。

## 本機啟動

建議使用 **Node.js 24**（含 npm 及 `node:sqlite`）和 **Python 3.12**。確認終端機能執行 `python3`。遊戲、字型、配樂及預告片已隨倉庫附上，啟動和測試無須安裝 npm 套件。

```sh
git clone https://github.com/KevinQianjin/Echo_Heist.git
cd Echo_Heist
npm run dev
```

第一次啟動會用遊戲模擬器訓練七關示範，之後沿用本機的 `models/pilot.json`。看到伺服器網址後，開啟 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)。要換連接埠可執行 `npm run dev -- --port 8080`。

本機預覽會將遊戲進度存於瀏覽器，伺服器使用記憶體內的 SQLite。重啟後本機資料庫會清空。本機沒有線上登入身分，不能提交跨裝置排名或讀取站主密碼。

### 開發與測試

| 指令 | 用途 |
| --- | --- |
| `npm test` | 建置後測試教學、移動、視角、關卡、機器人、排行榜、示範權限與影片串流 |
| `npm run train:bot` | 重新訓練守衛與示範機器人，驗證通關及答題結果 |
| `npm run build` | 將遊戲與 API 打包到 `dist/server/index.js` |
| `python3 tools/bundle_offline.py build/Echo-Heist.html` | 製作可直接開啟的單檔遊戲，預告片另存於 `media/` |
| `npm ci` 後執行 `npm run db:generate` | 修改資料表定義後，用 Drizzle 產生遷移檔 |

前端原始碼放在 [dist/](dist/)，只有其中的 `server/` 是建置產物。從 [simulation.js](dist/simulation.js) 可追蹤迴圈和錄影，從 [pilot.js](dist/pilot.js) 可查看示範機器人如何操作。伺服器會用同一套模擬規則驗證排行榜成績。

### 自行部署

完整網頁版使用 [Worker](worker/)、D1 資料庫和物件儲存。部署前請先閱讀[素材使用條款](THIRD_PARTY_NOTICES.md)。

- 將 [drizzle/](drizzle/) 的 SQL 檔依序套用至 `DB`，將 [預告片](media/nailong-30948115.mp4) 以相同路徑放入 `MEDIA` 儲存桶。
- 只在伺服器設定 `ECHO_DEMO_KEY` 和 `ECHO_DEMO_OWNER_EMAIL`，分別用於生成每小時的密碼和首次綁定站主。
- 排行榜和站主頁依賴受信任的登入服務。由驗證身分的閘道清除外部傳入的 `oai-authenticated-user-id`、`oai-authenticated-user-email`，再填入已驗證的身分。請避免讓用戶端繞過閘道直接存取 Worker。

## 授權與致謝

© 2026 CHEN Qianjin。原創程式碼及文件採用 [MIT License](LICENSE)。

奶龍模型由 [WeDai](https://github.com/bigdiu/naiwa-nailoong-blender-model) 製作，角色權利歸原權利人。模型及含該角色的影片、劇照供非商用學習使用。模型、角色、字型、第三方程式庫及影音素材的權利與使用範圍詳見[第三方素材與鳴謝](THIRD_PARTY_NOTICES.md)。
