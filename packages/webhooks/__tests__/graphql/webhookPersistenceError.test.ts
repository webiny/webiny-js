import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import { CREATE_WEBHOOK } from "./webhookQueries.js";
import { createRegisterExtensionPlugin } from "@webiny/handler/plugins/RegisterExtensionPlugin.js";
import { CreateWebhookRepository } from "~/api/features/CreateWebhook/abstractions.js";
import { Result } from "@webiny/feature/api";
import { WebhookPersistenceError } from "~/api/domain/errors.js";

const VALID_INPUT = {
    name: "Shop Sync",
    endpointUrl: "https://example.com/hook",
    events: ["cms.entry.product.published"],
    signingSecret: "whsec_dGVzdHNlY3JldA=="
};

describe("Webhook persistence error in GraphQL", () => {
    it("should return data and stack fields on Webhooks/Webhook/PersistenceError", async () => {
        const originalDebug = process.env.DEBUG;
        process.env.DEBUG = "true";

        try {
            const cause = new Error("Connection refused");
            (cause as any).code = "ECONNREFUSED";
            (cause as any).data = { host: "localhost", port: 5432 };

            const createWebhookRepositoryMock = createRegisterExtensionPlugin(context => {
                context.container.registerInstance(CreateWebhookRepository, {
                    execute: async () => {
                        return Result.fail(WebhookPersistenceError.from(cause));
                    }
                });
            });

            createWebhookRepositoryMock.name = "test-create-webhook-repository-mock";

            const handler = useGraphQLHandler({
                plugins: [createWebhookRepositoryMock]
            });

            const [response] = await handler.invoke({
                body: {
                    query: CREATE_WEBHOOK,
                    variables: { input: VALID_INPUT }
                }
            });

            const result = response.data.webhooks.createWebhook;
            expect(result.data).toBeNull();
            expect(result.error.code).toBe("Webhooks/Webhook/PersistenceError");
            expect(result.error.message).toBe("Connection refused");
            expect(result.error.data).toMatchObject({
                originalMessage: "Connection refused",
                originalCode: "ECONNREFUSED",
                originalData: { host: "localhost", port: 5432 }
            });
            expect(result.error.stack).toEqual(
                expect.stringContaining("Error: Connection refused")
            );
        } finally {
            process.env.DEBUG = originalDebug;
        }
    });
});
