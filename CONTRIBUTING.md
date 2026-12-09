# Contributing

## 資料貢獻

資料格式、命名規則、匯入與驗證流程請見 [DATA_GUIDE.md](DATA_GUIDE.md)。重點：只提交有來源的事實、未知填 `null`、一個事件一筆資料、分析與事實分開。

## 程式開發

```bash
npm install
npm run dev:demo     # 以示範資料開發
npm run typecheck && npm test && npm run validate:data && npm run build
```

- 前端不得新增任何會呼叫外部 API、LLM 或傳送訪客資料的程式。
- 不得使用 `dangerouslySetInnerHTML` 或渲染 Markdown/HTML；外部連結使用 `SafeLink`。
- 新增資料欄位時：先改 `schemas/*.schema.json`，再改 `src/types/data.ts`、DATA_GUIDE.md 與畫面。
- 網站名稱與品牌文字只從 `site.config.json`（`src/lib/site.ts`）取得。
- 列舉的中文標籤集中在 `src/lib/labels.ts`；產業與產品分類在 `data/categories.json`。

## Pull Request

- 所有變更透過 PR 合併到 `main`；CI（資料驗證、型別檢查、測試、建置、憑證掃描）必須通過。
- 外部 PR 不會取得任何部署權限或 secrets。
