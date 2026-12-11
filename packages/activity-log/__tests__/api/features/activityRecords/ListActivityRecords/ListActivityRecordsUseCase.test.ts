import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { GetLatestRevisionByEntryIdIncludingDeletedUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordDto } from "~/api/domain/types.js";
import { ActivityChangesetFilter } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { ActivitySummaryVisibility } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { ListActivityRecordsRepository } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { ListActivityRecordsUseCase } from "~/api/features/activityRecords/ListActivityRecords/index.js";
import { ListActivityRecordsUseCase as ListActivityRecordsUseCaseImpl } from "~/api/features/activityRecords/ListActivityRecords/ListActivityRecordsUseCase.js";
import { PassThroughChangesetFilter } from "~/api/features/activityRecords/ListActivityRecords/PassThroughChangesetFilter.js";
import { ShowAllSummaries } from "~/api/features/activityRecords/ListActivityRecords/ShowAllSummaries.js";
import { ActivityLogPermissions } from "~/api/features/permissions/index.js";

/*
 * The read use case's rules, with the CMS, the permissions and the store replaced. The GraphQL
 * tests run the same rules end to end against a real CMS and real permissions.
 */

const record = (overrides: Partial<ActivityRecordDto> = {}): ActivityRecord => {
    return ActivityRecord.fromStored({
        id: "rec-1",
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0003",
        timestamp: "2026-09-10T08:30:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Grace" },
        action: "entry.update",
        source: "admin",
        correlationId: "corr00000001",
        changeset: [{ path: "title", label: "Title" }],
        truncated: false,
        ...overrides
    });
};

interface HarnessOptions {
    timeline?: boolean;
    actor?: boolean;
    modelFound?: boolean;
    modelReadable?: boolean;
    entryReadable?: boolean;
    /** The target does not live in the given model. */
    targetInModel?: boolean;
    records?: ActivityRecord[];
    cursor?: string | null;
    hasMore?: boolean;
    filter?: ActivityChangesetFilter.Interface;
    /** Ids of the records whose summaries this reader may not see. */
    hideSummaries?: string[];
}

class Harness {
    readonly getModel = vi.fn();
    readonly getTargetEntry = vi.fn();
    readonly list = vi.fn();
    readonly useCase: ListActivityRecordsUseCase.Interface;

    constructor(options: HarnessOptions = {}) {
        const container = new Container();
        const records = options.records ?? [record()];

        this.getModel.mockImplementation(async (modelId: string) => {
            if (options.modelFound === false) {
                return Result.fail({ code: "Cms/Model/NotFound" });
            }
            if (options.modelReadable === false) {
                return Result.fail({ code: "Cms/Model/NotAuthorized" });
            }
            return Result.ok({ modelId, fields: [] });
        });

        this.getTargetEntry.mockImplementation(async () => {
            if (options.entryReadable === false) {
                return Result.fail({ code: "Cms/Entry/NotAuthorized" });
            }
            if (options.targetInModel === false) {
                return Result.fail({ code: "Cms/Entry/NotFound" });
            }
            return Result.ok({ id: "abc#0003", entryId: "abc" });
        });

        this.list.mockImplementation(async () => {
            return Result.ok({
                records,
                cursor: options.cursor ?? null,
                hasMore: options.hasMore ?? false
            });
        });

        const permissions = {
            canAccess: async (entityId: string) => {
                if (entityId === "actor") {
                    return options.actor ?? true;
                }
                return options.timeline ?? true;
            }
        };

        container.registerInstance(
            ActivityLogPermissions,
            permissions as unknown as ActivityLogPermissions.Interface
        );
        container.registerInstance(GetModelUseCase, {
            execute: this.getModel
        } as unknown as GetModelUseCase.Interface);
        container.registerInstance(GetLatestRevisionByEntryIdIncludingDeletedUseCase, {
            execute: this.getTargetEntry
        } as unknown as GetLatestRevisionByEntryIdIncludingDeletedUseCase.Interface);
        container.registerInstance(ListActivityRecordsRepository, { execute: this.list });

        if (options.filter) {
            container.registerInstance(ActivityChangesetFilter, options.filter);
        } else {
            container.register(PassThroughChangesetFilter);
        }

        if (options.hideSummaries) {
            const hidden = new Set(options.hideSummaries);
            container.registerInstance(ActivitySummaryVisibility, { hidden: async () => hidden });
        } else {
            container.register(ShowAllSummaries);
        }

        container.register(ListActivityRecordsUseCaseImpl);

        this.useCase = container.resolve(ListActivityRecordsUseCase);
    }
}

