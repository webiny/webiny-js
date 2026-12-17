import { Result } from "@webiny/feature/api";
import zod from "zod";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import type { WorkflowStepTypeInfo } from "~/api/domain/config/types.js";
import { StepTypeRegistryService } from "~/api/features/stepTypes/StepTypeRegistryService/index.js";
import { WorkflowEditorAccess } from "~/api/features/permissions/WorkflowEditorAccess/index.js";
import { ListWorkflowStepTypesUseCase as UseCase } from "./abstractions.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

class ListWorkflowStepTypesUseCaseImpl implements UseCase.Interface {
    constructor(
        private editorAccess: WorkflowEditorAccess.Interface,
        private featureFlags: FeatureFlags.Interface,
        private stepTypes: StepTypeRegistryService.Interface
    ) {}

    async execute(): UseCase.Return {
        const access = await this.editorAccess.check("list the step types");
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const rowsByType = new Map<string, WorkflowStepTypeInfo>();
        try {
            for (const stepType of this.stepTypes.list()) {
                // oxlint-disable-next-line no-await-in-loop -- in memory: each step type answers from its registry or the feature flags.
                const availability = await stepType.describeAvailability();
                let configSchema: WorkflowStepTypeInfo["configSchema"] = null;
                if (stepType.configSchema) {
                    configSchema = zod.toJSONSchema(stepType.configSchema, {
                        io: "input",
                        unrepresentable: "any"
                    });
                }
                rowsByType.set(stepType.type, {
                    type: stepType.type,
                    title: stepType.title,
                    available: availability.available,
                    unavailableReason: availability.unavailableReason,
                    configSchema
                });
            }
        } catch (error) {
            return Result.fail(new WorkflowPersistenceError(error));
        }

        if (!rowsByType.has(AI_STEP_TYPE)) {
            const aiAvailable = this.featureFlags.get().isEnabled("aiPowerups");
            rowsByType.set(AI_STEP_TYPE, {
                type: AI_STEP_TYPE,
                title: "AI",
                available: aiAvailable,
                unavailableReason: aiAvailable ? null : "AI powerups are not enabled.",
                configSchema: null
            });
        }

        const displayOrder = [REVIEW_STEP_TYPE, AI_STEP_TYPE, AUTOMATION_STEP_TYPE];
        const rows = [
            ...displayOrder
                .map(type => rowsByType.get(type))
                .filter((row): row is WorkflowStepTypeInfo => row !== undefined),
            ...[...rowsByType.values()].filter(row => !displayOrder.includes(row.type))
        ];
        return Result.ok(rows);
    }
}

export const ListWorkflowStepTypesUseCase = UseCase.createImplementation({
    implementation: ListWorkflowStepTypesUseCaseImpl,
    dependencies: [WorkflowEditorAccess, FeatureFlags, StepTypeRegistryService]
});
