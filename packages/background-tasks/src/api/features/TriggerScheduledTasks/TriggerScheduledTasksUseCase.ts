import type { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { ListTaskDefinitionsUseCase } from "~/api/features/ListTaskDefinitions/abstractions.js";
import { TriggerScheduledTasksUseCase as UseCaseAbstraction } from "./abstractions.js";

class TriggerScheduledTasksUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private readonly listDefinitions: ListTaskDefinitionsUseCase.Interface,
        private readonly taskService: TaskService.Interface
    ) {}

    public async execute(schedule: TaskDefinition.Schedule): Promise<UseCaseAbstraction.Result> {
        const result: UseCaseAbstraction.Result = { triggered: [], failed: [] };
        const definitions = this.listDefinitions
            .execute()
            .filter(definition => definition.schedule === schedule);

        for (const definition of definitions) {
            // oxlint-disable-next-line no-await-in-loop -- one task at a time.
            const triggered = await this.taskService.trigger({ definition: definition.id });
            if (triggered.isFail()) {
                result.failed.push({ definition: definition.id, error: triggered.error });
                continue;
            }
            result.triggered.push(definition.id);
        }

        return result;
    }
}

export const TriggerScheduledTasksUseCase = UseCaseAbstraction.createImplementation({
    implementation: TriggerScheduledTasksUseCaseImpl,
    dependencies: [ListTaskDefinitionsUseCase, TaskService]
});
