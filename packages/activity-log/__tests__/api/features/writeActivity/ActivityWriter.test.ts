import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { ActivityActor } from "~/api/domain/ActivityActor.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import { Changeset } from "~/api/domain/Changeset.js";
import { EntryTarget } from "~/api/domain/EntryTarget.js";
import { ModelFields } from "~/api/domain/ModelFields.js";
import type { ActivityRecordInput } from "~/api/domain/types.js";
import { AppendActivityRecordUseCase } from "~/api/features/activityRecords/AppendActivityRecord/index.js";
import { ActivitySourceResolver } from "~/api/features/writeActivity/index.js";
import { ActivitySource } from "~/api/domain/ActivitySource.js";
import { ActivityWriter } from "~/api/features/writeActivity/index.js";
import { ActivityWriter as ActivityWriterImpl } from "~/api/features/writeActivity/ActivityWriter.js";
import { RecordingLogger } from "../../support/RecordingLogger.js";

/*
 * Containment lives in exactly one place, the writer, and every recorder sits on top of it.
 * Event handlers run inline and awaited inside the CMS write, so a handler that rejects fails a
 * save that is already stored. Every test in the first block is the same assertion from a
 * different angle: whatever goes wrong, the call resolves and the failure is logged.
 */

interface HarnessOptions {
    identityThrows?: boolean;
    sourceThrows?: boolean;
}

const harness = (append: (input: ActivityRecordInput) => unknown, options: HarnessOptions = {}) => {
    const container = new Container();
    const appendSpy = vi.fn(append);
    const logger = new RecordingLogger();

    container.registerInstance(AppendActivityRecordUseCase, {
        execute: appendSpy
    } as never);
    container.registerInstance(IdentityContext, {
        getIdentity: () => {
            if (options.identityThrows) {
                throw new Error("identity exploded");
            }
            return { id: "u-1", type: "admin", displayName: "Ada", isAnonymous: () => false };
        }
    } as never);
    container.registerInstance(ActivitySourceResolver, {
        resolve: () => {
            if (options.sourceThrows) {
                throw new Error("source exploded");
            }
            return ActivitySource.from("admin");
        }
    });
    container.registerInstance(Logger, logger);
    container.register(ActivityWriterImpl);

    return { writer: container.resolve(ActivityWriter), append: appendSpy, logger };
};

const stored = () => Result.ok({ id: "rec-1" });

const params: ActivityWriter.Params = {
    target: EntryTarget.of({ id: "abc#0001", entryId: "abc" }),
    action: "entry.update"
};

const firstInput = (append: ReturnType<typeof vi.fn>): ActivityRecordInput => {
    return append.mock.calls[0]![0] as ActivityRecordInput;
};

describe("ActivityWriter containment", () => {
    it("resolves when the repository returns a failed Result", async () => {
        const failure = new ActivityRecordPersistenceError(new Error("table gone"));
        const { writer } = harness(() => Result.fail(failure));

        await expect(writer.write(params)).resolves.toBeNull();
    });

    it("resolves when the repository rejects", async () => {
        const { writer } = harness(() => Promise.reject(new Error("network down")));

        await expect(writer.write(params)).resolves.toBeNull();
    });

    it("resolves when the repository throws synchronously", async () => {
        const { writer } = harness(() => {
            throw new Error("thrown, not rejected");
        });

        await expect(writer.write(params)).resolves.toBeNull();
    });

    it("resolves when identity resolution throws", async () => {
        const { writer } = harness(stored, { identityThrows: true });

        await expect(writer.write(params)).resolves.toBeNull();
    });

    it("resolves when source resolution throws", async () => {
        const { writer } = harness(stored, { sourceThrows: true });

        await expect(writer.write(params)).resolves.toBeNull();
    });

    it("logs a thrown failure, naming the action and the target", async () => {
        const error = new Error("network down");
        const { writer, logger } = harness(() => Promise.reject(error));

        await writer.write(params);

        expect(logger.errors()).toHaveLength(1);
        expect(logger.errors()[0]!.context).toEqual({
            error,
            action: "entry.update",
            targetId: "abc"
        });
        expect(String(logger.errors()[0]!.message)).toContain("activity-log");
    });

    it("logs a failed Result as well, not only a throw", async () => {
        const failure = new ActivityRecordPersistenceError(new Error("table gone"));
        const { writer, logger } = harness(() => Result.fail(failure));

        await writer.write(params);

        expect(logger.errors()[0]!.context).toMatchObject({ error: failure });
    });

    it("returns the stored record when the write succeeds", async () => {
        const { writer, logger } = harness(stored);

        await expect(writer.write(params)).resolves.toEqual({ id: "rec-1" });
        expect(logger.calls).toEqual([]);
    });
});

