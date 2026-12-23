# Final check across all documents

Independent check at commit c41a49296e by a reviewer who had not worked on any document. Documents and code were read, nothing was run.

**No blockers.** No spec rule without a home. Verdict: ready after the edits below; phase 1 can start after edit 2, with 5, 7 and 8 as one-line clarifications.

| # | Severity | Finding | Fix |
| --- | --- | --- | --- |
| 1 | Important | After an automatic revert, links keep the result of the first run. If a second run fails early, items it never touched can be "restored" to an outdated state (phase 4). | The final check clears the earlier run results. |
| 2 | Important | Phase 1 uses the type `ReleaseStepResult`, which phase 3 creates. | Declare it in phase 1. |
| 3 | Minor | A redirect whose path was edited counts as "changed since the run", although undo changes only on/off. | Compare only whether it exists, is live, and which revision is live. |
| 4 | Minor | The documents disagree on whether the release steps are approved. | Record the owner's approval, then align. |
| 5 | Minor | Phase 1 both allows a missing SQL preset and requires SQL to pass. | Drop the exception. |
| 6 | Minor | On OpenSearch, filter values over 256 characters disappear. | Shorten the label. |
| 7 | Minor | The CMS adds `_id` to object values in place. | The mapper passes copies. |
| 8 | Minor | `ReleaseFindingCode` is used but not declared. | Add it to the shared values. |
| 9 | Minor | `overview.md` still called restoring without validation an open question. | Removed. |
| 10 | Minor | `overview.md` said all findings are in `reviews/`, but the reviews of phases 1 to 3 were not saved. | Sentence corrected. |

## User journeys

| Journey | Result |
| --- | --- |
| Page marked, scheduled, early check fails, fixed, goes out | Works |
| 3 items fail, retry, undo | Works |
| Custom step waits for a build and fails with revert | Works; the next run hits finding 1 |
| Redirect switched on, edited, release undone | End state right; the preview hits finding 3 |
| Revision replaced while the release is scheduled | Works |

**Not checked:** anything at run time, including the SQL preset for the new package; the design canvas; the license server; AWS behaviour. Admin components: relied on the saved reviews.
