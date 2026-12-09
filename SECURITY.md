# 安全設計說明

## 威脅模型

本站公開給任何訪客瀏覽，但**所有 AI 研究與資料寫入都在網站之外的私人環境進行**。公開網站與私人環境之間只傳遞經整理、允許公開的結構化 JSON（透過 Git 提交）。

| 風險 | 對策 |
|---|---|
| 訪客觸發付費 AI 研究或生成內容 | 網站為純靜態檔案，沒有後端、沒有 API、沒有表單、沒有任何 LLM 呼叫。CSP `connect-src 'self'` 也阻止前端連往外部服務。 |
| 憑證外洩 | 專案不需要任何 API Key／Token（見 `.env.example`）。`npm run check:secrets` 掃描原始碼與 `dist/`，CI 偵測到即中止部署。`.env*` 已列入 `.gitignore`。 |
| 惡意資料造成 XSS | 所有資料以 React 純文字渲染，不使用 `dangerouslySetInnerHTML`、不渲染 Markdown。驗證器拒絕含 HTML 標籤、事件屬性、`javascript:`、`data:text/html` 的文字。URL 欄位僅允許 http(s)（Schema＋前端 `safeUrl` 雙重檢查）。外部連結加上 `rel="noopener noreferrer nofollow"`、圖片 `referrerPolicy="no-referrer"`。 |
| 第三方腳本／追蹤 | 不載入任何第三方 script、字型或分析工具。CSP：`script-src 'self'`（不允許 inline script）、`object-src 'none'`、`frame-src 'none'`、`base-uri 'self'`、`form-action 'none'`。 |
| 透過 Issue／PR／留言／Webhook 觸發研究 | 沒有任何此類 workflow。GitHub Actions 只有 `ci.yml`（驗證）與 `deploy.yml`（部署）。 |
| 外部 PR 取得部署權限 | `ci.yml` 使用 `pull_request`（非 `pull_request_target`），fork PR 只有唯讀 token、無 secrets，且不部署。`deploy.yml` 只在 `main` push 或管理者手動觸發時執行，部署權限（`pages: write`、`id-token: write`）只授予 deploy job。`actions/checkout` 設定 `persist-credentials: false`。 |
| 錯誤或未查證資料上線 | `validate:data` 檢查 Schema、外鍵、重複、`demo` 旗標；任何錯誤都阻止部署。示範資料位於 `data-demo/`，正式建置只讀 `data/` 並拒絕 `demo: true`。 |
| 錯誤資料需回復 | 所有資料在 Git 中版本控制；`git revert` 即可回到前一版並自動重新部署。ingest 另記錄 `data/changelog/`。 |
| 搜尋內容外洩 | 搜尋與篩選完全在瀏覽器端執行，不送出任何請求；搜尋字串不寫入任何儲存。 |
| 個人資料 | 不收集訪客資料。`localStorage` 只存主題偏好（`aih-theme`）。 |

## 管理者需要在 GitHub 設定的項目

1. **Branch protection（main）**：Require a pull request before merging、Require status checks（`verify`）、Restrict who can push（僅管理者）、禁止 force push 與刪除。
2. **Settings → Actions → General**：Workflow permissions 設為 *Read repository contents*；Fork PR workflows 需經核准。
3. **Settings → Environments → github-pages**：Deployment branches 限定 `main`。
4. 啟用 Require review from Code Owners（`.github/CODEOWNERS` 已設為 @tinaj0508）。
5. 啟用 Secret scanning 與 Push protection（public repo 免費）。
6. 建議將 workflow 中的 actions 改為 commit SHA 固定版本（Dependabot 已設定每月更新）。

## 私人 AI 排程整合原則（未來）

- 研究在私人環境（例如 ChatGPT 排程）完成，輸出符合 Schema 的批次 JSON。
- 若授權自動提交：使用只限此 repository、只有 `contents: write` 的 fine-grained token，推送到 `data/*` 分支並開 PR，由 CI 驗證、管理者合併。Token 不得出現在此 repository。
- 私人對話、內部文件、未公開資訊不得進入批次檔。

## 回報安全問題

請勿公開開 Issue；請以私人方式聯絡管理者（可使用 GitHub Security Advisories 的 *Report a vulnerability*）。
