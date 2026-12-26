import { createFeature } from "@webiny/feature/api";
import { ActivityPurgeScheduler } from "./ActivityPurgeScheduler.js";
import { PurgeActivityRecordsTask } from "./PurgeActivityRecordsTask.js";
import { PurgeOnEntriesDeletedInBulk } from "./PurgeOnEntriesDeletedInBulk.js";
import { PurgeOnEntryDeleted } from "./PurgeOnEntryDeleted.js";

/** Removes an entry's records when the entry is permanently deleted. */
export const PurgeActivityFeature = createFeature({
    name: "ActivityLog/PurgeActivity",
    register(container) {
        container.register(PurgeActivityRecordsTask);
        container.register(ActivityPurgeScheduler).inSingletonScope();
        container.register(PurgeOnEntryDeleted);
        container.register(PurgeOnEntriesDeletedInBulk);
    }
});
