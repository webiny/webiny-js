# Navigation menus plan 10: friendly texts for missing node data

**Goal:** a node saved without its required value shows a plain sentence under the field, not the raw zod text ("Invalid input: expected string, received undefined", "Too small: expected string to have >=1 characters").

**Source:** plan 9 browser check (round 2 status doc, "Follow-ups from the plan 9 browser check"). A CMS entry list node with no Model showed the raw zod message under the Model field.

**Cause:** `MenuTreeValidator.validateKnownNode` (`packages/navigation-menus/src/api/features/MenuTreeValidator/MenuTreeValidator.ts:270-281`) copies `issue.message` from the node type's `dataSchema`. The schemas give no custom message for a missing or empty required id.

## Decision

Set a custom message in the zod schema itself (zod 4.6.7: `z.string({ error: "<text>" })` covers a missing value or wrong type; `.min(1, { error: "<text>" })` covers the empty string). Same text for both cases. No change to the validator, admin or other messages (max length, regex keep their current texts).

| Schema (file) | Field | Text |
|---|---|---|
| `packages/navigation-menus-cms/src/api/domain/CmsModelNodeData.ts` | `modelId` | "Choose a model." |
| `packages/navigation-menus-cms/src/api/domain/CmsEntryNodeData.ts` | `modelId` | "Choose a model." |
| same | `entryId` | "Choose an entry." |
| `packages/navigation-menus-cms/src/api/domain/entryListQuerySchema.ts` | `modelId` | "Choose a model." |
| `packages/navigation-menus-wb/src/api/domain/WbPageNodeData.ts` | `entryId`, `rootEntryId` | "Choose a page." |
| `packages/navigation-menus/src/api/nodeTypes/ExternalNodeType.ts` | `url` | "Enter a URL." |

## Task 1 (one commit)

- Change the six fields above.
- External `url`: the `min(1)` check gets `abort: true`, so an empty url gives one issue ("Enter a URL."), not also the refine's unsafe-URL message.
- `rootEntryId` gets "Choose a page." too; the admin shows only `entryId` errors, so it is never shown (harmless).
- Tests go in the existing node type tests: `packages/navigation-menus-cms/__tests__/cmsModelNodeType.test.ts`, `cmsEntryNodeType.test.ts`, `cmsEntryListNodeType.test.ts`, `packages/navigation-menus-wb/__tests__/wbPageNodeType.test.ts`, and the ExternalNodeType test under `packages/navigation-menus/__tests__/` (find it). Assert that `dataSchema.safeParse` of data without the field, and with the field `""`, gives exactly one issue on that path, with the exact text. For external `""`, assert exactly one issue.
- Run each changed test file by path, one at a time: `yarn test:ddb <path>`; exit 0.
- `yarn build -p @webiny/navigation-menus`, `-p @webiny/navigation-menus-cms`, `-p @webiny/navigation-menus-wb`.
- format:fix, lint:fix; commit `fix(navigation-menus): plain texts for missing node data`.
- Update the round 2 status doc follow-up line to DONE with the commit.

## Not in scope

- Admin-side required markers (C26, DS gap).
- Settings field messages.

Review (2026-12-14, architect): Approve. Corrections applied: tests in existing files; external url aborts after min.
