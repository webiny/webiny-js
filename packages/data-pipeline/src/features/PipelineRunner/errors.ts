import { BaseError } from "@webiny/feature/api";

/* The registered pipelines aren't the ones the checkpoint was saved with, so no run can continue it. */
export class PipelineCheckpointNotUsableError extends BaseError<{ mergeGroupId: string }> {
    override readonly code = "DataPipeline/Checkpoint/NotUsable" as const;

    constructor(mergeGroupId: string, reason: string) {
        super({
            message: `PipelineRunner: can't continue from "${mergeGroupId}": ${reason}.`,
            data: { mergeGroupId }
        });
    }
}
