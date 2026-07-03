# copilot-instructions.md — AI Agent Coding Rules


## Git Workflow (鐵律) / Git Workflow (Strict Rule)

- 對於所有 AI 編碼助手（Gemini Antigravity、Claude Code、Cursor/Codex 等）：在完成任何程式碼修改後，如果在 `main` 之外的 branch 進行 commit，必須自動且直接將更改 push 到 Git 遠端儲存庫，不需等待使用者指示。若在 `main` 分支則不可直接 push。
- For all AI coding assistants (Gemini Antigravity, Claude Code, Cursor/Codex, etc.): After completing any code changes/modifications, if committing on a branch other than `main`, automatically and directly push the changes to the remote Git repository without waiting for user instructions. Do not push directly if on the `main` branch.
