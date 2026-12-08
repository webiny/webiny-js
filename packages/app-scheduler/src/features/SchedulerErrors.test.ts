import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { EventPublisher } from "@webiny/app/features/eventPublisher/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { ScheduledActionNotFoundError } from "~/domain/errors.js";
import { ScheduleActionType } from "~/types.js";
import { SchedulePublishActionFeature } from "./schedulePublishAction/feature.js";
import { SchedulePublishActionUseCase } from "./schedulePublishAction/abstractions.js";
import { GetScheduledActionFeature } from "./getScheduledAction/feature.js";
import { GetScheduledActionUseCase } from "./getScheduledAction/abstractions.js";
import { CancelScheduledActionFeature } from "./cancelScheduledAction/feature.js";
import { CancelScheduledActionUseCase } from "./cancelScheduledAction/abstractions.js";
import { ListScheduledActionsFeature } from "./listScheduledActions/feature.js";
import { ListScheduledActionsUseCase } from "./listScheduledActions/abstractions.js";

const NAMESPACE = "Cms/Entry/article";

const entry = {
    id: "action-1",
    targetId: "entry-1#0001",
    namespace: NAMESPACE,
    scheduledBy: { id: "admin", displayName: "Admin", type: "admin" },
    publishOn: "2030-01-01T10:00:00.000Z",
    unpublishOn: null,
    actionType: ScheduleActionType.publish,
    title: "Article"
};

// Answers every GraphQL request with the given `scheduler` payload, or throws the given error.
function setup(answer: { scheduler?: Record<string, unknown>; error?: unknown }) {
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            return { scheduler: answer.scheduler } as any;
        }
    };

    const container = new Container();

    container.registerInstance(EventPublisher, { publish: async () => {} });
    container.registerInstance(MainGraphQLClient, client);
    SchedulePublishActionFeature.register(container);
    GetScheduledActionFeature.register(container);
    CancelScheduledActionFeature.register(container);
    ListScheduledActionsFeature.register(container);

    return {
        schedulePublish: container.resolve(SchedulePublishActionUseCase),
        getScheduledAction: container.resolve(GetScheduledActionUseCase),
        cancelScheduledAction: container.resolve(CancelScheduledActionUseCase),
        listScheduledActions: container.resolve(ListScheduledActionsUseCase)
    };
}

const scheduleParams = {
    namespace: NAMESPACE,
    targetId: "entry-1#0001",
    scheduleOn: new Date("2030-01-01T10:00:00.000Z")
};

describe("Scheduler errors", () => {
    it("fails with the API's code, message and data when scheduling is rejected", async () => {
        const { schedulePublish } = setup({
            scheduler: {
                scheduleAction: {
                    data: null,
                    error: {
                        code: "Scheduler/ScheduledAction/InvalidDate",
                        message: "Cannot schedule in the past",
                        data: { scheduleFor: "2020-01-01T10:00:00.000Z" }
                    }
                }
            }
        });

        const result = await schedulePublish.execute(scheduleParams);

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.message).toBe("Cannot schedule in the past");
        expect(result.error.is("Scheduler/ScheduledAction/InvalidDate")).toBe(true);
        if (result.error.is("Scheduler/ScheduledAction/InvalidDate")) {
            expect(result.error.data.scheduleFor).toBe("2020-01-01T10:00:00.000Z");
        }
    });

    it("returns the scheduled action when scheduling succeeds", async () => {
        const { schedulePublish } = setup({
            scheduler: { scheduleAction: { data: entry, error: null } }
        });

        const result = await schedulePublish.execute(scheduleParams);

        expect(result.isOk()).toBe(true);
        expect(result.value.id).toBe("action-1");
        expect(result.value.publishOn).toEqual(new Date("2030-01-01T10:00:00.000Z"));
    });

    it("fails with the default gateway code when the client fails", async () => {
        const { schedulePublish } = setup({ error: new Error("Network error: Failed to fetch") });

        const result = await schedulePublish.execute(scheduleParams);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network error: Failed to fetch");
    });

    it("fails with ScheduledActionNotFoundError when nothing is scheduled for the record", async () => {
        const { getScheduledAction } = setup({
            scheduler: { getTargetScheduledAction: { data: null, error: null } }
        });

        const result = await getScheduledAction.execute({ namespace: NAMESPACE, id: "entry-1" });

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(ScheduledActionNotFoundError);
        expect(result.error.is("Scheduler/ScheduledAction/NotFound")).toBe(true);
        if (result.error.is("Scheduler/ScheduledAction/NotFound")) {
            expect(result.error.data.scheduleId).toBe("entry-1");
        }
    });

    it("fails with the API's error when cancelling is rejected", async () => {
        const { cancelScheduledAction } = setup({
            scheduler: {
                cancelScheduledAction: {
                    data: null,
                    error: {
                        code: "Scheduler/ScheduledAction/NotAuthorized",
                        message: "Not authorized!"
                    }
                }
            }
        });

        const result = await cancelScheduledAction.execute({ namespace: NAMESPACE, id: "a-1" });

        expect(result.isFail()).toBe(true);
        expect(result.error.is("Scheduler/ScheduledAction/NotAuthorized")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
    });

    it("lists scheduled actions with their meta", async () => {
        const meta = { totalCount: 1, cursor: null, hasMoreItems: false };
        const { listScheduledActions } = setup({
            scheduler: { listScheduledActions: { data: [entry], meta, error: null } }
        });

        const result = await listScheduledActions.execute({ namespace: NAMESPACE });

        expect(result.isOk()).toBe(true);
        expect(result.value.items.map(item => item.id)).toEqual(["action-1"]);
        expect(result.value.meta).toEqual(meta);
    });
});
