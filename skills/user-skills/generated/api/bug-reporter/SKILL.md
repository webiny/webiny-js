---
name: webiny-api-bug-reporter-catalog
context: webiny-api
description: >
  api/bug-reporter — 3 abstractions.
---

# api/bug-reporter

## How to Use

1. Find the abstraction you need below
2. You MUST read the source file to get the exact interface and types!
3. Import: `import { Name } from "<importPath>";`
4. See `webiny-use-case-pattern` or `webiny-event-handler-pattern` skills for implementation patterns

## Abstractions

---

**Name:** `IBugReportPayload`
**Kind:** type
**Import:** `import type { IBugReportPayload } from "webiny/api/bug-reporter"`
**Source:** `@webiny/bug-reporter/shared/types.ts`

---

**Name:** `IReportedScreenshot`
**Kind:** type
**Import:** `import type { IReportedScreenshot } from "webiny/api/bug-reporter"`
**Source:** `@webiny/bug-reporter/shared/types.ts`

---

**Name:** `IssueDrafter`
**Import:** `import { IssueDrafter } from "webiny/api/bug-reporter"`
**Source:** `@webiny/bug-reporter/api/drafter/abstractions.ts`

---
