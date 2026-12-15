import { createAbstraction } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { NotificationMessage } from "~/api/domain/notifications/types.js";
import type { WorkflowNotificationEvent } from "~/api/domain/notifications/types.js";
import type { NotificationRecipient } from "~/api/features/notifications/NotificationRecipientService/abstractions.js";

export interface NotificationDelivery {
    recipients: NotificationRecipient[];
    message: NotificationMessage;
}

export interface ReviewNotifyParams {
    review: ReviewData;
    stepId: string | null;
    event: WorkflowNotificationEvent;
    deliveries: NotificationDelivery[];
}

export interface IReviewNotifierService {
    notify(params: ReviewNotifyParams): Promise<void>;
}

export const ReviewNotifierService =
    createAbstraction<IReviewNotifierService>("ReviewNotifierService");

export namespace ReviewNotifierService {
    export type Interface = IReviewNotifierService;
    export type Params = ReviewNotifyParams;
    export type Delivery = NotificationDelivery;
}
