import type { ReviewData } from "~/api/domain/review/types.js";
import type { AssignmentRecordValues } from "~/api/domain/assignment/types.js";
import { createStartedReview } from "./fixtures.js";
import { reviewer } from "./fixtures.js";
import { toSaveData } from "./fixtures.js";

export const inReviewData = (id: string, ownerId: string, model: string): ReviewData => {
    const data = toSaveData(createStartedReview({ id, targetRevisionId: `${id}#0001` }));
    return {
        ...data,
        model,
        currentOwnerId: ownerId,
        steps: data.steps.map((step, index) => {
            return index === 0 ? { ...step, owner: { ...reviewer, id: ownerId } } : step;
        })
    };
};

export const assignmentRecord = (
    overrides: Partial<AssignmentRecordValues> = {}
): AssignmentRecordValues => {
    return {
        reviewId: "review-1",
        workflowId: "workflow-1",
        stepId: "legal",
        userId: null,
        assignedOn: "2026-10-09T10:00:00.000Z",
        source: "pool",
        ruleId: null,
        by: null,
        reason: null,
        kind: "outcome",
        ...overrides
    };
};
