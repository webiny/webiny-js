import type { CmsContentEntry } from "@webiny/app-headless-cms-common/types/index.js";
import type { ListPublishRow } from "@webiny/workflows/admin/review/presentation/listActions/ListPublishRow.js";
import type { ICmsEntryMetaWithReview } from "~/admin/types.js";

export class CmsListPublishRow {
    // What the shared publish gates need to know about an entry list row. Pure.
    static fromEntry(entry: CmsContentEntry): ListPublishRow {
        const meta: ICmsEntryMetaWithReview = entry.meta;

        return {
            reviewState: meta.system?.workflow?.reviewState ?? null,
            isPublished: meta.status === "published",
            isUnpublished: meta.status === "unpublished"
        };
    }
}
