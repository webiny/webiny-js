import { ReviewNotificationTaskTrigger } from "~/api/features/notifications/ReviewNotificationTaskTrigger/index.js";
import { callLog } from "./callLog.js";

/**
 * Records every `trigger` call (cloned) and logs `notify` into the shared call log. Register with
 * `container.registerInstance(ReviewNotificationTaskTrigger, trigger)`.
 */
export class RecordingReviewNotificationTaskTrigger
    implements ReviewNotificationTaskTrigger.Interface
{
    public readonly calls: ReviewNotificationTaskTrigger.Params[] = [];

    public async trigger(params: ReviewNotificationTaskTrigger.Params): Promise<void> {
        this.calls.push(structuredClone(params));
        callLog.push("notify");
    }
}
