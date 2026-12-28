import { Result } from "@webiny/feature/api";
import { GetTaskUseCase } from "@webiny/background-tasks/api";
import { forEachWithConcurrency } from "@webiny/utils";
import { BuildTaskStatus as BuildTaskStatusAbstraction } from "./abstractions.js";

const TASK_NOT_FOUND_CODE = "BackgroundTasks/Task/NotFoundError";
const CONCURRENCY = 5;

class BuildTaskStatusImpl implements BuildTaskStatusAbstraction.Interface {
    public constructor(private readonly getTask: GetTaskUseCase.Interface) {}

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
        const active = new Set<string>();
        let failure: Error | null = null;
        await forEachWithConcurrency(taskIds, CONCURRENCY, async taskId => {
            const result = await this.getTask.execute(taskId);
            if (result.isFail()) {
                if (result.error.code !== TASK_NOT_FOUND_CODE) {
                    failure = result.error;
                }
                return;
            }
            const status = String(result.value.taskStatus);
            if (status === "pending" || status === "running") {
                active.add(taskId);
            }
        });
        if (failure) {
            return Result.fail(failure);
        }
        return Result.ok(active);
    }
}

export const BuildTaskStatus = BuildTaskStatusAbstraction.createImplementation({
    implementation: BuildTaskStatusImpl,
    dependencies: [GetTaskUseCase]
});
