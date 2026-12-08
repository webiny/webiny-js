import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { Result as SdkResult } from "@webiny/sdk";
import { ApiError } from "@webiny/sdk";
import { NetworkError } from "@webiny/sdk";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { WebinySdk } from "@webiny/app-admin/features/webinySdk/abstractions.js";
import { WebhookNotFoundError } from "~/admin/domain/errors.js";
import { ListWebhooksFeature } from "./ListWebhooks/feature.js";
import { GetWebhookFeature } from "./getWebhook/feature.js";
import { DeleteWebhookFeature } from "./deleteWebhook/feature.js";
import { UpdateWebhookSettingsFeature } from "./updateWebhookSettings/feature.js";

const withGraphQL = (respond: () => unknown) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    return container;
};

const withSdk = (webhooks: Record<string, (...args: any[]) => Promise<unknown>>) => {
    const container = new Container();
    container.registerInstance(WebinySdk, { webhooks } as unknown as WebinySdk.Interface);
    return container;
};

describe("Webhooks admin use cases", () => {
    it("lists webhooks", async () => {
        const container = withGraphQL(() => ({
            webhooks: {
                listWebhooks: {
                    data: [{ id: "w1", name: "Search index" }],
                    meta: { cursor: null, hasMoreItems: false, totalCount: 1 },
                    error: null
                }
            }
        }));
        ListWebhooksFeature.register(container);

        const result = await ListWebhooksFeature.resolve(container).useCase.execute({});

        expect(result.isOk()).toBe(true);
        expect(result.value.items).toEqual([{ id: "w1", name: "Search index" }]);
        expect(result.value.meta.totalCount).toBe(1);
    });

    it("returns the API's error with its code and data when listing fails", async () => {
        const container = withGraphQL(() => ({
            webhooks: {
                listWebhooks: {
                    data: null,
                    meta: null,
                    error: {
                        code: "Webhooks/Webhook/PersistenceError",
                        message: "Could not read webhooks.",
                        data: { originalMessage: "Table is gone." }
                    }
                }
            }
        }));
        ListWebhooksFeature.register(container);

        const result = await ListWebhooksFeature.resolve(container).useCase.execute({});

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("Webhooks/Webhook/PersistenceError");
        expect(error.message).toBe("Could not read webhooks.");
        expect(error.is("Webhooks/Webhook/PersistenceError")).toBe(true);
        if (error.is("Webhooks/Webhook/PersistenceError")) {
            expect(error.data.originalMessage).toBe("Table is gone.");
        }
    });

    it("fails with Core/Error/Unknown when the client throws an error with no code", async () => {
        const container = withGraphQL(() => {
            throw new Error("Network error: Failed to fetch");
        });
        ListWebhooksFeature.register(container);

        const result = await ListWebhooksFeature.resolve(container).useCase.execute({});

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it("keeps the validation issues when saving settings is rejected", async () => {
        const issues = [{ field: "deliveryRetentionDays", code: "too_big", message: "Too big." }];
        const container = withGraphQL(() => ({
            webhooks: {
                updateSettings: {
                    data: null,
                    error: {
                        code: "Webhooks/Webhook/ValidationError",
                        message: "Validation failed.",
                        data: { issues }
                    }
                }
            }
        }));
        UpdateWebhookSettingsFeature.register(container);

        const result = await UpdateWebhookSettingsFeature.resolve(container).useCase.execute({
            deliveryRetentionDays: 1000
        });

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error.is("Webhooks/Webhook/ValidationError")).toBe(true);
        if (error.is("Webhooks/Webhook/ValidationError")) {
            expect(error.data.issues).toEqual(issues);
        }
    });

    it("takes the API's code from an SDK error", async () => {
        const container = withSdk({
            getWebhook: async () =>
                SdkResult.fail(
                    new ApiError('Webhook "w1" was not found.', "Webhooks/Webhook/NotFound")
                )
        });
        GetWebhookFeature.register(container);

        const result = await GetWebhookFeature.resolve(container).useCase.execute("w1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.code).toBe("Webhooks/Webhook/NotFound");
        expect(result.error.message).toBe('Webhook "w1" was not found.');
        expect(result.error.is("Webhooks/Webhook/NotFound")).toBe(true);
    });

    it("fails with WebhookNotFoundError when the API returns no webhook", async () => {
        const container = withSdk({
            getWebhook: async () => SdkResult.ok(null)
        });
        GetWebhookFeature.register(container);

        const result = await GetWebhookFeature.resolve(container).useCase.execute("w1");

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(WebhookNotFoundError);
        expect(result.error.is("Webhooks/Webhook/NotFound")).toBe(true);
        expect(result.error.is("Webhooks/Webhook/NotAuthorized")).toBe(false);
    });

    it("keeps the SDK's own code for a failure that isn't an API error", async () => {
        const container = withSdk({
            deleteWebhook: async () => SdkResult.fail(new NetworkError("Failed to fetch"))
        });
        DeleteWebhookFeature.register(container);

        const result = await DeleteWebhookFeature.resolve(container).useCase.execute("w1");

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("NETWORK_ERROR");
        expect(result.error.message).toBe("Failed to fetch");
    });
});
