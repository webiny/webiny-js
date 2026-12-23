import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ACTIVITY_RECORD_MODEL_ID } from "~/api/domain/ActivityRecordModel.js";
import { SummaryPlan } from "~/api/domain/SummaryPlan.js";
import { EntryActivityRecorder } from "~/api/features/captureEntryActivity/index.js";
import { EntryActivityRecorder as EntryActivityRecorderImpl } from "~/api/features/captureEntryActivity/EntryActivityRecorder.js";
import { DiffEntryFeature } from "~/api/features/diffEntry/feature.js";
import { SummaryDispatcher } from "~/api/features/summariseActivity/index.js";
import { ActivityWriter } from "~/api/features/writeActivity/index.js";
import { RecordingLogger } from "../../support/RecordingLogger.js";

const model = (overrides: Partial<CmsModel> = {}): CmsModel => {
    return { modelId: "article", isPrivate: false, fields: [], ...overrides } as CmsModel;
};

const entry = (overrides: Partial<CmsEntry> = {}): CmsEntry => {
    return { id: "abc#0001", entryId: "abc", values: {}, ...overrides } as CmsEntry;
};

const titleField = { fieldId: "title", type: "text", label: "Title", list: false };

interface HarnessOptions {
    write?: (params: ActivityWriter.Params) => unknown;
    plan?: () => Promise<SummaryPlan>;
    follow?: () => Promise<void>;
}

const harness = (options: HarnessOptions = {}) => {
    const container = new Container();
    const writeSpy = vi.fn(options.write ?? (async () => null));
    const plan = vi.fn(options.plan ?? (async () => SummaryPlan.none()));
    const follow = vi.fn(options.follow ?? (async () => undefined));
    const logger = new RecordingLogger();

    container.registerInstance(ActivityWriter, { write: writeSpy } as never);
    container.registerInstance(SummaryDispatcher, { plan, follow });
    container.registerInstance(Logger, logger);
    DiffEntryFeature.register(container);
    container.register(EntryActivityRecorderImpl);

    return {
        recorder: container.resolve(EntryActivityRecorder),
        write: writeSpy,
        plan,
        follow,
        logger
    };
};

const written = (write: ReturnType<typeof vi.fn>) => {
    const params = write.mock.calls[0]![0] as ActivityWriter.Params;
    return {
        targetId: params.target.id,
        revision: params.target.revision,
        action: params.action,
        correlationId: params.correlationId,
        changeset: params.changeset?.entries,
        truncated: params.changeset?.truncated
    };
};

describe("EntryActivityRecorder containment", () => {
    it("resolves when the model is malformed", async () => {
        const { recorder, logger } = harness();

        await expect(
            recorder.record({ model: undefined as never, entry: entry(), action: "entry.update" })
        ).resolves.toBeUndefined();
        expect(logger.errors()).toHaveLength(1);
    });

    it("resolves when the entry is malformed", async () => {
        const { recorder } = harness();

        await expect(
            recorder.record({ model: model(), entry: undefined as never, action: "entry.update" })
        ).resolves.toBeUndefined();
    });

    it("resolves when the model's fields are not the shape the type claims", async () => {
        const { recorder } = harness();

        await expect(
            recorder.record({
                model: model({ fields: "not a list" as never }),
                entry: entry({ values: { a: 1 } }),
                original: entry({ values: { a: 2 } }),
                action: "entry.update"
            })
        ).resolves.toBeUndefined();
    });

    it("resolves when the writer throws, and logs the failure", async () => {
        const error = new Error("boom");
        const { recorder, logger } = harness({
            write: () => {
                throw error;
            }
        });

        await expect(
            recorder.record({ model: model(), entry: entry(), action: "entry.update" })
        ).resolves.toBeUndefined();
        expect(logger.errors()[0]!.context).toEqual({
            error,
            action: "entry.update",
            entryId: "abc#0001"
        });
    });
});

/*
 * Core features keep their own data as entries of private models. Recording them would fill
 * timelines with bookkeeping, and recording a workflow's own saves would report every review
 * transition twice. The activity log's own model is the sharpest case: recording its writes would
 * produce a record per record. Its model publishes no entry events, but the filter is the second
 * line, and these tests keep it in place.
 */
describe("EntryActivityRecorder private model filter", () => {
    it("does not record writes to the activity log's own model", async () => {
        const { recorder, write } = harness();

        await recorder.record({
            model: model({ modelId: ACTIVITY_RECORD_MODEL_ID, isPrivate: true }),
            entry: entry(),
            action: "entry.create"
        });

        expect(write).not.toHaveBeenCalled();
    });

    it("does not record any private model", async () => {
        const { recorder, write } = harness();

        for (const modelId of ["wbyReview", "wbyRecordLock", "wbySchedule", "wbyAcoFolder"]) {
            await recorder.record({
                model: model({ modelId, isPrivate: true }),
                entry: entry(),
                action: "entry.update"
            });
        }

        expect(write).not.toHaveBeenCalled();
    });

    it("does not record a model tagged $collaboration:false", async () => {
        const { recorder, write } = harness();

        await recorder.record({
            model: model({ modelId: "wbyTenant", tags: ["$hidden:true", "$collaboration:false"] }),
            entry: entry(),
            action: "entry.update"
        });

        expect(write).not.toHaveBeenCalled();
    });

    it("still records a public model, so the filter is not simply off", async () => {
        const { recorder, write } = harness();

        await recorder.record({ model: model(), entry: entry(), action: "entry.update" });

        expect(write).toHaveBeenCalledTimes(1);
    });

    it("keeps the activity log's model id, so the first test cannot silently stop matching", () => {
        expect(ACTIVITY_RECORD_MODEL_ID).toBe("wbyActivityLog");
    });
});

