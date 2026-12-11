import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ActivitySummaryVisibility } from "./abstractions.js";

/**
 * Every summary, to every reader of the timeline. A reader who gets this far may read the entry the
 * summary describes, so withholding the sentence while handing over the entry would protect nothing.
 * It matters once a reader can hold an entry but not one of its fields; a decorator over this is then
 * the whole change.
 */
class ShowAllSummariesImpl implements ActivitySummaryVisibility.Interface {
    async hidden(_records: ActivityRecord[], _model: CmsModel): Promise<Set<string>> {
        return new Set();
    }
}

export const ShowAllSummaries = ActivitySummaryVisibility.createImplementation({
    implementation: ShowAllSummariesImpl,
    dependencies: []
});
