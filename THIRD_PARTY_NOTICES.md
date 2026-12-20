# 第三方素材與鳴謝

Echo Heist 的[程式碼授權](LICENSE)適用於 CHEN Qianjin 的原創程式碼與文件。以下程式庫、字型、角色及影音素材各有其權利歸屬。MIT 授權不會授予第三方角色或其他素材的使用權。

## MediaPipe 體感控制

特工學院和第 01 關可選用 Google [MediaPipe Tasks Vision 0.10.32](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.32) 與 [Pose Landmarker Lite（float16，第 1 版）](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)。MediaPipe Authors 保留著作權，程式庫採用 [Apache License 2.0](dist/vendor/mediapipe.LICENSE.txt)。完整版離線包內含原始推論程式、WebAssembly 和模型。各檔版本與摘要列於 [motion-camera.js](dist/motion-camera.js)。動作判定由本遊戲實作，站姿校準和防抖設計參考了 [Webcam Ski](https://github.com/robinsadeghpour/webcam-ski)。

## Liquid Glass UI

選關、行動介面與彈窗使用 Bilal Abdullah Gürşen 的 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass/tree/eb79ea775ff7f099145a2731c4468dc756337fbf/src/components/liquid-glass)，採用 [MIT 授權](ui/liquid-glass/LICENSE)。[ui/liquid-glass/](ui/liquid-glass/) 保留所需上游檔案的原始內容，遊戲銜接和排版位於該目錄之外。

選關、行動介面與彈窗使用上游所採用的 Hugeicons Free 圖示。Liquid Glass、React、React DOM、Scheduler、UI SDK、Hugeicons 和 Tailwind CSS 的授權文字均收錄於 [dispatch.LICENSE.txt](dist/vendor/dispatch.LICENSE.txt) 及單檔離線版。

## 奶龍 / Nailoong

- 模型作者為 **WeDai**，原始作品見 [bigdiu/naiwa-nailoong-blender-model](https://github.com/bigdiu/naiwa-nailoong-blender-model)。
- 遊戲將提供的 `nailong_colored.blend` 經[匯出工具](tools/export_nailong.py)簡化為[網頁版角色網格](dist/nailong-mesh.js)。本倉庫未收錄原始 Blender 檔案。
- 原作者分享模型供學習、練習使用，並要求避免商用。轉載或分享時請保留作者署名及來源連結。奶龍的角色形象版權歸原作者或相關權利人所有。

本專案使用奶龍形象的部分，包括角色網格、遊戲中的相關圖像、[預告片](media/nailong-30948115.mp4)和[劇照](docs/trailer.png)，供非商用學習及展示。若計劃商用，請先替換相關素材或另行取得權利人授權。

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
