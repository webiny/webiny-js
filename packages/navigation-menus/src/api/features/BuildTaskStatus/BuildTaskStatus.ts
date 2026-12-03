import { GetTaskUseCase } from "@webiny/background-tasks/api";
import { BuildTaskStatus as BuildTaskStatusAbstraction } from "./abstractions.js";

const TASK_NOT_FOUND_CODE = "BackgroundTasks/Task/NotFoundError";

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
}

export const BuildTaskStatus = BuildTaskStatusAbstraction.createImplementation({
    implementation: BuildTaskStatusImpl,
    dependencies: [GetTaskUseCase]
});
