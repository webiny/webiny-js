import { createFeature } from "@webiny/feature/api";
import { AppendActivityRecordFeature } from "./AppendActivityRecord/feature.js";
import { DeleteActivityRecordsFeature } from "./DeleteActivityRecords/feature.js";
import { ExtendActivitySummaryValuesFeature } from "./ExtendActivitySummaryValues/feature.js";
import { FindStaleActivityRecordsFeature } from "./FindStaleActivityRecords/feature.js";
import { ListActivityRecordsFeature } from "./ListActivityRecords/feature.js";
import { SettleActivitySummaryFeature } from "./SettleActivitySummary/feature.js";

/**
 * Where activity records are kept: one use case per action, each over its own repository on the
 * private model, which the extension registers ahead of this feature.
 *
 * The private model is a known stopgap; a lighter store is expected to replace it. Nothing above
 * these use cases depends on CMS entry semantics or on the model being queryable, so moving to a
 * different store means registering different repositories here. The conformance suite in the
 * tests is the contract a replacement must pass.
 */
export const ActivityRecordsFeature = createFeature({
    name: "ActivityLog/ActivityRecords",
    register(container) {
        AppendActivityRecordFeature.register(container);
        ListActivityRecordsFeature.register(container);
        DeleteActivityRecordsFeature.register(container);
        SettleActivitySummaryFeature.register(container);
        ExtendActivitySummaryValuesFeature.register(container);
        FindStaleActivityRecordsFeature.register(container);
    }
});
