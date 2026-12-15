import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import type { NonEmptyArray } from "@webiny/api/types.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { WorkflowNotificationWebsocketData } from "~/api/domain/notifications/types.js";
import { NotificationTransport } from "~/api/features/notifications/NotificationTransport/abstractions.js";
import { ReviewRecipientReadFilter } from "~/api/features/notifications/ReviewRecipientReadFilter/abstractions.js";
import { ReviewTargetLinkService } from "~/api/features/notifications/ReviewTargetLinkService/abstractions.js";
import { ReviewWebsocketSender } from "~/api/features/notifications/ReviewWebsocketSender/abstractions.js";
import { ReviewNotificationSink } from "~/api/features/notifications/ReviewNotificationSink/abstractions.js";
import { ReviewNotifierService as Abstraction } from "./abstractions.js";
import { WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION } from "~/shared/notifications/constants.js";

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

        const allIds = deliveries.flatMap(delivery => delivery.recipients.map(item => item.id));
        const recipientIds = [...new Set(allIds)];
        let readers: ReviewRecipientReadFilter.User[];
        try {
            readers = await this.readFilter.filter({ review, recipientIds });
        } catch (error) {
            const logFields = ErrorLogFields.from(error);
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
                const logFields = ErrorLogFields.from(error);
                this.logger.error({ ...logFields, reviewId: review.id, event }, WEBSOCKET_TEXT);
            }
        }

        for (const sink of this.sinks) {
            try {
                // oxlint-disable-next-line no-await-in-loop -- one call per registered sink, a handful at most.
                await sink.receive({ review, stepId, event, deliveries: readableDeliveries });
            } catch (error) {
                const logFields = ErrorLogFields.from(error);
                this.logger.error({ ...logFields, reviewId: review.id, event }, SINK_TEXT);
            }
        }

        try {
            const step =
                stepId === null ? undefined : review.steps.find(item => item.id === stepId);
            if (!step || (step.notifications ?? []).length === 0) {
                return;
            }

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
            const details = NotificationMessages.details(review, step.id);

            for (const delivery of readableDeliveries) {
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
                        this.logger.error(
                            {
                                ...ErrorLogFields.from(error),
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
                { ...ErrorLogFields.from(error), reviewId: review.id, event },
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
