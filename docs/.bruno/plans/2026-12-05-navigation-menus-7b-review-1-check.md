# Navigation Menus 7b — check of review 1 revision

Plan: `docs/.bruno/plans/2026-12-05-navigation-menus-7b-menu-editor.md` at `e8175bf583` (diff from `2db76caf5e`). Review: `2026-12-05-navigation-menus-7b-review-1.md`. Read only, no tests or builds run. The three user decisions of 2026-12-05 are taken as given.

**Verdict: ready with fixes.** 31 of 33 review findings are applied, 2 partly (I1, M4). The revision adds 12 new problems: 5 important (N1–N5), 7 minor (N6–N12). All are plan text; none needs an API change.

Paths are under `packages/` unless they start with `docs/`.

## Review findings

| Id | State | Note |
|---|---|---|
| C1 | Applied | Adoption rule in Decision 5, `adoptsWriteMenu`, three tests in Tasks 11 and 13. The rule itself leaves one case open: N1. |
| C2 | Applied | Build status in the load `Promise.all`, `getMenuCopies(menuId)`, root language from `languages` (Decisions 5, 18; Task 9). |
| I1 | Partly | Reload after deleting the latest, dirty refusal, build refresh and `"openLatest"` are in. Deleting the latest from a revision view is not handled: N5. |
| I2 | Applied | One layer, focus wrapper, `preventDefault`, `disabled`, search-input test. The layer cannot fire in the real admin as written: N3. |
| I3 | Applied | `droppable` rule, Task 2 tests, "<n> generated" Tag. |
| I4 | Applied | `moveNodeTo` boolean, throw on reject, `dropIndex`, no moves while searching, `isSamePosition`, filtered `visibleOrder`. |
| I5 | Applied | `splitTombstones`, separate `tombstones`, Task 11 test. |
| I6 | Applied | `nodes.length` for both counts, `totalCount` unused, over-limit case stated and tested. |
| I7 | Applied | `movedNodeIds` in `src/shared`, re-export, constraint grep updated. Test wording: N10. |
| I8 | Applied | Four `*Position` helpers, `"readOnly"` removed from `MoveRefusal`. |
| I9 | Applied | Listing follows the user decision; `changeNodeType` clears `overrides` / `expandPlacement`, refusal, confirm, tests (Decision 23). Two loose ends: N11. |
| I10 | Applied | Decision 22. One gap in `EditorHost`: N8. |
| I11 | Applied | `IFormModelConfig`, injected factory, local test factory, no client rules, value tests. Two API details: N9. |
| I12 | Applied | `stopped` = `outdated`, `buildStatusState(status, menuId)`. |
| I13 | Applied | Returned tree adopted, commands off while `saving`, flag test. |
| I14 | Applied | Internal until 7c (user decision); export test moved to the 7c note in Task 23. |
| I15 | Applied | `neutral-light` placeholder, no error row, `Tree.Item.Placeholder`, aria-label on the wrapper. |
| M1 | Applied | Three API files listed; `MAX_TITLE_LENGTH` and the validator untouched. |
| M2 | Applied | No menu title in Tasks 3, 4, 9, 11; noted for 7d. |
| M3 | Applied | `TextWithTime`, `TimeAgo` in views. |
| M4 | Partly | Sync-written revisions and the toolbar status are settled. `locked` was added to the DTO, but the API type has no such field: N4. |
| M5 | Applied | `setExpandedIds(ids)`, ancestors opened on select. |
| M6 | Applied | "Nothing to publish" reason. |
| M7 | Applied | No-edits variant and singular sentence. The delete case it adds cannot occur: N6. |
| M8 | Applied | Task 23 list extended. |
| M9 | Applied | Read-only `save()` / `publish()` / `mod+s` tests, language switch through the guard. |
| M10 | Applied | Node form panel is Task 18; sub-presenters own their state. |
| M11 | Applied | `LocalStorage` injected; path and `get` / `set` match `app/src/features/localStorage/abstractions.ts:50-56`. |
| M12 | Applied | Not required without a registration. |
| M13 | Applied | `MenuList/abstractions.ts` listed; toast in `MenuRowActions`. |
| M14 | Applied | Deferred to 7c with the export, stated in Decisions 3, 4 and Task 23. |
| M15 | Applied | Both cases stated in Decision 10. |
| M16 | Applied | `total` excludes never-built languages. |

