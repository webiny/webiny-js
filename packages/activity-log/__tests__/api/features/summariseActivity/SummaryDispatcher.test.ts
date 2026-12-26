import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/types/index.js";
import { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";
import { EntryTarget } from "~/api/domain/EntryTarget.js";
import type { SummaryPlan } from "~/api/domain/SummaryPlan.js";
import type { ActivityRecordDto } from "~/api/domain/types.js";
import type { ActivitySummaryState } from "~/api/domain/types.js";
import type { SummaryValueEntry } from "~/api/domain/types.js";
import { ExtendActivitySummaryValuesUseCase } from "~/api/features/activityRecords/ExtendActivitySummaryValues/index.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { SettleActivitySummaryUseCase } from "~/api/features/activityRecords/SettleActivitySummary/index.js";
import { DEFAULT_ACTIVITY_SUMMARY_CONFIG } from "~/api/features/summariseActivity/DefaultActivitySummaryConfig.js";
import { SummaryDispatcher as SummaryDispatcherImpl } from "~/api/features/summariseActivity/SummaryDispatcher.js";
import { ActivitySummaryConfig } from "~/api/features/summariseActivity/index.js";
import { SummaryDispatcher } from "~/api/features/summariseActivity/index.js";
import { SummaryModelAvailability } from "~/api/features/summariseActivity/index.js";
import { ActivitySourceResolver } from "~/api/features/writeActivity/index.js";
import { ActivitySource } from "~/api/domain/ActivitySource.js";
import { RecordingLogger } from "../../support/RecordingLogger.js";

/*
 * The debounce, which is the feature's cost control. A dispatch is several CMS operations, a task
 * trigger and, because it is delayed, an extra invocation before any work happens. An editor saving
 * ten times in two minutes must produce one of those, not ten.
 */

const field = (fieldId: string, type = "long-text"): CmsModelField => {
    return {
        id: fieldId,
        fieldId,
        type,
        label: fieldId,
        storageId: `${type}@${fieldId}`,
        validation: [],
        listValidation: []
    } as CmsModelField;
};

const proseModel = { modelId: "page", fields: [field("intro"), field("body")] } as CmsModel;

const changeset = [
    { path: "intro", label: "Intro" },
    { path: "body", label: "Body" }
];

const values = (marker: string) => ({ intro: `${marker} intro`, body: `${marker} body` });

const bundle = (paths: string[]): SummaryValueEntry[] => {
    return paths.map(path => ({ path, label: path, before: "old", after: "new" }));
};

const writtenAgo = (ms: number) => new Date(Date.now() - ms).toISOString();

const storedRecord = (overrides: Partial<ActivityRecordDto> = {}): ActivityRecord => {
    return ActivityRecord.fromStored({
        id: "rec-1",
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: new Date().toISOString(),
        actor: { id: "u-1", type: "admin", displayName: "Ada" },
        action: "entry.update",
        source: "admin",
        correlationId: "c1",
        changeset: [],
        truncated: false,
        summaryState: { values: bundle(["intro"]), valuesWrittenOn: writtenAgo(0) },
        ...overrides
    });
};

const withState = (summaryState: ActivitySummaryState) => storedRecord({ summaryState });

interface HarnessOptions {
    previous?: ActivityRecord | null;
    /** The person's records on the revision, newest first. Takes the place of `previous`. */
    records?: ActivityRecord[];
    listFails?: boolean;
    withTaskService?: boolean;
    triggerFails?: boolean;
    config?: Partial<ActivitySummaryConfig.Interface>;
    /** The run settled, or its record went, before the extend landed. */
    extendRefused?: boolean;
    /** The extend could not read or write the run's record. */
    extendFails?: boolean;
    source?: string;
    identityId?: string;
    available?: boolean;
}

const harness = (options: HarnessOptions = {}) => {
    const container = new Container();
    const logger = new RecordingLogger();

    const list = vi.fn(async (_params: ListActivityRecordsRepository.Params) => {
        if (options.listFails) {
            return Result.fail(new ActivityRecordReadError(new Error("read failed")));
        }
        const previous = options.previous ? [options.previous] : [];
        const records = options.records ?? previous;
        return Result.ok({ records, cursor: null, hasMore: false });
    });
    const extend = vi.fn(async (_params: ExtendActivitySummaryValuesUseCase.Params) => {
        if (options.extendFails) {
            return Result.fail(new ActivityRecordPersistenceError(new Error("write failed")));
        }
        return Result.ok({ extended: options.extendRefused !== true });
    });
    const settle = vi.fn(async (_params: SettleActivitySummaryUseCase.Params) => Result.ok());
    const trigger = vi.fn(async (_params: unknown) => {
        if (options.triggerFails) {
            return Result.fail(new Error("no state machine"));
        }
        return Result.ok({ id: "task-1" });
    });
    const isAvailable = vi.fn(async () => options.available ?? true);

    container.registerInstance(ListActivityRecordsRepository, { execute: list } as never);
    container.registerInstance(ExtendActivitySummaryValuesUseCase, { execute: extend } as never);
    container.registerInstance(SettleActivitySummaryUseCase, { execute: settle } as never);
    container.registerInstance(ActivitySourceResolver, {
        resolve: () => ActivitySource.from(options.source ?? "admin")
    });
    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ id: options.identityId ?? "u-1", type: "admin", displayName: "Ada" })
    } as never);
    container.registerInstance(SummaryModelAvailability, { isAvailable });
    container.registerInstance(ActivitySummaryConfig, {
        ...DEFAULT_ACTIVITY_SUMMARY_CONFIG,
        ...options.config
    });
    container.registerInstance(Logger, logger);

    if (options.withTaskService !== false) {
        container.registerInstance(TaskService, { trigger } as never);
    }

    container.register(SummaryDispatcherImpl);

    return {
        dispatcher: container.resolve(SummaryDispatcher),
        list,
        extend,
        settle,
        trigger,
        isAvailable,
        logger
    };
};

