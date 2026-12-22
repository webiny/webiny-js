import { describe, expect, it, vi } from "vitest";
import { Result } from "@webiny/feature/api";
import { ExecuteScheduledActionUseCase } from "~/features/ExecuteScheduledAction/ExecuteScheduledActionUseCase.js";
import { SCHEDULED_ACTION_PUBLISH } from "~/constants.js";

/**
 * Pure unit test (no DynamoDB): an EventBridge event that arrives after the action was
 * rescheduled carries the old time and must not execute or delete the action.
 */
const setup = (scheduledFor: Date) => {
    const scheduledAction = {
        id: "wby-schedule-abc",
        tenant: "root",
        title: "Title",
        namespace: "Cms/Entry/Article",
        actionType: SCHEDULED_ACTION_PUBLISH,
        targetId: "target-id#0001",
        scheduledBy: { id: "id", type: "admin", displayName: "Admin" },
        scheduledFor,
        payload: {}
    };
    const actionHandler = {
        canHandle: vi.fn(() => true),
        handle: vi.fn(async () => undefined)
    };
    const deleteEntry = { execute: vi.fn(async () => Result.ok()) };
    const logger = { info: vi.fn() };

    const executeScheduledAction = new ExecuteScheduledActionUseCase(
        { execute: async () => Result.ok(scheduledAction) } as any,
        actionHandler as any,
        deleteEntry as any,
        { execute: vi.fn(async () => Result.ok({})) } as any,
        {} as any,
        {
            withoutAuthorization: (cb: () => Promise<unknown>) => cb(),
            setIdentity: vi.fn()
        } as any,
        logger as any
    );

    const execute = (scheduleFor?: string) => {
        return executeScheduledAction.execute({
            namespace: scheduledAction.namespace,
            tenant: scheduledAction.tenant,
            id: scheduledAction.id,
            scheduleFor
        });
    };

    return { execute, actionHandler, deleteEntry, logger };
};

describe("ExecuteScheduledActionUseCase outdated event", () => {
    it("should ignore the 09:00 event and execute once on the 10:00 event", async () => {
        const { execute, actionHandler, deleteEntry, logger } = setup(
            new Date("2030-01-01T10:00:00.000Z")
        );

        const outdated = await execute("2030-01-01T09:00:00.000Z");
        expect(outdated.isOk()).toBe(true);
        expect(actionHandler.handle).not.toHaveBeenCalled();
        expect(deleteEntry.execute).not.toHaveBeenCalled();
        expect(logger.info).toHaveBeenCalledTimes(1);

        const current = await execute("2030-01-01T10:00:00.000Z");
        expect(current.isOk()).toBe(true);
        expect(actionHandler.handle).toHaveBeenCalledTimes(1);
        expect(deleteEntry.execute).toHaveBeenCalledTimes(1);
    });

    it("should execute when the times differ only in milliseconds", async () => {
        const { execute, actionHandler } = setup(new Date("2030-01-01T10:00:00.000Z"));

        const result = await execute("2030-01-01T10:00:00.123Z");

        expect(result.isOk()).toBe(true);
        expect(actionHandler.handle).toHaveBeenCalledTimes(1);
    });

    it("should execute when the event has no time", async () => {
        const { execute, actionHandler } = setup(new Date("2030-01-01T10:00:00.000Z"));

        const result = await execute(undefined);

        expect(result.isOk()).toBe(true);
        expect(actionHandler.handle).toHaveBeenCalledTimes(1);
    });

    it("should fail when the event time is not a date", async () => {
        const { execute, actionHandler } = setup(new Date("2030-01-01T10:00:00.000Z"));

        const result = await execute("not-a-date");

        expect(result.isFail()).toBe(true);
        expect(actionHandler.handle).not.toHaveBeenCalled();
    });
});
