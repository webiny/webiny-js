import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { AssignmentEntry } from "~/api/domain/assignment/types.js";
import { AssignmentRecords } from "~/api/domain/assignment/AssignmentRecords.js";
import type { AssignmentRecord } from "~/api/domain/assignment/types.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";
import { createRequestedReview } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { otherReviewer } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { toSaveData } from "~tests/api/__helpers/fixtures.js";
import type { AssignmentDecision } from "~/api/domain/assignment/types.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";

const record = (id: string, reviewId: string, stepId: string, hour: string): AssignmentEntry => {
    return {
        id,
        reviewId,
        workflowId: "workflow-1",
        stepId,
        userId: "user-owner",
        userDisplayName: "Owner",
        assignedOn: `2026-10-09T${hour}:00:00.000Z`,
        source: "roundRobin",
        ruleId: null,
        by: null,
        reason: null,
        kind: "outcome"
    };
};

describe("AssignmentRecords#attachTo", () => {
    it("puts each record on its step, keeping the given order", () => {
        const review = toSaveData(createRequestedReview());
        const records = [
            record("c", "review-1", "legal", "12"),
            record("b", "review-1", "editorial", "11"),
            record("a", "review-1", "legal", "10")
        ];

        const result = AssignmentRecords.from(records).attachTo(review);

        expect(result.steps.map(step => step.id)).toEqual(["legal", "editorial"]);
        expect(result.steps[0].assignments.map(item => item.id)).toEqual(["c", "a"]);
        expect(result.steps[1].assignments.map(item => item.id)).toEqual(["b"]);
        expect({ ...result, steps: undefined }).toEqual({ ...review, steps: undefined });
        expect(result.steps[0]).toMatchObject(review.steps[0]);
    });

    it("gives every step an empty list without records and ignores other reviews and steps", () => {
        const review = toSaveData(createRequestedReview());

        const result = AssignmentRecords.from([
            record("x", "review-other", "legal", "10"),
            record("y", "review-1", "missing-step", "10")
        ]).attachTo(review);

        expect(result.steps.map(step => step.assignments)).toEqual([[], []]);
    });

    it("does not change the review it was given", () => {
        const review = toSaveData(createRequestedReview());
        const before = structuredClone(review);

        AssignmentRecords.from([record("a", "review-1", "legal", "10")]).attachTo(review);

        expect(review).toEqual(before);
    });
});

const redactRecord = (id: string, kind: AssignmentRecord["kind"]): AssignmentEntry => {
    return {
        id,
        reviewId: "review-1",
        workflowId: "workflow-1",
        stepId: "legal",
        userId: kind === "skip" ? "user-skipped" : "user-owner",
        userDisplayName: null,
        assignedOn: "2026-10-09T10:00:00.000Z",
        source: kind === "skip" ? "rule" : "roundRobin",
        ruleId: kind === "skip" ? "rule-1" : null,
        by: null,
        reason: kind === "skip" ? "Excluded: on leave." : null,
        kind
    };
};

const RECORDS = [
    redactRecord("a", "outcome"),
    redactRecord("b", "skip"),
    redactRecord("c", "outcome")
];

const NONE: WorkflowsPermissionSet = { fullAccess: false, editor: false, reassign: false };

describe("AssignmentRecords#visibleTo", () => {
    const visibleTo = (permissions: WorkflowsPermissionSet): AssignmentEntry[] => {
        const review = toSaveData(createRequestedReview());
        const attached = AssignmentRecords.from(RECORDS).visibleTo(permissions).attachTo(review);
        return attached.steps.find(step => step.id === "legal")!.assignments;
    };

    it("keeps skip entries for editor and reassign and drops them for everyone else", () => {
        const asEditor = visibleTo({ ...NONE, editor: true });
        const asReassigner = visibleTo({ ...NONE, reassign: true });
        const asFullAccess = visibleTo({ fullAccess: true, editor: true, reassign: true });
        const asReviewer = visibleTo(NONE);

        expect(asEditor).toEqual(RECORDS);
        expect(asReassigner).toEqual(RECORDS);
        expect(asFullAccess).toEqual(RECORDS);
        expect(asReviewer.map(item => item.id)).toEqual(["a", "c"]);
    });

    it("does not change the input", () => {
        const input = [...RECORDS];

        const output = AssignmentRecords.from(input).visibleTo(NONE);

        expect(output).not.toBe(input);
        expect(input).toHaveLength(RECORDS.length);
        input.forEach((item, index) => expect(item).toBe(RECORDS[index]));
    });
});

