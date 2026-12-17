import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import type { Constructor } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Ai } from "@webiny/api-core/features/ai/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ResolveAiCapabilityUseCase } from "@webiny/ai-powerups/api/features/Capabilities/index.js";
import { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import type { ActivityRecordDto } from "~/api/domain/types.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { SettleActivitySummaryUseCase } from "~/api/features/activityRecords/SettleActivitySummary/index.js";
import { ACTIVITY_LOG_SUMMARY_CAPABILITY_ID } from "~/api/features/summariseActivity/ActivityLogSummaryCapability.js";
import { ACTIVITY_LOG_SUMMARY_GUIDANCE } from "~/api/features/summariseActivity/ActivityLogSummaryCapability.js";
import { DEFAULT_ACTIVITY_SUMMARY_CONFIG } from "~/api/features/summariseActivity/DefaultActivitySummaryConfig.js";
import { SummariseActivityTask } from "~/api/features/summariseActivity/SummariseActivityTask.js";
import type { ISummariseActivityInput } from "~/api/features/summariseActivity/SummariseActivityTask.js";
import { ActivitySummaryConfig } from "~/api/features/summariseActivity/index.js";
import { FakeTaskController } from "../../support/FakeTaskController.js";

/*
 * The job, and above all its failure paths. Every exit that finds values must clear them, so each
 * failure test asserts the settle write, not merely that the job finished: asserting completion
 * alone is what would let a path that forgets to clear through.
 */

const record = (overrides: Partial<ActivityRecordDto> = {}): ActivityRecord => {
    return ActivityRecord.fromStored({
        id: "rec-1",
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: "2026-09-10T10:00:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Ada" },
        action: "entry.update",
        source: "admin",
        correlationId: "c1",
        changeset: [],
        truncated: false,
        summaryState: {
            values: [
                { path: "hero.heading", label: "Heading", before: "Old", after: "New" },
                // Over the prompt's per-value limit, or the cut is never reached.
                { path: "body", label: "Body", before: "a".repeat(3000), after: "b".repeat(3000) }
            ],
            valuesWrittenOn: "2026-09-10T10:00:00.000Z"
        },
        ...overrides
    });
};

interface HarnessOptions {
    /** `null` when the record is gone. */
    stored?: ActivityRecord | null;
    withoutAiPowerUps?: boolean;
    capabilityFails?: boolean;
    generate?: () => Promise<{ text: string }>;
    settleFails?: boolean;
}

const harness = (options: HarnessOptions = {}) => {
    const container = new Container();

    const settle = vi.fn(async (_params: SettleActivitySummaryUseCase.Params) => {
        if (options.settleFails) {
            return Result.fail(new ActivityRecordPersistenceError(new Error("write failed")));
        }
        return Result.ok();
    });
    const list = vi.fn(async (_params: ListActivityRecordsRepository.Params) => {
        const stored = options.stored === undefined ? record() : options.stored;
        const records = stored ? [stored] : [];
        return Result.ok({ records, cursor: null, hasMore: false });
    });
    const resolveCapability = vi.fn(async (_id: string) => {
        if (options.capabilityFails) {
            return Result.fail(new Error("No AI provider configured."));
        }
        return Result.ok({
            capabilityId: "cmsActivityLogSummary",
            model: "anthropic/claude",
            connection: { sdkName: "anthropic", apiKey: "k" },
            roleId: "fast" as const,
            fellBackToStandard: false,
            guidance: "Describe the change.",
            additionalInstructions: ""
        });
    });
    const defaultGenerate = async () => ({ text: "Rewrote the hero heading and the body copy." });
    const generateText = vi.fn(
        (options.generate ?? defaultGenerate) as (params: {
            prompt: string;
            system: string;
        }) => Promise<{ text: string }>
    );

    container.registerInstance(SettleActivitySummaryUseCase, { execute: settle } as never);
    container.registerInstance(ListActivityRecordsRepository, { execute: list } as never);
    container.registerInstance(ActivitySummaryConfig, DEFAULT_ACTIVITY_SUMMARY_CONFIG);
    if (!options.withoutAiPowerUps) {
        container.registerInstance(ResolveAiCapabilityUseCase, {
            execute: resolveCapability
        } as never);
        container.registerInstance(Ai, { generateText } as never);
    }
    container.register(SummariseActivityTask);

    // The runner builds a task the same way: the definition first, then only its handler.
    const definition = container.resolve(TaskDefinition);
    const handlerClass = definition.handler as Constructor<TaskHandler.Interface>;

    return {
        handler: container.resolveImplementation(handlerClass),
        settle,
        list,
        resolveCapability,
        generateText
    };
};

