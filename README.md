# AI Intelligence Hub

台灣與全球 AI 產業情報知識庫：互動地圖、企業知識庫、AI 產品圖鑑、企業發展時間軸與每日情報。
純靜態網站，部署於 GitHub Pages；不串接任何 AI／LLM API，訪客無法觸發研究或寫入資料。

> 本站為產業知識平台，**不提供股票行情或投資建議**。投資金額、估值、持股比例僅用於理解企業策略與產業關係。

網站名稱、標語、時區等設定集中在 [`site.config.json`](site.config.json)，修改後重新建置即可，不需改元件。

---

## 快速開始

需求：Node.js 22 以上（CI 使用 24）。

```bash
npm install
npm run dev:demo      # 以「示範資料」啟動（data-demo/，虛構企業，畫面上方會顯示 DEMO 橫幅）
npm run dev           # 以正式資料啟動（data/）
```

開啟 <http://localhost:5173>。

| 指令 | 用途 |
|---|---|
| `npm run dev` / `npm run dev:demo` | 本地開發（正式資料／示範資料） |
| `npm run validate:data` | 驗證 `data/`：JSON Schema、外鍵、檔案位置、重複資料、不安全內容。有錯誤即 exit 1 |
| `npm run build:data` | 驗證並輸出 `public/generated/db.json`、`manifest.json`、PWA manifest |
| `npm run ingest -- <batch.json> [--dry-run]` | 批次匯入研究資料（詳見 [DATA_GUIDE.md](DATA_GUIDE.md)） |
| `npm run typecheck` | TypeScript 型別檢查 |
| `npm test` | 單元測試（重複辨識、地圖聚合、資料驗證） |
| `npm run build` | 正式建置到 `dist/`（只使用 `data/`，永遠不含示範資料） |
| `npm run build:demo` | 以示範資料建置（僅供預覽，請勿部署） |
| `npm run preview` | 預覽 `dist/` |
| `npm run check:secrets` | 掃描原始碼與建置產物中疑似憑證 |

## 專案結構

```text
ai-intelligence-hub/
├── site.config.json        # 網站名稱等設定（唯一來源）
├── data/                   # 正式資料（只放已查證、可公開的 JSON）
│   ├── categories.json     # 產業、產業群組（地圖顏色）、產品分類
│   ├── companies/<id>.json
│   ├── products/<id>.json
│   ├── events/<YYYY>/<id>.json
│   ├── relationships/<id>.json
│   ├── daily/<YYYY-MM-DD>.json
│   └── changelog/<YYYY-MM>.jsonl   # ingest 自動寫入的更新紀錄
├── data-demo/              # 虛構的示範資料（demo: true），僅供開發
├── schemas/                # JSON Schema（資料格式的唯一標準）
├── scripts/                # build-data / ingest / check-secrets
├── examples/batch.template.json   # 匯入批次格式範本
├── src/
│   ├── components/         # 共用 UI（版面、卡片、篩選、搜尋框）
│   ├── features/           # map（D3 地圖）、timeline、daily、search
│   ├── pages/              # 各頁面
│   ├── lib/                # 資料載入與索引、標籤、格式化、設定
│   ├── types/              # 對應 Schema 的 TypeScript 型別
│   └── utils/              # 純函式（重複辨識、地圖聚合）
├── tests/
└── .github/workflows/      # ci.yml（驗證）、deploy.yml（部署）
```

### 資料流

```text
data/*.json ──(npm run build:data：驗證 + 合併)──▶ public/generated/db.json ──▶ 瀏覽器載入、建立索引
```

前端只讀取 `generated/db.json`，所以**新增或修改 JSON 後只要重新建置，不需修改任何前端程式**。統計數字、搜尋索引、企業時間軸、產品頁的相關事件與企業關係都由資料即時計算。

## 技術選型

React 19 · TypeScript · Vite · Tailwind CSS v4 · D3（d3-geo / d3-zoom）+ TopoJSON（world-atlas、taiwan-atlas）· Fuse.js（瀏覽器端搜尋）· Ajv（JSON Schema 驗證）· Vitest。

- **路由**：HashRouter（`#/companies/phison`），GitHub Pages 重新整理任何頁面都不會 404。
- **Base path**：`base: './'`，部署在任何子路徑（`https://<user>.github.io/<repo>/`）都能運作，不需設定 repo 名稱。
- **地圖**：台灣地圖為獨立放大圖（明確標示非世界比例），依縣市上色；世界地圖依國家上色。企業標記依產業群組上色，鄰近標記自動聚合（clustering）。沒有查證座標的企業以縣市／國家中心顯示並加虛線外圈，不編造座標。

## 部署到 GitHub Pages

