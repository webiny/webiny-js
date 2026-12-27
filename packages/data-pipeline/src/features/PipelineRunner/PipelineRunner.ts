import { PipelineRunner as PipelineRunnerAbstraction } from "./abstractions.js";
import { MergeGroup } from "./MergeGroup.js";
import { PipelineRun } from "./PipelineRun.js";
import type { Scanner } from "~/domain/pipeline/abstractions/Scanner.js";
import type { Pipeline } from "~/domain/pipeline/Pipeline.js";
import { DroppedRecordLog } from "~/features/DroppedRecordLog/index.js";
import { PipelineLogger } from "~/features/PipelineLogger/index.js";
import { BaseTransformContextFactory } from "~/features/TransformContext/index.js";
import { TransferredRecordLog } from "~/features/TransferredRecordLog/index.js";

class PipelineRunnerImpl implements PipelineRunnerAbstraction.Interface {
    private readonly mergeGroups = new Map<Scanner.Interface, MergeGroup>();
    private readonly registeredNames = new Set<string>();

    public constructor(
        private readonly logger: PipelineLogger.Interface,
        private readonly contextFactory: BaseTransformContextFactory.Interface,
        private readonly droppedLog: DroppedRecordLog.Interface,
        private readonly transferredLog: TransferredRecordLog.Interface
    ) {}

    public register(...pipelines: Pipeline<any, any, any>[]): this {
        for (const pipeline of pipelines) {
            if (this.registeredNames.has(pipeline.name)) {
                throw new Error(
                    `PipelineRunner: pipeline name "${pipeline.name}" is already registered. Names must be unique within a runner.`
                );
            }
            this.registeredNames.add(pipeline.name);

            let group = this.mergeGroups.get(pipeline.scanner);
            if (!group) {
                group = new MergeGroup(pipeline.scanner);
                this.mergeGroups.set(pipeline.scanner, group);
            }
            group.add(pipeline);
        }
        return this;
    }

    public async run(
        options: PipelineRunnerAbstraction.RunOptions = {}
    ): Promise<PipelineRunnerAbstraction.RunResult> {
        const services = {
            logger: this.logger,
            contextFactory: this.contextFactory,
            droppedLog: this.droppedLog,
            transferredLog: this.transferredLog
        };
        const groups = Array.from(this.mergeGroups.values());
        const run = new PipelineRun(services, groups, options);
        return run.execute();
    }
}

export const PipelineRunner = PipelineRunnerAbstraction.createImplementation({
    implementation: PipelineRunnerImpl,
    dependencies: [
        PipelineLogger,
        BaseTransformContextFactory,
        DroppedRecordLog,
        TransferredRecordLog
    ]
});
