# 第三方素材與鳴謝

Echo Heist 的[程式碼授權](LICENSE)適用於 CHEN Qianjin 的原創程式碼與文件。以下程式庫、字型、角色及影音素材各有其權利歸屬。MIT 授權不會授予第三方角色或其他素材的使用權。

## Liquid Glass UI

選關、奶龍衣櫃、行動介面與彈窗使用 Bilal Abdullah Gürşen 的 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf/src/components/liquid-glass)，採用 [MIT 授權](ui/liquid-glass/LICENSE)。[ui/liquid-glass/](ui/liquid-glass/) 保留所需上游檔案的原始內容，遊戲銜接和排版位於該目錄之外。

選關、奶龍衣櫃、行動介面與彈窗使用上游所採用的 Hugeicons Free 圖示。Liquid Glass、React、React DOM、Scheduler、UI SDK、Hugeicons 和 Tailwind CSS 的授權文字均收錄於 [dispatch.LICENSE.txt](dist/vendor/dispatch.LICENSE.txt) 及單檔離線版。

## 奶龍 / Nailoong

- 模型作者為 **WeDai**，原始作品見 [bigdiu/naiwa-nailoong-blender-model](https://github.com/bigdiu/naiwa-nailoong-blender-model)。
- 遊戲將提供的 `nailong_colored.blend` 經[匯出工具](tools/export_nailong.py)簡化為[網頁版角色網格](dist/nailong-mesh.js)。三套穿搭共用的[骨架權重](dist/nailong-rig.js)依此模型製作。本倉庫未收錄原始 Blender 檔案。
- 原作者分享模型供學習、練習使用，並要求避免商用。轉載或分享時請保留作者署名及來源連結。奶龍的角色形象版權歸原作者或相關權利人所有。

本專案使用奶龍形象的部分，包括角色網格、遊戲中的相關圖像、[預告片](media/nailong-30948115.mp4)和[劇照](docs/trailer.png)，供非商用學習及展示。若計劃商用，請先替換相關素材或另行取得權利人授權。

## 圖章、校園遠景及白鯨泡泡槍

遊戲中的校名縮寫章為非官方服裝裝飾。學校名稱與相關標誌的權利歸各校所有，遊戲未獲校方背書。玩家自選圖章只在本機處理，請選用有權使用的圖片。

[六款圖章](dist/assets/patches.webp)、[建材](dist/assets/masonry.webp)、[植被](dist/assets/botany.webp)與[枝葉](dist/assets/branches.webp)使用生成式影像製作。校園建築與植被用於遊戲場景，未經實地測繪。白鯨泡泡槍依據為本遊戲製作的概念圖，以 [Three.js 程式化建模](dist/beluga.js)實作。

### 香港天際線與地形

- [環境雲景](dist/assets/clouds.webp)取自 Poly Haven 的 [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)，原作 Greg Zaal，天空處理 Jarod Guest，依 [CC0](https://polyhaven.com/license) 提供。遊戲使用頂部半球，縮放為 6144 × 1536，並按時段調色。雲景屬美術素材，並非香港現場攝影。
- [校園篇](dist/assets/relief.webp)及[城市篇](dist/assets/districts.webp)的山脊明暗與距離資料取材自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的香港區域。Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Global ETOPO1 terrain data courtesy of the U.S. National Oceanic and Atmospheric Administration. [資料來源及署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。
- 開發者可將 [Terrarium](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/3347/1787.png) 第 12 級瓦片按 `X-Y.png` 存入本機資料夾，X 範圍 3344–3350，Y 範圍 1784–1790。安裝 `@napi-rs/canvas@1.2.1` 後執行 `node tools/bake_relief.mjs 資料夾 dist/assets/relief.webp` 重建校園篇，或執行 `node tools/bake_relief.mjs 資料夾 dist/assets/districts.webp city` 重建城市篇。山線方向、高度比例、海岬和建築位置均經遊戲構圖調整。

### 理大紅磡主校園

- 地圖資料 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，經 [Geofabrik 香港區域資料](https://download.geofabrik.de/asia/china/hong-kong.html) 取得。擷取及簡化的[地圖資料庫 dist/polyu-geo.js](https://github.com/KevinQianjin/Echo_Heist/blob/main/dist/polyu-geo.js) 含樓宇、平台、街道和局部輪廓，依 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供，與程式碼授權分開。
- 下載香港 PBF 檔並安裝 Python 套件 `osmium` 和 `shapely`，執行 `python tools/bake_polyu.py hong-kong-latest.osm.pbf dist/polyu-geo.js` 可重建資料層。OSM 持續更新，重建時請核對建築編號與範圍。
- 樓名與出入口參考[香港理工大學校園地圖](https://www.polyu.edu.hk/campus-map/pdf/CampusMap.pdf)。遊戲沒有收錄原圖。曲面外牆、樓高、平台和步行動線為近似重建，僅供遊戲探索。香港理工大學沒有參與或認可本項目。

## 程式庫及字型

| 內容 | 作者 | 授權 |
| --- | --- | --- |
| [Three.js](dist/vendor/three.min.js) | © 2010–2023 [Three.js authors](https://github.com/mrdoob/three.js) | [MIT](dist/vendor/three.LICENSE.txt) |
| [Barlow](dist/assets/display.woff2) 和 [Barlow Condensed](dist/assets/condensed.woff2) | © 2017 [The Barlow Project Authors](https://github.com/jpt/barlow) | [SIL Open Font License 1.1](dist/assets/barlow-license.txt) |

## 音樂、配音與預告片

七段正式關卡配樂和一段特工學院配樂由 [compose_score.py](tools/compose_score.py) 生成，粵語街頭聲音使用 [eSpeak NG](https://github.com/espeak-ng/espeak-ng) 合成，製作流程見 [compose_voices.py](tools/compose_voices.py)。

特工學院的 12 句教練提示和 6 句彩虹邨闖關提示由 [coach_voice.py](tools/coach_voice.py) 使用 VITS Cantonese（hf-xiaomaiiwn）合成。教練對白為遊戲原創，未使用角色原聲錄音，亦未一併分發語音模型。

《迴聲劫案 · 奶龍香港大作戰》採用遊戲實機錄影與另製的 3D 動畫。粵語配音使用 VITS Cantonese（sherpa-onnx / hf-xiaomaiiwn），管弦配樂使用 FluidSynth 和 TimGM6mb 音色庫錄製。倉庫只包含輸出的影音檔。重用影音素材前，請另行確認各素材的使用權。

## 教育用途

PolyU 模式為獨立學習功能，內建題目為遊戲編寫的練習題。此專案與香港理工大學沒有官方隸屬或背書關係。
