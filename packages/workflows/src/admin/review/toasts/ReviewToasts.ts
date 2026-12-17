import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import type { INotificationInput } from "@webiny/app-admin/features/notifications/abstractions.js";
import { ReviewToasts as Abstraction } from "./abstractions.js";
import type { ReviewToastParams } from "./abstractions.js";
import { ReviewToastCopy } from "~/admin/review/toasts/ReviewToastCopy.js";
import { REVIEW_TOAST_DURATION } from "./constants.js";
import { REVIEW_TOAST_LINK_LABEL } from "./constants.js";
import { REVIEW_TOAST_POSITION } from "./constants.js";
import { REVIEW_TARGET_SYNC_WARNING_DESCRIPTION } from "./constants.js";
import { REVIEW_TARGET_SYNC_WARNING_TITLE } from "./constants.js";

class ReviewToastsImpl implements Abstraction.Interface {
    constructor(private notifications: Notifications.Interface) {}

    show(params: ReviewToastParams): void {
        const text = ReviewToastCopy.of(params);
        const input: INotificationInput = {
            title: text.title,
            description: text.description,
            position: REVIEW_TOAST_POSITION,
            duration: REVIEW_TOAST_DURATION,
            dismissible: true
        };
        if (params.reviewsUrl) {
            input.link = { label: REVIEW_TOAST_LINK_LABEL, url: params.reviewsUrl };
        }
        this.notifications.success(input);
        if (params.contentNotUpdated === true) {
            this.notifications.warning({
                title: REVIEW_TARGET_SYNC_WARNING_TITLE,
                description: REVIEW_TARGET_SYNC_WARNING_DESCRIPTION,
                position: REVIEW_TOAST_POSITION,
                duration: REVIEW_TOAST_DURATION,
                dismissible: true
            });
        }
    }
}

export const ReviewToasts = Abstraction.createImplementation({
    implementation: ReviewToastsImpl,
    dependencies: [Notifications]
});
