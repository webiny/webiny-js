import { createFeature } from "@webiny/feature/api";
import { RecordReviewApproved } from "./RecordReviewApproved.js";
import { RecordReviewCancelled } from "./RecordReviewCancelled.js";
import { RecordReviewOverridden } from "./RecordReviewOverridden.js";
import { RecordReviewRequested } from "./RecordReviewRequested.js";
import { RecordReviewStepApproved } from "./RecordReviewStepApproved.js";
import { RecordReviewStepFailed } from "./RecordReviewStepFailed.js";
import { RecordReviewStepReached } from "./RecordReviewStepReached.js";
import { RecordReviewStepReassigned } from "./RecordReviewStepReassigned.js";
import { RecordReviewStepRejected } from "./RecordReviewStepRejected.js";
import { RecordReviewStepRestarted } from "./RecordReviewStepRestarted.js";
import { RecordReviewStepStarted } from "./RecordReviewStepStarted.js";
import { RecordReviewStepTakenOver } from "./RecordReviewStepTakenOver.js";
import { ReviewActivityRecorder } from "./ReviewActivityRecorder.js";

/**
 * Records every review of a CMS entry: one thin handler per `Workflows/Review/*` event. A coverage
 * test reads the workflows source, so a new review event upstream fails a test instead of silently
 * going unrecorded.
 */
export const CaptureReviewActivityFeature = createFeature({
    name: "ActivityLog/CaptureReviewActivity",
    register(container) {
        container.register(ReviewActivityRecorder).inSingletonScope();

        container.register(RecordReviewRequested);
        container.register(RecordReviewStepReached);
        container.register(RecordReviewStepStarted);
        container.register(RecordReviewStepTakenOver);
        container.register(RecordReviewStepReassigned);
        container.register(RecordReviewStepApproved);
        container.register(RecordReviewStepRejected);
        container.register(RecordReviewStepFailed);
        container.register(RecordReviewStepRestarted);
        container.register(RecordReviewCancelled);
        container.register(RecordReviewApproved);
        container.register(RecordReviewOverridden);
    }
});
