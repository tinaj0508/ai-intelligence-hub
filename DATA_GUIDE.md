# DATA_GUIDE — 資料維護指南

本文件提供給**管理者與 AI Agent**，讓你不需要理解前端程式，就能正確新增、更新、驗證與發布資料。
所有格式以 [`schemas/`](schemas/) 中的 JSON Schema 為準；本文件與 Schema 不一致時，以 Schema 為準。

---

## 0. 五條鐵則

1. **只寫查證過的事實。** 不知道就填 `null`（或空陣列），不要推測、不要湊數。網站會把 `null` 顯示為「未公開／尚未核實」。
2. **每一筆事件至少一個來源 URL**（`sources[]`）。優先使用官方新聞稿／官方產品頁，其次為可信媒體。
3. **一個真實事件只建立一筆 event。** 每日情報、企業時間軸、產品頁、企業關係都用 `id` 引用同一筆事件，不複製內容。
4. **分析與事實分開。** 判讀、推論、策略意義只能寫在 `strategic_analysis`、`industry_analysis`（事件）或 `strategy_analysis`（公司），網站會標示為「分析」。
5. **純文字。** 不可含 HTML、Markdown 連結、`<script>`、`javascript:`。換行用 `\n`。連結只能放在 URL 欄位（必須 `https://` 或 `http://`）。

不可放入：私人對話、個人資料、未公開的企業資訊、任職公司的內部資料、API Key 或任何憑證、`demo: true`。

---

## 1. 目錄結構

```text
data/
├── categories.json                 # 分類表（產業、產業群組、產品分類）
├── companies/<company-id>.json     # 一家公司一個檔
├── products/<product-id>.json      # 一項產品一個檔
├── events/<YYYY>/<event-id>.json   # YYYY = event_date 的年份；event_date 為 null 時用 published_date
├── relationships/<relationship-id>.json
├── daily/<YYYY-MM-DD>.json         # 一天一期
└── changelog/<YYYY-MM>.jsonl       # 由 npm run ingest 自動追加，勿手動編輯
```

- 檔名必須等於 `id`（日報為 `date`），否則驗證失敗。
- `data-demo/` 是虛構的示範資料，**不要**把正式資料放進去，也不要把示範資料複製到 `data/`。

## 2. 共通規則

| 項目 | 規則 |
|---|---|
| ID | 小寫英數字，以 `-`（或 `_`）分隔，例如 `phison`、`phison-aidaptiv`。**發布後不可更改**（會出現在網址與其他資料的引用中）。 |
| 日期 | `YYYY-MM-DD`（台灣時間）。只知道年月時請填 `null` 並在文字中說明，不要自行補日。 |
| 金額 | `amount`（數字，原始單位，例如 1200 萬美元 → `12000000`）＋ `currency`（ISO 4217，例如 `USD`、`TWD`）。兩者必須同時有值或同時為 `null`。 |
| 國家 | ISO 3166-1 alpha-2，例如 `TW`、`US`、`JP`。 |
| 台灣縣市 | `headquarters.admin_area` 填正式縣市名，例如 `臺北市`、`新竹縣`、`新竹市`（「臺」或「台」皆可）。縣市名稱錯誤會驗證失敗。 |
| 座標 | 只有在有來源可查證「總公司」位置時才填 `{ "lat": 25.03, "lng": 121.56 }`（不可用工廠、分公司座標）；否則 `null`。 |
| 地圖顯示規則 | 有座標 → 顯示於實際位置；只有縣市 → 顯示於縣市代表點並標示「概略位置」；台灣企業只有國家 → **不畫在台灣地圖上**，列入「所在地尚未確認」清單（世界地圖仍以國家代表點顯示）。補上 `admin_area` 後重新部署即會出現在對應縣市。 |
| `created_at` / `updated_at` | 使用 `npm run ingest` 時會自動填寫，可省略。手動編輯檔案時請自行更新 `updated_at`。 |
| 來源 `sources[]` | `{ title, publisher, url, published_date, source_type }`；`source_type`：`official`、`press_release`、`news`、`regulatory_filing`、`analyst_report`、`other`。 |
| 圖片 `images[]` / `logo` | 只能使用有合法來源的圖片：`{ url, alt, credit, source_url, license }`。不確定授權就不要放。 |

### 狀態列舉 `status`（事件與關係共用）

| 值 | 意義 |
|---|---|
| `rumor` | 傳聞（未經公司證實） |
| `announced` | 已宣布 |
| `mou_signed` | 簽署 MOU／合作備忘錄 |
| `agreement_signed` | 簽署正式協議 |
| `deal_completed` | 交易完成（收購、投資交割） |
| `product_released` | 產品發布 |
| `commercially_available` | 正式商用／上市 |
| `terminated` / `cancelled` | 終止／取消 |

---