## New findings

### Important

**N1 — Unpublish from a dirty editor drops the unsaved edits**
- **Where:** Decision 5 (adoption rule), Task 13 (`unpublish`, row rules).
- **Problem:** When the published revision is the latest one, the unpublish result has `menu.id === token.latestRevisionId`, so the rule replaces the working tree with the returned tree. "Unpublish" has no dirty rule, so a dirty editor loses its edits without a dialog. The Task 13 tests cover only the newer-draft case.
- **Evidence:** `navigation-menus/src/api/features/UnpublishMenu/UnpublishMenuUseCase.ts:75-90` (returns the published revision and a fresh token).
- **Fix:** Publish and unpublish results never replace the working tree: they adopt the token, status and version, and set `loadedTree` from the returned tree only when adopted. Only `updateMenu` and reloads replace the working tree. Add the test "dirty editor, published is latest, unpublish keeps the edits".

**N2 — A quiet reload overwrites edits made while its read is in flight**
- **Where:** Decision 5 ("Quiet reload"), Task 12 (reaction), Task 13 (reload after deleting the latest).
- **Problem:** The conditions (`!dirty && !saving && dialog === null`) are checked when the read starts. The read shows no overlay and tree commands stay on, so an edit made before it returns is replaced by the adopted tree. Decision 22 drops only superseded `load` results.
- **Fix:** Check the same conditions again when the read returns and drop the result when any fails or a newer `load` started. Add the test to `MenuEditorPresenter.reload.test.ts`.

**N3 — The editor hotkey layer never fires under the admin layout**
- **Where:** Decision 10, Task 17 (`useEditorHotkeys`, "one `zIndex`").
- **Problem:** `useHotkeys` runs only the handlers of the highest registered `zIndex`. The command palette is mounted in the admin layout and keeps a layer at 90 registered while closed. The plan names no value: below 90 nothing fires, above 90 `mod+k` is dead while the editor is open. The jsdom test has no palette and passes either way. Also the hook's effect depends on `keys` only, so a memoised `keys` object does not apply a `disabled` change.
- **Evidence:** `app-admin/src/hooks/useHotkeys.ts:22-33, 98-115`; `app-admin-ui/src/Layout.tsx:69`; `app-admin-ui/src/CommandPalette/usePaletteHotkeys.ts:55-77`; `app-admin-ui/src/CommandPalette/constants.ts:7`.
- **Fix:** Tree keys go on `NodeTreeFocusArea` as `onKeyDown` (they act only when the wrapper has focus anyway, and it removes the `activeElement` check). `mod+s` either joins the palette layer (same `zIndex` merges handlers, `useHotkeys.ts:41-54`) or uses its own `keydown` listener in `useEditorHotkeys`; state which. Render the view inside the layout with the palette in one Task 17 test, or name the browser-check step as the proof.

**N4 — `locked` is not a field of a revision list item**
- **Where:** Task 5 (`MenuRevisionItem.locked`, "mapping with `locked`"), Task 13 ("`locked` drafts show Draft", test "locked revisions").
- **Problem:** The gateway would select a field the schema does not have; the query fails at runtime and the fake client test cannot see it. Decision 1 forbids an API change.
- **Evidence:** `navigation-menus/src/api/graphql/NavigationMenuSchema.ts:177-183` (`id`, `version`, `status`, `savedOn`, `savedBy`); `locked` exists only on `NavigationMenu` (`:105-119`).
- **Fix:** Remove `locked` from `MenuRevisionItem`, the Task 5 test and Task 13; `statusText` comes from `status` alone.

**N5 — Deleting the latest revision from a revision view leaves a stale editor**
- **Where:** Task 13 (`deleteRevision`: "the deleted id was the latest in the latest view → quiet reload").
- **Problem:** The drawer offers "Delete" on the latest revision in a revision view too (never dirty there). Nothing reloads: the token keeps the deleted `latestRevisionId`, so the next drawer action is rejected, and when the viewed revision becomes the latest the editor stays read-only on a `revision` route.
- **Evidence:** `navigation-menus/src/api/features/DeleteMenuRevision/DeleteMenuRevisionUseCase.ts:67-73`.
- **Fix:** After deleting the latest revision in any view, call `load` again with the current route params (a revision view then resolves the new latest). Add the test.

