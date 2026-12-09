# Navigation Menus — answers to design questions (round 1)

## Limits and generated nodes

1. **20-list-node limit.** Disable the list node types in "Add node" and say why ("This menu already has 20 lists"). Do not block saving: a sync from the original can push a copy over the limit, and the editor must still be able to save.
2. **Cap per list node.** Yes. The editor sets a limit per list node; the hard maximum is 100, the default 10. In the tree preview show the first 5, then "Show all (n)".
3. **Folder filter.** Applies to both page lists and CMS entry lists. "This folder only" (no subfolders) is the rule for both.
4. **"Query no longer valid".** Three causes, and the backend says which one and which field:
   - a field used in the filter or sort was removed from the model;
   - a field's type changed, so the operator or value no longer fits;
   - an operator is no longer allowed for that field.
   A removed model is a different state: the node is "broken", like a deleted page.
5. **Raw mode.** JSON, in the CMS filter format, for example `{ "category": "energy", "price_gte": 10, "OR": [ … ] }`. The backend validates it on save. An error is a list of `{ path, message }`, so show each message next to the key it refers to.
6. **Filterable fields endpoint.** Yes. Per field it returns: id, label, value type (text, number, boolean, date, choice with its options), allowed operators, and whether it is sortable. It also returns the maximum limit.

## Tree

7. **Maximum depth.** 10 levels of hand-made nodes (the 5 in the brief was what the benchmark needs, not the limit). Generated nodes add one level below a list node and do not count; in-line generated nodes add none.
8. **"Unknown type" node.** It can be moved and deleted. It cannot be edited and its type cannot be changed (its data belongs to an app that is not installed). It keeps its children in the editor; on the website the node and everything under it are hidden.
9. **"Moved by sync".** Clears when the editor edits or moves that node, or dismisses it ("Mark as reviewed"). Not on saving other nodes and not on publish.

## Settings and URLs

10. **Inherited settings.** Base URL and the CMS URL patterns (default entry pattern, default model pattern, per-model patterns). Apps can add their own settings, and those inherit the same way. Trailing slash is an inherited setting too, with three values: leave as built (default), always add, always remove. It can be set site-wide, per language and per menu, not per node and not per model (a URL pattern can simply end with a slash). It never changes external links typed in full, anything after `?` or `#`, or URLs ending in a file name.
11. **Per-node override.** Only settings the node's type marks as overridable. Today that is the URL patterns on CMS nodes. Base URL cannot be overridden on a node.
12. **Placeholders and preview.** Yes to both: one endpoint lists the placeholders for a model, another renders a preview URL for a real entry (a chosen one, or the latest published one). Placeholders are the model's own top-level text and date fields plus `modelId`, `language`, the entry ids and the entry dates. References such as `category.slug` are not supported in this version.
13. **"Risky" placeholders.** The backend decides and returns warnings with the validation result; the UI only displays them. Current warnings:
    - `lastPublishedOn` — the URL changes every time the entry is republished;
    - the model's title field — the URL changes when the entry is renamed;
    - a pattern with no placeholder that is unique per entry — every entry gets the same URL.
14. **"Code changed since the last build".** It says what kind of thing changed, with names: node types added or removed, node fields changed, settings changed, CMS models changed.

## Copies and sync

15. **Manual mode indicators.** Two different ones:
    - "Original has changes": the original's published content differs from what this copy last synced (any change: structure, targets or text).
    - "Sync recommended": a revision of this copy was deleted, so synced changes may be missing.
16. **Identifier (slug) conflict.** Checked on the server when the identifier is submitted (create, rename, detach, duplicate). A check-as-you-type endpoint is available too. Copies never count as a conflict: they share the identifier by design. A conflict is only between different menus. The "slug conflict" state on a menu is a rare after-the-fact case of the same thing.
17. **Bulk "Mark as translated".** Clears only "needs translation". "Missing translation" clears by itself when the page gets a version in that language, or when the editor picks another target.
18. **Copy revisions.** Yes, each copy has its own revisions and can be rolled back independently. Rolling back a copy in a publishing mode switches it to Draft mode (the editor must be told).

## Build and duplicate

19. **Stop and failures.** Stop leaves live whatever was live: languages already finished in this run have the new content, the rest keep their previous version. One language can fail while the others go live; a failed language keeps its previous version. Show build status per language.
20. **Duplicate stopped partway.** A partly created menu exists and shows in the list as "Duplicating…" (or "Duplication incomplete"); it cannot be edited until it finishes. Retry resumes, it does not start over.

## Concurrency and roles

21. **Rejected save.** Both cases: the menu was updated by sync, or by another editor, since this editor opened it. One dialog, with wording for each cause.
22. **Structure in a copy.** There is no separate translator role in this version; anyone who can edit a menu can edit a copy. In a copy an editor can:
    - add nodes (they stay, sync never removes them);
    - delete nodes (hidden, and restorable with "Restore from source");
    - move nodes, but a move of a node that came from the original is reset by the next sync. Warn before such a move.
