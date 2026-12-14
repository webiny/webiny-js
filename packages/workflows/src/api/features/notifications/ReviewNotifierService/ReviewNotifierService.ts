import type { NonEmptyArray } from "@webiny/api/types.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION } from "~/api/features/notifications/shared/constants.js";
import { getErrorLogFields } from "~/api/features/notifications/shared/getErrorLogFields.js";
import type { WorkflowNotificationWebsocketData } from "~/api/domain/notifications/types.js";
import { getNotificationDetails } from "~/api/domain/notifications/getNotificationDetails.js";
import { NotificationTransport } from "~/api/features/notifications/NotificationTransport/abstractions.js";
import { ReviewRecipientReadFilter } from "~/api/features/notifications/ReviewRecipientReadFilter/abstractions.js";
import { ReviewTargetLinkService } from "~/api/features/notifications/ReviewTargetLinkService/abstractions.js";
import { ReviewWebsocketSender } from "~/api/features/notifications/ReviewWebsocketSender/abstractions.js";
import { ReviewNotificationSink } from "~/api/features/notifications/ReviewNotificationSink/abstractions.js";
import { ReviewNotifierService as Abstraction } from "./abstractions.js";

const WEBSOCKET_TEXT = "Could not send a workflow websocket notification.";
const READ_FILTER_TEXT = "Could not check which users to notify can read the content.";
const TRANSPORT_TEXT = "Could not send a workflow notification through a transport.";
const UNKNOWN_TRANSPORT_TEXT = "A step names a notification transport that is not registered.";
const SINK_TEXT = "Could not keep a workflow notification in a notification sink.";

class ReviewNotifierServiceImpl implements Abstraction.Interface {
    public constructor(
        private websocketSender: ReviewWebsocketSender.Interface,
        private transports: NotificationTransport.Interface[],
        private readFilter: ReviewRecipientReadFilter.Interface,
        private linkService: ReviewTargetLinkService.Interface,
        private sinks: ReviewNotificationSink.Interface[],
        private logger: Logger.Interface
    ) {}

