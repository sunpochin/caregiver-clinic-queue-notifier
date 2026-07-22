# Project Rules & Constitution (核心憲法)

All AI agents must strictly follow this canonical source of truth. Do not invent or follow conflicting rules.
所有 AI Agent 必須嚴格遵守此規則。請勿自行發明或遵循相衝突之規則。

---

## 1. Tool Hierarchy (工具定位)

* **Primary Engineer (Claude Code)**: 
  - Main Surgeon (主刀醫師). Handles architecture decisions, production code changes, database migrations, security policies, and final reviews of other agents' work.
* **Secondary Assistant (Antigravity)**: 
  - Intern/Scout (實習生/探路員). Handles implementation planning, UI prototyping, browser verification, low-risk patches, and task screenshots. Important changes must be reviewed by Claude Code or the User.

---

## 2. Prime Directive (最高原則)

Every code modification, regardless of size, must execute these 4 steps:
每次修改，不論大小，都必須執行以下四個步驟：

1. **ELI5 Explanation (小朋友解說)**: 
   - Provide a extremely simple, non-technical explanation of the changes in the final chat response.
   - 在回應裡用最簡單的語言說明這個改動做了什麼，讓完全不懂技術的人也看得懂。
2. **Why-Not-What Comments (程式碼註解)**: 
   - Add concise Traditional Chinese comments in the modified code explaining "why" a change was made (not just "what" the code does). Highlight traps, non-obvious decisions, or execution orders.
   - 在修改的程式碼裡加上繁體中文註解，說明「為什麼這樣做」。特別標明有坑、非直覺決策與重要執行順序。
3. **Technical Docs (技術文件)**: 
   - Update `TECHNICAL.md` for feature or architectural changes, detailing design decisions and rejected alternatives.
   - 涉及架構或新功能時更新 `TECHNICAL.md`，說明設計決策與排除的替代方案。
4. **Commit & Push (自動推送)**: 
   - Work on a new branch. Commit and push immediately after completing a single task. Do not accumulate commits.
   - 所有修正都必須開新分支。每做好一件事立刻 commit 且 push，不累積。
   - Commit Message Format: `type: Title\n\nDetailed why-explanation`
   - **Git Workflow Strict Rule**: If committing on a branch other than `main`, automatically and directly push the changes to the remote Git repository without waiting for user instructions. Do not push directly to the `main` branch.

---

## 3. Safety Boundaries & Destructive Commands (安全政策)

Never run destructive commands without explicit user approval.
未經使用者明確同意，絕對不可執行破壞性指令。

* **Forbidden Commands**: `rm -rf` (mass deletion), `git reset --hard`, `git clean -fd`, `drop table`, `truncate table`, `supabase db reset`, `supabase db push`, `vercel deploy --prod`, overwriting `.env` files.
* **Protected Resources**: `.env*` files, OAuth credentials, Supabase service role keys, private certificates, production databases.

---

## 4. Coding & Testing Workflow (開發與測試流程)

1. Claude Code reads `AGENTS.md` and implements the primary feature/fix.
2. Antigravity can be called to draft plans, prototype UI, and perform browser-based verification.
3. Verify changes by running existing unit tests and linters.
4. Inspect `git diff` carefully before preparing the commit.
5. Create a clean commit on a feature branch, and push immediately.

### Code Review Graph（CRG）使用規則

- 遇到大型、跨檔、依賴追蹤、影響分析或 PR review，開始大量讀檔前先使用 `get_minimal_context_tool` 或 `detect_changes_tool`；`repo_root` 必須是**目前這個 repository 的根目錄**，不可指向任何父 workspace。
- 初次查詢先採最小資訊；呼叫 `detect_changes_tool` 時從 `detail_level="minimal"`、`include_source=false` 開始。工作樹變動或比較基準切換後，重新呼叫 `detect_changes_tool` 做增量更新。
- 將 CRG 回傳的 `changed_files` 與 `git diff --name-only <base>...HEAD` 核對。CRG 未設定、不可用、索引失敗或結果不一致時，必須明確回報，並改用 `rg`、`git diff`、LSP 與直接讀檔；不得自行安裝 server，也不得因此阻塞工作。
- CRG 只用於探索與排序，最終結論仍要由 typecheck、lint 與測試驗證。進度回報必須列出實際呼叫的 CRG tool 與使用的 `repo_root`，不得只聲稱已使用。
