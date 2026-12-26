import { createAbstraction } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { NotificationUser } from "~/api/features/notifications/NotificationRecipientService/abstractions.js";

export interface ReviewRecipientReadFilterParams {
    review: ReviewData;
    recipientIds: string[];
}

export interface IReviewRecipientReadFilter {
    filter(params: ReviewRecipientReadFilterParams): Promise<NotificationUser[]>;
}

export const ReviewRecipientReadFilter = createAbstraction<IReviewRecipientReadFilter>(
    "ReviewRecipientReadFilter"
);

export namespace ReviewRecipientReadFilter {
    export type Interface = IReviewRecipientReadFilter;
    export type Params = ReviewRecipientReadFilterParams;
    export type User = NotificationUser;
}
