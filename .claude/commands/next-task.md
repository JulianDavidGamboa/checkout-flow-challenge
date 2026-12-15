---
description: Pick the next unchecked task from the spec roadmap and start it
---

1. Read `docs/specs/06-tasks.md` and find the first unchecked task whose dependencies are done.
2. Read every spec the task links to (requirement ids `R#`, architecture, API, data model).
3. Create the feature branch named in the task (`git checkout -b <branch>`).
4. Restate the acceptance criteria in 3-5 bullets, then implement test-first (RED → GREEN → refactor).
5. Keep commits small and conventional. Do not tick the task until `/verify-task` passes.
