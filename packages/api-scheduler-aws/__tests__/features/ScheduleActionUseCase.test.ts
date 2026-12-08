import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import { useHandler } from "~tests/__mocks/handler/useHandler.js";
import { createMockScheduleClient } from "~tests/__mocks/scheduleClient.js";
import { SchedulerService } from "@webiny/api-scheduler/shared/abstractions.js";
import { VoidSchedulerService } from "@webiny/api-scheduler/features/SchedulerService/VoidSchedulerService.js";
import { ScheduleActionUseCase } from "@webiny/api-scheduler/features/ScheduleAction/index.js";
import { PublishTestEntryActionHandler } from "~tests/__mocks/PublishTestEntryActionHandler.js";
import { PublishTestEntryActionHandlerImpl } from "~tests/__mocks/PublishTestEntryActionHandler.js";
import { NamespaceHandler } from "~tests/__mocks/NamespaceHandler.js";
import { SCHEDULED_ACTION_PUBLISH } from "@webiny/api-scheduler/constants.js";

describe("ScheduleActionUseCase", () => {
    let context: CmsContext;

    const params = {
        tenant: "root",
        namespace: PublishTestEntryActionHandlerImpl.name,
        actionType: SCHEDULED_ACTION_PUBLISH,
        targetId: "target-id#0001"
    };

    beforeEach(async () => {
        const contextHandler = useHandler({
            getScheduleClient: () => {
                return createMockScheduleClient();
            }
        });
        context = await contextHandler.handler();
        context.container.register(NamespaceHandler);
        context.container.register(PublishTestEntryActionHandler);
        context.container.registerInstance(SchedulerService, new VoidSchedulerService());
    });

    it("should fail when there is no schedule date and the action is not immediate", async () => {
        const result = await context.container.resolve(ScheduleActionUseCase).execute(params);

        expect(result.isFail()).toBe(true);
        expect(result.error).toMatchObject({
            code: "Scheduler/ScheduledAction/InvalidDate",
            message: "A valid schedule date is required",
            data: { scheduleFor: null }
        });
    });

    it("should fail when the schedule date is in the past", async () => {
        const scheduleFor = new Date(Date.now() - 60000);

        const result = await context.container.resolve(ScheduleActionUseCase).execute({
            ...params,
            scheduleFor
        });

        expect(result.isFail()).toBe(true);
        expect(result.error).toMatchObject({
            code: "Scheduler/ScheduledAction/InvalidDate",
            message: "Cannot schedule in the past",
            data: { scheduleFor: scheduleFor.toISOString() }
        });
    });

    it("should schedule an immediate action without a schedule date", async () => {
        const result = await context.container.resolve(ScheduleActionUseCase).execute({
            ...params,
            immediately: true
        });

        expect(result.isOk()).toBe(true);
    });

    it("should reschedule an existing action immediately without a schedule date", async () => {
        const useCase = context.container.resolve(ScheduleActionUseCase);

        const scheduled = await useCase.execute({
            ...params,
            scheduleFor: new Date(Date.now() + 60 * 60 * 1000)
        });
        expect(scheduled.isOk()).toBe(true);

        const rescheduled = await useCase.execute({
            ...params,
            immediately: true
        });

        expect(rescheduled.isOk()).toBe(true);
        expect(rescheduled.value.id).toBe(scheduled.value.id);
        expect(rescheduled.value.scheduledFor.getTime()).toBeLessThan(
            scheduled.value.scheduledFor.getTime()
        );
    });
});
