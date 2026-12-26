import { Result } from "@webiny/feature/admin";
import { ReviewWorkflowNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewWorkflow } from "~/admin/review/domain/types.js";
import type { GetBoundWorkflowUseCase } from "~/admin/review/useCases/getBoundWorkflow/abstractions.js";

type BoundWorkflowResult = Awaited<GetBoundWorkflowUseCase.Return>;

export const boundWorkflowResult = (
    workflow: ReviewWorkflow | null,
    namespace = "cms.article"
): BoundWorkflowResult => {
    if (!workflow) {
        return Result.fail(new ReviewWorkflowNotFoundError({ model: namespace }));
    }
    return Result.ok(workflow);
};
