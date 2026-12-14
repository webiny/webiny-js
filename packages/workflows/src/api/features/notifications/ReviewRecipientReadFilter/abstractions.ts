import { createAbstraction } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { NotificationUser } from "~/api/features/notifications/NotificationRecipientService/abstractions.js";

export interface ReviewRecipientReadFilterParams {
    /** The review whose target revision the recipients must be able to read. */
    review: ReviewData;
    /** The people a notification would go to; duplicates and empty ids are ignored. */
    recipientIds: string[];
}

export interface IReviewRecipientReadFilter {
    /**
     * The admin users among `recipientIds` who can read the review's target revision now, with
     * their e-mail data, so a caller needs no second lookup. One user lookup (with teams, for
     * folder team grants) for all ids and one `ReviewTargetReadAccess.filterReadableUsers` call.
     * Never rejects. Fails closed: no read access adapter for the namespace, a failed lookup or a
     * failing check is logged (code and name only, R196) and leaves everyone out (R50).
     */
    filter(params: ReviewRecipientReadFilterParams): Promise<NotificationUser[]>;
}

/**
 * Keeps notifications to the people who can read the content they are about. Internal (D132):
 * the read check runs for the recipients, never for the caller.
 */
export const ReviewRecipientReadFilter = createAbstraction<IReviewRecipientReadFilter>(
    "ReviewRecipientReadFilter"
);

export namespace ReviewRecipientReadFilter {
    export type Interface = IReviewRecipientReadFilter;
    export type Params = ReviewRecipientReadFilterParams;
    export type User = NotificationUser;
}