1. 建立 GitHub Repository（Pages 免費方案需為 public），推送此專案到 `main`。
2. Repository → **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。
3. 推送到 `main` 後 `Deploy to GitHub Pages` workflow 會：驗證資料 → 型別檢查 → 測試 → 建置 → 憑證掃描 → 部署。任一步驟失敗都不會部署。
4. 建議設定（Settings）：
   - **Branches → Branch protection（main）**：Require pull request、Require status checks（`CI / verify`）、禁止 force push；只有管理者可 push／merge。
   - **Actions → General → Fork pull request workflows**：Require approval for all outside collaborators。
   - **Environments → github-pages**：Deployment branches 限定 `main`。
5. 正式網址為 `https://<user>.github.io/<repo>/`；可將其填入 `site.config.json` 的 `repository_url`（顯示於「關於」頁）。

## 安全設計

詳見 [SECURITY.md](SECURITY.md)。摘要：

- 純靜態網站；沒有後端、沒有寫入 API、沒有任何 LLM 呼叫、沒有表單。
- 正式建置的 CSP：只允許同源 script，`connect-src 'self'`，禁止 inline script、iframe、object。
- 所有資料以純文字渲染（React 自動跳脫），不使用 `dangerouslySetInnerHTML`；連結僅允許 http(s)，並加上 `noopener noreferrer nofollow`。驗證器拒絕含 HTML 標籤、`javascript:` 等內容的資料。
- GitHub Actions 僅做驗證與部署，最小權限；PR workflow 唯讀、無 secrets。AI 研究完全在網站外的私人環境進行。
- `npm run check:secrets` 於 CI 掃描原始碼與 `dist/`，偵測到疑似憑證即中止部署。

## 功能清單

### 已完成（Phase 1 MVP）

- [x] GitHub Pages 相容專案（Hash routing、相對 base、`.nojekyll`）
- [x] 首頁產業情報大廳：統計摘要（依資料即時計算）、台灣放大地圖 + 世界地圖、右側每日新聞欄、最新事件
- [x] 地圖：縮放／拖曳／按鈕控制、縣市與國家選取、標記依產業上色、Marker clustering、依產業／國家／技術／公司類型篩選、位置精度標示、文字替代清單、鍵盤操作
- [x] 企業清單（卡片／表格切換、篩選、排序；篩選狀態保存在網址）
- [x] 企業詳細頁：公司背景、AI 發展垂直時間軸（排序、年份／類型／產品篩選、展開收合、合作方跳轉）、AI 產品、企業關係、發展路線分析（標示為分析）、來源
- [x] 新聞（事件）詳細頁：10 項固定格式欄位、涉事公司與角色、相關產品與關係、來源、收錄日報
- [x] 每日情報：日期切換、歷史回顧頁
- [x] AI 產品清單與產品詳細頁（未公開欄位明確標示）＊原屬 Phase 2，已提供基本版
- [x] 全站搜尋（瀏覽器端 Fuse.js；標頭即時下拉 + 搜尋頁，快捷鍵 `/`）
- [x] JSON Schema（7 份）、資料驗證、批次匯入（含重複辨識、原子性回復、更新紀錄）、憑證掃描
- [x] GitHub Actions：CI 驗證與 Pages 部署（資料錯誤會阻止部署）
- [x] 深色／淺色模式、RWD（手機底部導覽）、基本無障礙（跳到內容、aria 標籤、焦點樣式、減少動態）
- [x] 示範資料與正式資料完全分離（正式建置拒絕 `demo: true`）

### 尚未完成

- [ ] **正式資料**：`data/` 目前為空，需匯入管理者的 10 家企業、19 則事件與 11 則日報（Google Docs）
- [ ] 企業關係圖譜（React Flow 互動網路圖）— Phase 2；目前在企業頁以清單呈現
- [ ] 進階搜尋（欄位條件、日期區間）— Phase 2
- [ ] 私人 AI 排程整合（自動提交）— Phase 3；目前以 `npm run ingest` 手動匯入
- [ ] 大量資料分批載入（依年份拆分事件檔）— Phase 3
- [ ] PWA 離線瀏覽、本機收藏與閱讀紀錄、新資料提示 — Phase 4（已有 web manifest，尚無 service worker）
- [ ] 台灣離島（金門、連江）未顯示於主地圖；位於該處的企業會列在文字清單
- [ ] 世界地圖使用 1:110m 資料，新加坡等小國沒有多邊形；需提供座標才會在地圖上顯示（否則列於「無法在地圖定位」）

## 授權與資料來源

- 程式碼：請依需求選擇授權（尚未指定）。
- 地圖資料：[world-atlas](https://github.com/topojson/world-atlas)（Natural Earth，Public Domain）、[taiwan-atlas](https://github.com/dkaoster/taiwan-atlas)（內政部國土測繪中心開放資料，MIT）。
- 企業、產品、新聞內容：各筆資料附原始來源；摘要為自行撰寫，不轉載原文。