## 3. Company（企業）— `schemas/company.schema.json`

必填：`id`、`name_zh`（可為 `null`）、`name_en`、`headquarters`、`company_type`、`industry_ids`（≥1）、`sources`、`created_at`、`updated_at`。

| 欄位 | 型別 | 說明 |
|---|---|---|
| `aliases` | string[] | 簡稱、舊名、英文縮寫。**用於搜尋與重複辨識，請盡量填寫**，例如 `["Phison", "群聯"]`。 |
| `stock_code` / `exchange` | string \| null | 僅作識別。`exchange`：`TWSE`、`TPEx`、`TWSE-ESB`、`NASDAQ`、`NYSE`、`TSE`、`KRX`、`HKEX`、`SSE`、`SZSE`、`LSE`、`Euronext`、`other`。 |
| `headquarters` | object | `{ country_code, admin_area, city, address, coordinates }` |
| `founded_year` | int \| null | |
| `company_type` | enum | `public_company`、`private_company`、`startup`、`subsidiary`、`government`、`research_institute`、`nonprofit`、`other` |
| `industry_ids` | id[] | 來自 `categories.json` 的 `industries`。第一個決定地圖標記顏色。 |
| `description` | text \| null | 公司簡介（事實） |
| `core_business`、`representative_products`、`target_customers` | string[] | |
| `website` | url \| null | |
| `ai_positioning` | text \| null | AI 產業定位（事實描述） |
| `strategy_analysis` | text \| null | 發展路線分析（**分析**） |
| `logo` | image \| null | 有合法來源才填 |

## 4. Product（AI 產品）— `schemas/product.schema.json`

必填：`id`、`company_id`、`name`、`category_ids`（≥1）、`sources`、`created_at`、`updated_at`。

| 欄位 | 說明 |
|---|---|
| `id` | 建議 `<company-id>-<產品名>`，例如 `phison-aidaptiv` |
| `category_ids` | 來自 `categories.json` 的 `product_categories`，可多選 |
| `problems_solved`、`features`、`target_customers`、`use_cases` | string[] |
| `models[]` | `{ name, provider_company_id, provider_name, origin }`；`origin`：`in_house`、`third_party`、`open_source`、`undisclosed`。供應商若已收錄，填 `provider_company_id` 會自動連結。 |
| `model_origin` | `in_house`、`third_party`、`hybrid`、`undisclosed`、`null` |
| `architecture`、`hardware_requirements`、`business_model` | text \| null |
| `deployment` | `cloud`、`saas`、`on_premise`、`hybrid`、`edge`、`appliance`、`device`、`undisclosed` |
| `competitor_product_ids` / `competitors` | 已收錄的競品 id／尚未收錄的競品名稱 |
| `launch_date`、`lifecycle`（`announced`、`preview`、`beta`、`ga`、`discontinued`、`undisclosed`）、`official_url`、`images` | |

## 5. Event（產業事件／新聞）— `schemas/event.schema.json`

必填：`id`、`title`、`event_date`（可 `null`）、`published_date`、`event_type`、`company_ids`（≥1，**第一個為主要公司**）、`summary`、`status`、`sources`（≥1）、`created_at`、`updated_at`。

**ID 規則**：`<YYYYMMDD>-<主要公司id>-<簡短英文描述>`，例如 `20240604-phison-aidaptiv-computex`。日期用 `event_date`（沒有時用 `published_date`）。

**`event_type`**：

| 值 | 中文 | 值 | 中文 |
|---|---|---|---|
| `product_launch` | AI 產品發布 | `strategic_partnership` | 策略合作 |
| `product_update` | 產品更新 | `technology_partnership` | 技術合作 |
| `acquisition` | 企業收購 | `distribution` | 代理經銷 |
| `merger` | 企業合併 | `hardware_software_integration` | 軟硬體整合 |
| `strategic_investment` | 策略投資 | `enterprise_adoption` | 企業導入 |
| `funding` | 新創募資 | `ai_infrastructure` | AI 基礎設施布局 |
| `research_milestone` | 研發里程碑 | `other` | 其他 |

**每日新聞 10 項固定格式 → 欄位對應**：

| 新聞格式 | 欄位 |
|---|---|
| 1. 新聞標題 | `title` |
| 2. 事件日期及報導日期 | `event_date`、`published_date` |
| 3. 公司介紹（所有主要涉事公司） | `company_context`（＋各公司本身的 company 資料）、`company_roles` |
| 4. 新聞事件摘要 | `summary` |
| 5. 產品功能及應用情境 | `product_details`、`product_ids` |
| 6. 技術架構及模型 | `technical_details` |
| 7. 部署方式及商業模式 | `business_details` |
| 8. 企業合作與策略意義 | `strategic_analysis`（分析） |
| 9. 產業分析 | `industry_analysis`（分析） |
| 10. 新聞原文及官方產品資料連結 | `sources[]` |