const input: ISummariseActivityInput = { recordId: "rec-1", targetId: "abc", revision: "abc#0001" };

const run = async (options: HarnessOptions = {}) => {
    const built = harness(options);
    const controller = new FakeTaskController();

    await built.handler.run({ input, controller: controller.controller } as never);

    return { ...built, calls: controller.calls, doneMessage: controller.doneMessage() };
};

/** The one settle write a run made. Settling is the clear, so its presence is what matters. */
const theSettle = (settle: ReturnType<typeof harness>["settle"]) => {
    expect(settle).toHaveBeenCalledTimes(1);
    return settle.mock.calls[0]![0];
};

describe("the happy path", () => {
    it("stores the summary and clears the values in one write", async () => {
        const { settle, calls } = await run();

        expect(theSettle(settle)).toEqual({
            recordId: "rec-1",
            summary: "Rewrote the hero heading and the body copy.",
            kind: "ai"
        });
        expect(calls.done).toHaveBeenCalled();
    });

    it("reads its record by target and revision, and resolves its own capability", async () => {
        const { list, resolveCapability } = await run();

        expect(list.mock.calls[0]![0]).toMatchObject({
            target: { type: "cms-entry", id: "abc" },
            revision: "abc#0001"
        });
        expect(resolveCapability).toHaveBeenCalledWith("cmsActivityLogSummary");
    });

    it("names fields the way the timeline names them, and cuts a long value", async () => {
        const { generateText } = await run();
        const { prompt, system } = generateText.mock.calls[0]![0];

        expect(prompt).toContain("Hero › Heading");
        expect(prompt).toContain("truncated");
        expect(system).toBe("Describe the change.");
    });

    it("summarises the run as it read it, when a later save extended it meanwhile", async () => {
        // The race the design accepts: the summary covers part of the run. Nothing is wrong.
        const stored = record({
            summaryState: {
                values: [{ path: "body", label: "Body", before: "old", after: "new" }],
                valuesWrittenOn: "2026-09-10T10:00:00.000Z"
            }
        });

        const { generateText, settle } = await run({ stored });

        expect(generateText.mock.calls[0]![0].prompt).toContain("Body");
        expect(theSettle(settle)).toMatchObject({ recordId: "rec-1", kind: "ai" });
    });
});