const target = EntryTarget.of({ id: "abc#0001", entryId: "abc" });

const plan = (dispatcher: SummaryDispatcher.Interface, marker = "new"): Promise<SummaryPlan> => {
    return dispatcher.plan({
        model: proseModel,
        target,
        changeset,
        before: values("old"),
        after: values(marker)
    });
};

/** What the plan puts on the record. */
const onRecord = (planned: SummaryPlan) => {
    return planned.appliedTo({} as never);
};

const following = storedRecord({ id: "rec-2", summaryState: undefined });

describe("the lookup only happens on the dispatch path", () => {
    it("does not read when the save gets no sentence", async () => {
        // The read is paid for by saves that would otherwise dispatch, and by no others.
        const { dispatcher, list } = harness();

        await dispatcher.plan({
            model: proseModel,
            target,
            changeset: [{ path: "intro", label: "Intro", operation: "added" }],
            before: values("old"),
            after: values("new")
        });

        expect(list).not.toHaveBeenCalled();
    });

    it("does not read when the writer is not a person", async () => {
        // Bulk actions run as tasks: the highest-volume writer there is.
        const { dispatcher, list } = harness({ source: "task:hcmsBulkProcessEntries" });

        await plan(dispatcher);

        expect(list).not.toHaveBeenCalled();
    });

    it("reads exactly once on the dispatch path", async () => {
        const { dispatcher, list } = harness();

        await plan(dispatcher);

        expect(list).toHaveBeenCalledTimes(1);
    });
});

