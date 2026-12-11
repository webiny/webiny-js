import type { ContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import type { RevisionsListPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import type { ActivityPanelPresenter } from "./abstractions.js";

/** What the activity panel needs to know about the entry the CMS form shows. */
export class ContentEntryFormToActivityEntryMapper {
    /**
     * `null` for a new entry: there is no target id yet, so there is nothing to ask about, and
     * asking would answer `TargetNotFound` on every unsaved form.
     */
    static toEntry(
        form: ContentEntryFormPresenter.ViewModel,
        revisions: RevisionsListPresenter.ViewModel
    ): ActivityPanelPresenter.Entry | null {
        const entry = form.entry;

        if (form.isNewEntry || !entry?.entryId) {
            return null;
        }

        /*
         * Which revision is published, and which are drafts, from the form's own revision list: the
         * revision selector in the header has already loaded it, so the timeline labels every
         * revision without a query of its own.
         */
        const revisionStatuses: Record<string, string> = {};

        for (const revision of revisions.revisions) {
            const status = revision.meta?.status;

            if (status) {
                revisionStatuses[revision.id] = status;
            }
        }

        const status = entry.meta?.status ?? null;

        return {
            entryId: entry.entryId,
            modelId: form.model.modelId,
            revision: entry.id,
            status,
            revisionStatuses,
            /*
             * Field access rules aren't applied yet. The CMS evaluates them only against a live
             * form model, which the form presenter keeps to itself, so the timeline names every
             * field for now.
             */
            hiddenFieldIds: [],
            written: {
                id: entry.id,
                savedOn: entry.savedOn,
                revisionSavedOn: entry.revisionSavedOn,
                revisionLastPublishedOn: entry.revisionLastPublishedOn,
                meta: { status }
            }
        };
    }
}
