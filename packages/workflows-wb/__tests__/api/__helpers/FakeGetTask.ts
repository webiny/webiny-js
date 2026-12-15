import type { Container } from "@webiny/di";
import { TaskDataStatus } from "@webiny/api-core/features/task/TaskService/index.js";
import { type TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { GetTaskUseCase } from "@webiny/background-tasks/api/features/GetTask/index.js";
import { Result } from "@webiny/feature/api";
import { TaskNotFoundError } from "@webiny/background-tasks/api/domain/errors.js";
import { triggeredTasks } from "./FakeTaskService.js";

export class FakeGetTask implements GetTaskUseCase.Interface {
    public async execute<I extends TaskService.TaskInput, O extends TaskService.GenericOutput>(
        id: string
    ): GetTaskUseCase.Return<I, O> {
        const triggered = triggeredTasks.find(task => task.id === id);
        if (!triggered) {
            return Result.fail(new TaskNotFoundError());
        }
        return Result.ok({
            id,
            name: triggered.name ?? "",
            definitionId: triggered.definition,
            executionName: "",
            input: {},
            iterations: 1,
            taskStatus: TaskDataStatus.RUNNING,
            eventResponse: undefined,
            createdOn: "2026-10-13T10:00:00.000Z",
            savedOn: "2026-10-13T10:00:00.000Z",
            createdBy: { id: triggered.identityId, displayName: "", type: triggered.identityType }
        } as never);
    }
}

export const registerFakeGetTask = (container: Container) => {
    container.registerInstance(GetTaskUseCase, new FakeGetTask());
};