describe("starting a run", () => {
    it("puts the values on the record and asks for a job", async () => {
        const { dispatcher } = harness();

        const planned = await plan(dispatcher);

        expect(planned.dispatches).toBe(true);
        expect(onRecord(planned).summaryState?.values).toHaveLength(2);
        expect(onRecord(planned).summaryState?.valuesWrittenOn).toBeTruthy();
        expect(onRecord(planned).summaryState?.reason).toBeUndefined();
    });

    it("triggers the job with identifiers and no content", async () => {
        const { dispatcher, trigger } = harness();

        await dispatcher.follow(await plan(dispatcher), storedRecord({ id: "rec-9" }));

        expect(trigger).toHaveBeenCalledTimes(1);
        expect(trigger.mock.calls[0]![0]).toMatchObject({
            definition: "activityLogSummariseSave",
            input: { recordId: "rec-9", targetId: "abc", revision: "abc#0001" }
        });
        expect(JSON.stringify(trigger.mock.calls[0]![0])).not.toContain("new intro");
    });

    it("dispatches with a delay, so a run has time to collect saves", async () => {
        const { dispatcher, trigger } = harness();

        await dispatcher.follow(await plan(dispatcher), storedRecord());

        expect(trigger.mock.calls[0]![0]).toMatchObject({
            delay: DEFAULT_ACTIVITY_SUMMARY_CONFIG.dispatchDelaySeconds
        });
    });

    it("logs a dispatch the task service refused, for the sweep to clean up after", async () => {
        const { dispatcher, logger } = harness({ triggerFails: true });

        await dispatcher.follow(await plan(dispatcher), storedRecord());

        expect(logger.errors()).toHaveLength(1);
    });
});

describe("joining a run", () => {
    it("extends instead of dispatching", async () => {
        const { dispatcher, trigger, extend } = harness({ previous: storedRecord() });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(extend).toHaveBeenCalledTimes(1);
        expect(trigger).not.toHaveBeenCalled();
    });

    it("spans the run rather than replacing it", async () => {
        const { dispatcher, extend } = harness({ previous: storedRecord() });

        await dispatcher.follow(await plan(dispatcher), following);

        // The earlier record's `intro` plus this save's `body`.
        const sent = extend.mock.calls[0]![0];
        expect(sent.recordId).toBe("rec-1");
        expect(sent.values.map(value => value.path).sort()).toEqual(["body", "intro"]);
    });

    it("puts no values of its own on the joining record, and names its run", async () => {
        // One bundle per run: a second copy would be content no job points at.
        const { dispatcher } = harness({ previous: storedRecord() });

        const record = onRecord(await plan(dispatcher));

        expect(record.summaryState).toEqual({ reason: "covered-by-run" });
        expect(record.summaryRunId).toBe("rec-1");
    });

    it("claims no run for a save that opened one", async () => {
        // Absent reads as "its own run": a record can't know its own id while it's being written.
        const { dispatcher } = harness();

        expect(onRecord(await plan(dispatcher)).summaryRunId).toBeUndefined();
    });
});

describe("when a run must not be joined", () => {
    it("starts fresh when the previous record has a summary already", async () => {
        const { dispatcher, trigger } = harness({
            previous: storedRecord({ summary: "Already written.", summaryState: undefined })
        });

        const planned = await plan(dispatcher);
        await dispatcher.follow(planned, following);

        expect(planned.dispatches).toBe(true);
        expect(trigger).toHaveBeenCalledTimes(1);
    });

    it("starts fresh when the previous record carries a reason and no values", async () => {
        const { dispatcher, trigger } = harness({
            previous: withState({ reason: "too-few-text-fields" })
        });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(trigger).toHaveBeenCalledTimes(1);
    });

    it("starts fresh once the window has closed", async () => {
        const { dispatcher, trigger } = harness({
            previous: withState({ values: bundle(["intro"]), valuesWrittenOn: writtenAgo(600_000) })
        });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(trigger).toHaveBeenCalledTimes(1);
    });

    it("starts fresh when extending would cross the value ceiling", async () => {
        // The ceiling sits between this save's own bundle and the merged one, or the route refuses
        // the model first and the debounce is never reached.
        const alreadyLong = Array.from({ length: 30 }, (_, i) => `p${i}`);
        const { dispatcher, trigger, extend } = harness({
            previous: withState({ values: bundle(alreadyLong), valuesWrittenOn: writtenAgo(0) }),
            config: { maxValueBytes: 600 }
        });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(extend).not.toHaveBeenCalled();
        expect(trigger).toHaveBeenCalledTimes(1);
    });

    it("starts fresh when the lookup fails", async () => {
        // A failed read must not drop the save's summary.
        const { dispatcher, trigger } = harness({ listFails: true });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(trigger).toHaveBeenCalledTimes(1);
    });
});

