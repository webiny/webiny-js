import { Result } from "@webiny/feature/api";
import { GetTaskUseCase } from "@webiny/background-tasks/api";
import { ListTasksUseCase } from "@webiny/background-tasks/api";
import { BuildTaskStatus as BuildTaskStatusAbstraction } from "./abstractions.js";

const TASK_NOT_FOUND_CODE = "BackgroundTasks/Task/NotFoundError";

class BuildTaskStatusImpl implements BuildTaskStatusAbstraction.Interface {
    public constructor(
        private readonly getTask: GetTaskUseCase.Interface,
        private readonly listTasks: ListTasksUseCase.Interface
    ) {}

    public async isActive(taskId: string): Promise<boolean> {
        const result = await this.getTask.execute(taskId);
        if (result.isFail()) {
            // Never start a second task on a read error.
            return result.error.code !== TASK_NOT_FOUND_CODE;
        }
        const status = String(result.value.taskStatus);
        return status === "pending" || status === "running";
    }

    public async listActive(taskIds: string[]): Promise<Result<Set<string>, Error>> {
        if (taskIds.length === 0) {
            return Result.ok(new Set<string>());
        }
        const result = await this.listTasks.execute({
            where: { id_in: taskIds },
            limit: taskIds.length
        });
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        const active = new Set<string>();
        for (const task of result.value.items) {
            const status = String(task.taskStatus);
            if (status === "pending" || status === "running") {
                active.add(task.id);
            }
        }
        return Result.ok(active);
    }
}

export const BuildTaskStatus = BuildTaskStatusAbstraction.createImplementation({
    implementation: BuildTaskStatusImpl,
    dependencies: [GetTaskUseCase, ListTasksUseCase]
});
