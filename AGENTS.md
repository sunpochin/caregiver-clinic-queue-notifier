# AGENTS.md — AI Agent Coding Rules


## Git Workflow (鐵律) / Git Workflow (Strict Rule)

- 對於所有 AI 編碼助手（Gemini Antigravity、Claude Code、Cursor/Codex 等）：在完成任何程式碼修改後，如果在 `main` 之外的 branch 進行 commit，必須自動且直接將更改 push 到 Git 遠端儲存庫，不需等待使用者指示。若在 `main` 分支則不可直接 push。
- 若使用者貼上 GitHub Open PR 的審查內容或回饋，AI 助手應先用自己的工程判斷評估；同意的部分要直接進行小朋友解說、修改、commit、push，不需等待使用者再次確認。若使用者看完覺得不妥，之後會再要求撤回或調整。
- For all AI coding assistants (Gemini Antigravity, Claude Code, Cursor/Codex, etc.): After completing any code changes/modifications, if committing on a branch other than `main`, automatically and directly push the changes to the remote Git repository without waiting for user instructions. Do not push directly if on the `main` branch.
- If the user provides GitHub Open PR review content or feedback, the AI assistant must first evaluate it with its own engineering judgment; for the parts it agrees with, it should directly provide an ELI5 explanation, make the change, commit, and push without waiting for another confirmation. If the user later disagrees, the user will ask for a revert or adjustment.


# Prime Directive (最高原則)

每次修改，不論大小，都必須做以下四件事：

1. **小朋友解說** — 在回應裡用最簡單的語言說明這個改動做了什麼，讓完全不懂技術的人也看得懂。
2. **程式碼註解** — 在修改的程式碼裡加上註解，說明「為什麼這樣做」（why, not what）。特別標記：有坑的地方、非直覺的決策、重要的執行順序。
3. **技術文件** — 涉及架構或新功能時更新 `TECHNICAL.md`，說明設計決策與排除的替代方案。
4. **Commit & Push** — 所有修正都必須開新的 branch。每做好一件事立刻 commit 且 push，不累積。Message 格式：`type: 標題\n\n詳細 why`。
