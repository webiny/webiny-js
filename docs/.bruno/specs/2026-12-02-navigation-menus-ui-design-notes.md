# Navigation Menus — notes on the first design pass

The canvas matches the brief and the answers well. Decisions on the things it added:

## Adopted (keep as designed)

- "Visible" switch on a node: hides the node and everything under it from the website without deleting it.
- "CMS entry list" as its own node type, next to "CMS entry" and "CMS model". "CMS model" is now only a link to the model's landing page; it never lists entries. Please update the "CMS model" description in "Add node" (it mentions listing entries).
- Changing the type of an existing node: allowed. The node keeps its title, custom fields and, where possible, its children; type-specific data is lost unless the new type can take it over (CMS model ↔ CMS entry list keep the model). Show what will be lost before the change. Not available for "unknown type" nodes.
- "Changed by sync" filter and "English changed in the last sync (was …)".
- "What changed in English since …" list (added, moved, renamed, re-linked, removed).
- The preflight line when creating a copy ("31 of 40 linked pages exist in Italian…").
- List preview with "12 of 17 matching" and a reason per entry whose URL cannot be built.
- "All / any of these conditions" in the filter builder.

## Please change

1. Placeholder name: use `{modelId}`, not `{model.slug}` (for example `/{modelId}/{entry.values.slug}`).
2. Remove "Changed by Ana M., 4 min ago" on a single node. Changes are tracked per menu, not per node. The node id can stay.
3. Remove import: there is no import feature ("Header (imported)", "Import · 10 min ago").
4. Remove the "Sync activity" tab in the language copies drawer. Not in this version.
5. "Rebuild fr-FR" → "Rebuild". A rebuild always covers the menu and all its language copies; a single language cannot be rebuilt alone.
