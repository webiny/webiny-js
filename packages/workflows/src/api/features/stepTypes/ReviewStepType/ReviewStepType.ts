import { ReviewStepConfigReader } from "~/api/domain/workflow/ReviewStepConfigReader.js";
import { Result } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { TEAMS_FEATURE_FLAG } from "~/api/constants.js";
import { WorkflowValidationError } from "~/api/domain/workflow/errors.js";
import { RULE_TARGET_FIELD } from "~/api/domain/workflow/ruleErrorMessages.js";
import { RULES_FIELD } from "~/api/domain/workflow/ruleErrorMessages.js";
import { RULE_TARGET_TEAM_OUTSIDE_TEAMS_MESSAGE } from "~/api/domain/workflow/ruleErrorMessages.js";
import { reviewStepConfigSchema } from "~/api/domain/workflow/reviewStepConfigSchema.js";
import { StepAssignmentResolver } from "~/api/features/review/StepAssignmentResolver/abstractions.js";
import { StepType } from "~/api/features/stepTypes/StepType/abstractions.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

const fail = (message: string, stepId: string, field: string, ruleId: string | null = null) => {
    return Result.fail(new WorkflowValidationError(message, { stepId, field, ruleId }));
};

const TEAMS_NOT_ENABLED_REASON = "Teams are not enabled.";

class ReviewStepTypeImpl implements StepType.Interface {
    public readonly type = REVIEW_STEP_TYPE;
    public readonly title = "Review";
    public readonly configSchema = reviewStepConfigSchema;

    public constructor(
        private resolver: StepAssignmentResolver.Interface,
        private featureFlags: FeatureFlags.Interface
    ) {}

    public async describeAvailability(): Promise<StepType.Availability> {
        const teamsEnabled = this.featureFlags.get().isEnabled(TEAMS_FEATURE_FLAG);
        if (!teamsEnabled) {
            return { available: false, unavailableReason: TEAMS_NOT_ENABLED_REASON };
        }
        return { available: true, unavailableReason: null };
    }

    public validate({ step }: StepType.ValidateParams) {
        const withoutTarget = ReviewStepConfigReader.ruleWithoutTarget(step.config);
        if (withoutTarget) {
            return fail(
                ReviewStepConfigReader.ruleTargetMissingMessage(step.title),
                step.id,
                RULE_TARGET_FIELD,
                withoutTarget.ruleId
            );
        }

        const parsed = reviewStepConfigSchema.safeParse(step.config);
        if (!parsed.success) {
            const [issue] = parsed.error.issues;
            const field = WorkflowValidationError.fieldOf(issue?.path ?? []);
            return fail(
                `Step "${step.title}" has an invalid configuration: ${issue?.message ?? "unknown error"}`,
                step.id,
                field
            );
        }

        const problem = ReviewStepConfigReader.problemIn(parsed.data);
        if (problem?.type === "noTeams") {
            return fail(`Step "${step.title}" needs at least one team.`, step.id, "config.teams");
        }
        if (problem?.type === "duplicateRuleId") {
            return fail(
                ReviewStepConfigReader.ruleIdDuplicateMessage(step.title, problem.ruleId),
                step.id,
                RULES_FIELD
            );
        }
        if (problem?.type === "teamTargetOutsideTeams") {
            return fail(
                RULE_TARGET_TEAM_OUTSIDE_TEAMS_MESSAGE,
                step.id,
                RULE_TARGET_FIELD,
                problem.ruleId
            );
        }

        return Result.ok({ ...step, config: parsed.data });
    }

    public async reach({ review, step, actor, now }: StepType.ReachParams) {
        const resolution = await this.resolver.resolve({
            review: review.toData(),
            step,
            now: new Date(now)
        });
        return review.reach({ resolution, actor, now });
    }
}

export const ReviewStepType = StepType.createImplementation({
    implementation: ReviewStepTypeImpl,
    dependencies: [StepAssignmentResolver, FeatureFlags]
});