describe("what a run is scoped to", () => {
    // A run is one person's consecutive saves to one revision, enforced by the query: a lookup
    // that dropped either key would merge two editing sessions, or two people, into one summary.

    it("asks only for the revision being saved", async () => {
        const { dispatcher, list } = harness({ previous: storedRecord() });

        await dispatcher.plan({
            model: proseModel,
            target: EntryTarget.of({ id: "abc#0002", entryId: "abc" }),
            changeset,
            before: values("old"),
            after: values("new")
        });

        expect(list.mock.calls[0]![0]).toMatchObject({
            target: { type: "cms-entry", id: "abc" },
            revision: "abc#0002"
        });
    });

    it("asks only for the acting identity", async () => {
        const { dispatcher, list } = harness({ previous: storedRecord() });

        await plan(dispatcher);

        expect(list.mock.calls[0]![0].actorId).toBe("u-1");
    });

    it("opens a run of its own when there is no identity to key on", async () => {
        // Asking without an actor would find anyone's newest record, and joining it would put one
        // person's changes in another's summary. A run of its own costs one job.
        const { dispatcher, list, trigger } = harness({ previous: storedRecord(), identityId: "" });

        const planned = await plan(dispatcher);
        await dispatcher.follow(planned, following);

        expect(list).not.toHaveBeenCalled();
        expect(planned.dispatches).toBe(true);
        expect(trigger).toHaveBeenCalledTimes(1);
    });
});

describe("the race between the lookup and the extend", () => {
    it("dispatches no second job and leaves nothing stranded", async () => {
        // The job settled between the read and the extend. The joining record carries no values,
        // so a refused extend strands nothing for the sweep to find.
        const { dispatcher, extend, trigger } = harness({
            previous: storedRecord(),
            extendRefused: true
        });

        const planned = await plan(dispatcher);
        await dispatcher.follow(planned, following);

        expect(extend).toHaveBeenCalledTimes(1);
        expect(trigger).not.toHaveBeenCalled();
        expect(onRecord(planned).summaryState?.values).toBeUndefined();
    });

    it("withdraws the claim, with a reason of its own and no summary", async () => {
        // A save attributed to a run that missed it would sit under that run's sentence. The
        // correction writes no summary, so a summary can never sit beside a bundle.
        const { dispatcher, settle } = harness({ previous: storedRecord(), extendRefused: true });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(settle).toHaveBeenCalledTimes(1);
        expect(settle.mock.calls[0]![0]).toEqual({
            recordId: "rec-2",
            reason: "join-refused",
            runId: null
        });
    });

    it("corrects nothing when the join was accepted", async () => {
        const { dispatcher, settle } = harness({ previous: storedRecord() });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(settle).not.toHaveBeenCalled();
    });
});

describe("without background tasks", () => {
    it("records why, and doesn't pay for the lookup", async () => {
        const { dispatcher, list } = harness({ withTaskService: false });

        const planned = await plan(dispatcher);

        expect(onRecord(planned).summaryState).toEqual({ reason: "ai-unavailable" });
        expect(planned.dispatches).toBe(false);
        expect(list).not.toHaveBeenCalled();
    });
});

describe("the switch", () => {
    const off = () => harness({ config: { enabled: false } });

    it("stores no values, even briefly", async () => {
        const { dispatcher } = off();

        const record = onRecord(await plan(dispatcher));

        expect(record.summaryState?.values).toBeUndefined();
        expect(record.summaryState?.valuesWrittenOn).toBeUndefined();
    });

    it("dispatches nothing and reads nothing", async () => {
        const { dispatcher, trigger, list } = off();

        const planned = await plan(dispatcher);
        await dispatcher.follow(planned, following);

        expect(planned.dispatches).toBe(false);
        expect(trigger).not.toHaveBeenCalled();
        expect(list).not.toHaveBeenCalled();
    });

    it("records why, so a project with summaries off is diagnosable", async () => {
        const { dispatcher } = off();

        expect(onRecord(await plan(dispatcher)).summaryState?.reason).toBe("disabled");
    });
});

