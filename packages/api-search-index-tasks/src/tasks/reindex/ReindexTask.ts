import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { ensureCanTriggerSystemTask } from "~/tasks/ensureCanTriggerSystemTask.js";
import { ReindexRunner } from "./abstractions/ReindexRunner.js";
import { IndexManagerFactory } from "~/abstractions/IndexManagerFactory.js";

class ReindexTaskHandlerImpl implements TaskHandler.Interface<ReindexRunner.Input> {
    constructor(
        private readonly indexManagerFactory: IndexManagerFactory.Interface,
        private readonly runner: ReindexRunner.Interface,
        private readonly identityContext: IdentityContext.Interface,
        private readonly tenantContext: TenantContext.Interface
    ) {}

    async run({ input, controller }: TaskHandler.RunParams<ReindexRunner.Input>) {
        if (controller.runtime.isAborted()) {
            return controller.response.aborted();
        }

        const indexManager = this.indexManagerFactory.createIndexManager({
            settings: input.settings || {}
        });

        const cursor = input.cursor || undefined;
        return await this.runner.execute(cursor, input.limit || 100, indexManager);
    }

    async onBeforeTrigger({ data }: TaskDefinition.BeforeTriggerParams<ReindexRunner.Input>) {
        await ensureCanTriggerSystemTask({
            identityContext: this.identityContext,
            tenantContext: this.tenantContext
        });
        /**
         * Security: index settings are internal state the task stores while it runs.
         * Never take them from the caller.
         */
        delete data.input.settings;
    }
}

const ReindexTaskHandler = TaskHandler.createImplementation({
    implementation: ReindexTaskHandlerImpl,
    dependencies: [IndexManagerFactory, ReindexRunner, IdentityContext, TenantContext]
});

class ReindexTaskImpl implements TaskDefinition.Interface {
    public readonly id = "elasticsearchReindexing";
    public readonly title = "Reindex Search Index";
    public readonly maxIterations = 500;

    handler = ReindexTaskHandler;
}

export const ReindexTask = TaskDefinition.createImplementation({
    implementation: ReindexTaskImpl,
    dependencies: []
});
