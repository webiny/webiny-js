import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewPublishBlockedError } from "~/api/domain/review/errors.js";

export interface ApprovedReviewPublishRuleParams {
    namespace: string;
    targetRevisionId: string;
    allowForcePublish?: boolean;
    newRevision?: boolean;
}

export interface IApprovedReviewPublishRuleErrors {
    publishBlocked: ReviewPublishBlockedError;
    workflowPersistence: WorkflowPersistenceError;
    reviewPersistence: ReviewPersistenceError;
}

type RuleError = IApprovedReviewPublishRuleErrors[keyof IApprovedReviewPublishRuleErrors];

export interface IApprovedReviewPublishRule {
    check(params: ApprovedReviewPublishRuleParams): Promise<Result<void, RuleError>>;
}

export const ApprovedReviewPublishRule = createAbstraction<IApprovedReviewPublishRule>(
    "Workflows/ApprovedReviewPublishRule"
);

export namespace ApprovedReviewPublishRule {
    export type Interface = IApprovedReviewPublishRule;
    export type Params = ApprovedReviewPublishRuleParams;
    export type Error = RuleError;
    export type Return = Promise<Result<void, RuleError>>;
}

declare module "@webiny/api-scheduler/features/ScheduleAction/abstractions.js" {
    interface IScheduleActionErrors {
        publishBlocked: ReviewPublishBlockedError;
        workflowPersistence: WorkflowPersistenceError;
        reviewPersistence: ReviewPersistenceError;
    }
}
