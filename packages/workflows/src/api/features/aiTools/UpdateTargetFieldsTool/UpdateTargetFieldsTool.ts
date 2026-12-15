import zod from "zod";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { WorkflowBypassService } from "~/api/features/bypass/WorkflowBypassService/index.js";
import { ReviewTargetEditorService } from "~/api/features/review/ReviewTargetEditorService/index.js";
import { StepRunStaleCheckService } from "~/api/features/stepRun/StepRunStaleCheckService/index.js";
import { WorkflowAiTool } from "~/api/features/aiTools/WorkflowAiTool/abstractions.js";
import { AI_TOOL_NO_FIELDS_MESSAGE } from "~/api/features/aiTools/constants.js";
import { AI_TOOL_STEP_CHECK_FAILED_MESSAGE } from "~/api/features/aiTools/constants.js";
import { AI_TOOL_STEP_NOT_RUNNING_MESSAGE } from "~/api/features/aiTools/constants.js";
import { UPDATE_TARGET_FIELDS_TOOL_NAME } from "~/api/features/aiTools/constants.js";

const updateTargetFieldsInputSchema = zod.object({
    fields: zod.record(zod.string(), zod.unknown())
});

type UpdateTargetFieldsInput = zod.infer<typeof updateTargetFieldsInputSchema>;

class UpdateTargetFieldsToolImpl implements WorkflowAiTool.Interface<UpdateTargetFieldsInput> {
    public readonly name = UPDATE_TARGET_FIELDS_TOOL_NAME;
    public readonly title = "Update target fields";
    public readonly description =
        "Changes fields of the content under review. Send fields as an object: each key is a field path returned by readTarget (only fields marked writable) and each value is the new value. Fields you do not list stay unchanged. The change is saved immediately; if any path is refused nothing is written and you get the reason.";
    public readonly label = "Update fields";
    public readonly summary = "Edits field values in the revision under review.";
    public readonly changesContent = true;
    public readonly inputSchema = updateTargetFieldsInputSchema;

    public constructor(
        private editors: ReviewTargetEditorService.Interface,
        private staleCheck: StepRunStaleCheckService.Interface,
        private bypass: WorkflowBypassService.Interface,
        private logger: Logger.Interface
    ) {}

    public async execute(
        input: UpdateTargetFieldsInput,
        context: WorkflowAiTool.Context
    ): Promise<WorkflowAiTool.Result> {
        if (Object.keys(input.fields).length === 0) {
            return { ok: false, error: AI_TOOL_NO_FIELDS_MESSAGE };
        }
        try {
            const stale = await this.staleCheck.isStale({
                reviewId: context.review.id,
                stepId: context.step.id,
                task: context.task
            });
            if (stale.isFail()) {
                return { ok: false, error: AI_TOOL_STEP_CHECK_FAILED_MESSAGE };
            }
            if (stale.value) {
                return { ok: false, error: AI_TOOL_STEP_NOT_RUNNING_MESSAGE };
            }

            const result = await this.bypass.run(() =>
                this.editors.update({
                    model: context.review.model,
                    targetId: context.review.targetId,
                    targetRevisionId: context.review.targetRevisionId,
                    values: input.fields
                })
            );
            if (result.isFail()) {
                return { ok: false, error: result.error.message };
            }
            return { ok: true, data: { applied: result.value.applied } };
        } catch (error) {
            this.logger.error(
                {
                    err: error,
                    reviewId: context.review.id,
                    stepId: context.step.id,
                    taskId: context.task.id
                },
                "The AI tool could not update the target."
            );
            return { ok: false, error: "The target could not be updated." };
        }
    }
}

export const UpdateTargetFieldsTool = WorkflowAiTool.createImplementation({
    implementation: UpdateTargetFieldsToolImpl,
    dependencies: [
        ReviewTargetEditorService,
        StepRunStaleCheckService,
        WorkflowBypassService,
        Logger
    ]
});
