import { createFeature } from "@webiny/feature/api";
import { PrivateModelActivityRecordsRepository } from "./PrivateModelActivityRecordsRepository.js";

/**
 * Where activity records are kept: the repository over the private model, which the extension
 * registers ahead of this feature.
 *
 * Its own feature, so that moving to a different store means registering a different feature here
 * and touching nothing above `ActivityRecordsRepository`.
 */
export const ActivityRecordsFeature = createFeature({
    name: "ActivityLog/ActivityRecords",
    register(container) {
        container.register(PrivateModelActivityRecordsRepository).inSingletonScope();
    }
});
