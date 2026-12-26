import { ReviewNotificationTaskTrigger } from "@webiny/workflows/api/features/notifications/ReviewNotificationTaskTrigger/index.js";

export class NoopReviewNotificationTaskTrigger implements ReviewNotificationTaskTrigger.Interface {
    public async trigger(): Promise<void> {}
}