const params: ListActivityRecordsUseCase.Params = {
    target: { type: "cms-entry", id: "abc" },
    modelId: "article"
};

const recordsOf = (
    result: Awaited<ReturnType<ListActivityRecordsUseCase.Interface["execute"]>>
) => {
    if (result.isFail()) {
        throw new Error(`Expected records, got ${result.error.code}.`);
    }
    return result.value.records;
};

const errorCodeOf = (
    result: Awaited<ReturnType<ListActivityRecordsUseCase.Interface["execute"]>>
): string => {
    if (result.isOk()) {
        throw new Error("Expected a failure, got records.");
    }
    return result.error.code;
};

describe("ListActivityRecordsUseCase: the permission matrix", () => {
    it("returns records with both permissions", async () => {
        const harness = new Harness();

        const result = await harness.useCase.execute(params);

        expect(recordsOf(result)).toHaveLength(1);
    });

    it("refuses without activityLog.timeline", async () => {
        const harness = new Harness({ timeline: false });

        const result = await harness.useCase.execute(params);

        expect(errorCodeOf(result)).toBe("ActivityLog/Timeline/NotAuthorized");
    });

    it("returns records with the timeline permission but not the actor one", async () => {
        const harness = new Harness({ actor: false });

        const result = await harness.useCase.execute(params);

        expect(recordsOf(result)).toHaveLength(1);
    });

    it("refuses with neither permission", async () => {
        const harness = new Harness({ timeline: false, actor: false });

        const result = await harness.useCase.execute(params);

        expect(errorCodeOf(result)).toBe("ActivityLog/Timeline/NotAuthorized");
    });

    it("refuses when the model is not readable", async () => {
        const harness = new Harness({ modelReadable: false });

        const result = await harness.useCase.execute(params);

        expect(errorCodeOf(result)).toBe("ActivityLog/Timeline/NotAuthorized");
        expect(harness.getTargetEntry).not.toHaveBeenCalled();
    });

    it("refuses when the entry is not readable", async () => {
        const harness = new Harness({ entryReadable: false });

        const result = await harness.useCase.execute(params);

        expect(errorCodeOf(result)).toBe("ActivityLog/Timeline/NotAuthorized");
    });
});

describe("the check order does not tell a caller whether a target exists", () => {
    it("does not resolve the model without the timeline permission", async () => {
        // Resolving first and answering NotFound before authorising would let anyone probe for
        // which entries exist.
        const harness = new Harness({ timeline: false });

        await harness.useCase.execute(params);

        expect(harness.getModel).not.toHaveBeenCalled();
    });

    it("does not read the target without the timeline permission", async () => {
        const harness = new Harness({ timeline: false });

        await harness.useCase.execute(params);

        expect(harness.getTargetEntry).not.toHaveBeenCalled();
    });

    it("answers a missing target and an existing one the same way to a caller without access", async () => {
        const missing = new Harness({ timeline: false, modelFound: false });
        const present = new Harness({ timeline: false });

        const missingCode = errorCodeOf(await missing.useCase.execute(params));
        const presentCode = errorCodeOf(await present.useCase.execute(params));

        expect(missingCode).toBe(presentCode);
    });

    it("tells a caller with access that the target is missing", async () => {
        // Safe, and useful, once the caller has passed the permission check.
        const harness = new Harness({ modelFound: false });

        const result = await harness.useCase.execute(params);

        expect(errorCodeOf(result)).toBe("ActivityLog/Target/NotFound");
    });

    it("tells a caller with access that a target type without timelines has nothing to find", async () => {
        const harness = new Harness();

        const result = await harness.useCase.execute({
            ...params,
            target: { type: "wb-page", id: "abc" }
        });

        expect(errorCodeOf(result)).toBe("ActivityLog/Target/NotFound");
        expect(harness.getModel).not.toHaveBeenCalled();
        expect(harness.list).not.toHaveBeenCalled();
    });

    it("refuses a target type without timelines to a caller without access, like any other", async () => {
        const harness = new Harness({ timeline: false });

        const result = await harness.useCase.execute({
            ...params,
            target: { type: "wb-page", id: "abc" }
        });

        expect(errorCodeOf(result)).toBe("ActivityLog/Timeline/NotAuthorized");
    });

    it("never reaches storage when the entry is not readable", async () => {
        const harness = new Harness({ entryReadable: false });

        await harness.useCase.execute(params);

        expect(harness.list).not.toHaveBeenCalled();
    });
});