describe("failure paths, each of which clears the values", () => {
    it("clears when AI Power-Ups isn't registered", async () => {
        const { settle, calls } = await run({ withoutAiPowerUps: true });

        expect(theSettle(settle)).toMatchObject({ reason: "ai-unavailable" });
        expect(calls.done).toHaveBeenCalled();
    });

    it("clears when the capability can't be resolved, and finishes as done", async () => {
        // "No model configured" is not a task failure, and shouldn't fill a task list with noise.
        const { settle, calls } = await run({ capabilityFails: true });

        expect(theSettle(settle)).toMatchObject({ reason: "ai-unavailable" });
        expect(calls.done).toHaveBeenCalled();
        expect(calls.error).not.toHaveBeenCalled();
    });

    it("clears when the model call throws", async () => {
        const { settle } = await run({
            generate: async () => {
                throw new Error("provider timed out");
            }
        });

        expect(theSettle(settle)).toMatchObject({ reason: "generation-failed" });
    });

    it("clears when the response is empty", async () => {
        const { settle } = await run({ generate: async () => ({ text: "   " }) });

        expect(theSettle(settle)).toMatchObject({ reason: "generation-failed" });
    });

    it("refuses an essay rather than cutting it", async () => {
        // A summary is kept as long as its entry, so a sentence cut off mid-word would stay.
        const { settle } = await run({
            generate: async () => ({
                text: "The team rewrote the hero heading and then " + "kept going ".repeat(100)
            })
        });

        const settled = theSettle(settle);
        expect(settled.summary).not.toContain("kept going");
        expect(settled).toMatchObject({ reason: "generation-failed", kind: "deterministic" });
    });

    it("stores the mechanical summary instead, never the model's output", async () => {
        // A provider outage is no reason for a reader to get less than a save that never
        // qualified for a model: the job holds the same values the mechanical summary uses.
        const failures: HarnessOptions[] = [
            { capabilityFails: true },
            { generate: async () => ({ text: "" }) },
            { generate: async () => ({ text: "x".repeat(5000) }) }
        ];

        for (const failure of failures) {
            const { settle } = await run(failure);
            const settled = theSettle(settle);

            expect(settled.summary).toContain("Heading");
            expect(settled.summary).not.toContain("x".repeat(50));
            expect(settled.kind).toBe("deterministic");
        }
    });

    it("reports an error when the write itself fails, because the values are still there", async () => {
        const { calls } = await run({ settleFails: true });

        expect(calls.error).toHaveBeenCalled();
        expect(calls.done).not.toHaveBeenCalled();
    });

    it("reports an error when the fallback write fails", async () => {
        const { calls } = await run({ capabilityFails: true, settleFails: true });

        expect(calls.error).toHaveBeenCalled();
        expect(calls.done).not.toHaveBeenCalled();
    });
});

describe("when there is nothing to do", () => {
    it("writes nothing and calls no model when the record is gone", async () => {
        const { settle, generateText, calls, doneMessage } = await run({ stored: null });

        expect(settle).not.toHaveBeenCalled();
        expect(generateText).not.toHaveBeenCalled();
        expect(calls.error).not.toHaveBeenCalled();
        // On the message: the next guard also finishes without writing.
        expect(doneMessage).toContain("no longer exists");
    });

    it("writes nothing when the values are already gone", async () => {
        // Settled already, or swept: writing would overwrite a result that isn't this job's.
        const stored = record({ summaryState: { reason: "abandoned" } });

        const { settle, generateText, doneMessage } = await run({ stored });

        expect(generateText).not.toHaveBeenCalled();
        expect(settle).not.toHaveBeenCalled();
        expect(doneMessage).toContain("No values to summarise");
    });

    it("stops when the task was aborted", async () => {
        const built = harness();
        const controller = new FakeTaskController({ aborted: true });

        await built.handler.run({ input, controller: controller.controller } as never);

        expect(controller.calls.aborted).toHaveBeenCalled();
        expect(built.settle).not.toHaveBeenCalled();
    });
});

describe("the definition", () => {
    it("runs once, privately, and cleans up after itself", () => {
        const container = new Container();
        container.register(SummariseActivityTask);

        expect(container.resolve(TaskDefinition)).toMatchObject({
            id: "activityLogSummariseSave",
            isPrivate: true,
            databaseLogs: false,
            maxIterations: 1,
            selfCleanup: "always"
        });
    });
});

describe("the capability's guidance", () => {
    // Pinned: three rules were added against observed output, and each is the kind of line a later
    // tidy-up drops unnoticed until a sentence disagrees with the one beneath it.
    const guidance = ACTIVITY_LOG_SUMMARY_GUIDANCE;

    it("has an id AI Power-Ups can store as a settings key", () => {
        expect(ACTIVITY_LOG_SUMMARY_CAPABILITY_ID).not.toContain(".");
    });

    it("forbids formatting a value the capture didn't have", () => {
        expect(guidance).toContain("1199");
        expect(guidance).toContain("$1,199");
    });

    it("requires both sides of a quoted short value", () => {
        expect(guidance).toMatch(/give both sides/i);
    });

    it("shows the judgement failure rather than only prohibiting it", () => {
        expect(guidance).toContain("no judgement");
        expect(guidance).toContain("detailed");
        expect(guidance).toContain("generic");
    });

    it("says why consistency matters", () => {
        expect(guidance).toMatch(/disagreeing with itself/i);
    });

    it("still asks for short values to be quoted", () => {
        expect(guidance).toMatch(/Quote short values directly/i);
    });
});
