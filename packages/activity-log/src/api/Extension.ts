import { createFeature } from "@webiny/feature/api";
import { WcpContext } from "@webiny/api-core/features/wcp/WcpContext/index.js";
import { ActivityRecordModel } from "./domain/ActivityRecordModel.js";
import { ActivityRecordsFeature } from "./features/activityRecords/feature.js";
import { CaptureEntryActivityFeature } from "./features/captureEntryActivity/feature.js";
import { CaptureReviewActivityFeature } from "./features/captureReviewActivity/feature.js";
import { DiffEntryFeature } from "./features/diffEntry/feature.js";
import { ActivityLogPermissionsFeature } from "./features/permissions/feature.js";
import { PurgeActivityFeature } from "./features/purgeActivity/feature.js";
import { SummariseActivityFeature } from "./features/summariseActivity/feature.js";
import { WriteActivityFeature } from "./features/writeActivity/feature.js";
import { ActivityLogSchema } from "./graphql/ActivityLogSchema.js";

export const Extension = createFeature({
    name: "ActivityLog",
    register(container) {
        /*
         * `WcpContext` combines the live licence with the project's feature flags, and the licence
         * is refreshed before any feature registers. Nothing is registered when the activity log is
         * off, so an unlicensed project records nothing and has no activity log schema.
         */
        if (!container.resolve(WcpContext).canUseActivityLog()) {
            return;
        }

        container.register(ActivityRecordModel);

        ActivityLogPermissionsFeature.register(container);
        ActivityRecordsFeature.register(container);
        DiffEntryFeature.register(container);
        WriteActivityFeature.register(container);
        SummariseActivityFeature.register(container);
        CaptureEntryActivityFeature.register(container);
        CaptureReviewActivityFeature.register(container);
        PurgeActivityFeature.register(container);

        container.register(ActivityLogSchema);
    }
});
