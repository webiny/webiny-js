# O8 — Rule nits sweep (runs last)

Rules: `comments`, `one-import-per-line`, `no-multiline-ternaries`, `no-inline-conditional-spreads`,
`one-component-per-file`, `compose-css-class-names`, `error-codes-are-app-entity-error`,
`no-backwards-compat`.

Packages: api-workflows, api-headless-cms-workflows, api-website-builder-workflows, app-workflows,
app-headless-cms-workflows and app-website-builder-workflows.

**Order: run after O2, O3 and O6.** Those plans delete or rewrite hundreds of the files this sweep
touches. Running it first would create conflicts in every one of them.

## 1. Problem

Counted on this branch. The finding's counts are low by a factor of 2–4:

| Nit                                                    | Finding | Measured (6 packages)                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------ | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Multi-name imports                                     | ~96     | 369 in `src/` (api-workflows 198, api-cms 92, api-wb 62, app 11+2+4); ~1,500 including `__tests__`                                                                                                                                                                                                                                                              |
| `/** */` blocks                                        | —       | 2,148 (1,323 api-workflows, 482 api-cms, 335 api-wb; ≤ 7 in each app package)                                                                                                                                                                                                                                                                                   |
| Multi-line ternaries (`^\s+\? `)                       | ~36     | ~78 (43 / 7 / 3 / 15 / 3 / 7)                                                                                                                                                                                                                                                                                                                                   |
| Inline conditional spreads (`...(x ? {…} : …)`)        | ~16     | ~21 (19 in api-workflows)                                                                                                                                                                                                                                                                                                                                       |
| Planning ids in `src/` (R/D/Q/QBZ, plus A/B/spec/Task) | ~1,000  | 3,696 references on 2,793 lines; **36 of them are in public GraphQL schema descriptions** (`api-workflows/src/graphql/WorkflowsSchemaFactory.ts` 27, `api-website-builder-workflows/.../WebsiteBuilderWorkflowsSchemaFactory.ts` 7, `api-headless-cms-workflows/.../CmsWorkflowsSchemaFactory.ts` 2, e.g. `:130 "…needs workflows editor or reassign (R258)…"`) |

Specific items checked:

- One component per file:
  - `app-workflows/src/editor/presentation/editor/components/ModelPanel.tsx:50` (`ModelRow`, 84
    lines, own props).
  - `StepTypePicker.tsx:21` (`TypeCard`, 63 lines).
  - `review/presentation/reviewDetails/components/ReviewDetailsDrawer.tsx:47`
    (`ReviewDetailsDrawerView`, reactive).
  - `review/presentation/requestReview/components/RequestReviewDialog.tsx:56`
    (`RequestReviewDialogView`, reactive).
  - `settings/presentation/components/SettingsUserCell.tsx:20,34` (`SettingsMutedText` exported,
    `SettingsUserAvatar` 43 lines).

  All confirmed. None fits the "tiny presentational piece" exception.

- Template-literal className: `StepDropIndicator.tsx:24`
  (``className={`pointer-events-none absolute inset-x-0 z-10 ${position}`}``). It is the only one
  found.
- Dead view-model fields. No `.tsx` reads them; only presenters and tests do:
  - `moveDisabledReason` (`review/presentation/targetReview/abstractions.ts:129`,
    `getEditorRules.ts:22,38,48,57`).
  - `hasPicker` (`review/presentation/requestReview/abstractions.ts:30`,
    `RequestReviewPresenter.ts:110`).
  - `contentTypeApp` (`review/presentation/reviewList/abstractions.ts:89`,
    `ReviewListPresenter.ts:748`).
- "Dead exports". This is **overstated**: these are exported but used only in their own file
  (plus tests), so the problem is an unneeded `export`, not dead code:
  - `PICKER_OPTION_LIMIT` (`components/picker/limitPickerOptions.ts:3`).
  - `ACTIVE_REVIEW_WARNING_TITLE` (`review/trash/buildActiveReviewWarning.ts:6`).
  - `SKIPPED_PERSON_LABEL` (`buildReviewDetailsViewModel.ts:76`, also read by its test).
  - `RULES_FIELD_NAME` (`stepDrawer/countLayoutErrors.ts:15`).
  - `MISSING_ANSWER_MESSAGE` (`gateway/requireEnvelopeData.ts:8`).

  Truly dead: app `ReviewActiveOnTrashError` (`app-workflows/src/domain/review/errors.ts:222`),
  which only `ActiveReviewGuard.test.ts` imports.

