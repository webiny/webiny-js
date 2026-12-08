import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/feature/api";
import { RequestContainer } from "@webiny/api-kernel-core";
import { OpenSearchClient } from "@webiny/api-opensearch/features/OpenSearchClient/abstraction.js";
import { CompressionFeature } from "@webiny/utils/features/compression/feature.js";
import { TimerFeature } from "@webiny/utils/features/Timer/feature.js";
import { ExecuteSyncFeature } from "@webiny/api-sync-to-opensearch/features/ExecuteSync/feature.js";
import { ExecuteSyncWithRetryFeature } from "@webiny/api-sync-to-opensearch/features/ExecuteSyncWithRetry/feature.js";
import { OperationsFactoryFeature } from "@webiny/api-sync-to-opensearch/features/Operations/feature.js";
import { marshall as baseMarshall } from "@webiny/aws-sdk/client-dynamodb/index.js";
import { DdbOperationsBuilderFeature } from "~/features/DdbOperationsBuilder/feature";
import { DdbToOpenSearchHandler } from "~/features/DdbToOpenSearchHandler/DdbToOpenSearchHandler";
import { DynamoDBInputHandler } from "@webiny/api-kernel-aws/abstractions/handlers/DynamoDBInputHandler.js";
import { ProcessEnvFeature } from "@webiny/stdlib/node";

const marshall = (item: Record<string, any>): any => {
    return baseMarshall(item, {
        convertEmptyValues: true,
        removeUndefinedValues: true
    });
};

const record = {
    eventID: "123",
    dynamodb: {
        Keys: marshall({
            PK: "s1",
            SK: "s2"
        }),
        OldImage: marshall({
            data: {
                id: {
                    S: "1"
                },
                title: {
                    S: "T"
                }
            }
        }),
        NewImage: marshall({
            data: {
                id: {
                    S: "123"
                },
                title: {
                    S: "Test"
                }
            }
        })
    }
};

const mockOpenSearchClient = {
    use: () => ({
        bulk: vi.fn().mockResolvedValue({ body: { errors: false, items: [] } })
    })
};

const createHandler = (withOpenSearch = true) => {
    const container = new Container();
    container.registerInstance(RequestContainer, container);
    ProcessEnvFeature.register(container);
    CompressionFeature.register(container);
    TimerFeature.register(container, { getRemainingSeconds: () => 900 });
    ExecuteSyncFeature.register(container);
    ExecuteSyncWithRetryFeature.register(container);
    OperationsFactoryFeature.register(container);
    DdbOperationsBuilderFeature.register(container);
    if (withOpenSearch) {
        container.registerInstance(OpenSearchClient, mockOpenSearchClient);
    }
    container.register(DdbToOpenSearchHandler);
    return container.resolve(DynamoDBInputHandler);
};

describe("event", () => {
    it("should handle event with no records", async () => {
        const handler = createHandler();

        const result = await handler.execute({ input: { Records: [] }, metadata: {} }, vi.fn());

        expect(result).toEqual({ success: true, processedRecords: 0 });
    });

    it("should handle event with a record missing eventName", async () => {
        const handler = createHandler();

        const result = await handler.execute(
            { input: { Records: [record as any] }, metadata: {} },
            vi.fn()
        );

        expect(result).toEqual({ success: true, processedRecords: 0 });
    });
});