describe("the saves a model never sees", () => {
    // Two short `text` fields: the commonest save there is.
    const shortModel = { modelId: "page", fields: [field("intro", "text"), field("body", "text")] };

    const shortSave = (dispatcher: SummaryDispatcher.Interface) => {
        return dispatcher.plan({
            model: shortModel as CmsModel,
            target,
            changeset,
            before: { intro: "Starter", body: "Draft" },
            after: { intro: "Essential", body: "Final" }
        });
    };

    it("describes them from their values instead of dispatching", async () => {
        const { dispatcher, trigger } = harness();

        const planned = await shortSave(dispatcher);
        await dispatcher.follow(planned, following);

        expect(onRecord(planned)).toMatchObject({
            summary:
                "Changed Intro from “Starter” to “Essential” and Body from “Draft” to “Final”.",
            summaryKind: "deterministic"
        });
        expect(planned.dispatches).toBe(false);
        expect(trigger).not.toHaveBeenCalled();
    });

    it("stores no values and records why a model wasn't used", async () => {
        const { dispatcher } = harness();

        const record = onRecord(await shortSave(dispatcher));

        expect(record.summaryState).toEqual({ reason: "too-few-text-fields" });
    });

    it("does not read, because there is no run to join", async () => {
        const { dispatcher, list } = harness();

        await shortSave(dispatcher);

        expect(list).not.toHaveBeenCalled();
    });

    it("still describes them when summaries are off, or no model is configured", async () => {
        const offRecord = onRecord(
            await shortSave(harness({ config: { enabled: false } }).dispatcher)
        );
        const noAiRecord = onRecord(await shortSave(harness({ available: false }).dispatcher));

        expect(offRecord.summary).toContain("Starter");
        expect(offRecord.summaryState?.reason).toBe("disabled");
        expect(noAiRecord.summary).toContain("Essential");
        // A short save never reaches the availability check, so it keeps its own reason.
        expect(noAiRecord.summaryState?.reason).toBe("too-few-text-fields");
    });

    it("says nothing at all for a machine write", async () => {
        const { dispatcher } = harness({ source: "api-key" });

        const record = onRecord(await shortSave(dispatcher));

        expect(record.summary).toBeUndefined();
        expect(record.summaryState).toEqual({ reason: "not-interactive" });
    });
});

describe("reclaiming a record whose job never came", () => {
    // The dispatcher already reads the newest record on every save that would dispatch. When that
    // record's values have outlived any job, clearing them is the sweep's work on a record in hand.
    const PAST_SWEEP = DEFAULT_ACTIVITY_SUMMARY_CONFIG.sweepThresholdMs + 60_000;

    const stranded = (ageMs: number) => {
        return withState({ values: bundle(["intro"]), valuesWrittenOn: writtenAgo(ageMs) });
    };

    it("clears the stranded values as abandoned, and still dispatches for this save", async () => {
        const { dispatcher, settle, trigger } = harness({ previous: stranded(PAST_SWEEP) });

        const planned = await plan(dispatcher);
        await dispatcher.follow(planned, following);

        expect(settle).toHaveBeenCalledWith({ recordId: "rec-1", reason: "abandoned" });
        expect(planned.dispatches).toBe(true);
        expect(trigger).toHaveBeenCalledTimes(1);
    });

    it("does not touch a job that is plausibly still running", async () => {
        const halfway = DEFAULT_ACTIVITY_SUMMARY_CONFIG.sweepThresholdMs / 2;
        const { dispatcher, settle } = harness({ previous: stranded(halfway) });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(settle).not.toHaveBeenCalled();
    });

    it("does not clear a record it is joining", async () => {
        const { dispatcher, settle, extend } = harness({ previous: stranded(0) });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(extend).toHaveBeenCalledTimes(1);
        expect(settle).not.toHaveBeenCalled();
    });
});

