---
description: Verify the current task against its spec, coverage, lint and secret hygiene
---

For the task in progress (see `docs/specs/06-tasks.md`):

1. Walk each acceptance criterion and the linked `R#` requirements; report PASS/FAIL with evidence.
2. Run lint and tests with coverage in the touched package(s); report the coverage numbers (target > 80 %).
3. Confirm no business logic leaked into controllers and `domain/`/`application/` import nothing from Nest or the ORM.
4. Grep the diff for card numbers, CVC, keys (`prv_`, `pub_`, `integrity`), and the provider brand name (case-insensitive,
   excluding `.env` values and the git-ignored PDF). Any hit is a FAIL.
5. If everything passes, tick the task in `06-tasks.md` and propose the commit message. Never claim PASS without output.
