# P8 — Typing in the editor must not rebuild the review view model

Rules: `presenter-owns-component-state` (MobX details), `no-backwards-compat`.

Order: no dependency. It touches only the two `*UnsavedChanges` classes, which no O plan changes.
Suggested right after O8. It can land any time.

## 1. Problem

The finding holds for CMS. WB has the same shape for editor-state changes.

- **CMS.** The base form presenter's `vm` is a `computed` that returns a new object holding
  `form: this.form?.vm` and `toJS(this.entry)`
  (`app-headless-cms/src/presentation/contentEntries/form/ContentEntryFormPresenter.ts:99-135`).
  So it recomputes on every keystroke.
  - `CmsEntryUnsavedChanges.getRequestBlockReason()` reads `this.form.vm.isDirty`
    (`app-headless-cms-workflows/src/presentation/CmsEntryUnsavedChanges.ts:12-17`).
  - `TargetReviewPresenter.vm` calls it (`app-workflows/src/review/presentation/targetReview/TargetReviewPresenter.ts:104`).
    A MobX computed depends on what it reads, so it also depends on the whole base `vm`. Every
    keystroke rebuilds the review view model (`buildTargetReviewViewModel`) as a new object.
  - Every observer of `session.presenter.vm` re-renders on every keystroke: `CmsEntryReviewBar`,
    `CmsEntryReviewFormLock`, `CmsEntryReviewBlockedActions`, `CmsEntryReviewNewRevisionButton`,
    `ForcePublishNoticeDecorator`, `CmsEntryReviewScheduleMenuItem`
    (`app-headless-cms-workflows/src/Components/ContentEntryForm/`), and the revisions list
    through `CmsRevisionsListPresenterDecorator.ts:28-43`.
  - It happens for every non-singleton model, bound or not. The decorator tracks the review once
    a revision loads (`CmsEntryFormPresenterReviewDecorator.ts:66-109`), and the bar of an
    unbound model has status `noWorkflow`, but its `vm` is still rebuilt.
- **WB.** `WbPageUnsavedChanges` reads `editor.getEditorState().read().autoSaving`
  (`app-website-builder-workflows/src/features/editorReview/WbPageUnsavedChanges.ts:13-17`).
  `State.read()` returns the current state object (`app-website-builder/src/editorSdk/State.ts:28-30`),
  and every `update` swaps it. So the review `vm` is rebuilt on every editor-state change, not only
  when `autoSaving` flips.

## 2. Approach

Box the one boolean each class needs in a MobX `computed`. A computed of a primitive stops change
propagation when its value doesn't change. `TargetReviewPresenter.vm` then depends only on that
boolean, and is rebuilt only when "dirty" or "auto-saving" actually flips.

Alternative: skip review tracking for models without a bound workflow. Not needed after this fix.
The `noWorkflow` view model becomes stable. The decorator would also need the workflow list
before `init`, which P9 touches. Rejected for this plan.

## 3. Steps

1. `app-headless-cms-workflows/src/presentation/CmsEntryUnsavedChanges.ts`:
   - Add `import { computed } from "mobx";`.
   - Add the field
     `private readonly dirty = computed(() => this.form.vm.isDirty);`, with the comment
     `// Boxed: the form's vm changes on every keystroke, "dirty" rarely does.`
   - Read `this.dirty.get()` in `getRequestBlockReason()`.
   - The field initialiser runs after the constructor parameter property is assigned, so `form`
     is set.
2. `app-website-builder-workflows/src/features/editorReview/WbPageUnsavedChanges.ts`: same shape
   with
   `private readonly autoSaving = computed(() => this.editor.getEditorState().read().autoSaving === true);`
   and `if (this.autoSaving.get())`.

## 4. Tests

- `app-headless-cms-workflows/src/presentation/CmsEntryUnsavedChanges.test.ts`: add one case.
  - Build a form stub whose `vm` is an observable box.
  - Run `autorun` over `getRequestBlockReason()` and count the runs.
  - Replace `vm` with a new object that has the same `isDirty`: the count does not change.
  - Flip `isDirty`: it runs once.
- `app-website-builder-workflows/src/features/editorReview/WbPageUnsavedChanges.test.ts`: the same
  case, with an editor-state update that leaves `autoSaving` unchanged.

## 5. Risks and out of scope

- Low risk. The value read is the same; only change tracking narrows.
- The decorator's own `vm` (`CmsEntryFormPresenterReviewDecorator.ts:44-64`) still recomputes
  per keystroke. That is required, because it spreads the base `vm` that the form renders.
- Out of scope: the cost of `toJS(this.entry)` inside the base CMS `vm` on each keystroke
  (app-headless-cms).

## 6. Verification

```bash
yarn build -p @webiny/app-headless-cms-workflows --safe-replace 2>&1 | tail -30
yarn build -p @webiny/app-website-builder-workflows --safe-replace 2>&1 | tail -30
yarn test packages/app-headless-cms-workflows/src/presentation/CmsEntryUnsavedChanges.test.ts 2>&1 | tail -50
yarn test packages/app-website-builder-workflows/src/features/editorReview/WbPageUnsavedChanges.test.ts 2>&1 | tail -50
yarn test packages/app-headless-cms-workflows/src/presentation/CmsEntryFormPresenterReviewDecorator.test.ts 2>&1 | tail -50
```

Manual: in the CMS entry editor of a bound model, open React DevTools "Highlight updates". Typing
in a text field must not flash the review bar.

## Review corrections (apply these; they override the text above)

The boxing does stop the chain for observers that read only `presenter.vm`.

1. §1: replace the "Every observer of `session.presenter.vm` re-renders…" bullet with: "Observers that read only `presenter.vm` re-render: `EditorReviewBar`, `ForcePublishNoticeDecorator`, and the revisions list. The six content-form decorators (`CmsEntryReviewBar.tsx:16`, `CmsEntryReviewBlockedActions.tsx:19`, `CmsEntryReviewFormLock.tsx:44`, `CmsEntryReviewNewRevisionButton.tsx:23`, `CmsEntryReviewScheduleMenuItem.tsx:18`, `useCreateNewRevision.ts:35`) also read `formPresenter.vm`, which is a new object per keystroke, so they keep re-rendering with the form; out of scope."
2. Manual check: "Typing must not highlight `EditorReviewBar`; the surrounding form decorators still do."
