import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { EntryToActivityRecordMapper } from "~/api/features/activityRecords/EntryToActivityRecordMapper.js";
import type { ActivityRecordValues } from "~/api/features/activityRecords/EntryToActivityRecordMapper.js";
import type { ActivityRecordInput } from "~/api/domain/types.js";

const input: ActivityRecordInput = {
    targetType: "cms-entry",
    targetId: "abc",
    revision: "abc#0001",
    timestamp: "2026-09-10T10:00:00.000Z",
    actor: { id: "u-1", type: "admin", displayName: "" },
    action: "entry.update",
    source: "admin",
    correlationId: "c1",
    changeset: [{ path: "title", label: "Title" }],
    truncated: false
};

const entryWith = (values: Partial<ActivityRecordValues>): CmsEntry<ActivityRecordValues> => {
    const stored = EntryToActivityRecordMapper.toValues(input);
    const entry = { id: "rec-1", values: { ...stored, ...values } };

    return entry as CmsEntry<ActivityRecordValues>;
};

describe("EntryToActivityRecordMapper", () => {
    it("round-trips a record without optional parts, adding none", () => {
        const record = EntryToActivityRecordMapper.toRecord(entryWith({}));

        expect(record.toDto()).toEqual({ id: "rec-1", ...input });
    });

    it("stores an empty display name as no name, and reads it back as empty", () => {
        const values = EntryToActivityRecordMapper.toValues(input);
        const record = EntryToActivityRecordMapper.toRecord(entryWith(values));

        expect(values.actorDisplayName).toBeNull();
        expect(record.actor.displayName).toBe("");
    });

    it("reads a changeset that is not a list as no changes", () => {
        const record = EntryToActivityRecordMapper.toRecord(entryWith({ changeset: "not a list" }));

        expect(record.changeset).toEqual([]);
    });

    it("drops changeset items that carry no path", () => {
        const changeset = [{ path: "title", label: "Title" }, null, { label: "No path" }, 7];

        const record = EntryToActivityRecordMapper.toRecord(entryWith({ changeset }));

        expect(record.changeset).toEqual([{ path: "title", label: "Title" }]);
    });

    it("reads unreadable summary values as none, and omits the job state when nothing is left", () => {
        const record = EntryToActivityRecordMapper.toRecord(
            entryWith({ summaryValues: { path: "title" } })
        );

        expect(record.summaryState).toBeUndefined();
        expect(record.isSummaryPending()).toBe(false);
    });

    it("keeps the job state's parts that are set", () => {
        const values = [{ path: "title", label: "Title", before: "a", after: "b" }];

        const record = EntryToActivityRecordMapper.toRecord(
            entryWith({
                summaryTaskId: "task-1",
                summaryValues: values,
                summaryValuesWrittenOn: "2026-09-10T10:00:00.000Z"
            })
        );

        expect(record.summaryState).toEqual({
            taskId: "task-1",
            values,
            valuesWrittenOn: "2026-09-10T10:00:00.000Z"
        });
    });

    it("reads a stored `false` note flag, and omits an unset one", () => {
        const withFlag = EntryToActivityRecordMapper.toRecord(entryWith({ hasNote: false }));
        const withoutFlag = EntryToActivityRecordMapper.toRecord(entryWith({ hasNote: null }));

        expect(withFlag.toDto().hasNote).toBe(false);
        expect("hasNote" in withoutFlag.toDto()).toBe(false);
    });
});