const LATER = "2026-10-09T11:00:00.000Z";

const SKIP: AssignmentDecision = {
    kind: "skip",
    userId: otherReviewer.id,
    source: "rule",
    ruleId: "rule-legal",
    by: null,
    reason: "Excluded from reviews."
};

const OUTCOME: AssignmentDecision = {
    kind: "outcome",
    userId: reviewer.id,
    source: "roundRobin",
    ruleId: null,
    by: null,
    reason: null
};

describe("AssignmentRecords.toValues", () => {
    it("turns the records of a reached step into values of that review, step and time", () => {
        const review = toSaveData(createRequestedReview());
        const fact: ReviewFact = {
            type: "stepReached",
            occurredOn: LATER,
            actor: requester,
            owner: reviewer,
            change: { stepId: "editorial", fromState: "pending", toState: "inReview" },
            assignment: { source: "roundRobin" },
            taskId: null,
            records: [SKIP, OUTCOME]
        };

        const values = AssignmentRecords.toValues(review, fact);

        expect(values).toEqual([
            {
                ...SKIP,
                reviewId: "review-1",
                workflowId: "workflow-1",
                stepId: "editorial",
                assignedOn: LATER
            },
            {
                ...OUTCOME,
                reviewId: "review-1",
                workflowId: "workflow-1",
                stepId: "editorial",
                assignedOn: LATER
            }
        ]);
    });

    it("turns start and take over into one outcome each", () => {
        const review = toSaveData(createRequestedReview());
        const started: ReviewFact = {
            type: "stepStarted",
            occurredOn: NOW,
            actor: reviewer,
            change: { stepId: "legal", fromState: "awaiting", toState: "inReview" },
            records: [{ ...OUTCOME, source: "poolStart" }]
        };
        const takenOver: ReviewFact = {
            type: "stepTakenOver",
            occurredOn: LATER,
            actor: otherReviewer,
            change: { stepId: "legal", fromState: "inReview", toState: "inReview" },
            previousOwner: reviewer,
            notifyPreviousOwner: true,
            records: [
                { ...OUTCOME, userId: otherReviewer.id, source: "takeOver", by: otherReviewer }
            ]
        };

        expect(AssignmentRecords.toValues(review, started)).toMatchObject([
            { source: "poolStart", userId: reviewer.id, stepId: "legal", assignedOn: NOW }
        ]);
        expect(AssignmentRecords.toValues(review, takenOver)).toMatchObject([
            { source: "takeOver", userId: otherReviewer.id, by: otherReviewer, assignedOn: LATER }
        ]);
    });

    it("returns nothing for facts without assignment decisions", () => {
        const review = toSaveData(createRequestedReview());
        const facts: ReviewFact[] = [
            { type: "requested", occurredOn: NOW, actor: requester },
            {
                type: "stepApproved",
                occurredOn: NOW,
                actor: reviewer,
                change: { stepId: "legal", fromState: "inReview", toState: "approved" },
                comment: null
            },
            {
                type: "stepFailed",
                occurredOn: NOW,
                actor: requester,
                change: { stepId: "legal", fromState: "inReview", toState: "failed" },
                reason: "The automation failed: boom."
            },
            {
                type: "stepRestarted",
                occurredOn: NOW,
                actor: requester,
                change: { stepId: "legal", fromState: "failed", toState: "pending" },
                previousTaskId: "task-1"
            },
            {
                type: "cancelled",
                occurredOn: NOW,
                actor: requester,
                stepId: "legal",
                stepState: "awaiting",
                reason: null
            },
            { type: "approved", occurredOn: NOW, actor: reviewer }
        ];

        expect(facts.flatMap(fact => AssignmentRecords.toValues(review, fact))).toEqual([]);
    });
});