其他欄位：`company_roles[]`（`{ company_id, role }`，role：`primary`、`acquirer`、`acquired`、`investor`、`investee`、`partner`、`customer`、`supplier`、`distributor`、`other`；company_id 必須在 `company_ids` 中）、`relationship_ids`、`amount`/`currency`、`tags`（技術標籤，如 `RAG`、`AI Agent`）、`images`。

## 6. Relationship（企業關係）— `schemas/relationship.schema.json`

必填：`id`、`source_company_id`、`target_company_id`、`relationship_type`、`status`、`event_ids`、`created_at`、`updated_at`。且 `event_ids` 與 `sources` **至少一個不為空**（關係必須有依據）。

**方向固定為 source → target**：

| `relationship_type` | 意義 |
|---|---|
| `investment` | source 投資 target（**必填** `investor_kind`：`company` 公司投資、`executive_personal` 負責人個人投資（再填 `individual_name`）、`fund`） |
| `acquisition` | source 收購 target |
| `merger` | 合併 |
| `parent_subsidiary` | source 是 target 的母公司 |
| `joint_venture` | 合資 |
| `strategic_partnership` / `technology_partnership` | 策略／技術合作 |
| `supplier` | source 是 target 的技術／硬體供應商 |
| `model_provider` | source 提供 AI 模型給 target |
| `integration_partner` | 軟硬體整合夥伴 |
| `distribution` | source 代理經銷 target 的產品 |
| `customer` | source 是 target 的客戶 |

**ID 規則**：`<source>-<type 以 - 連接>-<target>`，例如 `nvidia-strategic-partnership-foxconn`。同一對公司、同一關係類型只建一筆；後續進展（MOU → 正式協議 → 交易完成）請**更新** `status` 並把新事件加入 `event_ids`。

其他：`product_ids`、`start_date`、`end_date`、`amount`/`currency`、`ownership_percent`（0–100）、`description`（事實）、`strategic_analysis`（分析）、`sources`。

## 7. Daily Brief（每日情報）— `schemas/daily.schema.json`

```json
{
  "date": "2026-12-09",
  "title": null,
  "summary": "本期導言（1–3 句）",
  "event_ids": ["20261209-...", "20261208-..."],
  "industry_analysis": "本期整體產業觀察（分析）",
  "created_at": "2026-12-09",
  "updated_at": "2026-12-09"
}
```

- `event_ids` 依顯示順序排列，1–15 則；新聞少時不要湊數。
- 日報只放引用，內容寫在各 event 中。

---

## 8. 標準作業流程

### 8.1 準備批次檔

把當次研究的所有新資料放進一個批次 JSON（格式見 [`examples/batch.template.json`](examples/batch.template.json)，所有 key 都可省略）：

```json
{
  "batch_id": "2026-12-09-daily",
  "note": "每日情報 2026-12-09",
  "companies": [],
  "products": [],
  "relationships": [],
  "events": [],
  "daily": []
}
```

順序建議：先確認公司 → 產品 → 事件 → 關係 → 日報。批次內可以互相引用（例如新事件引用同一批次的新公司）。

### 8.2 新增企業

1. **先搜尋是否已存在**：`grep -ril "公司名或英文名或股票代號" data/companies/`，或用網站搜尋。
2. 不存在才新增；在 `aliases` 填入所有常見名稱。
3. `industry_ids` 必須存在於 `data/categories.json`。需要新分類時，在 `categories.json` 新增（新增不會破壞既有資料；**不要刪除或改名已使用的分類 id**）。

### 8.3 新增產品

`company_id` 必須是已存在（或同批次新增）的公司。一項產品只建一筆；新版本以事件（`product_update`）記錄，並更新產品欄位。

### 8.4 新增事件

1. 決定 `id`（見 §5）。
2. **檢查重複**（見 §9）。同一事件已存在時，改為**更新**既有事件（補來源、補細節），不要新建。
3. 填寫 10 項格式欄位；未知寫 `null`。
4. 若事件建立或改變了企業關係，同時新增／更新 relationship，並互相填 `relationship_ids` / `event_ids`。

### 8.5 更新企業關係

找到既有關係（`data/relationships/<source>-<type>-<target>.json`），在批次中只放要改的欄位即可（預設為淺層合併）：

```json
{ "relationships": [ { "id": "a-investment-b", "status": "deal_completed", "event_ids": ["20250101-a-...", "20250601-a-..."] } ] }
```

注意：陣列欄位會**整個取代**，請放入完整陣列。

### 8.6 新增每日情報

在批次的 `daily` 放一筆，`event_ids` 引用當期事件。若當天日報已存在，相同 `date` 會被視為更新。

### 8.7 匯入與驗證