- Error codes:
  - `Workflows/{Assignment,Review,Settings,Workflow}/Persistence` (`api-workflows/src/domain/*/errors.ts`).
    Repo-wide, the `PersistenceError` form is used 40 times and `Persistence` 14 times; the rule
    names `PersistenceError`.
  - Also found, not in the finding: `Workflows/*/Validation` (3 codes; repo-wide `ValidationError`
    is 34 to `Validation`'s 18, and the rule names `ValidationError`).
  - The codes are referenced in 69 files across the six packages, mostly `__tests__`.
- Duplicated copy: 57 user-facing strings of 25 or more characters appear in more than one file
  in the app packages. Examples: "The server did not respond. Try again in a moment." (3 times),
  "No automations are available for this model." (3), "Content updated by {step}" (3).

## 2. Approach

Prefer enforcement over a one-off sweep. Add the rules that an AST check can decide to the
existing jsPlugin `oxlint-plugins/webiny.ts`. It already hosts two rules and is wired in
`.oxlintrc.json:4`. The oxlint 1.95 JS plugin API exposes `sourceCode.getAllComments()`
(`node_modules/oxlint/dist/plugins-dev.d.ts:3327`).

Enable the rules **only for the six workflows packages**, through an `overrides` entry like the
existing `no-await-in-loop` one (`.oxlintrc.json`, last override). That way the repo-wide lint does
not go red. Use `oxlint --fix` where a fix is safe, and hand edits for the rest.

| Nit                                        | Enforce with                                                                                                                                                                                                                                     | Autofix                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Multi-name imports                         | new `webiny/one-import-per-line`: `ImportDeclaration` with more than one `ImportSpecifier`. A default plus one named is also two.                                                                                                                | yes: split into one declaration per specifier, keep `type`              |
| Multi-line ternaries                       | new `webiny/no-multiline-ternary`: `ConditionalExpression` whose `loc.start.line !== loc.end.line`. The built-in `no-nested-ternary` also exists; enable it too.                                                                                 | no (needs an `if`)                                                      |
| Inline conditional spreads                 | new `webiny/no-inline-conditional-spread`: `SpreadElement` inside `ObjectExpression` whose argument is a `ConditionalExpression`, a `LogicalExpression`, or a `TSAsExpression` of one                                                            | no                                                                      |
| `//` runs that should be `/* */`           | new `webiny/comment-style`, part (a): two or more consecutive `Line` comments on adjacent lines, not directives                                                                                                                                  | yes                                                                     |
| Missing trailing period                    | `webiny/comment-style`, part (b): the last non-empty text of a comment must end with `.`, `?`, `!` or `:`. Skip directives (`oxlint-`, `eslint-`, `@ts-`, `prettier-ignore`), lines that are only code-like (`=>`, `{`, `;` at the end) and URLs | yes, only when the last character is a letter, digit, `)` or a backtick |
| One component per file                     | built-in `react/no-multi-comp`. Its only option, `ignoreStateless`, ignores every function component, so enable it without options and use a disable comment for the rare tiny piece                                                             | no                                                                      |
| Template-literal className                 | new `webiny/no-template-classname`: `JSXAttribute` named `className` whose value is a `TemplateLiteral` with expressions, or a `BinaryExpression` with `+`                                                                                       | no                                                                      |
| Planning ids                               | new `webiny/no-planning-ids` on comments and string literals: `/\b(R\d{1,3}[a-z]?                                                                                                                                                                | D\d{1,3}                                                                | Q\d{1,3}(\.\d+)? | QBZ-\d+)\b/` | no (script below) |
| `/** */` blocks                            | see DECISION NEEDED 2                                                                                                                                                                                                                            | —                                                                       |
| Dead fields, unneeded exports, codes, copy | not lintable without type information or a project-wide index                                                                                                                                                                                    | hand edits                                                              |

oxfmt cannot enforce any of these. It formats them; it does not forbid them.

Alternatives considered:

- A one-off sweep with no lint rules: rejected, because the nits come back with the next feature.
- Enabling the new rules repo-wide: rejected for this plan. That is a decision for all packages,
  and it would add thousands of findings elsewhere. Note it as a follow-up.

**DECISION NEEDED 1: planning ids.** About 3,700 references point at private planning documents
(R152, D132, QBZ-…) that readers of the repo can't open. The options:

- (a) Remove the ids and keep the explanatory text. **Recommended.**
- (b) Remove the ids and the sentences that only restate a decision.
- (c) Keep them.

Under any option, the 36 ids in GraphQL `description` strings must go: they are served by schema
introspection to API users. Also check that `users-import-from-webiny` is satisfied, since no
description names an `@webiny/*` package.

**DECISION NEEDED 2: `/** */` blocks.** `comments.md` asks for `/* */` on multi-line comments, but
2,148 `/** */` blocks give TypeScript hover docs on the exported abstractions and types of the API
packages, and `/* */` does not. Repo-wide, api-core and api-headless-cms alone have 1,558 such
blocks. The options:

- (a) Keep `/** */` on exported declarations and interface members, and convert the rest. The
  rule allows `/**` only directly before an `export` or a class or interface member.
  **Recommended.**
- (b) Convert all of them.
- (c) Treat `/** */` as a form of `/* */` and change nothing.

Record the outcome as a line in `ai-context/code-style/comments.md`.

## 3. Steps

Each phase is one commit.

### Phase 1 — Lint rules (2 files: `oxlint-plugins/webiny.ts`, `.oxlintrc.json`)

1. Add the six rules from the table to `oxlint-plugins/webiny.ts`: `one-import-per-line`,
   `no-multiline-ternary`, `no-inline-conditional-spread`, `comment-style`,
   `no-template-classname` and `no-planning-ids`.
   - Each is a `{ meta: { messages, fixable? }, create(context) }` object like `noInlineClass`.
   - Document each in the header comment, as the existing two are.
   - `no-planning-ids` checks comments through `context.sourceCode.getAllComments()`, plus
     `Literal` and `TemplateElement` nodes.
   - `comment-style` uses `getAllComments()` and checks `comment.type` and `comment.loc`.
2. In `.oxlintrc.json`, extend the existing override for the workflows packages:
   - Use `files`: `packages/{api-workflows,api-headless-cms-workflows,api-website-builder-workflows,app-workflows,app-headless-cms-workflows,app-website-builder-workflows}/{src,__tests__}/**/*.{ts,tsx}`.
   - Add the six `webiny/*` rules plus `"no-nested-ternary": "error"` and
     `"react/no-multi-comp": "error"`.
   - Start them at `"warn"`. `yarn lint` runs with `--deny-warnings`, so set them to `"warn"` only
     in this commit and switch them to `"error"` in phase 6. Keep `import/no-duplicates` off,
     because it conflicts with `one-import-per-line`.
3. Self-test: add a fixture folder only if the existing two rules have one (`grep -rl
   "no-inline-class" oxlint-plugins`). If they don't, verify by running the rules against the
   packages (phase 2) and reading the counts.

### Phase 2 — Autofix pass (≈ 1,000 files, no hand edits)

```bash
npx oxlint --fix packages/workflows packages/workflows-cms packages/workflows-wb packages/workflows packages/workflows-cms packages/workflows-wb
npx oxfmt packages/workflows packages/workflows-cms packages/workflows-wb packages/workflows packages/workflows-cms packages/workflows-wb
```

This fixes imports, `//` runs and trailing periods. Review the diff for comment periods appended
after code-like text, and revert any that read wrong.

### Phase 3 — Planning ids (per the decision; ≈ 1,100 files)

1. Script it, in the scratchpad, never committed:
   - Delete every parenthetical made only of ids, separated by commas: `\s*\((ID)(,\s*ID)*\)`,
     where `ID` also covers `A\d+`, `B\d+( design \d+)?`, `D\d+ point \d+`, `spec [\d.]+`,
     `Task \d+` and `(design )?README \d+`. That covers about 2,770 of the 3,696 references.
   - Run it over `src/` and `__tests__/` of the six packages.
2. Hand edit what is left (about 900 references inline in sentences: "the R212 note", "R41:",
   "Q68.5"). Use the `no-planning-ids` lint output as the work list, and rewrite each sentence so
   it reads without the id.
3. GraphQL descriptions first, in their own commit, so that part can ship even if the rest waits:
   `WorkflowsSchemaFactory.ts`, `WebsiteBuilderWorkflowsSchemaFactory.ts` and
   `CmsWorkflowsSchemaFactory.ts`. Then check the schema snapshot tests, if any
   (`grep -rl "toMatchSnapshot\|printSchema" packages/api-*-workflows/__tests__`).
4. Test names (`it("… (R41)")`) follow the same rule.

### Phase 4 — Hand fixes the linter reports (≈ 120 sites)

1. Multi-line ternaries (~78) become `if` statements or an early-return function, per
   `no-multiline-ternaries.md`.
2. Inline conditional spreads (~21) become an `if` that assigns the key, per
   `no-inline-conditional-spreads.md`.
3. One component per file:
   - `ModelRow` moves to `ModelRow.tsx` and `TypeCard` to `StepTypeCard.tsx`.
   - `ReviewDetailsDrawerView` and `RequestReviewDialogView` each move to their own `*View.tsx`.
   - `SettingsMutedText` and `SettingsUserAvatar` each move to their own file.

   If O3 has already moved `ModelPanel` and `StepTypePicker` under new folders, use those paths.

4. `StepDropIndicator.tsx:24` becomes
   `className={cn("pointer-events-none absolute inset-x-0 z-10", position)}`, with `cn` from
   `@webiny/admin-ui`.
5. `/** */` per DECISION NEEDED 2:
   - Option (a): convert non-exported, non-member blocks with a script. The `/**` becomes `/*`,
     and the `*` body lines stay.
   - Option (b): convert all of them.

### Phase 5 — Dead code, codes and copy (≈ 90 files)

1. Delete the dead view-model fields:
   - `moveDisabledReason`: the interface field, the four assignments in `getEditorRules.ts`, and
     `testing/createTargetReviewViewModel.ts:32`. Delete `moveReason` in `getEditorRules.ts` if
     nothing else reads it.
   - `hasPicker`: the interface field, `RequestReviewPresenter.ts:110`, and the test assertion at
     `RequestReviewPresenter.test.ts:293`.
   - `contentTypeApp`: the interface field, `ReviewListPresenter.ts:748`, and
     `ReviewListPresenter.test.ts:169`. Delete `WIDGET_APP_LABELS` if it becomes unused.
2. Drop `export` from `PICKER_OPTION_LIMIT`, `ACTIVE_REVIEW_WARNING_TITLE`, `RULES_FIELD_NAME` and
   `MISSING_ANSWER_MESSAGE`. For `SKIPPED_PERSON_LABEL`, drop the export and make the test assert
   the literal `"A person"`.
3. Delete the app class `ReviewActiveOnTrashError` (`app-workflows/src/domain/review/errors.ts:222`)
   and the `ActiveReviewGuard.test.ts:215-230` case that constructs it. If that case asserts that
   an API error is recognised by code, keep it and assert with `error.is("Workflows/Review/ActiveReviewOnTrash")`
   instead.
4. Rename the error codes on both sides in one commit (the API sends, the admin declares):
   - `Workflows/{Assignment,Review,Settings,Workflow}/Persistence` becomes `…/PersistenceError`.
   - `Workflows/*/Validation` becomes `…/ValidationError`.
   - The script is
     `grep -rlE '"Workflows/[A-Za-z]+/(Persistence|Validation)"' packages/{api,app}-*workflows packages/ai-powerups | xargs sed -i '' -E 's#"(Workflows/[A-Za-z]+)/(Persistence|Validation)"#"\1/\2Error"#g'`.
   - Check `ai-powerups` and e2e tests too (`grep -rl` the old codes under `e2e/`).
5. Duplicated copy: for each of the 57 strings, if the copies are in one feature, move the string
   onto that feature's existing messages object (`stepFormMessages.ts`, `reviewErrorMessages.ts`).
   Copies across features stay (`no-free-standing-helpers`: the same lines in several places are
   fine). Only the 3 to 5 strings that state one rule twice need a fix, for example the server
   timeout message. Do not create a global copy file.

### Phase 6 — Turn warnings into errors (1 file)

Set the phase 1 rules to `"error"` in `.oxlintrc.json`, then run `yarn lint`.

## 4. Tests

- No behaviour changes, except phase 5.4 (error codes, a contract change). The existing tests
  break only where they assert the old code strings or the deleted fields; update them in the
  same commit.
- No new test files. The lint rules are verified by running them; phase 1 notes the fixture
  question.

## 5. Risks and out of scope

- **Conflicts.** This plan touches most files in six packages. Run it on a quiet branch after
  O2, O3 and O6 are merged, and land each phase quickly.
- **Error code rename is a contract change** for any external client that matches
  `…/Persistence` or `…/Validation`. That is acceptable under `no-backwards-compat`; mention it in
  the PR description.
- **Autofix of comment periods** can produce `foo().` after commented-out code. The fix skips
  code-like endings, and the phase 2 diff review catches the rest.
- **JS plugin performance.** `getAllComments()` on about 3,000 files adds lint time. Measure
  `time yarn lint` before and after; if it is above about 20%, keep `comment-style` as a
  pre-merge check only.
- Out of scope: enabling the new rules for other packages; rewriting comment text beyond removing
  ids; a dead-export tool (knip is not in the repo).

## 6. Verification

```bash
npx oxlint --deny-warnings packages/workflows packages/workflows-cms packages/workflows-wb packages/workflows packages/workflows-cms packages/workflows-wb
yarn format:check
yarn lint

yarn build -p @webiny/api-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/api-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30

WEBINY_STORAGE=sql yarn test packages/workflows 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-cms 2>&1 | tail -50
WEBINY_STORAGE=sql yarn test packages/workflows-wb 2>&1 | tail -50
yarn test packages/workflows 2>&1 | tail -50
yarn test packages/workflows-cms 2>&1 | tail -50
yarn test packages/workflows-wb 2>&1 | tail -50
```

The full-package test runs are deliberate here: the sweep touches every file. Run them one at a
time, and check that the storage runs do not report `N skipped`.

These must print nothing:

```bash
cd packages
grep -rnE '"[^"]*\b(R[0-9]{2,3}|D[0-9]{2,3}|QBZ-[0-9]+)\b' api-workflows/src/graphql api-headless-cms-workflows/src/graphql api-website-builder-workflows/src/graphql
grep -rnE '"Workflows/[A-Za-z]+/(Persistence|Validation)"' api-*workflows app-*workflows ai-powerups/src
grep -rnwE "moveDisabledReason|hasPicker|contentTypeApp" app-workflows/src
grep -rn 'className={`' app-workflows/src app-headless-cms-workflows/src app-website-builder-workflows/src
```

## Ordering correction

O8 runs after O1 and O7 as well as O2, O3 and O6: O1 adds `ReviewActionsSchemaFactory` and O7 changes the error plumbing, and both use the old `…/Persistence` codes that O8 renames.

## Review corrections (apply these; they override the text above)

Feasibility verified on oxlint 1.95.0 (fixable JS-plugin rules, `getAllComments()`, `overrides` scoped to the six packages, `react/no-multi-comp` catches `createReactiveComponent`).

1. Step 2: add a NEW override; extending the existing one would apply `no-await-in-loop` to the app packages and `__tests__`.
2. `yarn lint` runs `oxlint --deny-warnings` (`package.json:114`), so "warn" fails the pre-commit step. Phase 1 adds the rules to the plugin only; each later phase enables its rules as "error" in the commit that clears them (phase 2 `one-import-per-line` + `comment-style`; phase 3 `no-planning-ids`; phase 4 the rest). Build work lists with a local, uncommitted "warn". Delete phase 6.
3. `react/no-multi-comp`: 40 findings in the 3 app packages, 29 in `*.test.tsx`/`testing/`; exclude those in a separate override. Add to 4.3: `TestRoutingInputs.tsx:49`, `CmsContentReviewsSidebarItem.tsx:34`, `WbContentReviewsSidebarItem.tsx:29`. `createDecorator` inner components (`CmsEntryReviewFormLock.tsx:41`, `CmsReviewMoveEntryAction.tsx:64`) get a disable comment with a reason.
4. Line 92: escape the regex `|` as `\|` or move the regex below the table.
5. `comment-style` (a): skip trailing comments (a token before the comment on the same line).
6. Step 5.1: `moveDisabledReason` is also in `buildTargetReviewViewModel.ts`, its `.test.ts`, and `getEditorRules.test.ts`.
7. Step 5.4: match backtick-quoted codes too (`["'\`]`); 4 `` `Workflows/Workflow/Validation` `` references exist.

## Owner decisions (2026-12-14)

Supersedes DECISION NEEDED 1 and 2. Remove all comments in the workflows packages except lint directives
(`oxlint-disable…`, `@vitest-environment`) and rare "why" comments the code cannot express (a workaround, a
load-bearing order). Planning ids go everywhere, including GraphQL descriptions. Exported-type `/** */` docs go too.
Update `ai-context/code-style/comments.md` to state this rule. Code that needs a comment to say what it does should
be rewritten instead.
