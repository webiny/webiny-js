import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TaskNotFoundError } from "~/admin/domain/errors.js";
import type { Task } from "~/admin/shared/types.js";
import { GetTaskGateway } from "./abstractions.js";
import { GetTaskUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself. What the gateway throws becomes a failed
 * `Result`, and a task the API doesn't return fails with `TaskNotFoundError`.
 */
class GetTaskUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetTaskGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        let task: Task | null;
        try {
            task = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!task) {
            return Result.fail(new TaskNotFoundError());
        }

        return Result.ok(task);
    }
}

export const GetTaskUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetTaskUseCaseImpl,
    dependencies: [GetTaskGateway]
});
