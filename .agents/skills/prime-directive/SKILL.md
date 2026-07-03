---
name: prime-directive
description: Enforce the Prime Directive (最高原則), requiring ELI5 (小朋友解說) summaries, why-not-what code comments, technical updates, and immediate push-to-branch workflows.
---

# Prime Directive & ELI5 Explanations (最高原則與小朋友解說)

Whenever you (the AI agent) perform any code modifications, refactorings, or updates, you MUST strictly adhere to the Prime Directive.

## The Prime Directive (最高原則)

1. **嬰兒級/小朋友解說 (ELI5 / Explain Like I'm 5)**:
   - Provide a simplified, non-technical explanation of the changes in the chat response. It should be understandable by a non-developer (e.g., a family member or caregiver).
   - In traditional Chinese: 「小朋友解說」。

2. **程式碼註解 (Code Comments - Why, Not What)**:
   - Comment the code to explain the reasoning, context, and decisions. Explain "why", not just "what".
   - Highlight any potential traps, non-intuitive solutions, or execution order requirements.
   - Traditional Chinese comments are preferred (concise and without prefix '繁體中文註解：').

3. **技術文件 (TECHNICAL.md)**:
   - Update `TECHNICAL.md` for any architecture-level or feature-level changes to detail decisions and rejected alternatives.

4. **Commit & Push (Git Workflow)**:
   - Always work on a new branch (do not commit directly to `main` unless it's trivial and allowed).
   - Commit and push immediately after completing each task.
   - Commit message format:
     ```text
     type: Subject Line

     Detailed explanation of why this change was made.
     ```
