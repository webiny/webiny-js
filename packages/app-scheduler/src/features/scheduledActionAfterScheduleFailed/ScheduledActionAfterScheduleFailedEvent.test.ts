import { describe, expect, it, vi, afterEach } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { EnvConfig } from "@webiny/app/features/envConfig/index.js";
import { EventPublisherFeature } from "@webiny/app/features/eventPublisher/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { ScheduleActionType } from "~/types.js";
import { SchedulePublishActionFeature } from "~/features/schedulePublishAction/feature.js";
import { SchedulePublishActionUseCase } from "~/features/schedulePublishAction/abstractions.js";
import { ScheduleUnpublishActionFeature } from "~/features/scheduleUnpublishAction/feature.js";
import { ScheduleUnpublishActionUseCase } from "~/features/scheduleUnpublishAction/abstractions.js";
import { ScheduledActionAfterScheduleFailedEventHandler } from "./abstractions.js";
import type { ScheduledActionAfterScheduleFailedEvent } from "./events.js";

const NAMESPACE = "WbPage";
const TARGET_ID = "page-1#0001";

const issues = [
    {
        validatorId: "forthQuote",
        code: "FORTH_QUOTE_NOT_READY",
        title: "Forth Quote",
        message: "Forth Quote is not ready to publish.",
        details: ["Please select a Plan."]
    }
];

const rejected = {
    data: null,
    error: {
        code: "PUBLISH_VALIDATION_FAILED",
        message: "Publish validation failed.",
        data: { issues }
    }
};

const scheduled = (actionType: ScheduleActionType) => ({
    data: {
        id: "action-1",
        targetId: TARGET_ID,
        namespace: NAMESPACE,
        scheduledBy: { id: "admin", displayName: "Admin", type: "admin" },
        publishOn: actionType === ScheduleActionType.publish ? "2030-01-01T10:00:00.000Z" : null,
        unpublishOn:
            actionType === ScheduleActionType.unpublish ? "2030-01-01T10:00:00.000Z" : null,
        actionType,
        title: "Page 1"
    },
    error: null
});

/*
 * The real use cases, gateways and event publisher. Only the GraphQL client is mocked: it answers
 * every request with the given `scheduleAction` envelope. `onEvent` is an extension's handler.
 */
function setup(
    envelope: Record<string, unknown>,
    onEvent: (event: ScheduledActionAfterScheduleFailedEvent) => void
) {
    const client: MainGraphQLClient.Interface = {
        execute: async () => ({ scheduler: { scheduleAction: envelope } }) as any
    };

    class ExtensionHandler implements ScheduledActionAfterScheduleFailedEventHandler.Interface {
        async handle(event: ScheduledActionAfterScheduleFailedEventHandler.Event) {
            onEvent(event);
        }
    }

    const container = new Container();
    container.registerInstance(EnvConfig, { get: () => undefined } as any);
    EventPublisherFeature.register(container);
    container.registerInstance(MainGraphQLClient, client);
    SchedulePublishActionFeature.register(container);
    ScheduleUnpublishActionFeature.register(container);
    container.register(
        ScheduledActionAfterScheduleFailedEventHandler.createImplementation({
            implementation: ExtensionHandler,
            dependencies: []
        })
    );

    return {
        schedulePublish: container.resolve(SchedulePublishActionUseCase),
        scheduleUnpublish: container.resolve(ScheduleUnpublishActionUseCase)
    };
}

const params = {
    namespace: NAMESPACE,
    targetId: TARGET_ID,
    scheduleOn: new Date("2030-01-01T10:00:00.000Z")
};

describe("ScheduledActionAfterScheduleFailedEvent", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        ["publish", "schedulePublish"],
        ["unpublish", "scheduleUnpublish"]
    ] as const)(
        "tells a handler which %s the API refused to schedule, with the API's error",
        async (action, useCase) => {
            const events: ScheduledActionAfterScheduleFailedEvent[] = [];
            const useCases = setup(rejected, event => events.push(event));

            const result = await useCases[useCase].execute(params);

            expect(result.isFail()).toBe(true);
            expect(events).toHaveLength(1);

            const payload = events[0].payload;
            expect(payload.id).toBe(TARGET_ID);
            expect(payload.namespace).toBe(NAMESPACE);
            expect(payload.action).toBe(action);
            // The same error the use case returns.
            expect(payload.error).toBe(result.error);
            expect(payload.error.is("PUBLISH_VALIDATION_FAILED")).toBe(true);
            expect(payload.error.data).toEqual({ issues });
            expect((payload.error as DomainError).reason).toBeInstanceOf(GatewayError);
        }
    );

    it.each(["schedulePublish", "scheduleUnpublish"] as const)(
        "%s logs a handler that throws and still returns the failed Result",
        async useCase => {
            const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
            const useCases = setup(rejected, () => {
                throw new Error("The extension's dialog broke.");
            });

            const result = await useCases[useCase].execute(params);

            expect(result.isFail()).toBe(true);
            expect(result.error.code).toBe("PUBLISH_VALIDATION_FAILED");
            expect(result.error.data).toEqual({ issues });
            expect(consoleError).toHaveBeenCalledTimes(1);
        }
    );

    it.each([
        ["schedulePublish", ScheduleActionType.publish],
        ["scheduleUnpublish", ScheduleActionType.unpublish]
    ] as const)("%s publishes nothing when the action is scheduled", async (useCase, type) => {
        const events: ScheduledActionAfterScheduleFailedEvent[] = [];
        const useCases = setup(scheduled(type), event => events.push(event));

        const result = await useCases[useCase].execute(params);

        expect(result.isOk()).toBe(true);
        expect(events).toHaveLength(0);
    });
});