describe("a run several saves long", () => {
    // Every save after the first joins the run, so the newest record is usually a joiner: it holds
    // no values, and judged on its own it would never be pending. The run's head is what counts.
    const joiner = (id: string, runId = "rec-1") => {
        return storedRecord({
            id,
            summaryRunId: runId,
            summaryState: { reason: "covered-by-run" }
        });
    };

    it("joins the run's head when the newest record joined it", async () => {
        const { dispatcher, extend, trigger } = harness({
            records: [joiner("rec-2"), storedRecord()]
        });

        await dispatcher.follow(await plan(dispatcher), storedRecord({ id: "rec-3" }));

        expect(extend).toHaveBeenCalledTimes(1);
        expect(extend.mock.calls[0]![0].recordId).toBe("rec-1");
        expect(trigger).not.toHaveBeenCalled();
    });

    it("names the head as the run on the joining record", async () => {
        const { dispatcher } = harness({
            records: [joiner("rec-3"), joiner("rec-2"), storedRecord()]
        });

        const record = onRecord(await plan(dispatcher));

        expect(record.summaryRunId).toBe("rec-1");
        expect(record.summaryState).toEqual({ reason: "covered-by-run" });
    });

    it("reclaims a stranded head behind its joiners", async () => {
        const pastSweep = DEFAULT_ACTIVITY_SUMMARY_CONFIG.sweepThresholdMs + 60_000;
        const head = withState({
            values: bundle(["intro"]),
            valuesWrittenOn: writtenAgo(pastSweep)
        });
        const { dispatcher, settle, trigger } = harness({ records: [joiner("rec-2"), head] });

        await dispatcher.follow(await plan(dispatcher), storedRecord({ id: "rec-3" }));

        expect(settle).toHaveBeenCalledWith({ recordId: "rec-1", reason: "abandoned" });
        expect(trigger).toHaveBeenCalledTimes(1);
    });

    it("opens a run of its own when the head is not among the records read", async () => {
        // Too far back to find: one extra job, rather than a guess at whose values to extend.
        const { dispatcher, extend, trigger } = harness({ records: [joiner("rec-2", "rec-gone")] });

        await dispatcher.follow(await plan(dispatcher), storedRecord({ id: "rec-3" }));

        expect(extend).not.toHaveBeenCalled();
        expect(trigger).toHaveBeenCalledTimes(1);
    });

    it("reads past the newest record to find the head", async () => {
        const { dispatcher, list } = harness();

        await plan(dispatcher);

        expect(list.mock.calls[0]![0].limit).toBeGreaterThan(1);
    });
});

describe("an extend that fails", () => {
    // A failed read or write is not "joined": the save's values reached no bundle, so its run's
    // sentence will never describe it.
    it("logs the failure", async () => {
        const { dispatcher, logger } = harness({ previous: storedRecord(), extendFails: true });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(logger.errors()).toHaveLength(1);
    });

    it("detaches the save from the run it missed", async () => {
        const { dispatcher, settle, trigger } = harness({
            previous: storedRecord(),
            extendFails: true
        });

        await dispatcher.follow(await plan(dispatcher), following);

        expect(settle).toHaveBeenCalledWith({
            recordId: "rec-2",
            reason: "join-refused",
            runId: null
        });
        expect(trigger).not.toHaveBeenCalled();
    });
});

describe("asking whether a model is reachable", () => {
    it("does not ask for a machine write", async () => {
        const { dispatcher, isAvailable } = harness({ source: "api-key" });

        await plan(dispatcher);

        expect(isAvailable).not.toHaveBeenCalled();
    });

    it("does not ask when summaries are off", async () => {
        const { dispatcher, isAvailable } = harness({ config: { enabled: false } });

        await plan(dispatcher);

        expect(isAvailable).not.toHaveBeenCalled();
    });
});
