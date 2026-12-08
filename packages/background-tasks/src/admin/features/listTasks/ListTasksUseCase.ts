import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListTasksGateway } from "./abstractions.js";
import { ListTasksUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class ListTasksUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ListTasksGateway.Interface) {}

    async execute(input: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListTasksUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListTasksUseCaseImpl,
    dependencies: [ListTasksGateway]
});
