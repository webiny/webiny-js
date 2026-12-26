import { ReviewNotificationTaskTrigger } from "@webiny/workflows/api/features/notifications/ReviewNotificationTaskTrigger/index.js";

// This context has no review notifications task: the saver hands over its reviews and nothing runs,
// so the fake task service records no extra task.
export class NoopReviewNotificationTaskTrigger implements ReviewNotificationTaskTrigger.Interface {
    public async trigger(): Promise<void> {}
}