describe("EntryActivityRecorder record", () => {
    it("records the revision and the target id without its revision suffix", async () => {
        const { recorder, write } = harness();

        await recorder.record({
            model: model(),
            entry: entry({ id: "abc#0007", entryId: "abc" }),
            action: "entry.update"
        });

        expect(written(write)).toMatchObject({ targetId: "abc", revision: "abc#0007" });
    });

    it("derives the target id from the revision id when entryId is absent", async () => {
        const { recorder, write } = harness();

        await recorder.record({
            model: model(),
            entry: { id: "xyz#0003", values: {} } as unknown as CmsEntry,
            action: "entry.update"
        });

        expect(written(write).targetId).toBe("xyz");
    });

    it("passes the correlation id through", async () => {
        const { recorder, write } = harness();

        await recorder.record({
            model: model(),
            entry: entry(),
            action: "entry.delete",
            correlationId: "bulk00000001"
        });

        expect(written(write).correlationId).toBe("bulk00000001");
    });

    it("writes an empty changeset when the event carries no original", async () => {
        // A publish, unpublish, move or trashing changes no field values. No original means no
        // changeset, never "everything changed".
        const { recorder, write } = harness();

        await recorder.record({
            model: model({ fields: [titleField] as never }),
            entry: entry({ values: { title: "anything" } }),
            action: "entry.publish"
        });

        expect(written(write)).toMatchObject({ changeset: [], truncated: false });
    });

    it("compares with the original when the event carries one", async () => {
        const { recorder, write } = harness();

        await recorder.record({
            model: model({ fields: [titleField] as never }),
            entry: entry({ values: { title: "after" } }),
            original: entry({ values: { title: "before" } }),
            action: "entry.update"
        });

        expect(written(write).changeset).toEqual([{ path: "title", label: "Title" }]);
    });

    it("never puts a value in the changeset", async () => {
        const { recorder, write } = harness();

        await recorder.record({
            model: model({ fields: [titleField] as never }),
            entry: entry({ values: { title: "Board pay rise of twelve percent" } }),
            original: entry({ values: { title: "Quarterly results" } }),
            action: "entry.update"
        });

        const serialised = JSON.stringify(written(write).changeset);
        expect(serialised).not.toContain("Board pay rise");
        expect(serialised).not.toContain("Quarterly results");
    });
});

describe("EntryActivityRecorder summary", () => {
    const stored = { id: "rec-1", target: { type: "cms-entry", id: "abc" } };

    it("plans before the write and hands the plan to the writer", async () => {
        const plan = SummaryPlan.skipped("too-few-text-fields");
        const { recorder, write } = harness({ plan: async () => plan });

        await recorder.record({ model: model(), entry: entry(), action: "entry.update" });

        const params = write.mock.calls[0]![0] as ActivityWriter.Params;
        expect(params.summaryPlan).toBe(plan);
    });

    it("follows the plan with the stored record", async () => {
        const plan = SummaryPlan.skipped("too-few-text-fields");
        const { recorder, follow } = harness({ write: async () => stored, plan: async () => plan });

        await recorder.record({ model: model(), entry: entry(), action: "entry.update" });

        expect(follow).toHaveBeenCalledWith(plan, stored);
    });

    it("follows nothing when the write failed", async () => {
        const { recorder, follow } = harness({ write: async () => null });

        await recorder.record({ model: model(), entry: entry(), action: "entry.update" });

        expect(follow).not.toHaveBeenCalled();
    });

    it("still writes the record when planning throws, and logs the failure", async () => {
        // Inside the outer containment alone, a planning failure would cost the record too.
        const { recorder, write, logger } = harness({
            plan: async () => {
                throw new Error("the lookup is down");
            }
        });

        await recorder.record({ model: model(), entry: entry(), action: "entry.update" });

        expect(write).toHaveBeenCalledTimes(1);
        expect(logger.errors()).toHaveLength(1);
    });

    it("resolves when following the plan throws, and logs the failure", async () => {
        const { recorder, logger } = harness({
            write: async () => stored,
            follow: async () => {
                throw new Error("dispatch failed");
            }
        });

        await expect(
            recorder.record({ model: model(), entry: entry(), action: "entry.update" })
        ).resolves.toBeUndefined();
        expect(logger.errors()).toHaveLength(1);
    });
});
