<!--
檔案用途：本檔是本 repository 的 AI 協作憲法，定義所有 Agent 的工作流程、資料安全與介面規範。
所在層：repository root；所有程式碼、migration、文件與審查工作都必須以本檔為唯一規則來源。
主要關聯：CLAUDE.md、GEMINI.md 等工具轉接檔只能引用本檔，不能複製或改寫這裡的規則。
-->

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
   - Read `TECHNICAL.md` as the index first, then read only the docs under `docs/` that match the current change. Update the relevant technical docs and keep the index navigable; do not preload the entire `docs/` tree.
   - 先讀 `TECHNICAL.md` 索引，再只讀 `docs/` 中與本次修改面向相關的文件；更新對應技術文件並維持索引可導航，不要預設載入整個 `docs/`。
4. **Commit & Push (自動推送)**: 
   - Before creating a branch for a new feature or fix, start from a clean worktree, run `git fetch origin staging`, switch to `staging`, and run `git pull --ff-only origin staging`. Create the new branch only after local `staging` matches `origin/staging`.
   - 開發新功能或修正前，必須先確認工作目錄乾淨，執行 `git fetch origin staging`，切換到 `staging` 後執行 `git pull --ff-only origin staging`；只有本機 `staging` 與 `origin/staging` 一致後，才能建立新分支。這是為了讓每個任務從同一個最新的測試基線開始，及早避免日後合併衝突；不得用 force、reset 或 rebase 覆蓋既有工作。
   - Every task must use an isolated Git worktree (a separate working directory backed by its own branch), created from the up-to-date `staging` branch. Never implement parallel tasks in the same worktree, because uncommitted files and local tooling state can leak between tasks.
   - 每個任務都必須使用獨立的 Git worktree（由自己的分支支援、各自獨立的工作目錄），並從已同步的 `staging` 建立；平行任務不得共用同一個 worktree，避免未提交檔案與本機工具狀態互相污染。
   - Work on the new branch. Commit and push immediately after completing a single task. Do not accumulate commits.
   - 所有修正都必須在新分支進行。每做好一件事立刻 commit 且 push，不累積。
   - Commit Message Format: `type: Title\n\nDetailed why-explanation`
   - **Git Workflow & Branching Strategy**:
     - **Staging 流水線與隔離原則**: 開發部署頻率不應等於看護 (Susi) 被迫更新的頻率。所有功能與修正都必須從最新 `staging` 建立獨立 worktree 與任務分支（`feature/*` 或 `fix/*`），完成後預設合併至 `staging`，部署於 [staging-jia-jian-log.vercel.app](https://staging-jia-jian-log.vercel.app/)（及測試 Supabase）進行實機與流程驗證。
     - **正式發布與批次管理**: 正式版 (`main` 分支 / `jia-jian-log.vercel.app`) 以「完整可驗證的版本批次」（如 `v1.1.0`）為發布單位，普通改善約每 1～2 週由 `staging` 合併至 `main`；緊急照護安全修復 (Hotfix) 可立即合併；純文案或微小 UI 調整則隨批次靜默發布。
   - **Git Author & Sandbox Config Rule**: In sandbox environments, always configure repo-local git identity (`git config --local user.email "sunpochin@gmail.com"` & `git config --local user.name "SunPoChin"`) so Vercel CI can match the commit author to your GitHub account. Prepend `GIT_CONFIG_GLOBAL=/dev/null` for git commands when needed (e.g. `GIT_CONFIG_GLOBAL=/dev/null git status`) to prevent `fatal: unable to access '/Users/pac/.gitconfig': Operation not permitted` global config permission errors.
  - **GitHub CLI Keychain Sandbox Rule**: In Codex sandbox execution, `gh auth status` may fail because the process cannot access the macOS Keychain even when the user's normal Terminal session is authenticated. Do not conclude that the token is expired from that error alone. First check only whether `GH_TOKEN` or `GITHUB_TOKEN` is set (never print their values), then rerun the read-only `gh` command with a Keychain-capable / approved execution context and `env -u GH_TOKEN -u GITHUB_TOKEN`. Request `gh auth login` only if that check still fails; otherwise use the GitHub connector as the fallback.


### File Orientation Header Rule（檔案開頭用途說明）

所有 Agent 新建或修改**可寫註解的人工維護檔案**時，若檔案開頭尚未有說明，必須先補上一段簡短的繁體中文檔案導覽。這是讓家人與維護者先看懂檔案用途，而不是只能交給 LLM 猜測。

- 說明必須放在檔案第一個有效內容之前，並依該格式使用合法註解：例如 TypeScript/JavaScript 用 `//` 或 `/* */`、CSS 用 `/* */`、SQL 用 `--`、Markdown 用 `<!-- -->`。
- 至少交代三件事：**檔案用途**、**所在層或目錄角色**（例如 `src/components` 的畫面元件）、**主要關聯**（主要被誰使用／依賴哪些共享元件或資料層）。不要描述每一行，也不要把容易過期的實作細節寫成承諾。
- 適用於應用程式碼、元件、hooks、lib、測試、腳本、migration、樣式與 Markdown 文件；既有檔案只要這次被 Agent 修改且缺少導覽，就必須一併補上。
- JSON、lockfile、二進位、產生檔、第三方檔或其他無合法註解語法的格式不得硬塞假欄位；維持格式有效，並在最靠近的可註解文件或程式入口補充其用途。
- 每次 review 也要檢查本次異動檔是否符合本規則。導覽是給人快速定位的地圖，不能取代必要的「為什麼」程式碼註解。

---

## 3. Safety Boundaries & Destructive Commands (安全政策)

Never run destructive commands without explicit user approval.
未經使用者明確同意，絕對不可執行破壞性指令。

* **Forbidden Commands**: `rm -rf` (mass deletion), `git reset --hard`, `git clean -fd`, `drop table`, `truncate table`, `supabase db reset`, `vercel deploy --prod`, overwriting `.env` files.
* **Supabase Migration Approval Rule (Supabase Migration 預先詢問與詳細說明規範)**:
  - 任何 `supabase db push` 指令執行前，**必須先向使用者說明詳細變更內容**（包含包含哪些 Migration 檔案、新增/修改哪些 SQL 函式、資料表或權限宣告、為什麼需要此變更以及潛在影響），並取得使用者**明確同意後方可執行**。嚴禁未經詢問逕自執行 `supabase db push`。
* **Protected Resources**: `.env*` files, OAuth credentials, Supabase service role keys, private certificates, production databases.

---

## Production Release Policy (正式環境發布與 Agent 行為限制)

Production users must not be exposed to the project's development cadence.
正式使用者（如看護 Susi）不得承受工程開發與測試的發布頻率。

- Feature work must be developed and validated in feature branches and/or the staging environment.
- Completing a feature does not automatically justify merging it into `main`.
- Normal UI improvements, copy changes, refactors, and non-urgent features should be batched into intentional releases.
- As a default, production releases should occur no more frequently than once every 1–2 weeks.
- `staging` is an integration and validation environment. `main` is the production release branch. Merging into `staging` is not a production release and does not require bundling unrelated changes. Merging into `main` must represent an intentional, user-facing release.
- Immediate production releases are allowed only for:
  - medication or health-safety correctness issues;
  - data loss or data corruption risks;
  - security, privacy, authentication, or authorization issues;
  - failures that prevent caregivers from completing core tasks;
  - materially misleading information in an active care workflow.
- Before proposing or performing a merge into `main`, the agent must state:
  1. why the release is worth interrupting production users;
  2. what was tested in staging;
  3. whether database migrations, RLS, PWA updates, and rollback risks are involved.
- Agents must not merge into `main`, deploy production, or recommend doing so merely because implementation is complete.
- Agents must never ask a production caregiver (such as Susi) to update the PWA merely to verify unfinished work. Testing must use preview or staging environments.
- Production deployment requires explicit user approval unless the user has specifically delegated that release.
- For detailed checklists and operational guides, refer to [`docs/release-policy.md`](docs/release-policy.md).

---

## 4. Coding & Testing Workflow (開發與測試流程)

### Review Feedback Gate (審查意見處理閘門)

Before applying any code review suggestion from bots, tools, or humans, the agent must first evaluate whether the suggestion is technically correct, relevant to the current task, and aligned with this constitution.
處理任何 bot、工具或人工 code review 建議前，Agent 必須先判斷該建議是否技術上正確、與目前任務相關，且符合本憲法。

* **Only fix review feedback the agent agrees with after verification.**
  - If the agent agrees, implement the smallest safe fix, explain why, test it, then commit and push.
  - If the agent disagrees, do **not** change code just to satisfy the review. Reply with a clear reason, evidence, or ask the User / Claude Code to decide.
  - If uncertain, gather more evidence first (read source docs, inspect code paths, reproduce locally, or add a focused test) before changing code.
* **不得盲修 review。**
  - 只有在 Agent 驗證後同意該 review 時才修。
  - 若不同意，不可為了消除 review 而改程式；必須說明不同意原因、證據，或交由使用者 / Claude Code 決策。
  - 若不確定，先查證、重現或補最小測試，再決定是否修改。
* **Resolved 狀態必須代表已結案。**
  - GitHub review thread 只有在意見已確認技術上相關，且已完成最小安全修正（例如：單元測試通過、靜態代碼分析無警告、手動測試覆蓋關鍵路徑）並通過驗證，或現行程式已被證明提供等效處理時，才能標記為 `resolved`；這是為了讓 review 清單真的反映可合併狀態，而不是只把畫面整理乾淨。
  - **使用者已授權自動結案。** 只要 Agent 已完成上述判斷、修正與驗證，就可以直接把該 review thread 標記為 `resolved`，不必再次向使用者詢問；回報時仍須列出 thread、採取的修正與驗證證據。
  - 尚未驗證、仍有待辦、意見模糊，或不同意但尚未留下證據與決策紀錄的 thread，必須維持未解決；不得為了讓 PR 看起來可以 merge 而關閉。

### Codex Worktree 與驗證範圍

- 一般功能修改只執行受影響的 unit tests 與相關 E2E；完整測試套件交由 CI 執行，除非修改範圍跨越多個核心模組。
- 只更新直接受影響的文件；不要例行同步所有技術文件。
- 開始工作前確認目前已位於 Codex-managed worktree，不要另外建立巢狀 worktree。

### Scoped-change Fast Path（小範圍任務捷徑）

- 開始廣泛搜尋前先讀 [`docs/AGENT_MAP.md`](docs/AGENT_MAP.md)；它是定位索引，不取代本憲法或領域文件。
- 只有在任務明確、範圍小，且不涉及 auth／RLS、migration／資料模型、健康安全、PII、PWA、發布、依賴或跨 feature 架構時才走此捷徑。
- 先用地圖定位 entry point、資料轉接層與最近的測試；以最多五個針對性搜尋／讀檔作為開始編輯的目標。必要的安全檢查、既有 worktree 確認與使用者要求不計入上限。
- 不做 branch／worktree 清理、repo-wide audit、無關文件考古或順手 refactor；找到相關檔案後直接做最小修改。
- 先跑受影響的 unit／E2E 與必要的 typecheck；只有風險矩陣要求、針對測試不存在／失敗，或使用者要求時才擴大驗證。
- Optional skill 只有在其能力與任務相關時才載入；使用者明確指定或系統要求的 skill 仍優先適用。
- 同一 thread／PR 的後續修改若已有對應且乾淨的 worktree，沿用原 branch 與 context，不重建 branch／worktree；新的獨立任務仍遵守上方 Git 基線規則。

---

1. Claude Code reads `AGENTS.md` and implements the primary feature/fix.
2. Antigravity can be called to draft plans, prototype UI, and perform browser-based verification.
3. Verify the narrowest relevant unit／E2E plus lint／typecheck; broaden checks according to the scoped fast path and risk boundary.
4. Inspect `git diff` carefully before preparing the commit.
5. Create a clean commit on a feature branch, and push immediately.

### Code Review Graph（CRG）使用規則

- 每次 PR review 先呼叫 `get_minimal_context_tool`，並明確傳入目前這個 repository 的根目錄作為 `repo_root`；不可指向任何父 workspace，同時傳入 PR 的 `<PR_BASE>` 與 `<PR_HEAD>`。只有在需要依賴追蹤、影響分析或大型／跨檔審查時，才接著呼叫 `detect_changes_tool`。
- 初次查詢採最小資訊；呼叫 `detect_changes_tool` 時使用 `detail_level="minimal"`、`include_source=false`。工作樹、PR base/head 或比較檔案清單改變後，使用同一組 base/head 重新取得增量結果。
- 將 CRG 回傳的 `changed_files` 與 `git diff --name-only <PR_BASE>...<PR_HEAD>` 核對；PR review 不得以當前工作樹的 `HEAD` 代替明確的 PR head，避免 checkout 在 main 或其他分支時誤審。
- 若 CRG 未設定、不可用、索引失敗、回傳檔案不一致，或 metadata 顯示索引不是目前 PR head（例如 `head_matches_build=false`），必須明確回報；結果只能作參考，並改用 `rg`、`git diff`、LSP 與直接讀檔，不得自行安裝 server，也不得因此阻塞工作。
- CRG 只用於探索與排序，不能把 risk score、test gap 或建議直接當成缺陷結論；最終仍須由 typecheck／build、lint、相關測試與人工 diff review 驗證。進度回報必須列出實際呼叫的 CRG tool 與使用的 `repo_root`，不得只聲稱已使用。

### 血壓指標視覺規範 / Vital Sign Visual Rule

所有畫面上的血壓讀值必須使用共用呈現元件與固定識別色：收縮壓 `#C23B3B`（dark `#F87171`）、舒張壓 `#2563EB`（dark `#60A5FA`）、心跳 `#7C3AED`（dark `#C084FC`）。指標色直接用在數字、標題與圖表線，避免額外小圓點佔用手機寬度。偏高、偏低與危險只能由規則驅動的 Badge 或文字說明表達，且不得僅靠顏色；圖表還要以高壓實線圓點、低壓實線菱形、心跳虛線方點區分。

### 雙語介面規範 (Bilingual Design Rule)

為確保印尼籍移工看護與中文家屬都能無障礙使用本系統，所有**使用者可見的系統文字**（包含頁面標題、說明、欄位、按鈕、tab、空狀態、錯誤、確認與動態狀態）都**必須同時提供繁體中文與印尼文翻譯**，並透過目前選擇的語言只顯示其中一種；例如中文為「儲存」、印尼文為「Simpan」。
絕對不可以缺少任一翻譯、把文字硬寫成單一語言，或以 aria-label／tooltip 代替畫面上的翻譯。使用者輸入的姓名、自由筆記與藥品原始名稱可維持原文；但所有系統生成文案都必須遵守此最高規則。未來的 UI 更新、修正與擴充都必須先檢查兩種語言切換後的畫面。

### 介面元件化規範 / UI Component Composition Rule

所有可見的獨立視覺區塊、可重複使用的文案組合與品牌標記，應優先寫成 `src/components` 中可移動的元件；頁面檔只負責安排元件位置與傳遞資料。這讓同一個區塊在改版或搬到其他頁面時維持一致，而非複製 JSX 後逐漸出現不同版本。只在單一頁面且與該頁狀態緊密耦合的短小標記可留在頁面內，避免為一行純排版額外抽象。

### 核心照護授權不變量 / Core Care Access Invariant

`sunpochin@gmail.com` 與 `susi02884@gmail.com` 必須持續擁有 `lee0916442337@gmail.com` 對應病人的資料讀取、照護紀錄寫入與藥單管理權。任何 RLS、migration、帳號／家庭成員管理或授權介面變更都必須先驗證這兩個帳號仍能正確 read/write 媽媽資料；不得以 household membership、前端隱藏或可猜測角色字串取代 `care_access.patient_id` 的明確授權。


### TFDA 同步完成閘門（防止資料只匯入未顯示）

每次成功執行 TFDA 同步後，若該次或已合併的變更包含官方藥品連結、中文品名或外觀回填 migration，Agent 必須在本機驗證後立即執行對應的非破壞性 `supabase db push`，再檢查目標 `medications` 已有 `brand_name_zh`、正確劑型與已連結資料的外觀欄位。若 CLI 因暫時沒有登入憑證而不可用，可改執行已驗證的手動 GitHub Action 資料回填；它只能補已確認的資料，且恢復 CLI 後仍須補套用 migration。原因是 TFDA 主檔同步只更新公開目錄；尚未套用回填時，照護畫面仍會讀到舊的個人藥單資料。不得以藥名模糊匹配或自行猜測照片來填補缺失。

### Post-merge Operations (合併後作業授權)

When the User asks to merge a PR, the agent may, only when required by that PR,
run the corresponding Supabase migration and restart the affected PM2 service.
Keep the process environment variables by using PM2's environment-update option.
若使用者要求合併 PR，Agent 僅在該 PR 確實需要時，得執行對應的 Supabase migration
並重啟受影響的 PM2 服務；重啟時必須帶上更新環境變數的選項，避免遺失設定。
