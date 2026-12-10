import { describe, it, expect } from "vitest";
import { WebhookDispatcher } from "@webiny/api-core/features/webhooks/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { noopTaskService } from "~tests/helpers/NoopTaskService.js";
import { CreateWebhookUseCase } from "~/api/features/CreateWebhook/abstractions.js";
import type { ISendWebhookTaskInput } from "~/api/features/SendWebhookTask/types.js";

describe("WebhookDispatcher on storage", () => {
    const handler = useHandler();

    const createWebhook = async (
        context: any,
        name: string,
        enabled: boolean,
        events: string[]
    ) => {
        const useCase = context.container.resolve(CreateWebhookUseCase);
        const result = await useCase.execute({
            name,
            endpointUrl: "https://example.com/hook",
            enabled,
            events,
            signingSecret: "whsec_dGVzdHNlY3JldA=="
        });
        expect(result.isOk()).toBe(true);
        return result.value;
    };

    it("dispatches only to enabled webhooks that list the event", async () => {
        const context = await handler.handle();
        const published = await createWebhook(context, "Published", true, [
            "cms.entry.product.published"
        ]);
        await createWebhook(context, "Created", true, ["cms.entry.product.created"]);
        await createWebhook(context, "Disabled", false, ["cms.entry.product.published"]);
        const both = await createWebhook(context, "Both", true, [
            "cms.entry.product.created",
            "cms.entry.product.published"
        ]);

        const triggeredBefore = noopTaskService.triggered.length;
        const dispatcher = context.container.resolve(WebhookDispatcher);
        await dispatcher.dispatch("cms.entry.product.published", { entryId: "abc" });

        const webhookIds = noopTaskService.triggered
            .slice(triggeredBefore)
            .map(task => (task.input as ISendWebhookTaskInput).webhookId);
        expect(webhookIds.sort()).toEqual([published.id, both.id].sort());
    });
});
