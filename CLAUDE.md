# Claude 工程規範 v1

遵循 [共同規範](AGENTS.md) 與 [驗收表](ACCEPTANCE_CRITERIA.md)。限工單範圍採最小修改，不順手重構。必跑驗證各執行一輪，修正後只重跑受影響或先前失敗的項目，保留完整 CI。額外建議另列，不阻擋已達標交付。

僅處理 tinaj0508/ai-intelligence-hub 中由 tinaj0508 建立、標題以 [HubOps] 起首、首行為 HUBOPS_V1 的開放工單。每輪最多一張。先查重與確認認領，遵循 [領件程序](ops/README.md)。無單就停止。

TEST_READ_ONLY 僅查公開證據與回報。其他任務用獨立分支提交 PR。不得直接推 main、合併、關單、改 workflow、權限、憑證或部署。P0 立即停手，透過私有執行摘要通知，不在公開工單貼敏感證據。PR 使用 Refs #編號，保留 PM 驗收。
