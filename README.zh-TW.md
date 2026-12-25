<div align="center">

# Vault Curate

[![網站](https://img.shields.io/badge/網站-notoriouslab.github.io-7C3AED?style=flat-square)](https://notoriouslab.github.io/vault-curate/index.zh-TW.html)
[![Release](https://img.shields.io/github/v/release/notoriouslab/vault-curate?style=flat-square)](https://github.com/notoriouslab/vault-curate/releases)
[![Downloads](https://img.shields.io/badge/dynamic/json?style=flat-square&logo=obsidian&color=7C3AED&label=downloads&query=%24%5B%22vault-curate%22%5D.downloads&url=https%3A%2F%2Fraw.githubusercontent.com%2Fobsidianmd%2Fobsidian-releases%2Fmaster%2Fcommunity-plugin-stats.json)](https://obsidian.md/plugins?id=vault-curate)
[![License](https://img.shields.io/github/license/notoriouslab/vault-curate?style=flat-square)](LICENSE)
[![Obsidian Desktop + Mobile](https://img.shields.io/badge/Obsidian-Desktop%20%2B%20Mobile-7C3AED?style=flat-square&logo=obsidian)](https://obsidian.md/)
[![WebGPU 加速](https://img.shields.io/badge/WebGPU-加速-FF6A00?style=flat-square)]()
[![Ollama 可選](https://img.shields.io/badge/Ollama-可選-000?style=flat-square)](https://ollama.com/)
[![Last Commit](https://img.shields.io/github/last-commit/notoriouslab/vault-curate?style=flat-square)](https://github.com/notoriouslab/vault-curate)

**找得到、看得見關聯、不遺忘。**

中文筆記的語意搜尋與關聯整理。語意搜尋 · 關聯圖 · 語意路徑 · Hot/Cold 遺忘再發現 · 桌機建索引、手機直接搜 · 預設不上雲

[English](./README.md)

![Vault Curate](./docs/vault-curate.png)

</div>

---

## 為什麼做 Vault Curate？

筆記越寫越多，我自己一直卡在這幾件事：

- 大致記得寫過，但沒用到當初那個關鍵字，就是找不到
- 好幾篇筆記其實在講相關的事，卻散落各處，要一篇篇手動建連結很麻煩
- 多年累積的筆記像逝去的記憶，寫完就再也沒打開過
- 不想讓 AI 把所有筆記無腦整理成一套 Wiki：那是 AI 的記憶庫，不是我的

Vault Curate 就是為這幾件事做的。

### 幾個堅持

- **預設不上雲**：預設全部在自己電腦上算，模型約 110 MB、只下載一次，不用 API key。AI 整理要接雲端服務才會送出資料，決定權在你自己手上。
- **中文友善**：內建的中文模型對人名、專有名詞、口語詞特別準；繁體筆記也照樣好用。其他語言可以改接 Ollama 或 OpenAI 相容服務。
- **不替你思考**：不在背景偷跑 AI，不自動改你的筆記。每一條關聯都只是建議，要或不要由你決定。
- **手機也能用**：桌機建好索引，跟著 iCloud、Obsidian Sync 或 Syncthing 同步過去，手機直接搜，不用重算、不用下載模型。

---

## 功能一覽

三件事零設定、裝好就能用；第四件（AI 整理）預設關閉，要你自己打開。

1. **找到**：語意搜尋，換句話說也找得到，還會顯示命中的那一段。
2. **看見關聯**：把內容相關、但你沒連過的筆記畫成 Canvas 關聯圖。
3. **不遺忘**：很久沒動的舊筆記會重新浮到你眼前。
4. **AI 整理**（選配）：幫筆記寫摘要和標籤，把結果分群做成主題目錄。

**每一條關聯都等你決定。**看順眼的，一鍵變成真的連結（wikilink）；不要的，按 **✕**，這對筆記就不會再被推薦，改名、重建索引也不會回來。Hot/Cold 也照你的動作走：*編輯*一篇筆記才算你又用到它，只是打開看看不算。

![語意關聯總覽](./docs/concept-graph.png)

### 🔍 找到：語意搜尋

換句話說也找得到，不只字面比對。三種找法同時進行、合併排序：

| 找法 | 抓什麼 |
|---|---|
| **關鍵字比對** | 精確片語、關鍵字組合 |
| **語意理解** | 換句話說、同義詞 |
| **模糊標題** | 錯字、拼寫變體 |

- Cmd/Ctrl+P 開 `Vault Curate: 語意搜尋（彈窗）` 快速跳轉；側邊欄 **搜尋** 分頁做持久結果。
- **看得到命中哪一段**：搜尋結果會顯示命中的段落，搜尋的字會標亮；點下去直接打開到那一段。在搜尋彈窗裡按 **Alt+Enter**，會在游標處插入該篇的連結，而不是打開它。
- **照原樣打就排最前面**：輸入筆記的小標題、標題開頭，或用英文雙引號包住一句原文（例如 `"約在台北車站前集合"`），那篇筆記會排到前面；如果是小標題或引號原句，片段也會直接顯示那一段。
- **標籤也搜得到**：筆記屬性的 `tags` 有你搜的詞，就算內文從沒出現過也找得到，結果上會顯示是哪個標籤命中。
- **看得到是哪一年寫的**：搜尋和發掘的結果會標出筆記的年月，取自屬性 `created`、`date`、`pubDate`、`published`，或檔名開頭的日期（如 `2026-04-15`、`20260415`）。
- **Hot／Cold／全部**：搜尋預設涵蓋所有筆記，包括很久沒碰的。搜尋框下方的按鈕可以只搜最近碰過的（Hot）或很久沒碰的（Cold）。
- **長筆記整篇都讀**：內建模型會讀完長筆記的每一段（單篇上限六萬字），不只開頭，所以藏在筆記深處的段落也能靠語意找到。
- **尋找相似筆記**：對任一 `.md` 右鍵選 **VC: 尋找相似筆記**，結果進側邊欄、可直接拖到 Canvas。相似度比的是**內容**，不是模板：比對前會剝除 markdown 結構符號，並把筆記屬性裡的 `description` 摘要納入排序。就算幾十篇筆記都用同一套模板建立，浮上來的仍是主題真正相關的那幾篇，而不是一排長得一樣的模板筆記。繁體筆記庫底層會先轉成簡體再理解語意（你看到的儲存文字、搜尋結果與摘要全程保持繁體），排名更準。
- 排序也認關鍵字：尋找相似、關聯圖、當前筆記發掘會把筆記屬性裡的 **tags** 與語意相似度融合，「只是文體像」的筆記不再擠掉「主題真的相關」的筆記。沒有 tags 就是純語意排序。
- **你自己的同義詞**：「進階 → 同義詞表」可以教搜尋你的私有詞彙，像人名暱稱、機構簡稱、模型不可能知道的內部用語（例如 `小陳 = 陳大文`）。查詢裡出現其中一種寫法，另一種也會一併搜到。手機的關鍵字模式尤其受益。
- **結果導出 Canvas**：搜尋分頁的 **結果導出 Canvas** 按鈕把目前的結果攤到一張可編輯的 Canvas 上，查詢在正中間，前 12 篇圍成一圈，每條邊標著該篇的相關度。這張圖是「一次搜尋的結果空間」，下面的關聯圖則是「一篇筆記的鄰域」。結果超過 12 篇時會有通知說明少放了幾篇，不會無聲截斷。想放上同一張圖的是自己挑的筆記，就在檔案總管用 Cmd/Ctrl 或 Shift 點選，右鍵 **VC: 選取的筆記匯出成 Canvas**（最多 12 篇）。

![搜尋結果 + Canvas 拖曳](./docs/search-canvas.png)

### 🕸 看見關聯：關聯圖 / 語意路徑 / 原地展開

搜尋幫你找到單篇，這一層幫你看見筆記之間的關係，包括你從沒手動連過的。

**關聯圖（Canvas）**：以任一筆記為中心，生成可編輯的 Obsidian Canvas，語意上最相近的一圈筆記放射排列、每條邊標相似度分數。

- **紫邊**：語意相近但**你還沒建立連結**的配對，這種隱形關聯在 Obsidian 內建的關聯圖譜裡看不到
- **灰邊**（帶箭頭）：已有 wikilink
- **青框**：Cold 筆記
- **綠邊**：與搜尋查詢的相關度。它只出現在從搜尋分頁導出的結果 Canvas 上，不用來表示兩篇筆記之間的關係
- **縮小也看得懂的標籤**：每張卡外面有一個標籤框，寫著這篇筆記最有代表性的 tags（沒有 tags 的筆記改用描述的開頭），整張圖縮到最小時，用日期或編號當標題的卡也認得出在講什麼。要連同標籤一起移動卡片，請拖標籤；只拖卡片的話，標籤框會留在原地

入口有命令面板、右鍵 **VC: 生成關聯圖**、Discover 側欄的**關聯圖**按鈕。每次生成都是帶時間戳的新 `.canvas`（位置在「進階 → 關聯圖資料夾」，預設 `Vault Curate Canvases`），你編輯過的圖永遠不會被覆寫。

![關聯圖（語意鄰域 Canvas）](./docs/relation-graph.png)

**語意路徑（Canvas）**：選任意兩篇筆記，找出連接它們的**中繼筆記鏈**。整條鏈以*最弱的一跳*評分，牽強的環節藏不進強環節裡；若不存在全程夠強的鏈，會誠實告知「不連通」並附實際數字，這是資訊，不是錯誤。底層的語意地圖在**背景**建一次（有進度、可取消、不卡介面），之後跟著你的編輯即時更新，筆記庫再大查詢照樣秒回。在檔案總管選取兩篇後按右鍵 **VC: 兩篇之間的語意路徑**，不必再另外指定終點。

**在此圖展開**：對 canvas 內任一節點右鍵選 **VC: 在此圖展開**，讓圖原地生長，鄰域落到空位、已在圖上的筆記補連線而不重複、被兩條以上邊指到的筆記變**橙色**（多次展開匯聚到它，通常代表它重要）。你拖過的布局與手動上的顏色一律不動。

**每對配對都等你判定**：圖負責建議，你負責決定，兩種答案都是一鍵。

- **要 → 套用紫邊為 wikilink。**對生成的 `.canvas` 右鍵（或跑命令）→ 勾選視窗按來源筆記分組列出所有紫邊，Cmd/Ctrl+滑過筆記名可預覽內文。勾選的配對會以真 wikilink 寫進兩篇筆記的「相關筆記」小節（可在「進階 → 雙向寫入」切成只寫來源），該邊當場轉灰帶方向箭頭。沒勾的一個字都不會寫；已採納的配對不再是建議，它是真連結了。小節標題可自訂（進階 → 相關筆記小節標題）。
- **不要 → 不再建議這對。**同一個視窗每列都有「不再建議」按鈕，側邊欄的每列建議（尋找相似、發掘）滑過也有 **✕**。說不要的配對從所有建議面消失，空出的名額由下一名候選補上：拒絕不會讓結果變少。反悔了？到「**設定 → 進階 → 已隱藏的建議**」逐項檢視與恢復，每項可直接開啟筆記或複製路徑。

### ♻️ 不遺忘：Hot/Cold 分級加發掘（Discover）

好筆記不該因為你忘了它就等於不存在。筆記依**內部連結加近期活躍度**自動分級：**Hot**（有連結、或近期建立/編輯過；任何編輯都算主動判定，只是打開不算）、**Cold**（孤立且一段時間沒動）。界線在「進階 → Hot 期間（天）」調整，改了立即生效：分級在查詢當下即時計算。

Discover 作用在**筆記**上而非查詢字串，主動浮現你最近沒碰、但語意相關的 Cold 筆記：

- **當前筆記**：打開某篇時自動出現相關筆記（純相關度排序），Cold 視覺標示（「你還沒讀過這篇」）
- **全域**：與你**近期關注**最相關、但已被遺忘的筆記。它從你近期編輯或建立的筆記與其主題 tags 描出「關注剖繪」，結果按頂層資料夾分組，讓筆記庫每個角落最好的遺忘筆記都露臉。這是刻意的盲點挖掘
- 結果可透過 **生成 MOC** 匯出成主題分群的 Map of Content（先前產生的 MOC 檔會自動略過）
- 每列建議滑過都有 **✕**，判定規則同上方「每對配對都等你判定」
- 也能導成 Canvas：搜尋分頁的 **結果導出 Canvas** 按鈕對查詢結果做同一件事，讓「一次搜尋的結果空間」和「一篇筆記的鄰域」可以擺在一起看

![Discover 側邊欄（當前筆記）](./docs/discover-current-note.png)

### ✨ 整理（選配，預設關閉）

在「**設定 → AI 整理 → 啟用 AI 整理**」開啟後解鎖三件事，全部手動觸發，不在背景自動跑：

- 為單篇筆記寫一段摘要（`description`）加 tags，存進筆記屬性
- **批次**寫摘要：對側邊欄的搜尋或發掘結果（也會修補舊版切在句子中間的摘要），或在檔案總管選取的筆記（一次最多 12 篇；已有摘要的會先問過你才重寫）
- 生成**主題分群 MOC**：自動把結果按主題分組、由 AI 為每組命名，產出一份主題式目錄筆記。來源可以是側邊欄的結果，也可以只用檔案總管選取的筆記

AI 模型在「**設定 → AI 整理**」獨立指定（本機 Ollama，或任何 OpenAI 相容服務）。「**AI 輸出語言**」可以指定 AI 寫出來的語言，不必跟著 Obsidian 介面：跟隨介面（預設）、English、繁體中文、简体中文，或自己填其他語言名稱。介面用英文、筆記用中文的人特別用得到。

摘要會讀完整篇筆記，不只開頭，並在完整的句子處結束。4B 以上的本機模型（例如 gemma3:4b）寫得比預設的 qwen3:1.7b 完整；本機小模型偶爾會把細節寫錯，重要筆記的摘要請過目一下。

### 📱 一個 vault，每台裝置

四個層次在桌機全部可用。手機和平板（1.5.0 起）則是桌機索引的**唯讀使用者**，各功能在哪裡可用，一張表說清楚：

| 功能 | 桌機 | 手機／平板 |
|---|---|---|
| 搜尋：關鍵字＋模糊標題 | ✅ | ✅ 隨時可用 |
| 搜尋：語意排序 | ✅ 內建模型 | ✅ 把語意引擎指向遠端伺服器即可（手機連不到 `localhost`）；沒設就用關鍵字模式 |
| 尋找相似／Discover 兩種模式 | ✅ | ✅ 全功能（吃桌機算好的索引，手機不需要模型） |
| 隱藏建議（✕）與管理 | ✅ | ✅ 你的判定隨 vault 同步 |
| 關聯圖／語意路徑／原地展開 | ✅ | ✅ 生成可用（canvas 編輯在平板上體驗最好） |
| 搜尋結果導出 Canvas | ✅ | ✅（平板體驗最好） |
| 紫邊升級 wikilink | ✅ | 桌機限定 |
| 建立／更新索引 | ✅ | 桌機限定：索引透過 vault 同步到達手機 |
| AI 整理（摘要、主題分群 MOC）與生成 MOC | ✅ | 桌機限定 |

手機端啟動時不做任何重活：索引在你**第一次打開搜尋面板時**才載入（有載入中提示）。設定頁顯示索引最後建立時間，桌機重建後按「**重新載入索引**」換新；手機上新寫的筆記，等桌機索引過就搜得到。索引太大（超過 300 MB，約萬篇筆記）會禮貌拒載，不會讓 app 閃退。

---

## 開始使用

**系統需求**：[Obsidian](https://obsidian.md/) v1.7.2+，建索引在桌面版；1.5.0 起手機/平板可以直接搜尋。進階路徑才需要本機 [Ollama](https://ollama.com/) 或任何 OpenAI-compatible server。

### 安裝

**從社群外掛（推薦）**
1. 開啟「**設定 → 社群外掛**」，確認「限制模式」已關，點「**瀏覽**」
2. 搜尋 **Vault Curate**，依序點「**安裝**」「**啟用**」

**用 BRAT（可選，追 GitHub release）**
1. 從社群外掛安裝並啟用 [BRAT](https://github.com/TfTHacker/obsidian42-brat)
2. Cmd/Ctrl+P 開 `BRAT: Add a beta plugin for testing`，輸入 `notoriouslab/vault-curate` 後啟用
3. 新版本 BRAT 自動抓取（或用 `BRAT: Check for updates to all beta plugins` 手動更新）

**手動安裝**
1. 從 [Releases](https://github.com/notoriouslab/vault-curate/releases) 下載 `main.js`、`manifest.json`、`styles.css`（兩個 `.wasm` 首次啟動自動下載）
2. 複製到 vault 的 `.obsidian/plugins/vault-curate/`，在社群外掛啟用

> **提示**：筆記庫有用 Git 追蹤的話，把 `.obsidian/plugins/*/data.json` 和 `.obsidian/plugins/*/index.sqlite` 加進 `.gitignore`。

### 首次啟動

啟用後會自動跳出「**歡迎使用 Vault Curate**」視窗：**Embedding 提供者**選「**內建（裝置端、WebGPU）**」，再點「**現在開始建立索引**」。模型約 110 MB、只下載一次；建完索引，點側邊欄羅盤 icon 就能開始。

### 在手機或平板上

手機端一樣從社群外掛安裝。兩個前提備齊，上面「一個 vault，每台裝置」表裡的功能就全部就位：桌機至少建過一次索引、同步已把 vault（含索引）帶到這台裝置。打開側邊欄搜尋面板，索引當場載入。

---

## 參考

### 命令

從 Command Palette（Cmd/Ctrl+P）輸入 `Vault Curate:` 可看到全部。

| 命令 | 說明 | 啟用條件 |
|---|---|---|
| `語意搜尋（彈窗）` | 彈窗式語意搜尋加跳轉 | 永遠可用 |
| `開啟搜尋面板` | 開啟側邊欄面板 | 永遠可用 |
| `尋找相似筆記` | 對當前 `.md` 找語意相似筆記 | 永遠可用 |
| `重建索引` | 砍掉現有索引、全部重新建立 | 桌機限定 |
| `更新索引` | 增量更新（只重建改動過的筆記） | 桌機限定 |
| `發掘相關的 Cold 筆記` | 全域發掘：與近期關注最相關的遺忘筆記，按資料夾分組 | 永遠可用 |
| `生成關聯圖（Canvas）` | 對當前筆記生成語意鄰域 Canvas | 永遠可用 |
| `生成語意路徑（Canvas）` | 當前筆記到指定終點的中繼筆記鏈 | 永遠可用 |
| `套用紫邊為 wikilink` | 勾選視窗把 canvas 上的紫邊（未連結配對）寫成真連結 | canvas 開啟時；桌機限定 |
| `為當前筆記生成 description` | 由 AI 為當前筆記寫摘要加 tags，存進筆記屬性 | 需啟用 AI 整理；桌機限定 |
| `為目前結果生成 description` | 對側邊欄結果批次寫摘要 | 需啟用 AI 整理；桌機限定 |
| `生成 MOC（主題分群）` | 自動按主題分組、AI 命名，產出目錄筆記 | 需啟用 AI 整理；桌機限定 |

> 在 Obsidian 關閉期間被刪掉的筆記（透過同步工具、git 或檔案管理員），下次啟動時會自動從索引移除，搜尋不會再給你一篇已經不存在的筆記。

筆記右鍵選單：**VC: 尋找相似筆記**、**VC: 生成關聯圖**、**VC: 生成語意路徑**、**VC: 在此圖展開**（canvas 開啟時）、**VC: 生成 description**（需啟用 AI 整理）。對 `.canvas` 檔右鍵另有 **VC: 套用紫邊為 wikilink**。在檔案總管選取多篇筆記後右鍵（桌機）：**VC: 為選取的筆記生成 description** 與 **VC: 用選取的筆記生成 MOC**（需啟用 AI 整理）、**VC: 兩篇之間的語意路徑**（剛好兩篇時）、**VC: 選取的筆記匯出成 Canvas**。

### 腳本與 AI agent（Obsidian CLI）

Obsidian 1.12 起內建官方 CLI，Vault Curate 可以直接被它腳本化：搜尋面板跑的那套搜尋，從終端機、shell 腳本或 AI agent 都呼叫得到：

```bash
# 從終端機做語意搜尋（回傳排序後的 JSON 結果）
obsidian vault="你的vault" eval code="app.plugins.plugins['vault-curate'].search('嵌入模型').then(r => JSON.stringify(r))"

# 只搜被遺忘的（Cold）筆記
obsidian vault="你的vault" eval code="app.plugins.plugins['vault-curate'].search('嵌入模型', { scope: 'cold' }).then(r => JSON.stringify(r))"
```

`search(query, { scope? })` 預設搜整個 vault（`scope: "all"`），傳 `"hot"` 或 `"cold"` 可縮小範圍。參數不合法、或索引後端還沒就緒時，它會直接拋錯而不是回空陣列：所以拿到 `[]` 一定代表「真的沒有結果」（CLI 的 exit code 永遠是 0，能不能從輸出分辨錯誤很重要）。

上表每個命令也都能用 id 觸發：

```bash
obsidian vault="你的vault" command id="vault-curate:update-index"
obsidian commands filter=vault-curate   # 列出全部 id
```

### 設定

| 區塊 | 設定 | 預設 |
|---|---|---|
| **快速設定** | Embedding 提供者，即語意引擎（內建 / Ollama / OpenAI 相容）；模型下載來源（僅內建：Hugging Face / 自訂鏡像）；排除資料夾 | 內建；Hugging Face；空 |
| **AI 整理** | 啟用開關；LLM 提供者；LLM 模型；AI 輸出語言 | 關；Ollama；qwen3:1.7b；跟隨介面 |
| **進階** | 結果數量、最低分數、關聯圖資料夾、相關筆記小節標題、雙向寫入、已隱藏的建議（計數加管理/恢復）、Hot 期間、搜尋範圍、分段大小（僅 Ollama／OpenAI 相容端點）、同義詞表、自動索引、重建加更新、索引統計 | 見面板 |

切換語意引擎（Embedding 提供者）或模型會跳確認視窗，索引清空重建。

### 疑難排解

- **內建模型下載不了（通知寫「連不到 huggingface.co」或 `Failed to fetch`）**：你的網路可能連不到 Hugging Face。到設定把**模型下載來源**改成**自訂**，填一個與 Hugging Face 相容的鏡像網址（伺服器須允許跨來源請求），再按重建即可，不用重開，也不用重建索引。也可以把 Embedding 提供者改成 Ollama。
- **在編輯模式下點表格裡的結果，不會捲到那一列**：Obsidian 內建搜尋也有同樣的限制（編輯時表格是整塊顯示）。把筆記切到閱讀模式，點下去就會停在那一列。
- **系統大版本更新後的第一次全量重建可能比平常慢很多**：更新後作業系統自己也在背景忙（重建 Spotlight 索引、iCloud 重新同步），跟建索引搶資源。過一陣子自然恢復，不用做任何處理。

---

## 隱私與安全

語意引擎有三種跑法，從「快速設定 → Embedding 提供者」選：

| 模式 | 語意運算在哪跑 | 筆記文字去哪 |
|---|---|---|
| **內建** | 你的電腦上（顯示卡加速） | 留在你的裝置 |
| **Ollama（本機服務）** | 你電腦上的 Ollama | 留在你的裝置 |
| **OpenAI 相容 API** | 你指定的任何服務，本機（LM Studio、llama.cpp 等）或遠端（OpenAI 等） | 取決於你指定的服務，可能離開裝置 |

AI 整理（寫摘要、MOC 命名）也一樣，用「AI 整理」裡獨立設定的服務。

**無遙測。無使用追蹤。除非你自己設定遠端服務，否則不送任何東西到任何伺服器。**

### 稽核揭露

Obsidian Developer Dashboard 的自動稽核可能對本 plugin 標記以下項目。它們都是刻意設計，在此透明揭露：

- **Vault 列舉**（`vault.getMarkdownFiles()`）：索引器需要走過 vault 全部 markdown 檔清單來建語意索引。「排除資料夾」設定（設定 → 進階）可縮限範圍，例如排除 `_templates/`、`.trash/` 或任何你不想索引的資料夾。檔案在進入包含集合前不會被讀取。
- **動態程式碼執行**（bundled `@huggingface/transformers` 裡的 `new Function`）：Hugging Face Transformers 函式庫內部用 `new Function` 建立型別安全的方法分派器。Vault Curate 自己的原始碼含 **零** `eval()` 或 `new Function()`。我們原樣打包上游函式庫以避免分歧；動態分派只發生在 embedding 模型的 tokenizer/inference 設定，不碰任何 vault 內容。
- **直接檔案系統存取**：bundled `sql.js` 附帶 Emscripten 輸出，含 Node.js fallback 路徑會 import `node:fs` / `node:crypto`。這些分支在 Obsidian 的 renderer process 是死碼（由 `process.type !== "renderer"` 把關）。從 v1.0.3 起，esbuild 設定會從發布 bundle 剝除那些 `require()` 字串，稽核不再看到。

### 🔒 關於 API key 儲存

Vault Curate 和所有 Obsidian plugin 一樣，把設定（含任何 OpenAI API key）以純文字存在 `<vault>/.obsidian/plugins/vault-curate/data.json`。這是 Obsidian 的 plugin 儲存機制，不是 vault-curate 特有的設計。

若你的筆記庫同步到雲端（iCloud / Dropbox / Google Drive）或推到公開 Git repo，你應該：

1. 把 `.obsidian/plugins/vault-curate/data.json` 加進同步排除清單或 `.gitignore`
2. 或改用 **內建** 模型或 **Ollama** 路徑，兩者都不需 API key

---

## 技術架構

| 層 | 用什麼 |
|---|---|
| **儲存** | `sql.js`（SQLite via WASM），取代 v0.x 的 `data.json` / `index.json` |
| **關鍵字搜尋** | 純 TS BM25+（`src/storage/bm25.ts`），CJK 友善、不依賴原生 FTS5 |
| **語意 embedding** | `@huggingface/transformers` 加 `bge-small-zh-v1.5` q8（約 110 MB，WebGPU/WASM，裝置端） |
| **融合** | Reciprocal Rank Fusion（k=60）串 BM25、語意、模糊 |
| **分群** | `hdbscan-ts`（主題分群 MOC） |
| **建置** | TypeScript 加 esbuild（worker 與 main 兩段式 bundle） |
| **可選** | [Ollama](https://ollama.com/) 或 OpenAI-compatible endpoint 換更高階 embedding 或 LLM |

---

## 開發

```bash
git clone https://github.com/notoriouslab/vault-curate.git
cd vault-curate
npm install
npm run dev    # watch 模式
npm run build  # production build
npm test       # vitest 單元測試
```

初次接觸這個 codebase？先看[互動式架構圖](https://notoriouslab.github.io/vault-curate/architecture.html)，每個元件都連回對應的原始檔。

---

## 授權

[MIT](./LICENSE)
