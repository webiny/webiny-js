import { AutomationSettings } from "~/api/domain/automation/AutomationSettings.js";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { automationStepConfigSchema } from "~/api/domain/automation/automationStepConfigSchema.js";
import { AutomationScope } from "~/shared/automation/AutomationScope.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { AutomationDefinition } from "~/api/features/automation/AutomationDefinition/index.js";
import { AutomationDefinitionRegistryService } from "~/api/features/automation/AutomationDefinitionRegistryService/index.js";
import { WorkflowBypassService } from "~/api/features/bypass/WorkflowBypassService/index.js";
import { DEFAULT_AUTOMATION_MAX_ITERATIONS } from "~/api/features/stepRun/constants.js";
import { StepRunFailure } from "~/api/features/stepRun/StepRunFailure.js";
import { StepRunner } from "~/api/features/stepRun/StepRunner/abstractions.js";
import { REJECT_COMMENT_MIN_LENGTH } from "~/shared/review/constants.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

class AutomationStepRunnerImpl implements StepRunner.Interface {
    public readonly type = AUTOMATION_STEP_TYPE;
    public readonly singleRun = false;
    public readonly failureReasons: StepRunner.FailureReasons = {
        error: "The automation failed.",
        aborted: "The automation was aborted.",
        stuck: "The automation task ended without a result."
    };

    public constructor(
        private definitions: AutomationDefinitionRegistryService.Interface,
        private bypass: WorkflowBypassService.Interface,
        private logger: Logger.Interface
    ) {}

    public maxIterationsReason(step: ReviewStep): string {
        const config = automationStepConfigSchema.safeParse(step.config);
        const own = config.success ? this.definitions.get(config.data.automationId) : null;
        const maxIterations = own?.maxIterations ?? DEFAULT_AUTOMATION_MAX_ITERATIONS;
        return `The automation did not finish in ${maxIterations} iterations.`;
    }

    public getActor(requester: Actor): Actor {
        return ReviewActor.automationFor(requester);
    }

    public async run({
        review,
        step,
        task,
        iteration,
        state
    }: StepRunner.Params): Promise<StepRunner.Outcome> {
        const config = automationStepConfigSchema.safeParse(step.config);
        if (!config.success) {
            throw new StepRunFailure("The automation step configuration is not valid.");
        }
        const automationId = config.data.automationId;
        const definition = this.definitions.get(automationId);
        if (!definition) {
            throw new StepRunFailure(`The automation "${automationId}" is not available.`);
        }
        if (!AutomationScope.from(definition.models).covers(review.workflow.models)) {
            throw new StepRunFailure(
                `The automation "${automationId}" is not available for this workflow's models.`
            );
        }
        const maxIterations = definition.maxIterations ?? DEFAULT_AUTOMATION_MAX_ITERATIONS;
        if (iteration > maxIterations) {
            throw new StepRunFailure(
                `The automation did not finish in ${maxIterations} iterations.`
            );
        }
        const settings = AutomationSettings.parse(definition.settingsSchema, config.data.settings);
        if (settings.isFail()) {
            throw new StepRunFailure(`The automation settings are not valid: ${settings.error}.`);
        }

        let outcome: AutomationDefinition.Outcome;
        try {
            outcome = await this.bypass.run(() =>
                definition.run({
                    settings: settings.value,
                    review,
                    step,
                    iteration,
                    state
                })
            );
        } catch (error) {
            this.logger.error(
                { err: error, taskId: task.id, reviewId: review.id, stepId: step.id },
                "The automation threw."
            );
            throw new StepRunFailure("The automation failed.");
        }

        switch (outcome.type) {
            case "approved":
                return { type: "approved", comment: outcome.comment };
            case "rejected": {
                const comment = (outcome.comment ?? "").trim();
                if (comment.length < REJECT_COMMENT_MIN_LENGTH) {
                    throw new StepRunFailure("The automation rejected without a comment.");
                }
                return { type: "rejected", comment };
            }
            case "continue":
                return outcome;
            default:
                throw new StepRunFailure("The automation failed: It returned an unknown outcome.");
        }
    }
}

export const AutomationStepRunner = StepRunner.createImplementation({
    implementation: AutomationStepRunnerImpl,
    dependencies: [AutomationDefinitionRegistryService, WorkflowBypassService, Logger]
});