```bash
npm run ingest -- path/to/batch.json --dry-run   # 先試跑：顯示將新增／更新哪些檔案，不寫入
npm run ingest -- path/to/batch.json             # 正式寫入 data/，並追加 data/changelog/
npm run validate:data                            # 全庫驗證（CI 也會執行）
npm run dev                                      # 本地預覽
```

`ingest` 的行為：

- 依 `id`（日報依 `date`）判斷新增或更新；更新預設**淺層合併**，加 `--replace` 則整筆取代。`created_at` 永遠保留。
- 自動填 `created_at`／`updated_at`（台灣時間今日）。
- 新公司的名稱、別名、股票代號與既有公司相同 → 拒絕。
- 新事件疑似重複 → 拒絕；確認不是重複時加 `--allow-duplicate=<新事件id>`。
- 寫入後重新驗證整個資料庫，**任何錯誤都會把所有檔案回復原狀**。
- 事件日期改變年份時，自動把檔案移到正確的 `events/<YYYY>/`。

也可以手動編輯 JSON 檔，之後執行 `npm run validate:data` 即可。

### 8.8 提交與部署

```bash
git checkout -b data/2026-12-09
git add data/
git commit -m "data: 2026-12-09 每日情報（新增 10 則事件、2 家企業）"
git push -u origin data/2026-12-09
# 開 Pull Request → CI 驗證通過 → 管理者 merge 到 main → 自動部署
```

管理者也可直接在本機驗證後 push 到 `main`（若分支保護允許）。部署流程：`validate:data` → typecheck → test → build → check:secrets → GitHub Pages。**任一步失敗都不會部署**，正式網站維持上一版。

> ChatGPT 等外部排程是否能直接提交 GitHub 尚未驗證，請勿假設其有寫入權限。在整合完成前，由管理者取得批次 JSON 後執行 `npm run ingest`。若日後授權自動提交，請使用權限僅限此 repository 的 fine-grained token，且只推送到 `data/*` 分支並透過 PR 合併。

### 8.9 錯誤資料回復

- 尚未提交：`git checkout -- data/` 或 `git restore data/`。
- 已部署：`git revert <commit>` 後 push，網站會自動重新部署為前一版資料。
- 每次 ingest 都記錄在 `data/changelog/<YYYY-MM>.jsonl`（時間、批次、新增／更新、檔案），可用來追查。

---

## 9. 避免重複資料

自動檢查（`ingest` 拒絕、`validate:data` 警告）：

| 對象 | 判定為可能重複 |
|---|---|
| 公司 | 正規化後的中文名、英文名、任一別名相同（忽略大小寫、標點、`Inc./Corp./Ltd./股份有限公司`、臺／台），或股票代號相同 |
| 事件 | 任一來源 URL 相同（忽略 `www`、`utm_*`、結尾 `/`、`#`），或「至少一家相同公司 ＋ 日期相差 ≤ 10 天 ＋ 標題相似度高」 |
| 關係 | 相同 source、target、relationship_type |
| 日報 | 同一事件出現在多期日報（警告） |

人工檢查建議：

1. 新增前用公司名、產品名、關鍵字搜尋 `data/`。
2. 同一事件的多篇報導（官方新聞稿＋媒體）→ 一筆事件、多個 `sources`。
3. 後續進展（例如 MOU 後簽約）→ 新事件（不同日期、不同 status），並更新同一筆 relationship。

## 10. 驗證項目一覽（`npm run validate:data`）

- 每個檔案符合 JSON Schema（型別、必填、列舉、日期與 URL 格式、不允許多餘欄位）。
- 檔名＝id、事件放在正確年份資料夾。
- 所有引用存在：公司、產品、事件、關係、產業分類、產品分類、模型供應商、競品。
- 台灣縣市名稱存在於地圖資料。
- `company_roles` 的公司必須在 `company_ids`；投資關係必填 `investor_kind`；個人投資必填 `individual_name`；金額與幣別成對。
- 文字欄位不得含 HTML 標籤、事件屬性、`javascript:`、`data:text/html`。
- 正式資料不得含 `demo: true`。
- 警告（不阻擋）：可能重複、`published_date` 晚於今天、來源非 https、台灣企業未填縣市。

## 11. 給 AI Agent 的檢查清單

- [ ] 所有事實都有來源 URL；沒有來源的內容已刪除或改為 `null`
- [ ] 分析內容只放在 `*_analysis` 欄位
- [ ] 已搜尋既有公司／事件，沒有重複建立
- [ ] ID 符合命名規則，且沒有更改既有 ID
- [ ] 日期為 `YYYY-MM-DD`，區分 `event_date` 與 `published_date`
- [ ] 沒有 HTML／Markdown／腳本，沒有私人或內部資訊，沒有憑證
- [ ] `npm run ingest -- batch.json --dry-run` 顯示 0 個錯誤
