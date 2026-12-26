import { GetTaskUseCase } from "@webiny/background-tasks/api/features/GetTask/index.js";
import { Result } from "@webiny/feature/api";
import { TaskNotFoundError } from "@webiny/background-tasks/api/domain/errors.js";

export const NoopGetTask: GetTaskUseCase.Interface = {
    execute: async () => Result.fail(new TaskNotFoundError())
};