describe("actor redaction", () => {
    it("blanks the actor and keeps the rest of the record", async () => {
        const harness = new Harness({ actor: false });

        const [only] = recordsOf(await harness.useCase.execute(params));

        expect(only!.actor).toEqual({ id: "", type: "", displayName: "" });
        expect(only!.action).toBe("entry.update");
        expect(only!.revision).toBe("abc#0003");
        expect(only!.timestamp).toBe("2026-09-10T08:30:00.000Z");
        expect(only!.changeset).toEqual([{ path: "title", label: "Title" }]);
    });

    it("leaves no identity at all, not even a stable pseudonym", async () => {
        // Anyone who knows who did one thing on the timeline could match a pseudonym to them.
        const harness = new Harness({
            actor: false,
            records: [record({ actor: { id: "u-9", type: "admin", displayName: "Linus" } })]
        });

        const records = recordsOf(await harness.useCase.execute(params));
        const serialised = JSON.stringify(records.map(each => each.toDto()));

        expect(serialised).not.toContain("u-9");
        expect(serialised).not.toContain("Linus");
    });

    it("keeps the actor when the permission is held", async () => {
        const harness = new Harness();

        const [only] = recordsOf(await harness.useCase.execute(params));

        expect(only!.actor).toEqual({ id: "u-1", type: "admin", displayName: "Grace" });
    });
});

describe("filtering by actor", () => {
    it("is refused without activityLog.actor, rather than ignored", async () => {
        // Filtering by person answers "did this person touch this entry" without showing a name.
        // Ignoring the filter would hand back unfiltered records the caller believes are filtered.
        const harness = new Harness({ actor: false });

        const result = await harness.useCase.execute({ ...params, actorId: "u-1" });

        expect(errorCodeOf(result)).toBe("ActivityLog/Timeline/NotAuthorized");
        expect(harness.list).not.toHaveBeenCalled();
    });

    it("is passed to storage when the permission is held", async () => {
        const harness = new Harness();

        await harness.useCase.execute({ ...params, actorId: "u-1" });

        expect(harness.list.mock.calls[0]![0]).toMatchObject({ actorId: "u-1" });
    });
});

describe("the changeset filter", () => {
    const twoFields = () => {
        return record({
            changeset: [
                { path: "title", label: "Title" },
                { path: "salary", label: "Salary" }
            ]
        });
    };

    it("passes every path through by default", async () => {
        // Correct today: the CMS has no field-level read permissions, so no field is hidden from
        // a reader of the entry.
        const harness = new Harness({ records: [twoFields()] });

        const [only] = recordsOf(await harness.useCase.execute(params));

        expect(only!.changeset).toHaveLength(2);
    });

    it("is applied when one is registered", async () => {
        const filter: ActivityChangesetFilter.Interface = {
            filter: async records => {
                return records.map(each => {
                    const dto = each.toDto();
                    const changeset = dto.changeset.filter(change => change.path !== "salary");
                    return ActivityRecord.fromStored({ ...dto, changeset });
                });
            }
        };
        const harness = new Harness({ filter, records: [twoFields()] });

        const [only] = recordsOf(await harness.useCase.execute(params));

        expect(only!.changeset).toEqual([{ path: "title", label: "Title" }]);
    });

    it("receives the resolved model, so it can resolve paths to fields", async () => {
        const filter = {
            filter: vi.fn(async (records: ActivityRecord[], _model: CmsModel) => records)
        };
        const harness = new Harness({ filter });

        await harness.useCase.execute(params);

        expect(filter.filter.mock.calls[0]![1]).toMatchObject({ modelId: "article" });
    });
});

