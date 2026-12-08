import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowPersistenceError } from "@webiny/api-workflows/domain/workflow/errors.js";
import type { ReviewPersistenceError } from "@webiny/api-workflows/domain/review/errors.js";
import type { ReviewPublishBlockedError } from "@webiny/api-workflows/domain/review/errors.js";
import type { WorkflowSettingsPersistenceError } from "@webiny/api-workflows/domain/settings/errors.js";

export interface ApprovedReviewPublishRuleParams {
    /** Review namespace id, e.g. "cms.article" or "wb.page". */
    namespace: string;
    targetRevisionId: string;
    /**
     * Lets a user on the force publish list publish past an unapproved review (immediate publish
     * paths only); `false` by default. The schedule guards never pass it.
     */
    allowForcePublish?: boolean;
}

export interface IApprovedReviewPublishRuleErrors {
    publishBlocked: ReviewPublishBlockedError;
    workflowPersistence: WorkflowPersistenceError;
    reviewPersistence: ReviewPersistenceError;
    settingsPersistence: WorkflowSettingsPersistenceError;
}

type RuleError = IApprovedReviewPublishRuleErrors[keyof IApprovedReviewPublishRuleErrors];

export interface IApprovedReviewPublishRule {
    check(params: ApprovedReviewPublishRuleParams): Promise<Result<void, RuleError>>;
}

/**
 * The publish rule of the review adapters (spec 5.1, D79, D121, R53): with a workflow bound to the
 * namespace, a revision may be published only with its active review approved or overridden.
 * Otherwise, with `allowForcePublish`, an admin user on the force publish list may still publish it
 * now; the rule then records a `ForcePublishMarkers` marker. Never inside a scheduled run and never
 * outside a marker scope. Lookup failures fail (fail closed). Shared by the publish hooks and the
 * scheduler guards, which call it without the override: scheduling a publish is allowed exactly
 * when publishing now is allowed without force publish (refines D221), so a listed user can
 * publish an unapproved revision now but not schedule it.
 */
export const ApprovedReviewPublishRule = createAbstraction<IApprovedReviewPublishRule>(
    "CmsWorkflows/ApprovedReviewPublishRule"
);

export namespace ApprovedReviewPublishRule {
    export type Interface = IApprovedReviewPublishRule;
    export type Params = ApprovedReviewPublishRuleParams;
    export type Error = RuleError;
    export type Return = Promise<Result<void, RuleError>>;
}

/*
 * The scheduler guards (CMS entries and Website Builder pages) refuse a scheduled publish with the
 * rule's errors; declared here so every user of the rule sees them.
 */
declare module "@webiny/api-scheduler/features/ScheduleAction/abstractions.js" {
    interface IScheduleActionErrors {
        /** A publish is scheduled only when publishing now is allowed. */
        publishBlocked: ReviewPublishBlockedError;
        /** The bound-workflow lookup failed; the schedule is refused (fail closed). */
        workflowPersistence: WorkflowPersistenceError;
        /** The review lookup failed; the schedule is refused (fail closed). */
        reviewPersistence: ReviewPersistenceError;
        /** The settings lookup failed; the schedule is refused (fail closed). */
        settingsPersistence: WorkflowSettingsPersistenceError;
    }
}
