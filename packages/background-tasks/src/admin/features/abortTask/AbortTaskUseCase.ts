import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { AbortTaskGateway } from "./abstractions.js";
import { AbortTaskUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class AbortTaskUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: AbortTaskGateway.Interface) {}

    async execute(input: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const AbortTaskUseCase = UseCaseAbstraction.createImplementation({
    implementation: AbortTaskUseCaseImpl,
    dependencies: [AbortTaskGateway]
});