### Minor

**N6 — A revision delete has no token and cannot be stale**
- **Where:** Decision 7 ("or a revision delete"), Decision 11 ("delete use the token of the latest revision"), Task 5 test (`NAVIGATION_MENU_STALE` passed through), Task 13 ("stale → `StaleDialog`" on delete).
- **Evidence:** `DeleteMenuRevision/abstractions.ts:12-17` (no stale error), `DeleteMenuRevisionUseCase.ts:29` (`execute(revisionId)`), `NavigationMenuSchema.ts:422`.
- **Fix:** Remove the delete case from those four places.

**N7 — "Publish" on the latest revision in the drawer**
- **Where:** Task 13 (`publishRevision`: "rollback; mode-switch dialog first for publishing copies"), Task 20 ("for the latest revision it is the normal publish").
- **Problem:** Nothing says which method runs. `publishRevision(latest)` on a publishing copy would show the rollback dialog although the server switches the mode only on a rollback, and it would skip the save-first step when dirty.
- **Evidence:** `PublishMenu/PublishMenuUseCase.ts:78-93` (`isRollback`).
- **Fix:** State in Task 13 that `publishRevision` with the latest id calls `publish()`, with no dialog; add the test.

**N8 — Three things used before the task that defines them**
- Task 11 test "publish refused … while building": the build presenter arrives in Task 12. Move the assertion to Task 12.
- Task 16 test "Add node opens the type dialog state": `openAddNode` and the `addNode` dialog member are added in Task 19. Move both to Task 10.
- Task 13 rows disable "Publish" while building, but `EditorHost` exposes `vm` only and `MenuEditorVm` has no build state. Add `building` to `MenuEditorVm` (Task 12).

**N9 — FormModel details in Task 15**
- `registry.dateTime()` does not exist; the method is `datetime()`, date-only by default with a `YYYY-MM-DD` value (`app-admin/src/features/formModel/fieldTypes/DateTimeFieldType.ts:26-39, 553`).
- `afterChange` is a field builder method (`abstractions.ts:948`), so the presenter cannot wire it onto a finished config. `buildNodeFieldsForm(fields, values, readOnly)` needs a fourth parameter, a named change callback, or the wiring must be stated.

**N10 — "Reports only the moved node" depends on the fixture**
- **Where:** Task 1 Step 1, Task 3 Step 1 ("moving Blog among five siblings reports only Blog").
- **Problem:** With the body kept unchanged, a node moved up by one place is not reported; its neighbour is (tie rule).
- **Evidence:** `navigation-menus/src/api/domain/movedNodeIds.ts:26-28`.
- **Fix:** State the fixture: the node moves at least two places, or down by one.

**N11 — Type change and form panel wording**
- Decision 23 confirms on "non-empty `data`". A new `external` node has `{ url: "" }`, so a node nobody filled in asks for a confirm. Define it as `data` different from the old type's `defaultData()`.
- Task 18 lists the "Node type" `Select` for `editable` / `readOnly` only, while its test expects the `Select` on a `noForm` node. Add the `Select` to `noForm`.

**N12 — Cross-reference**
- Decision 12 lists Task 12; that task has nothing of the mode switch. Should read Tasks 13, 19.

## Checked and right

Admin-ui `Tree` (`onChangeOpen` list, `onDrop` throw path, `canDrop` target only, `Tree.Item.Placeholder`, root id `"0"`, open state follows `defaultOpenNodeIds`), `TimeAgo` (`datetime`), Tag variants used, `FormModelFactory` / `IFormModelConfig` / `setErrors`, the test factory helper, `LocalStorage` path, transient feature precedent, `TaskControl.ts:88-95`, publish / unpublish results, build status `languages` and `outdated`, preview limit and `totalCount`. Task numbers in Decisions, Global Constraints and Review Focus match the 23 tasks except N12.
