# CLAUDE.md — Caregiver Clinic Queue Notifier

本 repo 是「AI Care Ops Assistant」產品的**週邊模組**（回診日：看診叫號監控，
省下看護在醫院乾等的時間）。完整產品脈絡定義在上層目錄 `../CLAUDE.md`，動工前先讀。

## 誠實現況（對投資人展示前必讀）

- 目前號碼進度來自**內建模擬引擎**，尚未接任何真實院所的叫號資料來源。
- 因此在 pitch / demo 中只能標為 roadmap 或明確標示「模擬展示」，
  **不可以讓人誤以為已接真實資料**。
- 要升級為真實功能的前提：找到至少一家目標醫院/診所的可公開叫號來源
  （網頁、API），並處理其可用性與變動風險。

## 注意

- 本 repo 曾有未提交的本地修改，動手前先看 `git status`。


## Git Workflow (鐵律) / Git Workflow (Strict Rule)

- 對於所有 AI 編碼助手（Gemini Antigravity、Claude Code、Cursor/Codex 等）：在完成任何程式碼修改後，如果在 `main` 之外的 branch 進行 commit，必須自動且直接將更改 push 到 Git 遠端儲存庫，不需等待使用者指示。若在 `main` 分支則不可直接 push。
- For all AI coding assistants (Gemini Antigravity, Claude Code, Cursor/Codex, etc.): After completing any code changes/modifications, if committing on a branch other than `main`, automatically and directly push the changes to the remote Git repository without waiting for user instructions. Do not push directly if on the `main` branch.


# Prime Directive (最高原則)

每次修改，不論大小，都必須做以下四件事：

1. **小朋友解說** — 在回應裡用最簡單的語言說明這個改動做了什麼，讓完全不懂技術的人也看得懂。
2. **程式碼註解** — 在修改的程式碼裡加上註解，說明「為什麼這樣做」（why, not what）。特別標記：有坑的地方、非直覺的決策、重要的執行順序。
3. **技術文件** — 涉及架構或新功能時更新 `TECHNICAL.md`，說明設計決策與排除的替代方案。
4. **Commit & Push** — 所有修正都必須開新的 branch。每做好一件事立刻 commit 且 push，不累積。Message 格式：`type: 標題\n\n詳細 why`。