    public async notify(params: Abstraction.Params): Promise<void> {
        const { review, stepId, event } = params;

        // One entry per id within a delivery, the first wins (a pool list cannot hold a person
        // twice, but a custom handler might). A delivery with nobody left is dropped.
        const deliveries: Abstraction.Delivery[] = [];
        for (const delivery of params.deliveries) {
            const recipients = [
                ...new Map(delivery.recipients.map(item => [item.id, item])).values()
            ];
            if (recipients.length > 0) {
                deliveries.push({ recipients, message: delivery.message });
            }
        }
        if (deliveries.length === 0) {
            return;
        }

        /*
         * One lookup and one read check for the people of every delivery: only those who can
         * read the content now are told, by any channel. The filter never rejects and fails
         * closed; this catch only guards a decorator that does (R87).
         */
        const allIds = deliveries.flatMap(delivery => delivery.recipients.map(item => item.id));
        const recipientIds = [...new Set(allIds)];
        let readers: ReviewRecipientReadFilter.User[];
        try {
            readers = await this.readFilter.filter({ review, recipientIds });
        } catch (error) {
            const logFields = getErrorLogFields(error);
            this.logger.error({ ...logFields, reviewId: review.id, event }, READ_FILTER_TEXT);
            return;
        }
        const readerEntries: [string, ReviewRecipientReadFilter.User][] = readers.map(user => {
            return [user.id, user];
        });
        const usersById = new Map(readerEntries);
        const readableDeliveries: Abstraction.Delivery[] = [];
        for (const delivery of deliveries) {
            const recipients = delivery.recipients.filter(item => usersById.has(item.id));
            if (recipients.length > 0) {
                readableDeliveries.push({ recipients, message: delivery.message });
            }
        }
        if (readableDeliveries.length === 0) {
            return;
        }

        /*
         * The sender removes duplicate and empty ids (`identityId: ""` would list every
         * connection), keeps to the connections of the current tenant, sends in batches and
         * never rejects. One send per delivery: each has its own text.
         */
        for (const delivery of readableDeliveries) {
            const data: WorkflowNotificationWebsocketData = {
                event,
                reviewId: review.id,
                stepId,
                namespace: review.model,
                targetId: review.targetId,
                targetRevisionId: review.targetRevisionId,
                title: delivery.message.title,
                body: delivery.message.body,
                link: delivery.message.link,
                linkLabel: delivery.message.linkLabel
            };
            // The sender never rejects; this catch only guards a decorator that does (R87), so
            // the other deliveries and the transports below still run.
            try {
                // oxlint-disable-next-line no-await-in-loop -- one send per distinct text, a handful at most.
                await this.websocketSender.send({
                    reviewId: review.id,
                    event,
                    recipientIds: delivery.recipients.map(item => item.id),
                    action: WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION,
                    data
                });
            } catch (error) {
                const logFields = getErrorLogFields(error);
                this.logger.error({ ...logFields, reviewId: review.id, event }, WEBSOCKET_TEXT);
            }
        }

        /*
         * Every sink gets the deduplicated, readable deliveries; one that throws is logged and
         * the rest, and the transports below, still run.
         */
        for (const sink of this.sinks) {
            try {
                // oxlint-disable-next-line no-await-in-loop -- one call per registered sink, a handful at most.
                await sink.receive({ review, stepId, event, deliveries: readableDeliveries });
            } catch (error) {
                const logFields = getErrorLogFields(error);
                this.logger.error({ ...logFields, reviewId: review.id, event }, SINK_TEXT);
            }
        }

        // ---- Transports (R186, R192, R193, R194, R195) -----------------------------------------
        try {
            const step =
                stepId === null ? undefined : review.steps.find(item => item.id === stepId);
            if (!step || (step.notifications ?? []).length === 0) {
                return;
            }

            // The last registered transport per id wins (override semantics, so the Map keeps the last
            // one); ids are visited in the step's own order, one call per id and delivery.
            const registered = new Map(this.transports.map(item => [item.id, item]));
            const selected: NotificationTransport.Interface[] = [];
            for (const transportId of new Set((step.notifications ?? []).map(item => item.id))) {
                const transport = registered.get(transportId);
                if (!transport) {
                    this.logger.error(
                        { reviewId: review.id, stepId: step.id, transportId },
                        UNKNOWN_TRANSPORT_TEXT
                    );
                    continue;
                }
                selected.push(transport);
            }
            if (selected.length === 0) {
                return;
            }

            // At most one URL per link kind. `null` means the mail goes without a link. The link
            // service logs its own problems.
            const target = {
                model: review.model,
                targetId: review.targetId,
                targetRevisionId: review.targetRevisionId
            };
            const needsContentUrl = readableDeliveries.some(
                item => item.message.link === "content"
            );
            let contentUrl: string | null = null;
            if (needsContentUrl) {
                contentUrl = await this.linkService.getUrl(target);
            }
            const needsDetailsUrl = readableDeliveries.some(
                item => item.message.link === "reviewDetails"
            );
            let reviewDetailsUrl: string | null = null;
            if (needsDetailsUrl) {
                reviewDetailsUrl = await this.linkService.getUrl({
                    ...target,
                    reviewId: review.id
                });
            }
            const details = getNotificationDetails(review, step.id);

            for (const delivery of readableDeliveries) {
                // Transports get the e-mail data only, never the teams.
                const [firstUser, ...otherUsers] = delivery.recipients.flatMap(item => {
                    const user = usersById.get(item.id);
                    if (!user) {
                        return [];
                    }
                    const transportUser: NotificationTransport.User = {
                        id: user.id,
                        email: user.email,
                        displayName: user.displayName
                    };
                    return [transportUser];
                });
                if (!firstUser) {
                    continue;
                }
                const users: NonEmptyArray<NotificationTransport.User> = [firstUser, ...otherUsers];
                const { message } = delivery;
                const transportMessage: NotificationTransport.Message = {
                    title: message.subject,
                    body: message.text,
                    url: message.link === "reviewDetails" ? reviewDetailsUrl : contentUrl,
                    linkLabel: message.linkLabel,
                    footer: message.footer
                };
                if (details) {
                    transportMessage.details = { ...details };
                }

                for (const transport of selected) {
                    try {
                        // oxlint-disable-next-line no-await-in-loop -- one send per selected transport and delivery, a handful at most.
                        await transport.send({ users, message: transportMessage });
                    } catch (error) {
                        // A third-party transport may put anything in its message: code and name only.
                        this.logger.error(
                            {
                                ...getErrorLogFields(error),
                                transportId: transport.id,
                                reviewId: review.id,
                                event
                            },
                            TRANSPORT_TEXT
                        );
                    }
                }
            }
        } catch (error) {
            this.logger.error(
                { ...getErrorLogFields(error), reviewId: review.id, event },
                TRANSPORT_TEXT
            );
        }
    }
}

export const ReviewNotifierService = Abstraction.createImplementation({
    implementation: ReviewNotifierServiceImpl,
    dependencies: [
        ReviewWebsocketSender,
        [NotificationTransport, { multiple: true }],
        ReviewRecipientReadFilter,
        ReviewTargetLinkService,
        [ReviewNotificationSink, { multiple: true }],
        Logger
    ]
});
