import { createFeature } from "@webiny/feature/api";
import { PipelineRunner as PipelineRunnerAbstraction } from "./PipelineRunner/abstractions.js";
import { PipelineRunnerFactory } from "./PipelineRunner/abstractions.js";
import { PipelineRunner } from "./PipelineRunner/PipelineRunner.js";
import { BaseTransformContextFactory } from "./TransformContext/BaseTransformContextFactory.js";

/*
 * The host registers `PipelineLogger`, `DroppedRecordLog` and `TransferredRecordLog`. The runner is
 * not a singleton: each one holds the pipelines registered with it.
 */
export const DataPipelineFeature = createFeature({
    name: "DataPipeline",
    register(container) {
        container.register(BaseTransformContextFactory).inSingletonScope();
        container.register(PipelineRunner);
        container.registerFactory(PipelineRunnerFactory, () => ({
            create: () => container.resolve(PipelineRunnerAbstraction)
        }));
    }
});