describe("paging", () => {
    it("passes the cursor and limit through, and hands back the store's cursor", async () => {
        const harness = new Harness({ cursor: "opaque-next", hasMore: true });

        const result = await harness.useCase.execute({
            ...params,
            cursor: "opaque-prev",
            limit: 10
        });

        expect(harness.list.mock.calls[0]![0]).toMatchObject({ cursor: "opaque-prev", limit: 10 });
        expect(result.isOk() && result.value).toMatchObject({
            cursor: "opaque-next",
            hasMore: true
        });
    });

    it("never asks the store for more than 100 records", async () => {
        const harness = new Harness();

        await harness.useCase.execute({ ...params, limit: 1_000_000 });

        expect(harness.list.mock.calls[0]![0]).toMatchObject({ limit: 100 });
    });

    it("asks for at least one record", async () => {
        const harness = new Harness();

        await harness.useCase.execute({ ...params, limit: -5 });

        expect(harness.list.mock.calls[0]![0]).toMatchObject({ limit: 1 });
    });

    it("leaves the page size to the store when none is asked for", async () => {
        const harness = new Harness();

        await harness.useCase.execute(params);

        expect(harness.list.mock.calls[0]![0].limit).toBeUndefined();
    });
});

describe("the target must live in the given model", () => {
    // `modelId` comes from the caller and records are keyed by target id alone. Checking access
    // against the given model and then listing by id would let a caller name a model they can
    // read and the id of an entry in one they can't.

    it("is refused when the target is not in the model", async () => {
        const harness = new Harness({ targetInModel: false });

        const result = await harness.useCase.execute(params);

        expect(errorCodeOf(result)).toBe("ActivityLog/Target/NotFound");
        expect(harness.list).not.toHaveBeenCalled();
    });

    it("reads the target within the given model", async () => {
        const harness = new Harness();

        await harness.useCase.execute(params);

        expect(harness.getTargetEntry.mock.calls[0]![0]).toMatchObject({ modelId: "article" });
        expect(harness.getTargetEntry.mock.calls[0]![1]).toEqual({ id: "abc" });
    });
});

describe("summary visibility", () => {
    const summarised = (overrides: Partial<ActivityRecordDto> = {}) => {
        return record({
            summary: "Rewrote the hero heading and tightened the body copy.",
            summaryKind: "ai",
            ...overrides
        });
    };

    it("hands summaries over by default", async () => {
        // A reader who gets this far may read the entry the summary describes.
        const harness = new Harness({ records: [summarised()] });

        const [only] = recordsOf(await harness.useCase.execute(params));

        expect(only!.summary).toBe("Rewrote the hero heading and tightened the body copy.");
    });

    it("withholds the summaries it is told to", async () => {
        const harness = new Harness({ records: [summarised()], hideSummaries: ["rec-1"] });

        const [only] = recordsOf(await harness.useCase.execute(params));

        expect(only!.summary).toBeUndefined();
        expect(only!.summaryKind).toBeUndefined();
    });

    it("keeps the record and everything else on it", async () => {
        // A timeline with a gap in it tells a reader nothing happened when something did.
        const harness = new Harness({ records: [summarised()], hideSummaries: ["rec-1"] });

        const records = recordsOf(await harness.useCase.execute(params));

        expect(records).toHaveLength(1);
        expect(records[0]!.id).toBe("rec-1");
        expect(records[0]!.action).toBe("entry.update");
        expect(records[0]!.actor).toEqual({ id: "u-1", type: "admin", displayName: "Grace" });
        expect(records[0]!.changeset).toEqual([{ path: "title", label: "Title" }]);
    });

    it("leaves a withheld record looking like one that never had a summary", async () => {
        // A row saying a sentence is on its way that never arrives would give the withholding away.
        const harness = new Harness({
            records: [summarised({ summaryState: { taskId: "t-1" } })],
            hideSummaries: ["rec-1"]
        });

        const [only] = recordsOf(await harness.useCase.execute(params));

        expect(only!.summary).toBeUndefined();
        expect(only!.summaryState).toBeUndefined();
        expect(only!.isSummaryPending()).toBe(false);
    });

    it("leaves records it was not told about alone", async () => {
        const harness = new Harness({
            records: [summarised(), summarised({ id: "rec-9" })],
            hideSummaries: ["rec-1"]
        });

        const records = recordsOf(await harness.useCase.execute(params));

        expect(records[0]!.summary).toBeUndefined();
        expect(records[1]!.summary).toBeDefined();
    });
});
