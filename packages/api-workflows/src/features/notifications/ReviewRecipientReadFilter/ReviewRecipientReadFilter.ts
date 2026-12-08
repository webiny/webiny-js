import { Logger } from "@webiny/api-core/features/logger/index.js";
import { getErrorLogFields } from "~/features/notifications/shared/getErrorLogFields.js";
import type { RoutingTargetReadScope } from "~/domain/routing/types.js";
import { NotificationRecipientService } from "~/features/notifications/NotificationRecipientService/abstractions.js";
import { ReviewTargetReadAccess } from "~/features/review/ReviewTargetReadAccess/abstractions.js";
import { ReviewRecipientReadFilter as Abstraction } from "./abstractions.js";

const NO_ADAPTER_TEXT = "No read access adapter answers for the namespace of a notification.";
const LOOKUP_TEXT = "Could not look up the users to notify.";
const READ_CHECK_TEXT = "Could not check which users to notify can read the content.";

class ReviewRecipientReadFilterImpl implements Abstraction.Interface {
    public constructor(
        private recipientService: NotificationRecipientService.Interface,
        private readAccesses: ReviewTargetReadAccess.Interface[],
        private logger: Logger.Interface
    ) {}

    public async filter(params: Abstraction.Params): Promise<Abstraction.User[]> {
        const { review } = params;
        const validIds = params.recipientIds.filter(
            id => typeof id === "string" && id.trim() !== ""
        );
        const recipientIds = [...new Set(validIds)];
        if (recipientIds.length === 0) {
            return [];
        }

        // The last registered adapter for the namespace answers; none means nobody reads (R50).
        const readAccess = [...this.readAccesses]
            .reverse()
            .find(item => item.canHandle(review.model));
        if (!readAccess) {
            this.logger.error({ reviewId: review.id, model: review.model }, NO_ADAPTER_TEXT);
            return [];
        }

        /*
         * One lookup for every id. The message of a lookup error may embed addresses, so only
         * the code and the name are logged (R196).
         */
        let found: Awaited<NotificationRecipientService.UsersReturn>;
        try {
            found = await this.recipientService.listUsers(recipientIds);
        } catch (error) {
            const logFields = getErrorLogFields(error);
            this.logger.error({ ...logFields, reviewId: review.id }, LOOKUP_TEXT);
            return [];
        }
        if (found.isFail()) {
            const logFields = getErrorLogFields(found.error);
            this.logger.error({ ...logFields, reviewId: review.id }, LOOKUP_TEXT);
            return [];
        }
        const users = found.value;
        if (users.length === 0) {
            return [];
        }

        /*
         * One read check for all of them: the target is read once, each user is checked as
         * that user.
         */
        const read: RoutingTargetReadScope = {
            type: "target",
            targetId: review.targetId,
            targetRevisionId: review.targetRevisionId
        };
        let readableIds: string[];
        try {
            readableIds = await readAccess.filterReadableUsers({
                model: review.model,
                read,
                users
            });
        } catch (error) {
            const logFields = getErrorLogFields(error);
            this.logger.error({ ...logFields, reviewId: review.id }, READ_CHECK_TEXT);
            return [];
        }
        const readable = new Set(readableIds);
        return users.filter(user => readable.has(user.id));
    }
}

export const ReviewRecipientReadFilter = Abstraction.createImplementation({
    implementation: ReviewRecipientReadFilterImpl,
    dependencies: [
        NotificationRecipientService,
        [ReviewTargetReadAccess, { multiple: true }],
        Logger
    ]
});
