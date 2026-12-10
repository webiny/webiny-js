import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { ActivityRecordModel } from "~/api/domain/ActivityRecordModel.js";
import { ActivityRecordsFeature } from "~/api/features/activityRecords/feature.js";
import { CaptureEntryActivityFeature } from "~/api/features/captureEntryActivity/feature.js";
import { CaptureReviewActivityFeature } from "~/api/features/captureReviewActivity/feature.js";
import { DiffEntryFeature } from "~/api/features/diffEntry/feature.js";
import { PurgeActivityFeature } from "~/api/features/purgeActivity/feature.js";
import { WriteActivityFeature } from "~/api/features/writeActivity/feature.js";
import { useTestRequest } from "../support/useTestRequest.js";
import { ArticleTestModel } from "./ArticleTestModel.js";
import { RecordingTaskService } from "./RecordingTaskService.js";

/**
 * A live request with the activity log's capture and purge registered on a real CMS, plus a
 * public test model to write to.
 *
 * Registers the features the extension registers, in the same order, rather than the extension
 * itself: the extension is licence-gated and the test licence has no activity log option yet.
 * The construction tests cover the extension's own wiring.
 */
export const useCaptureRequest = () => {
    const tasks = new RecordingTaskService();

    const request = useTestRequest({
        setup: container => {
            container.register(ArticleTestModel);
            container.registerInstance(TaskService, tasks);

            container.register(ActivityRecordModel);
            ActivityRecordsFeature.register(container);
            DiffEntryFeature.register(container);
            WriteActivityFeature.register(container);
            CaptureEntryActivityFeature.register(container);
            CaptureReviewActivityFeature.register(container);
            PurgeActivityFeature.register(container);
        }
    });

    return { ...request, tasks };
};
