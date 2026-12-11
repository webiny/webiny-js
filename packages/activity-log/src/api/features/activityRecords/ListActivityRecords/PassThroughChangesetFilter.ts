import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ActivityChangesetFilter } from "./abstractions.js";

/**
 * Every path, unfiltered. Correct today rather than a placeholder: the CMS has no field-level read
 * permissions, so no field is hidden from anyone who can read the entry. Records store full paths so
 * a filter can be decorated over this later without migrating data.
 */
class PassThroughChangesetFilterImpl implements ActivityChangesetFilter.Interface {
    async filter(records: ActivityRecord[], _model: CmsModel): Promise<ActivityRecord[]> {
        return records;
    }
}

export const PassThroughChangesetFilter = ActivityChangesetFilter.createImplementation({
    implementation: PassThroughChangesetFilterImpl,
    dependencies: []
});