describe("ActivityWriter record", () => {
    it("takes the actor from the requesting identity", async () => {
        const { writer, append } = harness(stored);

        await writer.write(params);

        expect(firstInput(append).actor).toEqual({ id: "u-1", type: "admin", displayName: "Ada" });
    });

    it("takes the actor a domain fact names over the requesting identity", async () => {
        // An AI step approves inside a background task; the request's identity is not the actor.
        const { writer, append } = harness(stored);
        const actor = ActivityActor.fromReviewActor({
            id: "requester-1",
            type: "ai",
            displayName: "Grace"
        });

        await writer.write({ ...params, action: "review.step.approved", actor });

        expect(firstInput(append).actor).toEqual({
            id: "requester-1",
            type: "ai",
            displayName: "Grace"
        });
    });

    it("records the target without its revision suffix, and the revision with it", async () => {
        const { writer, append } = harness(stored);

        await writer.write(params);

        expect(firstInput(append)).toMatchObject({
            targetType: "cms-entry",
            targetId: "abc",
            revision: "abc#0001"
        });
    });

    it("always records a source", async () => {
        const { writer, append } = harness(stored);

        await writer.write(params);

        expect(firstInput(append).source).toBe("admin");
    });

    it("generates a correlation id when none is supplied", async () => {
        const { writer, append } = harness(stored);

        await writer.write(params);

        expect(firstInput(append).correlationId).toMatch(/^[a-z0-9]{12}$/);
    });

    it("keeps a supplied correlation id, so a batch groups", async () => {
        const { writer, append } = harness(stored);

        await writer.write({ ...params, correlationId: "shared123456" });

        expect(firstInput(append).correlationId).toBe("shared123456");
    });

    it("writes an empty changeset when none is given", async () => {
        const { writer, append } = harness(stored);

        await writer.write(params);

        expect(firstInput(append)).toMatchObject({ changeset: [], truncated: false });
    });

    it("writes the changeset's entries and whether it was capped", async () => {
        const { writer, append } = harness(stored);
        const entries = [
            { path: "a", label: "A" },
            { path: "b", label: "B" }
        ];
        const changeset = Changeset.capped(entries, ModelFields.from([]), 1);

        await writer.write({ ...params, changeset });

        expect(firstInput(append).truncated).toBe(true);
        expect(firstInput(append).changeset).toEqual(changeset.entries);
    });

    it("leaves out the subject and note presence when they do not apply", async () => {
        const { writer, append } = harness(stored);

        await writer.write(params);

        expect(firstInput(append)).not.toHaveProperty("subject");
        expect(firstInput(append)).not.toHaveProperty("hasNote");
    });

    it("passes a subject and note presence through when supplied", async () => {
        const { writer, append } = harness(stored);

        await writer.write({
            ...params,
            action: "review.step.approved",
            subject: { id: "s1", label: "Editorial" },
            hasNote: false
        });

        expect(firstInput(append)).toMatchObject({
            subject: { id: "s1", label: "Editorial" },
            hasNote: false
        });
    });
});
