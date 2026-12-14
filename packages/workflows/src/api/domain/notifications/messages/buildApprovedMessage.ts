import type { NotificationMessage } from "~/api/domain/notifications/types.js";
import { REQUESTER_FOOTER } from "~/api/domain/notifications/messages/notificationFooters.js";

export interface ApprovedMessageParams {
    /** `review.title`. */
    contentTitle: string;
}

/** The requester's review is approved by every step (R189, `approved`). */
export const buildApprovedMessage = (params: ApprovedMessageParams): NotificationMessage => {
    const { contentTitle } = params;
    return {
        title: `“${contentTitle}” was approved`,
        body: "All steps approved. It’s ready to publish.",
        subject: `Approved: ${contentTitle}`,
        text: "Every step approved this revision. It’s ready to publish.",
        linkLabel: "Open content",
        link: "content",
        footer: REQUESTER_FOOTER
    };
};
