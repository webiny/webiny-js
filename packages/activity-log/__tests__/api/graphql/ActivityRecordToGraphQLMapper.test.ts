import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { ActivityRecordDto } from "~/api/domain/types.js";
import type { SummaryValueEntry } from "~/api/domain/types.js";
import { DEFAULT_ACTIVITY_SUMMARY_CONFIG } from "~/api/features/summariseActivity/DefaultActivitySummaryConfig.js";
import { ActivityRecordToGraphQLMapper } from "~/api/graphql/ActivityRecordToGraphQLMapper.js";

/*
 * What a record looks like on the wire. A record holds content values while a summary job is
 * pending; this is the boundary that keeps them on the server.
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

const values = (before = "a", after = "b"): SummaryValueEntry[] => {
    return [{ path: "body", label: "Body", before, after }];
};

const GRACE_MS = DEFAULT_ACTIVITY_SUMMARY_CONFIG.pendingGraceMs;

const toWire = (each: ActivityRecord) => ActivityRecordToGraphQLMapper.toGraphQL(each, GRACE_MS);

describe("what a record looks like on the wire", () => {
    it("carries the record's own fields", () => {
        const row = toWire(record({ subject: { id: "s-1", label: "Legal" }, hasNote: true }));

        expect(row).toMatchObject({
            id: "rec-1",
            targetType: "cms-entry",
            targetId: "abc",
            revision: "abc#0003",
            actor: { id: "u-1", type: "admin", displayName: "Grace" },
            action: "entry.update",
            changeset: [{ path: "title", label: "Title" }],
            subject: { id: "s-1", label: "Legal" },
            hasNote: true
        });
    });

    it("carries a settled summary and how it was made", () => {
        const row = toWire(record({ summary: "Rewrote the hero heading.", summaryKind: "ai" }));

        expect(row).toMatchObject({
            summary: "Rewrote the hero heading.",
            summaryKind: "ai",
            summaryPending: false
        });
    });

    it("reports a summary as pending while its job is in flight", () => {
        const writtenOn = new Date().toISOString();
        const row = toWire(
            record({ summaryState: { values: values(), valuesWrittenOn: writtenOn } })
        );

        expect(row).toMatchObject({ summary: null, summaryPending: true });
    });

    it("does not report pending once a record has settled without a summary", () => {
        // A client showing a spinner here would show it forever.
        const row = toWire(record({ summaryState: { reason: "too-few-text-fields" } }));

        expect(row).toMatchObject({ summary: null, summaryPending: false });
    });

    it("does not report pending for a record with no summary state at all", () => {
        const row = toWire(record());

        expect(row).toMatchObject({ summary: null, summaryKind: null, summaryPending: false });
    });

    it("never puts the pending values on the wire", () => {
        const row = toWire(
            record({
                summaryState: {
                    values: values("secret", "also secret"),
                    valuesWrittenOn: "2026-09-10T08:30:00.000Z",
                    taskId: "task-1"
                }
            })
        );

        expect(JSON.stringify(row)).not.toContain("secret");
        expect(JSON.stringify(row)).not.toContain("task-1");
        expect(row).not.toHaveProperty("summaryState");
    });
});

describe("a summary that is never coming", () => {
    const writtenAgo = (ms: number) => {
        const writtenOn = new Date(Date.now() - ms).toISOString();
        return record({ summaryState: { values: values(), valuesWrittenOn: writtenOn } });
    };

    it("stops claiming one once the wait is too long", () => {
        // A job can fail to run at all, and nothing else would ever clear the claim.
        const row = toWire(writtenAgo(GRACE_MS + 1000));

        expect(row).toMatchObject({ summaryPending: false, summary: null });
    });

    it("still claims one while the wait is reasonable", () => {
        const row = toWire(writtenAgo(30_000));

        expect(row.summaryPending).toBe(true);
    });

    it("does not claim one for values it cannot age", () => {
        // A claim made for values with no timestamp is the claim that never expires.
        const row = toWire(record({ summaryState: { values: values() } }));

        expect(row.summaryPending).toBe(false);
    });
});

describe("which run a record belongs to", () => {
    it("carries the run it joined", () => {
        const row = toWire(
            record({
                id: "rec-2",
                summaryRunId: "rec-1",
                summaryState: { reason: "covered-by-run" }
            })
        );

        expect(row.summaryRunId).toBe("rec-1");
    });

    it("carries its own id when it joined none", () => {
        // Most records. Resolving it here makes grouping one rule for every client.
        const row = toWire(record({ id: "rec-9" }));

        expect(row.summaryRunId).toBe("rec-9");
    });

    it("carries its own id when its join was refused", () => {
        const row = toWire(record({ id: "rec-3", summaryState: { reason: "join-refused" } }));

        expect(row.summaryRunId).toBe("rec-3");
    });
});
