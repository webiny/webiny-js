import {
    WebhookDispatcher as WebhookDispatcherAbstraction,
    WebhookProvider
} from "@webiny/api-core/features/webhooks/index.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ListWebhooksRepository } from "~/api/features/ListWebhooks/abstractions.js";
import { CreateWebhookDeliveryRepository } from "~/api/features/CreateWebhookDelivery/abstractions.js";
import { UpdateWebhookDeliveryRepository } from "~/api/features/UpdateWebhookDelivery/abstractions.js";
import { GetWebhookSettingsRepository } from "~/api/features/GetWebhookSettings/abstractions.js";
import { SEND_WEBHOOK_TASK, WEBHOOK_DELIVERY_MAX_RETENTION_DAYS } from "~/api/domain/constants.js";
import type { IWebhookDispatcherData } from "@webiny/api-core/features/webhooks/WebhookDispatcher/abstractions.js";
import type { ISendWebhookTaskInput } from "~/api/features/SendWebhookTask/types.js";
import type { Webhook } from "~/api/domain/Webhook.js";

class WebhookDispatcherImpl implements WebhookDispatcherAbstraction.Interface {
    constructor(
        private readonly listWebhooksRepository: ListWebhooksRepository.Interface,
        private readonly createDeliveryRepository: CreateWebhookDeliveryRepository.Interface,
        private readonly taskService: TaskService.Interface,
        private readonly provider: WebhookProvider.Interface,
        private readonly getSettingsRepository: GetWebhookSettingsRepository.Interface,
        private readonly updateDeliveryRepository: UpdateWebhookDeliveryRepository.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async dispatch<T extends IWebhookDispatcherData = IWebhookDispatcherData>(
        eventName: string,
        payload: T
    ): Promise<void> {
        const events = await this.provider.execute();
        const event = events.find(event => {
            return event.eventName === eventName;
        });
        if (!event) {
            return;
        }

        const webhooks = await this.listSubscribedWebhooks(eventName);
        if (webhooks.length === 0) {
            return;
        }

        const settingsResult = await this.getSettingsRepository.execute();
        const retentionDays = settingsResult.isOk()
            ? (settingsResult.value.deliveryRetentionDays ?? WEBHOOK_DELIVERY_MAX_RETENTION_DAYS)
            : WEBHOOK_DELIVERY_MAX_RETENTION_DAYS;

        const expiresAt = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);

        for (const webhook of webhooks) {
            const deliveryResult = await this.createDeliveryRepository.execute({
                webhookId: webhook.id,
                eventType: event.eventName,
                status: "pending",
                expiresAt,
                payload
            });

            if (deliveryResult.isFail()) {
                continue;
            }

            // The event's own write has already succeeded, so a delivery that can't be queued is
            // logged and marked failed, and doesn't fail the write.
            const triggered = await this.taskService.trigger<ISendWebhookTaskInput>({
                definition: SEND_WEBHOOK_TASK,
                name: `Webhook: ${webhook.slug} — ${event.eventName}`,
                input: {
                    webhookId: webhook.id,
                    eventName,
                    deliveryId: deliveryResult.value.id
                }
            });
            if (triggered.isFail()) {
                this.logger.error(
                    {
                        error: triggered.error,
                        webhookId: webhook.id,
                        deliveryId: deliveryResult.value.id
                    },
                    "Could not queue the webhook delivery."
                );
                const marked = await this.updateDeliveryRepository.execute(
                    deliveryResult.value.id,
                    { status: "failed" }
                );
                if (marked.isFail()) {
                    this.logger.error(
                        { error: marked.error, deliveryId: deliveryResult.value.id },
                        "Could not mark the unqueued webhook delivery as failed."
                    );
                }
            }
        }
    }

    /*
     * Lists the enabled webhooks and picks the ones subscribed to the event here, not in the query.
     * This runs on every entry write. On Postgres an `events_contains` filter compiles into a prefix
     * tsquery and an ILIKE over the events list, which took 5-9 ms to plan on each call, while
     * `enabled: true` alone plans in about 1 ms. A tenant has few webhooks, so the filter costs
     * nothing here.
     */
    private async listSubscribedWebhooks(eventName: string): Promise<Webhook[]> {
        const subscribed: Webhook[] = [];
        let after: string | undefined;
        do {
            const result = await this.listWebhooksRepository.execute({
                where: { enabled: true },
                after
            });
            if (result.isFail()) {
                return [];
            }
            const { items, meta } = result.value;
            for (const webhook of items) {
                if (webhook.events.includes(eventName)) {
                    subscribed.push(webhook);
                }
            }
            after = meta.hasMoreItems && meta.cursor ? meta.cursor : undefined;
        } while (after);

        return subscribed;
    }
}

export const WebhookDispatcher = WebhookDispatcherAbstraction.createImplementation({
    implementation: WebhookDispatcherImpl,
    dependencies: [
        ListWebhooksRepository,
        CreateWebhookDeliveryRepository,
        TaskService,
        WebhookProvider,
        GetWebhookSettingsRepository,
        UpdateWebhookDeliveryRepository,
        Logger
    ]
});
