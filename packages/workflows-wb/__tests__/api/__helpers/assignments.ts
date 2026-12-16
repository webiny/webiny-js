import type { CmsContext } from "@webiny/api-headless-cms/types/index.js";
import type { AssignmentRecord } from "@webiny/workflows/api/domain/assignment/types.js";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import { AssignmentRepository } from "@webiny/workflows/api/domain/assignment/abstractions/AssignmentRepository.js";
import { expectOk } from "./pages.js";
import { STEP_ID } from "./engine.js";
import { REVIEWER } from "./identities.js";

export interface SeededAssignments {
    outcome: AssignmentRecord;
    skip: AssignmentRecord;
}

export const seedAssignments = async (
    context: CmsContext,
    review: ReviewData
): Promise<SeededAssignments> => {
    const repository = context.container.resolve(AssignmentRepository);
    const written = expectOk(await repository.list({ where: { reviewId: review.id } }));
    const writtenIds = written.items.map(record => record.id);
    expectOk(await repository.deleteMany(writtenIds));
    const outcome = expectOk(
        await repository.create({
            reviewId: review.id,
            workflowId: review.workflowId,
            stepId: STEP_ID,
            userId: null,
            assignedOn: "2026-10-13T10:00:00.000Z",
            source: "pool",
            ruleId: null,
            by: null,
            reason: null,
            kind: "outcome"
        })
    );
    const skip = expectOk(
        await repository.create({
            reviewId: review.id,
            workflowId: review.workflowId,
            stepId: STEP_ID,
            userId: REVIEWER.id,
            assignedOn: "2026-10-13T09:00:00.000Z",
            source: "picked",
            ruleId: null,
            by: null,
            reason: "pick excluded",
            kind: "skip"
        })
    );
    return { outcome, skip };
};
