import { GetTaskUseCase, ListTasksUseCase } from "@webiny/background-tasks/api";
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

    public async listActive(taskIds: string[]): Promise<Set<string>> {
        if (taskIds.length === 0) {
            return new Set();
        }
        const result = await this.listTasks.execute({
            where: { id_in: taskIds },
            limit: taskIds.length
        });
        if (result.isFail()) {
            // A read error shows the duplicate as stopped; the retry use case re-checks with isActive.
            return new Set();
        }
        const active = new Set<string>();
        for (const task of result.value.items) {
            const status = String(task.taskStatus);
            if (status === "pending" || status === "running") {
                active.add(task.id);
            }
        }
        return active;
    }
}

export const BuildTaskStatus = BuildTaskStatusAbstraction.createImplementation({
    implementation: BuildTaskStatusImpl,
    dependencies: [GetTaskUseCase, ListTasksUseCase]
});
