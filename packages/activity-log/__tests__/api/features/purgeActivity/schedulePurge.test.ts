import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { EntryAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { PurgeActivityFeature } from "~/api/features/purgeActivity/feature.js";
import { RecordingLogger } from "../../support/RecordingLogger.js";

/*
 * Cleanup is scheduled from inside the delete, so it may never fail the delete. A dropped schedule
 * leaves orphaned records, which is logged.
 */

interface Options {
    /** Omitted: background tasks are not registered. */
    trigger?: (params: unknown) => Promise<unknown>;
}

const harness = (options: Options = {}) => {
    const container = new Container();
    const logger = new RecordingLogger();
    const trigger = vi.fn(options.trigger ?? (async () => Result.ok({ id: "task-1" })));

    container.registerInstance(Logger, logger);
    if (options.trigger) {
        container.registerInstance(TaskService, { trigger } as never);
    }
    PurgeActivityFeature.register(container);

    // Every handler for the event, the way the CMS's event publisher resolves them.
    const deleted = container.resolveAll(EntryAfterDeleteEventHandler);
    const deletedInBulk = container.resolveAll(EntryAfterDeleteMultipleEventHandler);

    return { deleted: deleted[0]!, deletedInBulk: deletedInBulk[0]!, trigger, logger };
};

const model = (isPrivate = false) => ({ modelId: "article", isPrivate }) as never;
const entry = (entryId: string) => ({ id: `${entryId}#0002`, entryId }) as never;

const deleteEvent = (payload: { permanent: boolean; isPrivate?: boolean }) => {
    return {
        payload: {
            model: model(payload.isPrivate),
            entry: entry("abc"),
            permanent: payload.permanent
        }
    } as never;
};

const bulkDeleteEvent = (isPrivate = false) => {
    return {
        payload: { model: model(isPrivate), entries: [entry("a"), entry("b")], ids: ["a", "b"] }
    } as never;
};

describe("purge on delete", () => {
    it("schedules a purge of a permanently deleted entry's records", async () => {
        const { deleted, trigger } = harness({ trigger: async () => Result.ok({ id: "t" }) });

        await deleted.handle(deleteEvent({ permanent: true }));

        expect(trigger).toHaveBeenCalledTimes(1);
        expect(trigger.mock.calls[0]![0]).toMatchObject({
            definition: "activityLogPurgeTargetRecords",
            input: { targetType: "cms-entry", targetIds: ["abc"] }
        });
    });

    it("keeps the records of a trashed entry, which can still be restored", async () => {
        const { deleted, trigger } = harness({ trigger: async () => Result.ok({ id: "t" }) });

        await deleted.handle(deleteEvent({ permanent: false }));

        expect(trigger).not.toHaveBeenCalled();
    });

    it("ignores private models, which are never recorded", async () => {
        const { deleted, trigger } = harness({ trigger: async () => Result.ok({ id: "t" }) });

        await deleted.handle(deleteEvent({ permanent: true, isPrivate: true }));

        expect(trigger).not.toHaveBeenCalled();
    });

    it("schedules one purge for every entry of a bulk delete", async () => {
        const { deletedInBulk, trigger } = harness({ trigger: async () => Result.ok({ id: "t" }) });

        await deletedInBulk.handle(bulkDeleteEvent());

        expect(trigger).toHaveBeenCalledTimes(1);
        expect(trigger.mock.calls[0]![0]).toMatchObject({
            input: { targetType: "cms-entry", targetIds: ["a", "b"] }
        });
    });

    it("ignores a bulk delete on a private model", async () => {
        const { deletedInBulk, trigger } = harness({ trigger: async () => Result.ok({ id: "t" }) });

        await deletedInBulk.handle(bulkDeleteEvent(true));

        expect(trigger).not.toHaveBeenCalled();
    });
});

describe("purge scheduling never fails the delete", () => {
    it("resolves and logs when background tasks are not registered", async () => {
        const { deleted, logger } = harness();

        await expect(deleted.handle(deleteEvent({ permanent: true }))).resolves.toBeUndefined();
        expect(logger.errors()[0]!.context).toMatchObject({ targetIds: ["abc"] });
    });

    it("resolves and logs when the trigger fails as a value", async () => {
        const failure = new Error("no state machine");
        const { deleted, logger } = harness({ trigger: async () => Result.fail(failure) });

        await expect(deleted.handle(deleteEvent({ permanent: true }))).resolves.toBeUndefined();
        expect(logger.errors()[0]!.context).toEqual({ error: failure, targetIds: ["abc"] });
    });

    it("resolves and logs when the trigger throws", async () => {
        const { deleted, logger } = harness({
            trigger: async () => {
                throw new Error("transport down");
            }
        });

        await expect(deleted.handle(deleteEvent({ permanent: true }))).resolves.toBeUndefined();
        expect(logger.errors()).toHaveLength(1);
    });
});
